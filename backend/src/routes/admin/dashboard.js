// Overview: headline figures, charts and today's arrivals and departures.
import { Router } from 'express';
import { Booking, ACTIVE_STATUSES, BOOKING_SOURCES } from '../../models/Booking.js';
import { Payment, Customer, Block } from '../../models/ops.js';
import { toCents } from '../../catalog.js';
import { getCatalog } from '../../lib/catalog-store.js';
import { requirePermission } from '../../lib/auth.js';
import { DAY, periodKey, startOfDay } from './helpers.js';

export const dashboardAdmin = Router();

const LIVE = { status: { $nin: ['CANCELLED', 'REJECTED'] } };

/** Occupied rooms per day for a range, from assigned bookings and blocks. */
export async function occupancySeries(catalog, from, days) {
  const to = new Date(from.getTime() + days * DAY);
  const tracked = catalog.rooms.filter((r) => (r.units || []).length);
  const capacity = tracked.reduce((s, r) => s + r.units.filter((u) => u.status !== 'maintenance').length, 0);
  const [bookings, blocks] = await Promise.all([
    Booking.find({ ...LIVE, checkIn: { $lt: to }, checkOut: { $gt: from } }).select('checkIn checkOut assignments travellerInfo').lean(),
    Block.find({ from: { $lt: to }, to: { $gt: from } }).lean(),
  ]);
  const trackedNames = new Set(tracked.map((r) => r.name));
  const series = [];
  for (let i = 0; i < days; i++) {
    const day = new Date(from.getTime() + i * DAY + 12 * 3600_000); // midday of the night
    let occupied = 0;
    let soldUntracked = 0;
    for (const b of bookings) {
      if (!(b.checkIn <= day && b.checkOut > day)) continue;
      const rooms = new Map();
      (b.travellerInfo || []).forEach((t, idx) => rooms.set(`${t.room}#${t.roomNo ?? idx}`, t.room));
      for (const type of rooms.values()) {
        if (trackedNames.has(type)) occupied += 1;
        else soldUntracked += 1;
      }
    }
    const blocked = blocks.filter((k) => k.from <= day && k.to > day).length;
    series.push({ date: periodKey(day, 'day', catalog.settings.timezone), occupied, blocked, capacity, untrackedRooms: soldUntracked, rate: capacity ? Math.min(1, occupied / Math.max(1, capacity - blocked)) : null });
  }
  return { series, capacity, tracked: tracked.length, totalTypes: catalog.rooms.length };
}

