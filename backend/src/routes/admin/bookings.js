// Bookings: list, filters, export, manual bookings, status workflow, edits,
// emails to the guest, room assignment and invoices.
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { Booking, BOOKING_STATUSES, ACTIVE_STATUSES, PAYMENT_STATUSES, BOOKING_SOURCES } from '../../models/Booking.js';
import { CheckinForm } from '../../models/CheckinForm.js';
import { Payment, Customer, Block } from '../../models/ops.js';
import { RoomType } from '../../models/catalog.js';
import { HttpError, str } from '../../lib/validate.js';
import { CURRENCY, depositFor, packagePrice } from '../../catalog.js';
import { getCatalog } from '../../lib/catalog-store.js';
import { assignRooms, withBookingLock } from '../../lib/availability.js';
import { applyAdjustment, checkStay, checkTravellers, formatDateRange, parseDay, priceStay, summarise, transfersFrom } from '../../lib/booking-rules.js';
import { refreshPaymentStatus, upsertCustomer, logActivity } from '../../lib/records.js';
import { requirePermission } from '../../lib/auth.js';
import { emailEnabled, sendGuestMessage } from '../../lib/mailer.js';
import { writeInvoice, sendReport } from '../../lib/documents.js';
import { DAY, escapeRegex, isObjectId, loadBooking, pageParams, queryDate, startOfDay } from './helpers.js';

export const bookingsAdmin = Router();
const canView = requirePermission('bookings.view');
const canEdit = requirePermission('bookings.edit');

const usd = (n) => `$${Number(n || 0).toFixed(2).replace(/\.00$/, '')}`;
const STATUS_LABEL = { PENDING: 'Pending', CONFIRMED: 'Confirmed', CHECKED_IN: 'Checked in', CHECKED_OUT: 'Checked out', CANCELLED: 'Cancelled', REJECTED: 'Rejected' };

/** Which status changes make sense from each status. */
export const TRANSITIONS = {
  PENDING: ['CONFIRMED', 'REJECTED', 'CANCELLED'],
  CONFIRMED: ['CHECKED_IN', 'CANCELLED', 'PENDING'],
  CHECKED_IN: ['CHECKED_OUT', 'CONFIRMED'],
  CHECKED_OUT: ['CHECKED_IN'],
  CANCELLED: ['PENDING', 'CONFIRMED'],
  REJECTED: ['PENDING'],
};

/* ------------------------------------------------------------------ list */

function bookingFilter(query) {
  const filter = {};
  const status = str(query.status, 30);
  if (status === 'ACTIVE') filter.status = { $in: ACTIVE_STATUSES };
  else if (BOOKING_STATUSES.includes(status)) filter.status = status;
  const pay = str(query.paymentStatus, 30);
  if (pay === 'OUTSTANDING') filter.paymentStatus = { $in: ['UNPAID', 'PARTIALLY_PAID', 'DEPOSIT_PAID'] };
  else if (PAYMENT_STATUSES.includes(pay)) filter.paymentStatus = pay;
  const source = str(query.source, 30);
  if (BOOKING_SOURCES.includes(source)) filter.source = source;
  const pkg = str(query.package, 150);
  if (pkg) filter['travellerInfo.package'] = pkg;
  const room = str(query.room, 150);
  if (room) filter['travellerInfo.room'] = room;
  const q = str(query.q, 80);
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ _id: rx }, { leadName: rx }, { leadEmail: rx }, { 'travellerInfo.0.phone': rx }];
  }
  // Date filter on check-in (default), check-out, or booking date.
  const field = { checkin: 'checkIn', checkout: 'checkOut', created: 'createdAt', stay: 'stay' }[query.dateField] || 'checkIn';
  const from = queryDate(query.from);
  const to = queryDate(query.to);
  if (from || to) {
    const end = to ? new Date(to.getTime() + DAY) : null;
    if (field === 'stay') {
      // Any booking in the house during the range.
      if (end) filter.checkIn = { $lt: end };
      if (from) filter.checkOut = { $gt: from };
    } else {
      filter[field] = {};
      if (from) filter[field].$gte = from;
      if (end) filter[field].$lt = end;
    }
  }
  return filter;
}

