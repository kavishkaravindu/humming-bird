// Shared by the admin routers.
import { Router } from 'express';
import { Booking } from '../../models/Booking.js';
import { HttpError, isBookingId, str } from '../../lib/validate.js';
import { clean, slugify } from '../../lib/fields.js';
import { invalidateCatalog } from '../../lib/catalog-store.js';
import { logActivity } from '../../lib/records.js';
import { requirePermission } from '../../lib/auth.js';
import mongoose from 'mongoose';

export const DAY = 86_400_000;

export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function pageParams(query, size = 25) {
  const pageSize = Math.max(5, Math.min(100, parseInt(query.pageSize, 10) || size));
  const page = Math.max(1, Math.min(10000, parseInt(query.page, 10) || 1));
  return { page, pageSize, skip: (page - 1) * pageSize };
}

export const startOfDay = (d = new Date()) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

/** "2027-01-10" (or anything Date can read) -> Date, or null. */
export function queryDate(value) {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(String(value));
  return Number.isNaN(d.getTime()) ? null : d;
}

export const isObjectId = (id) => mongoose.isValidObjectId(id) && String(new mongoose.Types.ObjectId(String(id))) === String(id);

export async function loadBooking(id) {
  if (!isBookingId(id)) throw new HttpError(404, 'Booking not found');
  const booking = await Booking.findById(id);
  if (!booking) throw new HttpError(404, 'Booking not found');
  return booking;
}

export async function loadById(model, id, what = 'Item') {
  if (!isObjectId(id)) throw new HttpError(404, `${what} not found`);
  const doc = await model.findById(id);
  if (!doc) throw new HttpError(404, `${what} not found`);
  return doc;
}

/** "2026-12" style keys in the property's time zone. */
export function periodKey(date, group, tz) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date(date))
      .map((p) => [p.type, p.value]),
  );
  if (group === 'year') return parts.year;
  if (group === 'month') return `${parts.year}-${parts.month}`;
  if (group === 'week') {
    // ISO week: the Monday that starts it.
    const d = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)));
    const dow = (d.getUTCDay() + 6) % 7;
    d.setUTCDate(d.getUTCDate() - dow);
    return d.toISOString().slice(0, 10);
  }
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** Every period key from `from` to `to` (so empty periods show as zero). */
export function periodKeys(from, to, group, tz) {
  const keys = [];
  const seen = new Set();
  const step = group === 'year' ? 28 : 1; // days; a key is added once
  for (let t = from.getTime(); t < to.getTime(); t += step * DAY) {
    const k = periodKey(new Date(t), group, tz);
    if (!seen.has(k)) {
      seen.add(k);
      keys.push(k);
    }
    if (keys.length > 1000) break;
  }
  return keys;
}

async function uniqueSlug(model, base, excludeId) {
  const root = slugify(base);
  for (let i = 0; i < 200; i++) {
    const slug = i ? `${root}-${i + 1}` : root;
    const clash = await model.exists({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) });
    if (!clash) return slug;
  }
  throw new HttpError(409, 'Could not create a unique link name.');
}

/**
 * Standard list / create / update / delete / reorder routes for a catalog
 * collection, with validation, permissions, the activity log, and clearing the
 * public catalog cache after every change.
 */
export function crudRouter({
  model,
  spec,
  permission,
  entity,
  label,
  nameOf = (d) => d.name || d.title || '',
  slugFrom,
  sort = { sortOrder: 1, createdAt: 1 },
  search = [],
  beforeSave,
  afterSave,
  beforeDelete,
}) {
  const r = Router();
  const guard = requirePermission(permission);

  r.get('/', async (req, res) => {
    const filter = {};
    const q = str(req.query.q, 80);
    if (q && search.length) filter.$or = search.map((f) => ({ [f]: new RegExp(escapeRegex(q), 'i') }));
    if (req.query.active === 'true') filter.active = true;
    if (req.query.active === 'false') filter.active = false;
    if (req.query.category) filter.category = str(req.query.category, 80);
    res.json({ items: await model.find(filter).sort(sort).lean() });
  });

  r.get('/:id', async (req, res) => {
    res.json(await loadById(model, req.params.id, label));
  });

  r.post('/', guard, async (req, res) => {
    // New items are visible unless the form says otherwise.
    const defaults = Object.fromEntries(['active', 'available'].filter((k) => spec[k]).map((k) => [k, true]));
    const data = clean(spec, { ...defaults, ...(req.body || {}) });
    if (data.sortOrder === undefined || data.sortOrder === 0) {
      const last = await model.findOne().sort({ sortOrder: -1 }).select('sortOrder').lean();
      data.sortOrder = (last?.sortOrder || 0) + 1;
    }
    if (slugFrom) data.slug = await uniqueSlug(model, data[slugFrom]);
    const doc = new model(data);
    if (beforeSave) await beforeSave(doc, null, req);
    await doc.save();
    if (afterSave) await afterSave(doc, null, req);
    invalidateCatalog();
    logActivity(req, `${entity}.create`, { entity, entityId: doc._id, summary: `Created ${label.toLowerCase()} "${nameOf(doc)}"` });
    res.status(201).json(doc);
  });

  r.patch('/:id', guard, async (req, res) => {
    const doc = await loadById(model, req.params.id, label);
    const before = doc.toObject();
    const data = clean(spec, req.body || {}, { partial: true });
    doc.set(data);
    if (slugFrom && data[slugFrom] !== undefined && data[slugFrom] !== before[slugFrom]) {
      doc.slug = await uniqueSlug(model, data[slugFrom], doc._id);
    }
    if (beforeSave) await beforeSave(doc, before, req);
    await doc.save();
    if (afterSave) await afterSave(doc, before, req);
    invalidateCatalog();
    const changed = Object.keys(data).filter((k) => JSON.stringify(data[k]) !== JSON.stringify(before[k]));
    if (changed.length) {
      logActivity(req, `${entity}.update`, { entity, entityId: doc._id, summary: `Updated ${label.toLowerCase()} "${nameOf(doc)}": ${changed.join(', ')}` });
    }
    res.json(doc);
  });

  r.delete('/:id', guard, async (req, res) => {
    const doc = await loadById(model, req.params.id, label);
    if (beforeDelete) await beforeDelete(doc, req);
    await doc.deleteOne();
    invalidateCatalog();
    logActivity(req, `${entity}.delete`, { entity, entityId: doc._id, summary: `Deleted ${label.toLowerCase()} "${nameOf(doc)}"` });
    res.json({ ok: true });
  });

  /** { ids: [...] } in the new order. */
  r.post('/reorder', guard, async (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter(isObjectId).slice(0, 1000) : [];
    if (!ids.length) throw new HttpError(400, 'Nothing to reorder.');
    await model.bulkWrite(ids.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { $set: { sortOrder: i + 1 } } } })));
    invalidateCatalog();
    logActivity(req, `${entity}.reorder`, { entity, summary: `Reordered ${ids.length} ${label.toLowerCase()} items` });
    res.json({ ok: true });
  });

  return r;
}

export { clean };
