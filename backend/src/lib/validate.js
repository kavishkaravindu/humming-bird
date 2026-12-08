// Input cleaning. Everything a browser sends is treated as untrusted.

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.expose = true; // written for the user: safe to show even for 5xx
  }
}

const KEY = /^[A-Za-z][A-Za-z0-9_]{0,40}$/;

/** A trimmed string of at most `max` characters ('' for anything else). */
export const str = (value, max = 200) =>
  typeof value === 'string' || typeof value === 'number' ? String(value).trim().slice(0, max) : '';

/**
 * A flat record of plain values. Keys must look like identifiers, so nothing
 * like `$where` or `a.b` can reach MongoDB; nested objects are dropped.
 */
export function plainRecord(input, { maxKeys = 40, maxLength = 500 } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const out = {};
  for (const [key, value] of Object.entries(input).slice(0, maxKeys)) {
    if (!KEY.test(key)) continue;
    if (typeof value === 'string') out[key] = value.trim().slice(0, maxLength);
    else if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
    else if (typeof value === 'boolean') out[key] = value;
  }
  return out;
}

export const stringList = (value, maxItems = 20, max = 120) =>
  Array.isArray(value) ? value.slice(0, maxItems).map((v) => str(v, max)).filter(Boolean) : [];

export const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);

/** Booking references are made by newBookingId(): "HB" + 12 characters. */
export const isBookingId = (value) => typeof value === 'string' && /^HB[A-Z0-9]{6,20}$/.test(value);
