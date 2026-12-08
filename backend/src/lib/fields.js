// Declarative validation for admin forms. Each collection declares its fields
// once; `clean(spec, body)` returns only known fields, each checked and
// converted, or throws a 400 that names the field. Unknown keys are dropped.
import { HttpError } from './validate.js';

const text = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');

const CHECKS = {
  string(v, f) {
    const s = text(v).slice(0, f.max ?? 200);
    if (f.pattern && s && !f.pattern.test(s)) throw new Error(f.patternMessage || 'has an invalid format');
    return s;
  },
  text(v, f) {
    return typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim().slice(0, f.max ?? 10000) : '';
  },
  number(v, f) {
    if (v === '' || v === null || v === undefined) return f.nullable ? null : f.default ?? 0;
    const n = Number(v);
    if (!Number.isFinite(n)) throw new Error('must be a number');
    if (f.min !== undefined && n < f.min) throw new Error(`must be at least ${f.min}`);
    if (f.max !== undefined && n > f.max) throw new Error(`must be at most ${f.max}`);
    return f.integer ? Math.round(n) : Math.round(n * 100) / 100;
  },
  boolean(v) {
    return v === true || v === 'true' || v === 1 || v === '1' || v === 'on';
  },
  enum(v, f) {
    const s = text(v);
    if (!f.values.includes(s)) throw new Error(`must be one of: ${f.values.join(', ')}`);
    return s;
  },
  date(v, f) {
    if (v === '' || v === null || v === undefined) return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v));
    const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12) : new Date(v);
    if (Number.isNaN(d.getTime())) throw new Error('must be a date');
    return d;
  },
  strings(v, f) {
    const list = Array.isArray(v) ? v : typeof v === 'string' ? v.split('\n') : [];
    return list.map((s) => text(s).slice(0, f.max ?? 300)).filter(Boolean).slice(0, f.maxItems ?? 50);
  },
  /** [{ url, alt }] — URLs must be uploads on this server or site-relative paths. */
  images(v, f) {
    const list = Array.isArray(v) ? v : [];
    return list.slice(0, f.maxItems ?? 30).map((img) => {
      const url = text(img?.url).slice(0, 500);
      if (!isSafeUrl(url)) throw new Error('contains an image that was not uploaded here');
      return { url, alt: text(img?.alt).slice(0, 200) };
    }).filter((img) => img.url);
  },
  /** One { url, alt } or null. */
  image(v) {
    const url = text(v?.url).slice(0, 500);
    if (!url) return null;
    if (!isSafeUrl(url)) throw new Error('is not an image uploaded here');
    return { url, alt: text(v?.alt).slice(0, 200) };
  },
  /** A link on the website: http(s), a site path ("/rooms") or an anchor ("#rooms"). */
  link(v) {
    const s = text(v).slice(0, 500);
    if (s && !/^(https?:\/\/[^\s<>"]+|\/[^\s<>"]*|#[\w-]*|mailto:[^\s<>"]+|tel:[+\d\s()-]+)$/i.test(s)) {
      throw new Error('must be a web address, a page path like /rooms, or #section');
    }
    return s;
  },
  /** [{ url, name }] for downloadable files (PDF brochures etc.). */
  files(v, f) {
    const list = Array.isArray(v) ? v : [];
    return list.slice(0, f.maxItems ?? 10).map((file) => {
      const url = text(file?.url).slice(0, 500);
      if (!isSafeUrl(url)) throw new Error('contains a file that was not uploaded here');
      return { url, name: text(file?.name).slice(0, 150) || 'Download' };
    }).filter((file) => file.url);
  },
  /** A nested object with its own spec. */
  object(v, f) {
    return clean(f.fields, v && typeof v === 'object' ? v : {}, { partial: false, prefix: f.label });
  },
  /** A list of nested objects. */
  list(v, f) {
    const list = Array.isArray(v) ? v.slice(0, f.maxItems ?? 50) : [];
    return list.map((item) => clean(f.fields, item && typeof item === 'object' ? item : {}, { partial: false, prefix: f.label }));
  },
  url(v) {
    const s = text(v).slice(0, 500);
    if (s && !/^https?:\/\/[^\s<>"]+$/i.test(s)) throw new Error('must start with http:// or https://');
    return s;
  },
  email(v) {
    const s = text(v).toLowerCase().slice(0, 200);
    if (s && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) throw new Error('must be a valid email address');
    return s;
  },
};

/** Uploaded files (/uploads/...), site paths (/assets/...) or https URLs. Never javascript: or data:. */
export function isSafeUrl(url) {
  if (!url) return true;
  return /^\/(uploads|assets)\/[^\s<>"]+$/.test(url) || /^https?:\/\/[^\s<>"]+$/i.test(url);
}

/**
 * @param spec   { field: { type, required, label, ... } }
 * @param body   the request body
 * @param partial  true for PATCH: only the fields present are checked
 */
export function clean(spec, body = {}, { partial = false, prefix } = {}) {
  const out = {};
  for (const [key, f] of Object.entries(spec)) {
    const present = Object.prototype.hasOwnProperty.call(body, key);
    if (partial && !present) continue;
    const label = `${prefix ? `${prefix}: ` : ''}${f.label || key}`;
    let value;
    try {
      value = CHECKS[f.type](body[key], f);
    } catch (err) {
      throw new HttpError(400, `${label} ${err.message}.`);
    }
    if (f.required && (value === '' || value === null || (Array.isArray(value) && value.length === 0))) {
      throw new HttpError(400, `${label} is required.`);
    }
    out[key] = value;
  }
  return out;
}

/** "Surf Weekend" -> "surf-weekend" */
export const slugify = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'item';
