// Derived records kept in step with bookings: payment status, customers, and
// the activity log.
import { Booking } from '../models/Booking.js';
import { Payment, Customer, ActivityLog } from '../models/ops.js';
import { depositFor, toCents } from '../catalog.js';

/**
 * A booking's payment status, always worked out from its payment records:
 * nothing can be "paid" without a recorded, verified payment.
 */
export async function refreshPaymentStatus(bookingId, depositRate = 0.25) {
  const booking = await Booking.findById(bookingId);
  if (!booking) return null;
  const payments = await Payment.find({ bookingId, voided: { $ne: true } }).lean();
  const received = toCents(payments.filter((p) => p.amount > 0).reduce((s, p) => s + p.amount, 0));
  const refunded = toCents(payments.filter((p) => p.amount < 0).reduce((s, p) => s - p.amount, 0));
  const net = toCents(received - refunded);
  const total = booking.finalPrice || 0;
  const deposit = depositFor(total, depositRate);

  let status = 'UNPAID';
  if (received > 0 && net <= 0) status = 'REFUNDED';
  else if (net >= total - 0.005 && total > 0) status = 'PAID';
  else if (net >= deposit - 0.005 && net > 0) status = 'DEPOSIT_PAID';
  else if (net > 0) status = 'PARTIALLY_PAID';

  booking.amountPaid = net;
  booking.paymentStatus = status;
  await booking.save();
  return booking;
}

/** Create or update the customer record from a booking's lead guest. */
export async function upsertCustomer(booking) {
  const lead = booking.travellerInfo?.[0] || {};
  const email = String(booking.leadEmail || lead.email || '').toLowerCase().trim();
  if (!email) return null;
  return Customer.findOneAndUpdate(
    { email },
    {
      $set: {
        firstName: lead.firstName || '',
        lastName: lead.lastName || '',
        phone: lead.phone || '',
        countryCode: lead.countryCode || '',
        country: lead.country || '',
      },
      $setOnInsert: { email },
    },
    { upsert: true, new: true },
  );
}

/** Write an entry to the activity log. Never fails the request it describes. */
export function logActivity(req, action, { entity, entityId, summary } = {}) {
  ActivityLog.create({
    username: req?.admin?.username || req?.body?.username || 'system',
    action,
    entity,
    entityId: entityId ? String(entityId) : undefined,
    summary: summary ? String(summary).slice(0, 1000) : undefined,
    ip: req?.ip,
  }).catch((err) => console.error('Activity log failed:', err.message));
}
