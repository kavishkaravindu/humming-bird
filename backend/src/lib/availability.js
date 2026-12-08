// Room availability from real reservations and blocked dates.
//
// A room type's availability is enforced once it has physical rooms set up in
// Room Management. Until then it is "not tracked": bookings are accepted and
// the dashboard shows a warning.
//
// A room is taken for a night when an active booking (pending, confirmed or
// checked in) is assigned to it, or a block covers it. Rooms "under
// maintenance" are never offered. Two stays overlap when one starts before the
// other ends (check-out day is free for the next guest).
import { Booking, ACTIVE_STATUSES } from '../models/Booking.js';
import { Block } from '../models/ops.js';
import { findRoom } from '../catalog.js';
import { HttpError } from './validate.js';

const overlaps = (checkIn, checkOut) => ({ checkIn: { $lt: checkOut }, checkOut: { $gt: checkIn } });

/** The physical rooms a booking needs: one per (room type, room number) group. */
export function roomsNeeded(travellers) {
  const groups = new Map();
  travellers.forEach((t, i) => {
    const key = `${t.room}#${t.roomNo ?? i}`;
    if (!groups.has(key)) groups.set(key, { roomType: t.room, guests: 0 });
    groups.get(key).guests += 1;
  });
  return [...groups.values()];
}

/** For each room type: its usable rooms, and which are busy between the dates. */
async function occupancy(catalog, checkIn, checkOut, { excludeBookingId } = {}) {
  const [bookings, blocks] = await Promise.all([
    Booking.find({ status: { $in: ACTIVE_STATUSES }, ...overlaps(checkIn, checkOut), ...(excludeBookingId ? { _id: { $ne: excludeBookingId } } : {}) })
      .select('assignments travellerInfo')
      .lean(),
    Block.find({ from: { $lt: checkOut }, to: { $gt: checkIn } }).select('unitId').lean(),
  ]);
  const busy = new Set(blocks.map((b) => String(b.unitId)));
  // Bookings made before a type had rooms set up have no assignment: they
  // still use a room of that type, so they are counted against it.
  const unassigned = {};
  for (const b of bookings) {
    for (const a of b.assignments || []) if (a.unitId) busy.add(String(a.unitId));
    const assignedTypes = (b.assignments || []).filter((a) => a.unitId).map((a) => a.roomType);
    for (const need of roomsNeeded(b.travellerInfo || [])) {
      const i = assignedTypes.indexOf(need.roomType);
      if (i >= 0) assignedTypes.splice(i, 1);
      else unassigned[need.roomType] = (unassigned[need.roomType] || 0) + 1;
    }
  }

  const today = new Date();
  const includesToday = checkIn <= today && today < checkOut;
  return catalog.rooms.map((rt) => {
    const usable = (rt.units || []).filter((u) => u.status !== 'maintenance' && !(u.status === 'occupied' && includesToday));
    const free = usable.filter((u) => !busy.has(String(u._id)));
    const enforced = (rt.units || []).length > 0;
    return {
      roomType: rt,
      enforced,
      total: (rt.units || []).length,
      free,
      available: enforced ? Math.max(0, free.length - (unassigned[rt.name] || 0)) : null,
    };
  });
}

/** Public: how many rooms of each type are free for the dates. */
export async function availabilityFor(catalog, checkIn, checkOut) {
  const occ = await occupancy(catalog, checkIn, checkOut);
  return occ.map((o) => ({ title: o.roomType.name, total: o.total, available: o.available, enforced: o.enforced }));
}

/**
 * Check a booking's rooms are free and choose physical rooms for it.
 * `keep` are the booking's current assignments (kept when still free).
 * Throws 409 when a room type is full.
 */
export async function assignRooms(catalog, checkIn, checkOut, travellers, { excludeBookingId, keep = [] } = {}) {
  const occ = await occupancy(catalog, checkIn, checkOut, { excludeBookingId });
  const byType = new Map(occ.map((o) => [o.roomType.name, o]));
  const assignments = [];
  const short = [];

  const needs = roomsNeeded(travellers);
  const counts = {};
  for (const n of needs) counts[n.roomType] = (counts[n.roomType] || 0) + 1;
  for (const [type, count] of Object.entries(counts)) {
    const o = byType.get(type);
    if (o?.enforced && count > o.available) short.push(`${type}: ${o.available} of ${count} needed`);
  }
  if (short.length) {
    throw new HttpError(409, `Not enough rooms free for these dates (${short.join('; ')}). Please choose other dates or rooms.`);
  }

  const used = new Set();
  for (const need of needs) {
    const o = byType.get(need.roomType);
    const rt = o?.roomType || findRoom(catalog, need.roomType);
    let unit = null;
    if (o?.enforced) {
      const kept = keep.find((k) => k.roomType === need.roomType && k.unitId && !used.has(String(k.unitId)) && o.free.some((u) => String(u._id) === String(k.unitId)));
      unit = kept ? o.free.find((u) => String(u._id) === String(kept.unitId)) : o.free.find((u) => !used.has(String(u._id)));
      if (unit) used.add(String(unit._id));
    }
    assignments.push({
      roomTypeId: rt?._id,
      roomType: need.roomType,
      unitId: unit?._id,
      unitName: unit?.name,
      guests: need.guests,
    });
  }
  return assignments;
}

/** One booking change at a time, so two requests cannot take the same last room. */
let chain = Promise.resolve();
export function withBookingLock(fn) {
  const run = chain.then(fn, fn);
  chain = run.catch(() => {});
  return run;
}
