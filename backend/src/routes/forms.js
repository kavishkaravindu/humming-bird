// /api/forms — online check-in form. Text fields only (no file uploads yet).
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { CheckinForm } from '../models/CheckinForm.js';
import { HttpError, isBookingId, plainRecord } from '../lib/validate.js';

export const forms = Router();

const submitLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, message: { message: 'Too many submissions. Please try again later.' } });

// POST /forms/submit -> 201 record
forms.post('/submit', submitLimit, async (req, res) => {
  const fields = plainRecord(req.body, { maxKeys: 60, maxLength: 2000 });
  if (Object.keys(fields).length === 0) throw new HttpError(400, 'The form is empty.');
  const bookingId = isBookingId(fields.bookingId) ? fields.bookingId : undefined;
  const record = await CheckinForm.create({ bookingId, fields });
  res.status(201).json(record.toObject());
});
