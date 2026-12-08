// Payments. A payment exists only when staff with the "record payments"
// permission records money actually received (and ticks the confirmation), or
// a verified gateway does. A booking's payment status is always calculated
// from these records. Payments are never deleted: a mistake is voided, with a
// reason, and stays in the history.
import { Router } from 'express';
import { Booking } from '../../models/Booking.js';
import { Payment, PAYMENT_METHODS, PAYMENT_KINDS } from '../../models/ops.js';
import { HttpError, str } from '../../lib/validate.js';
import { clean } from '../../lib/fields.js';
import { toCents } from '../../catalog.js';
import { getCatalog } from '../../lib/catalog-store.js';
import { refreshPaymentStatus, logActivity } from '../../lib/records.js';
import { requirePermission } from '../../lib/auth.js';
import { withBookingLock } from '../../lib/availability.js';
import { DAY, escapeRegex, loadBooking, loadById, pageParams, queryDate } from './helpers.js';

export const paymentsAdmin = Router();
const usd = (n) => `$${toCents(Math.abs(n)).toFixed(2)}`;

const paymentSpec = {
  amount: { type: 'number', required: true, label: 'Amount', min: 0.01, max: 1000000 },
  method: { type: 'enum', values: PAYMENT_METHODS, label: 'Method' },
  kind: { type: 'enum', values: PAYMENT_KINDS, label: 'Type' },
  reference: { type: 'string', label: 'Reference', max: 120 },
  note: { type: 'text', label: 'Note', max: 1000 },
  receivedAt: { type: 'date', required: true, label: 'Date received' },
};

function paymentFilter(query) {
  const filter = {};
  if (query.includeVoided !== 'true') filter.voided = { $ne: true };
  if (PAYMENT_METHODS.includes(query.method)) filter.method = query.method;
  if (PAYMENT_KINDS.includes(query.kind)) filter.kind = query.kind;
  const q = str(query.q, 60);
  if (q) filter.$or = [{ bookingId: new RegExp(escapeRegex(q), 'i') }, { reference: new RegExp(escapeRegex(q), 'i') }];
  const from = queryDate(query.from);
  const to = queryDate(query.to);
  if (from || to) {
    filter.receivedAt = {};
    if (from) filter.receivedAt.$gte = from;
    if (to) filter.receivedAt.$lt = new Date(to.getTime() + DAY);
  }
  return filter;
}

paymentsAdmin.get('/payments', requirePermission('payments.view'), async (req, res) => {
  const filter = paymentFilter(req.query);
  const { page, pageSize, skip } = pageParams(req.query);
  const [items, total, sums] = await Promise.all([
    Payment.find(filter).sort({ receivedAt: -1, createdAt: -1 }).skip(skip).limit(pageSize).lean(),
    Payment.countDocuments(filter),
    Payment.aggregate([
      { $match: { ...filter, voided: { $ne: true } } },
      {
        $group: {
          _id: null,
          received: { $sum: { $cond: [{ $gt: ['$amount', 0] }, '$amount', 0] } },
          refunded: { $sum: { $cond: [{ $lt: ['$amount', 0] }, { $multiply: ['$amount', -1] }, 0] } },
        },
      },
    ]),
  ]);
  const bookings = await Booking.find({ _id: { $in: [...new Set(items.map((p) => p.bookingId))] } }).select('leadName status paymentStatus finalPrice').lean();
  const byId = Object.fromEntries(bookings.map((b) => [b._id, b]));
  const received = toCents(sums[0]?.received || 0);
  const refunded = toCents(sums[0]?.refunded || 0);
  res.json({
    page,
    pageSize,
    total,
    totals: { received, refunded, net: toCents(received - refunded) },
    items: items.map((p) => ({ ...p, leadName: byId[p.bookingId]?.leadName || '', bookingStatus: byId[p.bookingId]?.status || '', paymentStatus: byId[p.bookingId]?.paymentStatus || '' })),
  });
});