const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  checkin: { checkIn: 1 },
  checkin_desc: { checkIn: -1 },
  value: { finalPrice: -1 },
  name: { leadName: 1 },
};

const listRow = (b) => {
  const lead = b.travellerInfo?.[0] || {};
  return {
    _id: b._id,
    leadName: b.leadName,
    leadEmail: b.leadEmail,
    phone: `${lead.countryCode || ''} ${lead.phone || ''}`.trim(),
    country: lead.country || '',
    checkIn: b.checkIn,
    checkOut: b.checkOut,
    nights: b.nights,
    guests: b.travellerInfo?.length || 0,
    packages: b.selectedPackages,
    rooms: b.selectedRooms,
    units: (b.assignments || []).map((a) => a.unitName).filter(Boolean),
    status: b.status,
    paymentStatus: b.paymentStatus,
    amountPaid: b.amountPaid || 0,
    finalPrice: b.finalPrice,
    source: b.source,
    createdAt: b.createdAt,
    priceMismatch: b.priceMismatch,
  };
};

bookingsAdmin.get('/bookings', canView, async (req, res) => {
  const filter = bookingFilter(req.query);
  const sort = SORTS[req.query.sort] || SORTS.newest;
  const { page, pageSize, skip } = pageParams(req.query);
  const [items, total, sums] = await Promise.all([
    Booking.find(filter).sort(sort).skip(skip).limit(pageSize).select('-messages -history -payment.billing').lean(),
    Booking.countDocuments(filter),
    Booking.aggregate([{ $match: filter }, { $group: { _id: null, value: { $sum: '$finalPrice' }, paid: { $sum: '$amountPaid' } } }]),
  ]);
  res.json({ page, pageSize, total, totals: { value: sums[0]?.value || 0, paid: sums[0]?.paid || 0 }, items: items.map(listRow) });
});

/** Export of the filtered list (csv, xlsx or pdf). `bookings.csv` is kept for older links. */
async function exportBookings(req, res, format) {
  const { settings } = await getCatalog();
  const rows = await Booking.find(bookingFilter(req.query)).sort({ checkIn: 1 }).limit(10000).lean();
  await sendReport(
    res,
    format,
    {
      title: 'Bookings',
      subtitle: `Exported ${new Date().toLocaleString('en-GB', { timeZone: settings.timezone })} · ${rows.length} booking(s)`,
      columns: [
        { key: 'id', label: 'Booking ID' },
        { key: 'status', label: 'Status' },
        { key: 'payment', label: 'Payment' },
        { key: 'name', label: 'Customer' },
        { key: 'email', label: 'Email' },
        { key: 'phone', label: 'Phone' },
        { key: 'country', label: 'Country' },
        { key: 'checkIn', label: 'Check-in', type: 'date' },
        { key: 'checkOut', label: 'Check-out', type: 'date' },
        { key: 'nights', label: 'Nights', type: 'number' },
        { key: 'guests', label: 'Guests', type: 'number' },
        { key: 'rooms', label: 'Rooms' },
        { key: 'packages', label: 'Packages' },
        { key: 'extras', label: 'Extras' },
        { key: 'total', label: 'Total', type: 'money' },
        { key: 'paid', label: 'Paid', type: 'money' },
        { key: 'balance', label: 'Balance', type: 'money' },
        { key: 'source', label: 'Source' },
        { key: 'created', label: 'Booked on', type: 'date' },
        { key: 'notes', label: 'Notes' },
      ],
      rows: rows.map((b) => {
        const lead = b.travellerInfo?.[0] || {};
        return {
          id: b._id,
          status: STATUS_LABEL[b.status] || b.status,
          payment: b.paymentStatus,
          name: b.leadName,
          email: b.leadEmail,
          phone: `${lead.countryCode || ''} ${lead.phone || ''}`.trim(),
          country: lead.country,
          checkIn: b.checkIn,
          checkOut: b.checkOut,
          nights: b.nights,
          guests: b.travellerInfo?.length || 0,
          rooms: [...(b.selectedRooms || []), ...(b.assignments || []).map((a) => a.unitName).filter(Boolean)].join('; '),
          packages: (b.selectedPackages || []).join('; '),
          extras: (b.addons || []).map((a) => a.title).join('; '),
          total: b.finalPrice,
          paid: b.amountPaid || 0,
          balance: Math.max(0, (b.finalPrice || 0) - (b.amountPaid || 0)),
          source: b.source,
          created: b.createdAt,
          notes: b.notes,
        };
      }),
    },
    { filename: `hummingbird-bookings-${new Date().toISOString().slice(0, 10)}`, tz: settings.timezone },
  );
}
bookingsAdmin.get('/bookings.csv', canView, (req, res) => exportBookings(req, res, 'csv'));
bookingsAdmin.get('/bookings/export/:format', canView, (req, res) => {
  const format = req.params.format;
  if (!['csv', 'xlsx', 'pdf'].includes(format)) throw new HttpError(400, 'Choose csv, xlsx or pdf.');
  return exportBookings(req, res, format);
});

