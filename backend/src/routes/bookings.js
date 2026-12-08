// /api/bookings — the routes the booking engine calls.
import crypto from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { Booking } from '../models/Booking.js';
import { CURRENCY, depositFor } from '../catalog.js';
import { HttpError, isBookingId, plainRecord, str, stringList } from '../lib/validate.js';
import { checkStay, checkTravellers, priceStay } from '../lib/booking-rules.js';
import { activeCatalog, getCatalog } from '../lib/catalog-store.js';
import { assignRooms, withBookingLock } from '../lib/availability.js';
import { upsertCustomer } from '../lib/records.js';
import { sendBookingReceived, sendCheckoutReceived } from '../lib/mailer.js';

export const bookings = Router();

const createLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, message: { message: 'Too many booking requests. Please try again later.' } });
const emailLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 15, standardHeaders: 'draft-8', legacyHeaders: false, message: { message: 'Too many requests. Please try again later.' } });

/** What a guest may see: no staff notes, history, messages or internal flags. */
function publicView(booking) {
  const { notes, history, messages, adjustment, clientTotal, priceMismatch, statusReason, source, ...rest } = booking.toObject();
  return rest;
}

async function findBooking(id) {
  if (!isBookingId(id)) throw new HttpError(404, 'Booking not found');
  const booking = await Booking.findById(id);
  if (!booking) throw new HttpError(404, 'Booking not found');
  return booking;
}

/** Check the request and price it on the server. Returns the fields to save. */
function buildBooking(catalog, body) {
  const stay = checkStay(body.dateRange);
  const travellers = checkTravellers(catalog, body.travellerInfo, { checkIn: stay.checkIn });
  const { total, addons } = priceStay(catalog, travellers, stay.nights, body.addons);
  const lead = travellers[0];
  const clientTotal = Number(body.totalPrice);

  return {
    selectedCamp: str(body.selectedCamp, 120) || catalog.settings.propertyName,
    dateRange: stay.dateRange,
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    nights: stay.nights,
    selectedPackages: stringList(body.selectedPackages),
    selectedRooms: stringList(body.selectedRooms),
    addons,
    travellerInfo: travellers,
    leadEmail: String(lead.email).toLowerCase(),
    leadName: `${lead.firstName} ${lead.lastName}`,
    currency: CURRENCY,
    totalPrice: total,
    finalPrice: total,
    clientTotal: Number.isFinite(clientTotal) ? clientTotal : undefined,
    priceMismatch: Number.isFinite(clientTotal) && Math.abs(clientTotal - total) > 0.01,
    source: 'website',
  };
}

// POST /bookings -> 201 booking | 409 rooms not free
bookings.post('/', createLimit, async (req, res) => {
  const catalog = activeCatalog(await getCatalog());
  const data = buildBooking(catalog, req.body || {});
  if (data.priceMismatch) {
    console.warn(`Price mismatch: browser ${data.clientTotal}, server ${data.totalPrice}. Saved the server price.`);
  }
  // Check and take the rooms in one step, so two guests cannot get the last room.
  const booking = await withBookingLock(async () => {
    data.assignments = await assignRooms(catalog, data.checkIn, data.checkOut, data.travellerInfo);
    return Booking.create(data);
  });
  upsertCustomer(booking).catch((err) => console.error('Customer record failed:', err.message));

  sendBookingReceived(booking)
    .then(async ({ sent }) => {
      if (sent) await Booking.updateOne({ _id: booking._id }, { $set: { 'emails.confirmationSentAt': new Date() } });
    })
    .catch((err) => console.error('Booking email error:', err.message));

  res.status(201).json(publicView(booking));
});

// POST /bookings/send-confirmation { id } -> 200. Retries a failed confirmation; never sends twice.
bookings.post('/send-confirmation', emailLimit, async (req, res) => {
  const id = req.body?.id || req.body?._id;
  if (!isBookingId(id)) return res.json({ sent: false });
  const booking = await findBooking(id);
  if (booking.emails?.confirmationSentAt) return res.json({ sent: false, alreadySent: true });
  const { sent } = await sendBookingReceived(booking);
  if (sent) {
    booking.set('emails.confirmationSentAt', new Date());
    await booking.save();
  }
  res.json({ sent });
});

// POST /bookings/generate-payment-session -> 200 { sessionId }
// No payment gateway yet: records the checkout and the deposit due; charges nothing.
bookings.post('/generate-payment-session', async (req, res) => {
  const booking = await findBooking(req.body?.orderId || req.body?.bookingId);
  if (['CANCELLED', 'REJECTED'].includes(booking.status)) throw new HttpError(409, 'This booking is no longer active.');
  const { settings } = await getCatalog();
  const sessionId = `HBS-${crypto.randomBytes(12).toString('hex')}`;
  booking.payment = {
    sessionId,
    depositAmount: depositFor(booking.finalPrice, settings.depositRate),
    requestedAt: new Date(),
    billing: plainRecord(
      { customerName: req.body?.customerName, customerEmail: req.body?.customerEmail },
      { maxKeys: 2, maxLength: 200 },
    ),
  };
  await booking.save();
  res.json({ sessionId, amount: booking.payment.depositAmount, currency: CURRENCY, depositRate: settings.depositRate, gateway: false });
});

// POST /bookings/update-payment-status { bookingId, paymentId } -> 200 booking
// Without a gateway nothing proves a payment: this only records that the guest
// finished checkout. Payment status changes only through recorded payments.
bookings.post('/update-payment-status', async (req, res) => {
  const booking = await findBooking(req.body?.bookingId);
  const paymentId = str(req.body?.paymentId, 100);
  if (!paymentId || paymentId !== booking.payment?.sessionId) {
    throw new HttpError(400, 'This checkout session is not valid. Please start the checkout again.');
  }
  if (!booking.checkoutAt) booking.checkoutAt = new Date();
  await booking.save();
  res.json(publicView(booking));
});

// POST /bookings/send-paid-email { id } -> 200 (once per booking)
bookings.post('/send-paid-email', emailLimit, async (req, res) => {
  const booking = await findBooking(req.body?.id);
  if (!booking.checkoutAt || booking.emails?.paidEmailSentAt) return res.json({ sent: false });
  const { sent } = await sendCheckoutReceived(booking);
  if (sent) {
    booking.set('emails.paidEmailSentAt', new Date());
    await booking.save();
  }
  res.json({ sent });
});

// GET /bookings/:id -> 200 booking | 404
bookings.get('/:id', async (req, res) => {
  const booking = await findBooking(req.params.id);
  res.json(publicView(booking));
});