/** Outstanding balances: active and completed bookings not fully paid. */
paymentsAdmin.get('/payments/outstanding', requirePermission('payments.view'), async (req, res) => {
  const { page, pageSize, skip } = pageParams(req.query);
  const filter = { status: { $in: ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT'] }, paymentStatus: { $in: ['UNPAID', 'PARTIALLY_PAID', 'DEPOSIT_PAID'] }, finalPrice: { $gt: 0 } };
  const [items, total, sums] = await Promise.all([
    Booking.find(filter).sort({ checkIn: 1 }).skip(skip).limit(pageSize).select('leadName leadEmail checkIn checkOut status paymentStatus finalPrice amountPaid').lean(),
    Booking.countDocuments(filter),
    Booking.aggregate([{ $match: filter }, { $group: { _id: null, due: { $sum: { $subtract: ['$finalPrice', '$amountPaid'] } } } }]),
  ]);
  res.json({ page, pageSize, total, totals: { due: toCents(sums[0]?.due || 0) }, items: items.map((b) => ({ ...b, balance: toCents(b.finalPrice - (b.amountPaid || 0)) })) });
});

/** Record a payment or refund received for a booking. */
paymentsAdmin.post('/bookings/:id/payments', requirePermission('payments.record'), async (req, res) => {
  if (req.body?.confirmed !== true) {
    throw new HttpError(400, 'Please confirm that this money has actually been received (or refunded).');
  }
  const data = clean(paymentSpec, { method: 'cash', kind: 'deposit', ...req.body });
  if (data.receivedAt.getTime() > Date.now() + DAY) throw new HttpError(400, 'The date received cannot be in the future.');
  const { settings } = await getCatalog();

  const booking = await withBookingLock(async () => {
    const b = await loadBooking(req.params.id);
    const paid = b.amountPaid || 0;
    const balance = toCents((b.finalPrice || 0) - paid);
    const amount = toCents(data.amount);
    if (data.kind === 'refund') {
      if (amount > paid + 0.005) throw new HttpError(400, `The refund is more than has been paid (${usd(paid)}).`);
    } else if (amount > balance + 0.005) {
      throw new HttpError(400, balance > 0 ? `The amount is more than the balance due (${usd(balance)}).` : 'This booking is already fully paid.');
    }
    const payment = await Payment.create({
      ...data,
      amount: data.kind === 'refund' ? -amount : amount,
      bookingId: b._id,
      currency: b.currency || 'USD',
      recordedBy: req.admin.username,
      verification: 'manual',
    });
    b.history.push({ by: req.admin.username, type: 'payment', summary: `${data.kind === 'refund' ? 'Refund' : 'Payment'} recorded: ${usd(amount)} by ${data.method.replace('_', ' ')}${data.reference ? ` (${data.reference})` : ''}` });
    await b.save();
    logActivity(req, data.kind === 'refund' ? 'payment.refund' : 'payment.record', {
      entity: 'payment',
      entityId: payment._id,
      summary: `${data.kind === 'refund' ? 'Refund' : 'Payment'} ${usd(amount)} for ${b._id} (${data.method})`,
    });
    return refreshPaymentStatus(b._id, settings.depositRate);
  });
  res.status(201).json({ paymentStatus: booking.paymentStatus, amountPaid: booking.amountPaid });
});

/** Void a payment recorded by mistake. It stays on record, marked void. */
paymentsAdmin.post('/payments/:id/void', requirePermission('payments.record'), async (req, res) => {
  const reason = str(req.body?.reason, 300);
  if (!reason) throw new HttpError(400, 'Please give a reason for voiding this payment.');
  const { settings } = await getCatalog();
  const payment = await loadById(Payment, req.params.id, 'Payment');
  if (payment.voided) throw new HttpError(409, 'This payment is already void.');
  const booking = await withBookingLock(async () => {
    payment.voided = true;
    payment.voidedBy = req.admin.username;
    payment.voidReason = reason;
    await payment.save();
    await Booking.updateOne(
      { _id: payment.bookingId },
      { $push: { history: { at: new Date(), by: req.admin.username, type: 'payment', summary: `Payment of ${usd(payment.amount)} voided: ${reason}` } } },
    );
    return refreshPaymentStatus(payment.bookingId, settings.depositRate);
  });
  logActivity(req, 'payment.void', { entity: 'payment', entityId: payment._id, summary: `Voided ${usd(payment.amount)} on ${payment.bookingId}: ${reason}` });
  res.json({ ok: true, paymentStatus: booking?.paymentStatus, amountPaid: booking?.amountPaid });
});

export const PAYMENT_LABELS = { methods: PAYMENT_METHODS, kinds: PAYMENT_KINDS };
paymentsAdmin.get('/payments/options', (_req, res) => res.json(PAYMENT_LABELS));