/* -------------------------------------------------------- editor catalog */

bookingsAdmin.get('/catalog', async (_req, res) => {
  const { rooms, packages, settings } = await getCatalog();
  res.json({
    rooms: rooms.map((r) => ({ _id: r._id, title: r.name, people: r.maxGuests, pricePerNight: r.pricePerNight, active: r.active, units: (r.units || []).map((u) => ({ _id: u._id, name: u.name, status: u.status })) })),
    packages: packages.map((p) => ({ _id: p._id, name: p.name, title: p.title, nights: p.nights, pricePerGuest: packagePrice(p), regularPrice: p.pricePerGuest, includesAirportTransfer: p.includesAirportTransfer, isRoomOnly: p.isRoomOnly, active: p.active })),
    transfers: { 'Airport Pick-up': settings.transferPrices.pickup, 'Airport Drop-off': settings.transferPrices.dropoff },
    depositRate: settings.depositRate,
    currency: CURRENCY,
    emailEnabled,
    bookingEngineUrl: settings.bookingEngineUrl,
    statuses: BOOKING_STATUSES,
    paymentStatuses: PAYMENT_STATUSES,
    sources: BOOKING_SOURCES,
    transitions: TRANSITIONS,
  });
});

/* ---------------------------------------------------------------- detail */

async function detail(booking) {
  const { settings } = await getCatalog();
  const [forms, payments, customer] = await Promise.all([
    CheckinForm.find({ bookingId: booking._id }).sort({ createdAt: -1 }).lean(),
    Payment.find({ bookingId: booking._id }).sort({ receivedAt: 1 }).lean(),
    booking.leadEmail ? Customer.findOne({ email: booking.leadEmail }).select('_id notes').lean() : null,
  ]);
  const obj = booking.toObject ? booking.toObject() : booking;
  return {
    ...obj,
    depositAmount: depositFor(obj.finalPrice, settings.depositRate),
    depositRate: settings.depositRate,
    balance: Math.max(0, Math.round(((obj.finalPrice || 0) - (obj.amountPaid || 0)) * 100) / 100),
    checkinForms: forms,
    payments,
    customerId: customer?._id || null,
    transitions: TRANSITIONS[obj.status] || [],
  };
}

bookingsAdmin.get('/bookings/:id', canView, async (req, res) => {
  res.json(await detail(await loadBooking(req.params.id)));
});

/* ---------------------------------------------------- status and notes */

