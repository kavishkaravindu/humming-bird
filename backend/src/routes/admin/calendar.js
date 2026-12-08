// Availability calendar: every physical room, its bookings and blocked dates,
// with clashes flagged. Blocks take a room out of availability.
import { Router } from 'express';
import { Booking, ACTIVE_STATUSES } from '../../models/Booking.js';
import { Block } from '../../models/ops.js';
import { RoomType } from '../../models/catalog.js';
import { HttpError, str } from '../../lib/validate.js';
import { parseDay } from '../../lib/booking-rules.js';
import { getCatalog, invalidateCatalog } from '../../lib/catalog-store.js';
import { availabilityFor, roomsNeeded, withBookingLock } from '../../lib/availability.js';
import { logActivity } from '../../lib/records.js';
import { requirePermission } from '../../lib/auth.js';
import { DAY, isObjectId, loadById, startOfDay } from './helpers.js';

export const calendarAdmin = Router();

const iso = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

calendarAdmin.get('/calendar', requirePermission('bookings.view'), async (req, res) => {
  const from = parseDay(req.query.from) || (() => { const d = startOfDay(); d.setHours(12); return d; })();
  const days = Math.max(7, Math.min(62, parseInt(req.query.days, 10) || 21));
  const to = new Date(from.getTime() + days * DAY);
  const catalog = await getCatalog();

  const [bookings, blocks] = await Promise.all([
    Booking.find({ status: { $in: [...ACTIVE_STATUSES, 'CHECKED_OUT'] }, checkIn: { $lt: to }, checkOut: { $gt: from } })
      .select('leadName checkIn checkOut nights status paymentStatus assignments travellerInfo')
      .lean(),
    Block.find({ from: { $lt: to }, to: { $gt: from } }).lean(),
  ]);

  // Clashes: two active stays (or a stay and a block) on the same room and night.
  const byUnit = {};
  for (const b of bookings) {
    if (!ACTIVE_STATUSES.includes(b.status)) continue;
    for (const a of b.assignments || []) if (a.unitId) (byUnit[a.unitId] ||= []).push({ id: b._id, from: b.checkIn, to: b.checkOut });
  }
  for (const k of blocks) (byUnit[k.unitId] ||= []).push({ id: String(k._id), from: k.from, to: k.to });
  const conflicts = new Set();
  for (const list of Object.values(byUnit)) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        if (list[i].from < list[j].to && list[i].to > list[j].from) {
          conflicts.add(list[i].id);
          conflicts.add(list[j].id);
        }
      }
    }
  }

  // Bookings whose room type has no physical room assigned yet.
  const unassigned = [];
  for (const b of bookings) {
    const assigned = (b.assignments || []).filter((a) => a.unitId).map((a) => a.roomType);
    for (const need of roomsNeeded(b.travellerInfo || [])) {
      const i = assigned.indexOf(need.roomType);
      if (i >= 0) assigned.splice(i, 1);
      else unassigned.push({ bookingId: b._id, roomType: need.roomType });
    }
  }

  res.json({
    from: iso(from),
    days,
    roomTypes: catalog.rooms.map((rt) => ({
      _id: rt._id,
      name: rt.name,
      active: rt.active,
      units: (rt.units || []).map((u) => ({ _id: u._id, name: u.name, status: u.status, notes: u.notes })),
    })),
    bookings: bookings.map((b) => ({
      _id: b._id,
      leadName: b.leadName,
      checkIn: iso(b.checkIn),
      checkOut: iso(b.checkOut),
      status: b.status,
      paymentStatus: b.paymentStatus,
      guests: b.travellerInfo?.length || 0,
      assignments: (b.assignments || []).map((a, index) => ({ index, roomType: a.roomType, unitId: a.unitId, unitName: a.unitName, guests: a.guests })),
      conflict: conflicts.has(b._id),
    })),
    unassigned,
    blocks: blocks.map((k) => ({ _id: k._id, unitId: k.unitId, roomTypeId: k.roomTypeId, from: iso(k.from), to: iso(k.to), reason: k.reason, createdBy: k.createdBy, conflict: conflicts.has(String(k._id)) })),
  });
});

/** Free rooms per type for given dates (the manual booking form uses it). */
calendarAdmin.get('/availability', requirePermission('bookings.view'), async (req, res) => {
  const checkIn = parseDay(req.query.checkIn);
  const checkOut = parseDay(req.query.checkOut);
  if (!checkIn || !checkOut || checkOut <= checkIn) throw new HttpError(400, 'Give checkIn and checkOut as YYYY-MM-DD.');
  res.json({ rooms: await availabilityFor(await getCatalog(), checkIn, checkOut) });
});

/** Block a room for some dates: { unitId, from, to, reason }. `to` is the first free day. */
calendarAdmin.post('/blocks', requirePermission('bookings.edit'), async (req, res) => {
  const { unitId } = req.body || {};
  const from = parseDay(req.body?.from);
  const to = parseDay(req.body?.to);
  const reason = str(req.body?.reason, 200) || 'Maintenance';
  if (!isObjectId(unitId)) throw new HttpError(400, 'Choose a room.');
  if (!from || !to) throw new HttpError(400, 'Choose the dates.');
  if (to <= from) throw new HttpError(400, 'The end date must be after the start date.');
  if ((to - from) / DAY > 366) throw new HttpError(400, 'Block at most a year at a time.');

  const block = await withBookingLock(async () => {
    const type = await RoomType.findOne({ 'units._id': unitId }).lean();
    const unit = type?.units.find((u) => String(u._id) === String(unitId));
    if (!unit) throw new HttpError(404, 'Room not found');
    const clash = await Booking.findOne({ status: { $in: ACTIVE_STATUSES }, 'assignments.unitId': unit._id, checkIn: { $lt: to }, checkOut: { $gt: from } }).select('_id leadName').lean();
    if (clash) throw new HttpError(409, `${unit.name} is booked by ${clash.leadName} (${clash._id}) on some of these dates. Move that booking to another room first.`);
    const overlap = await Block.findOne({ unitId: unit._id, from: { $lt: to }, to: { $gt: from } }).lean();
    if (overlap) throw new HttpError(409, `${unit.name} is already blocked on some of these dates (${overlap.reason}).`);
    const created = await Block.create({ roomTypeId: type._id, unitId: unit._id, from, to, reason, createdBy: req.admin.username });
    logActivity(req, 'block.create', { entity: 'block', entityId: created._id, summary: `Blocked ${type.name} / ${unit.name} ${iso(from)} to ${iso(to)}: ${reason}` });
    return created;
  });
  invalidateCatalog();
  res.status(201).json(block);
});

calendarAdmin.delete('/blocks/:id', requirePermission('bookings.edit'), async (req, res) => {
  const block = await loadById(Block, req.params.id, 'Block');
  await block.deleteOne();
  invalidateCatalog();
  logActivity(req, 'block.delete', { entity: 'block', entityId: block._id, summary: `Removed block ${iso(block.from)} to ${iso(block.to)} (${block.reason})` });
  res.json({ ok: true });
});
