// Validation and pricing shared by the guest booking route and the admin
// editor, so a booking is checked and priced the same way however it changes.
import {
  findRoom,
  findPackage,
  nightsBetween,
  parseDateRange,
  priceAddons,
  priceTravellers,
  toCents,
  PICKUP_TITLE,
  DROPOFF_TITLE,
} from '../catalog.js';
import { HttpError, isEmail, plainRecord, str } from './validate.js';

export const MAX_GUESTS = 40;
const DAY = 86_400_000;

/** "Jan 10, 2027 - Jan 14, 2027", the format the booking engine writes. */
export function formatDateRange(checkIn, checkOut) {
  const opt = { year: 'numeric', month: 'short', day: 'numeric' };
  return `${checkIn.toLocaleDateString('en-US', opt)} - ${checkOut.toLocaleDateString('en-US', opt)}`;
}

/** "2027-01-10" -> a Date at local noon (so it never slips a day). */
export function parseDay(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
  return Number.isNaN(d.getTime()) || d.getDate() !== Number(m[3]) ? null : d;
}

/** Dates: check-out after check-in, within limits. Guests cannot book in the past; staff can. */
export function checkStay(dateRange, { allowPast = false, maxNights = 90 } = {}) {
  const range = parseDateRange(dateRange);
  if (!range) throw new HttpError(400, 'Please choose the check-in and check-out dates.');
  const nights = nightsBetween(range.checkIn, range.checkOut);
  if (nights < 1) throw new HttpError(400, 'Check-out must be after check-in.');
  if (nights > maxNights) throw new HttpError(400, `Stays are limited to ${maxNights} nights. Please contact us.`);
  const now = Date.now();
  if (!allowPast && range.checkIn.getTime() < now - 2 * DAY) throw new HttpError(400, 'Check-in date is in the past.');
  if (range.checkIn.getTime() > now + 730 * DAY) throw new HttpError(400, 'Check-in date is too far ahead.');
  return { ...range, nights, dateRange: formatDateRange(range.checkIn, range.checkOut) };
}

/**
 * Guests: names, package and room for each; lead contact; room capacity;
 * package rules. Guests may only choose active rooms and packages inside the
 * package's dates and capacity; staff (`admin`) may keep anything that exists.
 */
export function checkTravellers(catalog, list, { admin = false, checkIn = null } = {}) {
  if (!Array.isArray(list) || list.length === 0) throw new HttpError(400, 'Please add the guest details.');
  if (list.length > MAX_GUESTS) throw new HttpError(400, 'Too many guests for one booking.');
  const travellers = list.map((t) => plainRecord(t));

  travellers.forEach((t, i) => {
    if (!t.firstName || !t.lastName || !t.package || !t.room) {
      throw new HttpError(400, `Guest ${i + 1} is missing a name, package or room.`);
    }
  });
  const lead = travellers[0];
  if (!isEmail(String(lead.email || ''))) throw new HttpError(400, 'Please enter a valid email address.');
  if (!/^\d{5,15}$/.test(String(lead.phone || '').replace(/[\s().-]/g, ''))) {
    throw new HttpError(400, 'Please enter a valid phone number.');
  }
  delete lead.confirmedEmail; // only a typing check in the form

  const perRoom = {};
  const perPackage = {};
  travellers.forEach((t, i) => {
    const room = findRoom(catalog, t.room);
    const pkg = findPackage(catalog, t.package);
    if (!room) throw new HttpError(400, `"${t.room}" is not a room we offer. Please choose again.`);
    if (!pkg) throw new HttpError(400, `"${t.package}" is not a package we offer. Please choose again.`);
    if (!admin && !room.active) throw new HttpError(400, `${room.name} is not available for booking at the moment.`);
    if (!admin && !pkg.active) throw new HttpError(400, `${pkg.name} is not available for booking at the moment.`);

    const key = `${t.room}#${t.roomNo ?? i}`;
    perRoom[key] = (perRoom[key] || 0) + 1;
    if (perRoom[key] > room.maxGuests) {
      throw new HttpError(400, `${room.name} sleeps ${room.maxGuests}; too many guests were placed in one room.`);
    }
    perPackage[pkg.name] = (perPackage[pkg.name] || 0) + 1;
    if (!admin && pkg.capacity > 0 && perPackage[pkg.name] > pkg.capacity) {
      throw new HttpError(400, `${pkg.name} takes at most ${pkg.capacity} guests per booking.`);
    }
    if (!admin && checkIn) {
      if (pkg.availableFrom && checkIn < new Date(pkg.availableFrom)) {
        throw new HttpError(400, `${pkg.name} is available from ${new Date(pkg.availableFrom).toDateString()}.`);
      }
      if (pkg.availableTo && checkIn > new Date(pkg.availableTo)) {
        throw new HttpError(400, `${pkg.name} is available until ${new Date(pkg.availableTo).toDateString()}.`);
      }
    }
  });
  return travellers;
}

/** Price the stay and extras. Throws on any room, package or extra the catalog does not have. */
export function priceStay(catalog, travellers, nights, addons) {
  const stay = priceTravellers(catalog, travellers, nights);
  const extras = priceAddons(catalog, Array.isArray(addons) ? addons.slice(0, 10) : [], travellers);
  const unknown = [...stay.unknown, ...extras.unknown];
  if (unknown.length) throw new HttpError(400, `We could not price ${unknown.join(', ')}. Please choose again.`);
  return { total: toCents(stay.total + extras.total), addons: extras.lines };
}

/**
 * A staff discount (negative) or surcharge (positive) on top of the priced total.
 * The guest pages show `totalPrice` as the subtotal and `finalPrice` as the total,
 * with a "Discount (x%)" line when `discount` is set, so a discount is stored that way.
 */
export function applyAdjustment(total, adjustment) {
  const amount = toCents(Number(adjustment?.amount) || 0);
  const reason = str(adjustment?.reason, 200);
  if (amount < -total) throw new HttpError(400, 'The discount is larger than the booking total.');
  if (amount > 100000) throw new HttpError(400, 'The surcharge is too large.');
  const finalPrice = toCents(total + amount);
  if (amount < 0) {
    return { totalPrice: total, finalPrice, discount: Math.round((-amount / total) * 1000) / 10, adjustment: { amount, reason } };
  }
  return { totalPrice: finalPrice, finalPrice, discount: 0, adjustment: { amount, reason } };
}

/** "2 x Family Room", "3 x Learn to Surf Package", as the booking engine writes them. */
export function summarise(travellers) {
  const rooms = {};
  const packages = {};
  travellers.forEach((t, i) => {
    (rooms[t.room] ||= new Set()).add(t.roomNo ?? `i${i}`);
    packages[t.package] = (packages[t.package] || 0) + 1;
  });
  return {
    selectedRooms: Object.entries(rooms).map(([title, set]) => `${set.size} x ${title}`),
    selectedPackages: Object.entries(packages).map(([name, n]) => `${n} x ${name}`),
  };
}

export const transfersFrom = ({ pickup, dropoff } = {}) => [
  ...(pickup ? [{ title: PICKUP_TITLE }] : []),
  ...(dropoff ? [{ title: DROPOFF_TITLE }] : []),
];