/** Change status, with availability re-checked when a booking becomes active again. */
async function changeStatus(req, booking, to, reason = '') {
  if (!BOOKING_STATUSES.includes(to)) throw new HttpError(400, 'Unknown status.');
  if (to === booking.status) return false;
  if (!(TRANSITIONS[booking.status] || []).includes(to)) {
    throw new HttpError(409, `A ${STATUS_LABEL[booking.status].toLowerCase()} booking cannot be marked ${STATUS_LABEL[to].toLowerCase()}.`);
  }
  const reactivating = !ACTIVE_STATUSES.includes(booking.status) && ACTIVE_STATUSES.includes(to);
  if (reactivating) {
    const catalog = await getCatalog();
    booking.assignments = await assignRooms(catalog, booking.checkIn, booking.checkOut, booking.travellerInfo, { excludeBookingId: booking._id, keep: booking.assignments });
  }
  if (to === 'CHECKED_IN') booking.checkedInAt = new Date();
  if (to === 'CHECKED_OUT') booking.checkedOutAt = new Date();
  booking.history.push({ by: req.admin.username, type: 'status', from: booking.status, to, summary: reason || undefined });
  const from = booking.status;
  booking.status = to;
  if (['CANCELLED', 'REJECTED'].includes(to)) booking.statusReason = reason;
  logActivity(req, 'booking.status', { entity: 'booking', entityId: booking._id, summary: `${booking._id} ${STATUS_LABEL[from]} → ${STATUS_LABEL[to]}${reason ? ` (${reason})` : ''}` });
  return true;
}

bookingsAdmin.patch('/bookings/:id', canEdit, async (req, res) => {
  const { status, notes, reason, source } = req.body || {};
  const saved = await withBookingLock(async () => {
    const booking = await loadBooking(req.params.id);
    if (status !== undefined) await changeStatus(req, booking, str(status, 30), str(reason, 300));
    if (notes !== undefined) {
      const next = typeof notes === 'string' ? notes.slice(0, 5000) : '';
      if (next !== booking.notes) logActivity(req, 'booking.notes', { entity: 'booking', entityId: booking._id, summary: `Updated internal notes on ${booking._id}` });
      booking.notes = next;
    }
    if (source !== undefined) {
      if (!BOOKING_SOURCES.includes(source)) throw new HttpError(400, 'Unknown booking source.');
      booking.source = source;
    }
    await booking.save();
    return booking;
  });
  res.json(await detail(saved));
});

/* ------------------------------------------------- new and edited bookings */

const sameList = (a, b) => JSON.stringify([...(a || [])].sort()) === JSON.stringify([...(b || [])].sort());

/**
 * Work out a booking from the dashboard's form, checked and priced with the
 * same rules as a guest booking (staff may use past dates, stays up to a year,
 * and inactive rooms or packages). Saves nothing.
 */
