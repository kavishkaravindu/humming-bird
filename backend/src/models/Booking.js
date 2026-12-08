import crypto from 'node:crypto';
import mongoose from 'mongoose';

// Booking references appear in links (/checkout/<id>, ?bookingId=<id>) that
// show the guest's details, so they must not be guessable: 12 random
// characters from a 32-letter alphabet (60 bits).
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newBookingId = () => {
  const bytes = crypto.randomBytes(12);
  let id = 'HB';
  for (const b of bytes) id += ALPHABET[b % 32];
  return id;
};

export const BOOKING_STATUSES = [
  'PENDING', // received, not yet confirmed by the property (holds its rooms)
  'CONFIRMED',
  'CHECKED_IN',
  'CHECKED_OUT',
  'CANCELLED',
  'REJECTED', // declined by the property (e.g. no availability)
];
/** Statuses that hold rooms. */
export const ACTIVE_STATUSES = ['PENDING', 'CONFIRMED', 'CHECKED_IN'];

/** Calculated from Payment records (lib/payments.js), never set by hand. */
export const PAYMENT_STATUSES = ['UNPAID', 'PARTIALLY_PAID', 'DEPOSIT_PAID', 'PAID', 'REFUNDED'];
export const BOOKING_SOURCES = ['website', 'phone', 'email', 'walk_in', 'whatsapp', 'agent', 'other'];

const assignmentSchema = new mongoose.Schema(
  {
    roomTypeId: mongoose.Schema.Types.ObjectId,
    roomType: String,
    unitId: mongoose.Schema.Types.ObjectId,
    unitName: String,
    guests: Number,
  },
  { _id: false },
);

const addonSchema = new mongoose.Schema(
  { title: String, amount: Number, price: Number },
  { _id: false },
);

const bookingSchema = new mongoose.Schema(
  {
    _id: { type: String, default: newBookingId },
    selectedCamp: { type: String, default: 'Hummingbird Surf House' },
    dateRange: { type: String, required: true },
    checkIn: { type: Date, required: true },
    checkOut: { type: Date, required: true },
    nights: { type: Number, required: true },
    selectedPackages: [String],
    selectedRooms: [String],
    addons: [addonSchema],
    // One entry per guest: names, package, room; the lead guest (index 0) also
    // carries contact and flight details. Stored as sent, after sanitising.
    travellerInfo: { type: [mongoose.Schema.Types.Mixed], required: true },
    leadEmail: { type: String, index: true },
    leadName: String,

    currency: { type: String, default: 'USD' },
    /** Server-calculated total. `totalPrice` equals it (the pages read both). */
    totalPrice: { type: Number, required: true },
    finalPrice: { type: Number, required: true },
    /** What the browser showed, kept only to spot a price mismatch. */
    clientTotal: Number,
    priceMismatch: { type: Boolean, default: false },

    status: { type: String, enum: BOOKING_STATUSES, default: 'PENDING', index: true },
    statusReason: { type: String, default: '' },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'UNPAID', index: true },
    amountPaid: { type: Number, default: 0 },
    source: { type: String, enum: BOOKING_SOURCES, default: 'website', index: true },
    /** Physical rooms given to this booking (empty when the room type has no rooms set up). */
    assignments: [assignmentSchema],
    /** When the guest completed the online checkout step (no money is taken there). */
    checkoutAt: Date,
    checkedInAt: Date,
    checkedOutAt: Date,
    payment: {
      sessionId: String,
      depositAmount: Number,
      requestedAt: Date,
      billing: mongoose.Schema.Types.Mixed,
    },
    emails: {
      confirmationSentAt: Date,
      paidEmailSentAt: Date,
    },

    // Staff only (admin dashboard). Never shown on the guest pages.
    notes: { type: String, default: '' },
    /** A discount (negative) or surcharge (positive) set by staff. */
    adjustment: {
      amount: { type: Number, default: 0 },
      reason: { type: String, default: '' },
    },
    /** Discount as a percentage of totalPrice; the guest pages show it as "Discount (x%)". */
    discount: { type: Number, default: 0 },
    /** Emails staff sent to the guest from the dashboard. */
    messages: [
      new mongoose.Schema(
        {
          at: { type: Date, default: Date.now },
          by: String,
          to: String,
          subject: String,
          body: String,
        },
        { _id: false },
      ),
    ],
    history: [
      new mongoose.Schema(
        {
          at: { type: Date, default: Date.now },
          by: String,
          /** status | edit | email */
          type: { type: String, default: 'status' },
          from: String,
          to: String,
          summary: String,
        },
        { _id: false },
      ),
    ],
  },
  { timestamps: true, versionKey: false, minimize: false },
);

bookingSchema.index({ createdAt: -1 });
bookingSchema.index({ checkIn: 1 });

export const Booking = mongoose.model('Booking', bookingSchema);
