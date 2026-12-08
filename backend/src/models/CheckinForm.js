import mongoose from 'mongoose';

// Online check-in / guest forms (POST /api/forms/submit). Text fields only.
const checkinFormSchema = new mongoose.Schema(
  {
    bookingId: { type: String, index: true },
    fields: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true, versionKey: false },
);

export const CheckinForm = mongoose.model('CheckinForm', checkinFormSchema);