function buildEdit(catalog, booking, body = {}) {
  const checkIn = parseDay(body.checkIn);
  const checkOut = parseDay(body.checkOut);
  if (!checkIn || !checkOut) throw new HttpError(400, 'Please enter both dates.');
  const stay = checkStay(formatDateRange(checkIn, checkOut), { allowPast: true, maxNights: 365 });

  const rows = Array.isArray(body.travellers) ? body.travellers : [];
  const old = booking?.travellerInfo || [];
  const contact = body.contact || {};
  const merged = rows.map((row, i) => {
    const roomNo = Number.parseInt(row?.roomNo, 10);
    const t = {
      ...(old[i] || {}), // keeps flight details and anything else the guest sent
      firstName: str(row?.firstName, 80),
      lastName: str(row?.lastName, 80),
      package: str(row?.package, 120),
      room: str(row?.room, 120),
      roomNo: Number.isInteger(roomNo) && roomNo >= 0 && roomNo < 40 ? roomNo : i,
    };
    if (i === 0) {
      t.email = str(contact.email, 200);
      t.phone = str(contact.phone, 40);
      t.countryCode = str(contact.countryCode, 10);
      t.country = str(contact.country, 80);
    }
    return t;
  });
  const travellers = checkTravellers(catalog, merged, { admin: true });
  const { total, addons } = priceStay(catalog, travellers, stay.nights, transfersFrom(body.transfers));
  const price = applyAdjustment(total, body.adjustment);
  const { selectedRooms, selectedPackages } = summarise(travellers);
  const lead = travellers[0];

  const fields = {
    dateRange: stay.dateRange,
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    nights: stay.nights,
    travellerInfo: travellers,
    addons,
    selectedRooms,
    selectedPackages,
    leadEmail: String(lead.email).toLowerCase(),
    leadName: `${lead.firstName} ${lead.lastName}`,
    totalPrice: price.totalPrice,
    finalPrice: price.finalPrice,
    discount: price.discount,
    adjustment: price.adjustment,
  };

  const changes = [];
  if (booking) {
    if (fields.dateRange !== booking.dateRange) changes.push(`Dates: ${booking.dateRange} → ${fields.dateRange}`);
    if (travellers.length !== old.length) changes.push(`Guests: ${old.length} → ${travellers.length}`);
    if (!sameList(fields.selectedPackages, booking.selectedPackages)) changes.push(`Packages: ${fields.selectedPackages.join(', ')}`);
    if (!sameList(fields.selectedRooms, booking.selectedRooms)) changes.push(`Rooms: ${fields.selectedRooms.join(', ')}`);
    const titles = (list) => (list || []).map((a) => a.title);
    if (!sameList(titles(addons), titles(booking.addons))) changes.push(`Transfers: ${titles(addons).join(', ') || 'none'}`);
    const names = (list) => list.map((t) => `${t.firstName} ${t.lastName}`.toLowerCase());
    if (travellers.length === old.length && !sameList(names(travellers), names(old))) changes.push('Guest names updated');
    const oldLead = old[0] || {};
    if (['email', 'phone', 'countryCode', 'country'].some((k) => String(lead[k] || '') !== String(oldLead[k] || ''))) changes.push('Lead guest contact updated');
    const oldAdj = booking.adjustment?.amount || 0;
    if (price.adjustment.amount !== oldAdj || (price.adjustment.amount && price.adjustment.reason !== (booking.adjustment?.reason || ''))) {
      changes.push(
        price.adjustment.amount
          ? `${price.adjustment.amount < 0 ? 'Discount' : 'Surcharge'} ${usd(Math.abs(price.adjustment.amount))}${price.adjustment.reason ? ` (${price.adjustment.reason})` : ''}`
          : 'Price adjustment removed',
      );
    }
    if (fields.finalPrice !== booking.finalPrice) changes.push(`Total: ${usd(booking.finalPrice)} → ${usd(fields.finalPrice)}`);
  }

  return {
    fields,
    changes,
    quote: {
      nights: stay.nights,
      dateRange: stay.dateRange,
      subtotal: total,
      adjustment: price.adjustment.amount,
      finalPrice: price.finalPrice,
      deposit: depositFor(price.finalPrice, catalog.settings.depositRate),
      previousTotal: booking?.finalPrice ?? null,
      transfersIncluded: addons.length > 0 && addons.every((a) => a.price === 0),
      selectedRooms,
      selectedPackages,
    },
  };
}

/** Preview the price (and, for an existing booking, the changes and availability) without saving. */
async function quote(req, booking) {
  const catalog = await getCatalog();
  const { quote: q, changes, fields } = buildEdit(catalog, booking, req.body);
  let availability = { ok: true, message: '' };
  if (!booking || ACTIVE_STATUSES.includes(booking.status)) {
    try {
      await assignRooms(catalog, fields.checkIn, fields.checkOut, fields.travellerInfo, { excludeBookingId: booking?._id });
    } catch (err) {
      if (err.status !== 409) throw err;
      availability = { ok: false, message: err.message };
    }
  }
  return { ...q, changes, availability };
}

bookingsAdmin.post('/bookings/quote', canEdit, async (req, res) => res.json(await quote(req, null)));
bookingsAdmin.post('/bookings/:id/quote', canEdit, async (req, res) => res.json(await quote(req, await loadBooking(req.params.id))));