dashboardAdmin.get('/stats', requirePermission('dashboard.view'), async (req, res) => {
  const catalog = await getCatalog();
  const tz = catalog.settings.timezone;
  const today = startOfDay();
  const tomorrow = new Date(today.getTime() + DAY);
  const in7 = new Date(today.getTime() + 7 * DAY);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const yearAgo = new Date(today.getFullYear(), today.getMonth() - 11, 1);
  const canMoney = req.admin.permissions.includes('payments.view') || req.admin.permissions.includes('reports.view');

  const [
    total,
    todays,
    upcoming,
    completed,
    cancelled,
    pending,
    byStatus,
    customers,
    payments,
    outstanding,
    created12,
    sources,
    countries,
    recent,
    checkIns,
    checkOuts,
    inHouse,
  ] = await Promise.all([
    Booking.countDocuments(),
    Booking.countDocuments({ createdAt: { $gte: today, $lt: tomorrow } }),
    Booking.countDocuments({ status: { $in: ['PENDING', 'CONFIRMED'] }, checkIn: { $gte: today } }),
    Booking.countDocuments({ $or: [{ status: 'CHECKED_OUT' }, { status: { $in: ['CONFIRMED', 'CHECKED_IN'] }, checkOut: { $lt: today } }] }),
    Booking.countDocuments({ status: { $in: ['CANCELLED', 'REJECTED'] } }),
    Booking.countDocuments({ status: 'PENDING' }),
    Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Customer.estimatedDocumentCount(),
    Payment.find({ voided: { $ne: true }, receivedAt: { $gte: yearAgo } }).select('amount receivedAt').lean(),
    Booking.aggregate([
      { $match: { status: { $in: [...ACTIVE_STATUSES, 'CHECKED_OUT'] }, paymentStatus: { $in: ['UNPAID', 'PARTIALLY_PAID', 'DEPOSIT_PAID'] } } },
      { $group: { _id: null, count: { $sum: 1 }, due: { $sum: { $subtract: ['$finalPrice', '$amountPaid'] } } } },
    ]),
    Booking.find({ createdAt: { $gte: yearAgo } }).select('createdAt status finalPrice checkIn').lean(),
    Booking.aggregate([{ $match: LIVE }, { $group: { _id: '$source', count: { $sum: 1 } } }]),
    Booking.aggregate([
      { $match: LIVE },
      { $group: { _id: { $ifNull: [{ $arrayElemAt: ['$travellerInfo.country', 0] }, ''] }, bookings: { $sum: 1 }, guests: { $sum: { $size: '$travellerInfo' } } } },
      { $sort: { guests: -1, bookings: -1 } },
      { $limit: 50 },
    ]),
    Booking.find().sort({ createdAt: -1 }).limit(8).select('leadName checkIn checkOut status paymentStatus finalPrice travellerInfo createdAt source').lean(),
    Booking.find({ status: { $in: ['PENDING', 'CONFIRMED'] }, checkIn: { $gte: today, $lt: in7 } }).sort({ checkIn: 1 }).limit(50).select('leadName checkIn checkOut nights status paymentStatus travellerInfo assignments addons selectedRooms finalPrice').lean(),
    Booking.find({ status: { $in: ['CONFIRMED', 'CHECKED_IN'] }, checkOut: { $gte: today, $lt: in7 } }).sort({ checkOut: 1 }).limit(50).select('leadName checkIn checkOut status paymentStatus travellerInfo assignments finalPrice amountPaid').lean(),
    Booking.aggregate([
      { $match: { status: { $in: ['CONFIRMED', 'CHECKED_IN'] }, checkIn: { $lt: tomorrow }, checkOut: { $gt: today } } },
      { $group: { _id: null, bookings: { $sum: 1 }, guests: { $sum: { $size: '$travellerInfo' } } } },
    ]),
  ]);

  // Revenue = money actually received (recorded payments, net of refunds).
  const months = [];
  for (let i = 0; i < 12; i++) months.push(periodKey(new Date(yearAgo.getFullYear(), yearAgo.getMonth() + i, 15), 'month', tz));
  const revenueBy = Object.fromEntries(months.map((m) => [m, 0]));
  for (const p of payments) {
    const k = periodKey(p.receivedAt, 'month', tz);
    if (k in revenueBy) revenueBy[k] += p.amount;
  }
  const bookingsBy = Object.fromEntries(months.map((m) => [m, { created: 0, cancelled: 0, value: 0 }]));
  for (const b of created12) {
    const k = periodKey(b.createdAt, 'month', tz);
    if (!(k in bookingsBy)) continue;
    bookingsBy[k].created += 1;
    if (['CANCELLED', 'REJECTED'].includes(b.status)) bookingsBy[k].cancelled += 1;
    else bookingsBy[k].value += b.finalPrice || 0;
  }
  const thisMonth = periodKey(monthStart.getTime() + 12 * 3600_000, 'month', tz);
  const totalRevenue = await Payment.aggregate([{ $match: { voided: { $ne: true } } }, { $group: { _id: null, net: { $sum: '$amount' } } }]);

  // Rooms right now.
  const occ = await occupancySeries(catalog, today, 30);
  const now = occ.series[0];
  const units = catalog.rooms.flatMap((r) => r.units || []);
  const maintenance = units.filter((u) => u.status === 'maintenance').length;
  const occupiedToday = Math.min(units.length - maintenance, now.occupied + now.blocked + units.filter((u) => u.status === 'occupied').length);

  const counts = Object.fromEntries(['PENDING', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED', 'REJECTED'].map((s) => [s, 0]));
  for (const row of byStatus) counts[row._id] = row.count;
  const short = (b) => ({
    _id: b._id,
    leadName: b.leadName,
    checkIn: b.checkIn,
    checkOut: b.checkOut,
    nights: b.nights,
    status: b.status,
    paymentStatus: b.paymentStatus,
    guests: b.travellerInfo?.length || 0,
    rooms: (b.assignments || []).map((a) => a.unitName || a.roomType),
    transfer: (b.addons || []).some((a) => a.title === 'Airport Pick-up'),
    finalPrice: canMoney ? b.finalPrice : undefined,
    balance: canMoney && b.amountPaid !== undefined ? toCents(b.finalPrice - b.amountPaid) : undefined,
    createdAt: b.createdAt,
    source: b.source,
  });

  res.json({
    kpis: {
      totalBookings: total,
      todaysBookings: todays,
      upcomingBookings: upcoming,
      completedBookings: completed,
      cancelledBookings: cancelled,
      pendingBookings: pending,
      totalCustomers: customers,
      inHouse: { bookings: inHouse[0]?.bookings || 0, guests: inHouse[0]?.guests || 0 },
      rooms: {
        tracked: units.length > 0,
        total: units.length,
        occupied: occupiedToday,
        maintenance,
        available: Math.max(0, units.length - maintenance - occupiedToday),
        untrackedTypes: catalog.rooms.filter((r) => !(r.units || []).length).map((r) => r.name),
      },
      ...(canMoney
        ? {
            totalRevenue: toCents(totalRevenue[0]?.net || 0),
            monthlyRevenue: toCents(revenueBy[thisMonth] || 0),
            pendingPayments: { count: outstanding[0]?.count || 0, amount: toCents(outstanding[0]?.due || 0) },
          }
        : {}),
    },
    counts,
    charts: {
      revenue: canMoney ? months.map((m) => ({ month: m, revenue: toCents(revenueBy[m]), booked: toCents(bookingsBy[m].value) })) : null,
      bookings: months.map((m) => ({ month: m, created: bookingsBy[m].created, cancelled: bookingsBy[m].cancelled })),
      occupancy: occ,
      sources: BOOKING_SOURCES.map((s) => ({ source: s, count: sources.find((x) => x._id === s)?.count || 0 })).filter((s) => s.count > 0),
      countries: countries.map((c) => ({ country: c._id || 'Not given', bookings: c.bookings, guests: c.guests })),
    },
    recent: recent.map(short),
    checkIns: checkIns.map(short),
    checkOuts: checkOuts.map(short),
  });
});
