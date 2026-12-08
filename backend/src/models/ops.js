// Operations: customers, payments, room blocks, admin users, activity log.
import mongoose from 'mongoose';

const { Schema } = mongoose;
const opts = { timestamps: true, versionKey: false };

/** One record per guest email, created from bookings. Stats come from bookings. */
export const Customer = mongoose.model(
  'Customer',
  new Schema(
    {
      email: { type: String, required: true, unique: true, lowercase: true, trim: true },
      firstName: { type: String, default: '' },
      lastName: { type: String, default: '' },
      phone: { type: String, default: '' },
      countryCode: { type: String, default: '' },
      country: { type: String, default: '' },
      notes: { type: String, default: '' },
      tags: [String],
    },
    opts,
  ).index({ lastName: 1, firstName: 1 }),
);

export const PAYMENT_METHODS = ['cash', 'bank_transfer', 'card', 'online', 'other'];
export const PAYMENT_KINDS = ['deposit', 'balance', 'full', 'refund', 'other'];

/**
 * A payment actually received (or refunded). Recorded by an authorised admin
 * or, later, by a verified payment-gateway webhook. A booking's payment
 * status is always calculated from these records, never set by hand.
 */
export const Payment = mongoose.model(
  'Payment',
  new Schema(
    {
      bookingId: { type: String, required: true, index: true },
      /** Positive for money in; refunds are stored as negative amounts. */
      amount: { type: Number, required: true },
      currency: { type: String, default: 'USD' },
      method: { type: String, enum: PAYMENT_METHODS, required: true },
      kind: { type: String, enum: PAYMENT_KINDS, default: 'other' },
      reference: { type: String, default: '' },
      note: { type: String, default: '' },
      receivedAt: { type: Date, required: true, index: true },
      recordedBy: { type: String, required: true },
      /** How it was confirmed: "manual" (staff) or "gateway". */
      verification: { type: String, enum: ['manual', 'gateway'], default: 'manual' },
      voided: { type: Boolean, default: false },
      voidedBy: String,
      voidReason: String,
    },
    opts,
  ),
);

/** A room taken out of availability for some dates (maintenance, owner use...). */
export const Block = mongoose.model(
  'Block',
  new Schema(
    {
      roomTypeId: { type: Schema.Types.ObjectId, required: true, index: true },
      unitId: { type: Schema.Types.ObjectId, required: true, index: true },
      from: { type: Date, required: true },
      to: { type: Date, required: true }, // exclusive, like a check-out date
      reason: { type: String, default: 'Maintenance' },
      createdBy: String,
    },
    opts,
  ).index({ from: 1, to: 1 }),
);

export const ROLES = ['owner', 'manager', 'reception', 'accountant', 'content'];

export const AdminUser = mongoose.model(
  'AdminUser',
  new Schema(
    {
      username: { type: String, required: true, unique: true, lowercase: true, trim: true },
      name: { type: String, default: '' },
      email: { type: String, default: '' },
      role: { type: String, enum: ROLES, required: true },
      passwordHash: { type: String, required: true },
      active: { type: Boolean, default: true },
      lastLoginAt: Date,
      passwordChangedAt: Date,
    },
    opts,
  ),
);

export const ActivityLog = mongoose.model(
  'ActivityLog',
  new Schema(
    {
      at: { type: Date, default: Date.now },
      username: String,
      action: { type: String, required: true }, // "booking.status", "auth.login_failed"...
      entity: String, // "booking", "package"...
      entityId: String,
      summary: String,
      ip: String,
    },
    { versionKey: false },
  )
    .index({ at: -1 })
    // Kept for two years, then removed automatically.
    .index({ at: 1 }, { expireAfterSeconds: 2 * 365 * 24 * 3600, name: 'ttl' })
    .index({ username: 1, at: -1 })
    .index({ entity: 1, entityId: 1 }),
);