// New booking taken by staff (phone, email, walk-in...).
bookingsAdmin.post('/bookings', canEdit, async (req, res) => {
  const catalog = await getCatalog();
  const { fields } = buildEdit(catalog, null, req.body);
  const status = ['PENDING', 'CONFIRMED'].includes(req.body?.status) ? req.body.status : 'PENDING';
  const source = BOOKING_SOURCES.includes(req.body?.source) ? req.body.source : 'phone';
  const booking = await withBookingLock(async () => {
    const assignments = await assignRooms(catalog, fields.checkIn, fields.checkOut, fields.travellerInfo);
    return Booking.create({
      ...fields,
      selectedCamp: catalog.settings.propertyName,
      currency: CURRENCY,
      status,
      source,
      assignments,
      notes: typeof req.body?.notes === 'string' ? req.body.notes.slice(0, 5000) : '',
      history: [{ by: req.admin.username, type: 'edit', summary: `Booking created by staff (${source.replace('_', ' ')}), ${STATUS_LABEL[status].toLowerCase()}` }],
    });
  });
  await upsertCustomer(booking);
  logActivity(req, 'booking.create', { entity: 'booking', entityId: booking._id, summary: `Created booking ${booking._id} for ${booking.leadName} (${booking.dateRange}, ${usd(booking.finalPrice)})` });
  res.status(201).json(await detail(booking));
});

// Save an edit (dates, guests, rooms, packages, transfers, price adjustment).
bookingsAdmin.put('/bookings/:id', canEdit, async (req, res) => {
  const catalog = await getCatalog();
  const result = await withBookingLock(async () => {
    const booking = await loadBooking(req.params.id);
    const { fields, changes } = buildEdit(catalog, booking, req.body);
    if (changes.length === 0) return { booking, changes };
    if (ACTIVE_STATUSES.includes(booking.status)) {
      fields.assignments = await assignRooms(catalog, fields.checkIn, fields.checkOut, fields.travellerInfo, { excludeBookingId: booking._id, keep: booking.assignments });
    }
    booking.set(fields);
    booking.markModified('travellerInfo');
    booking.priceMismatch = false; // the total is now the one staff set
    booking.history.push({ by: req.admin.username, type: 'edit', summary: changes.join('\n') });
    await booking.save();
    logActivity(req, 'booking.edit', { entity: 'booking', entityId: booking._id, summary: `Edited ${booking._id}: ${changes.join('; ')}` });
    return { booking, changes };
  });
  let booking = result.booking;
  if (result.changes.length) {
    booking = (await refreshPaymentStatus(booking._id, catalog.settings.depositRate)) || booking;
    await upsertCustomer(booking);
  }
  res.json({ ...(await detail(booking)), changes: result.changes });
});

/* ------------------------------------------- physical room assignment */

/** { assignments: [{ index, unitId|null }] } — move a booking to other rooms of the same type. */
bookingsAdmin.post('/bookings/:id/assignments', canEdit, async (req, res) => {
  const list = Array.isArray(req.body?.assignments) ? req.body.assignments.slice(0, 40) : [];
  const saved = await withBookingLock(async () => {
    const booking = await loadBooking(req.params.id);
    const notes = [];
    for (const { index, unitId } of list) {
      const a = booking.assignments[Number(index)];
      if (!a) throw new HttpError(400, 'Unknown room in this booking.');
      if (!unitId) {
        if (a.unitId) notes.push(`${a.unitName} unassigned`);
        a.unitId = undefined;
        a.unitName = undefined;
        continue;
      }
      if (!isObjectId(unitId)) throw new HttpError(400, 'Unknown room.');
      const type = await RoomType.findOne({ name: a.roomType }).lean();
      const unit = type?.units?.find((u) => String(u._id) === String(unitId));
      if (!unit) throw new HttpError(400, `That room is not a ${a.roomType}.`);
      if (unit.status === 'maintenance') throw new HttpError(409, `${unit.name} is under maintenance.`);
      const clash = await Booking.findOne({
        _id: { $ne: booking._id },
        status: { $in: ACTIVE_STATUSES },
        'assignments.unitId': unit._id,
        checkIn: { $lt: booking.checkOut },
        checkOut: { $gt: booking.checkIn },
      }).select('_id leadName').lean();
      if (clash) throw new HttpError(409, `${unit.name} is already booked by ${clash.leadName} (${clash._id}) on these dates.`);
      const block = await Block.findOne({ unitId: unit._id, from: { $lt: booking.checkOut }, to: { $gt: booking.checkIn } }).lean();
      if (block) throw new HttpError(409, `${unit.name} is blocked on these dates (${block.reason}).`);
      const sameBooking = booking.assignments.some((x, i) => i !== Number(index) && String(x.unitId) === String(unit._id));
      if (sameBooking) throw new HttpError(409, `${unit.name} is already used by another room in this booking.`);
      if (String(a.unitId) !== String(unit._id)) notes.push(`${a.roomType}: ${a.unitName || 'unassigned'} → ${unit.name}`);
      a.roomTypeId = type._id;
      a.unitId = unit._id;
      a.unitName = unit.name;
    }
    if (notes.length) {
      booking.history.push({ by: req.admin.username, type: 'edit', summary: `Room assignment: ${notes.join('; ')}` });
      logActivity(req, 'booking.assign', { entity: 'booking', entityId: booking._id, summary: `${booking._id} ${notes.join('; ')}` });
    }
    await booking.save();
    return booking;
  });
  res.json(await detail(saved));
});

/* --------------------------------------------------- email to the guest */

const messageLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 60, standardHeaders: 'draft-8', legacyHeaders: false, message: { message: 'Too many emails sent this hour.' } });

bookingsAdmin.post('/bookings/:id/messages', canEdit, messageLimit, async (req, res) => {
  const booking = await loadBooking(req.params.id);
  // No line breaks in a subject: they could add email headers.
  const subject = str(req.body?.subject, 200).replace(/[\r\n]+/g, ' ');
  const body = typeof req.body?.body === 'string' ? req.body.body.trim().slice(0, 10000) : '';
  if (!subject || !body) throw new HttpError(400, 'Please write a subject and a message.');
  if (!booking.leadEmail) throw new HttpError(400, 'This booking has no guest email address.');

  // Check the status change is allowed before sending anything.
  const setStatus = str(req.body?.setStatus, 30);
  if (setStatus && setStatus !== booking.status && !(TRANSITIONS[booking.status] || []).includes(setStatus)) {
    throw new HttpError(409, `This booking cannot be marked ${STATUS_LABEL[setStatus]?.toLowerCase() || setStatus}.`);
  }

  const result = await sendGuestMessage(booking, subject, body);
  if (!result.sent) throw new HttpError(emailEnabled ? 502 : 503, result.reason);

  const saved = await withBookingLock(async () => {
    const fresh = await loadBooking(req.params.id);
    fresh.messages.push({ by: req.admin.username, to: fresh.leadEmail, subject, body });
    fresh.history.push({ by: req.admin.username, type: 'email', summary: `Emailed guest: ${subject}` });
    logActivity(req, 'booking.email', { entity: 'booking', entityId: fresh._id, summary: `Emailed ${fresh.leadEmail}: ${subject}` });
    if (setStatus && setStatus !== fresh.status) {
      try {
        await changeStatus(req, fresh, setStatus, setStatus === 'REJECTED' || setStatus === 'CANCELLED' ? subject : '');
      } catch (err) {
        // The email has gone; keep it on record and report the status problem.
        await fresh.save();
        throw new HttpError(err.status || 409, `The email was sent, but the status was not changed: ${err.message}`);
      }
    }
    await fresh.save();
    return fresh;
  });
  res.status(201).json(await detail(saved));
});

/* ---------------------------------------------------------------- invoice */

bookingsAdmin.get('/bookings/:id/invoice.pdf', requirePermission('payments.view'), async (req, res) => {
  const booking = await loadBooking(req.params.id);
  const [payments, { settings }] = await Promise.all([Payment.find({ bookingId: booking._id, voided: { $ne: true } }).sort({ receivedAt: 1 }).lean(), getCatalog()]);
  writeInvoice(res, { booking: booking.toObject(), payments, settings, download: Boolean(req.query.download) });
  logActivity(req, 'booking.invoice', { entity: 'booking', entityId: booking._id, summary: `Opened invoice for ${booking._id}` });
});

/* ------------------------------------------------------ check-in forms */

bookingsAdmin.get('/forms', canView, async (req, res) => {
  const { page, pageSize, skip } = pageParams(req.query);
  const [items, total] = await Promise.all([CheckinForm.find().sort({ createdAt: -1 }).skip(skip).limit(pageSize).lean(), CheckinForm.countDocuments()]);
  res.json({ page, pageSize, total, items });
});

export { startOfDay };
