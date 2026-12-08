// Reports, shown in the dashboard and exported as CSV, Excel or PDF.
// GET /reports/:type?from=YYYY-MM-DD&to=YYYY-MM-DD&group=day|week|month|year&format=json|csv|xlsx|pdf
import { Router } from 'express';
import { Booking } from '../../models/Booking.js';
import { Payment } from '../../models/ops.js';
import { HttpError } from '../../lib/validate.js';
import { toCents } from '../../catalog.js';
import { getCatalog } from '../../lib/catalog-store.js';
import { sendReport } from '../../lib/documents.js';
import { logActivity } from '../../lib/records.js';
import { requirePermission } from '../../lib/auth.js';
import { DAY, periodKey, periodKeys, queryDate } from './helpers.js';
import { occupancySeries } from './dashboard.js';

export const reportsAdmin = Router();

const LIVE = { status: { $nin: ['CANCELLED', 'REJECTED'] } };
const GROUPS = ['day', 'week', 'month', 'year'];
const GROUP_LABEL = { day: 'Day', week: 'Week starting', month: 'Month', year: 'Year' };
const sum = (rows, key) => toCents(rows.reduce((s, r) => s + (Number(r[key]) || 0), 0));

const REPORTS = {
  async revenue({ from, to, group, tz }) {
    const payments = await Payment.find({ voided: { $ne: true }, receivedAt: { $gte: from, $lt: to } }).lean();
    const rows = periodKeys(from, to, group, tz).map((period) => ({ period, received: 0, refunds: 0, net: 0, count: 0 }));
    const by = Object.fromEntries(rows.map((r) => [r.period, r]));
    for (const p of payments) {
      const r = by[periodKey(p.receivedAt, group, tz)];
      if (!r) continue;
      if (p.amount >= 0) r.received += p.amount;
      else r.refunds -= p.amount;
      r.net += p.amount;
      r.count += 1;
    }
    rows.forEach((r) => ['received', 'refunds', 'net'].forEach((k) => (r[k] = toCents(r[k]))));
    return {
      title: 'Revenue',
      note: 'Money received, from recorded payments (refunds subtracted).',
      columns: [
        { key: 'period', label: GROUP_LABEL[group] },
        { key: 'count', label: 'Payments', type: 'number' },
        { key: 'received', label: 'Received', type: 'money' },
        { key: 'refunds', label: 'Refunds', type: 'money' },
        { key: 'net', label: 'Net revenue', type: 'money' },
      ],
      rows,
      totals: { period: 'Total', count: rows.reduce((s, r) => s + r.count, 0), received: sum(rows, 'received'), refunds: sum(rows, 'refunds'), net: sum(rows, 'net') },
      chart: { x: 'period', series: ['net'] },
    };
  },

  async bookings({ from, to, group, tz }) {
    const list = await Booking.find({ createdAt: { $gte: from, $lt: to } }).select('createdAt status finalPrice nights travellerInfo').lean();
    const rows = periodKeys(from, to, group, tz).map((period) => ({ period, bookings: 0, confirmed: 0, cancelled: 0, guests: 0, nights: 0, value: 0 }));
    const by = Object.fromEntries(rows.map((r) => [r.period, r]));
    for (const b of list) {
      const r = by[periodKey(b.createdAt, group, tz)];
      if (!r) continue;
      r.bookings += 1;
      if (['CANCELLED', 'REJECTED'].includes(b.status)) {
        r.cancelled += 1;
        continue;
      }
      if (b.status !== 'PENDING') r.confirmed += 1;
      r.guests += b.travellerInfo?.length || 0;
      r.nights += b.nights || 0;
      r.value += b.finalPrice || 0;
    }
    rows.forEach((r) => (r.value = toCents(r.value)));
    return {
      title: 'Bookings',
      note: 'By booking date. Value, guests and nights leave out cancelled and rejected bookings.',
      columns: [
        { key: 'period', label: GROUP_LABEL[group] },
        { key: 'bookings', label: 'Bookings', type: 'number' },
        { key: 'confirmed', label: 'Confirmed or later', type: 'number' },
        { key: 'cancelled', label: 'Cancelled / rejected', type: 'number' },
        { key: 'guests', label: 'Guests', type: 'number' },
        { key: 'nights', label: 'Nights', type: 'number' },
        { key: 'value', label: 'Booking value', type: 'money' },
      ],
      rows,
      totals: { period: 'Total', ...Object.fromEntries(['bookings', 'confirmed', 'cancelled', 'guests', 'nights'].map((k) => [k, rows.reduce((s, r) => s + r[k], 0)])), value: sum(rows, 'value') },
      chart: { x: 'period', series: ['bookings'] },
    };
  },

  async occupancy({ from, to, group, tz, catalog }) {
    const days = Math.min(366, Math.round((to - from) / DAY));
    const occ = await occupancySeries(catalog, from, days);
    const rows = periodKeys(from, to, group, tz).map((period) => ({ period, sold: 0, available: 0, blocked: 0, untracked: 0, rate: null }));
    const by = Object.fromEntries(rows.map((r) => [r.period, r]));
    for (const d of occ.series) {
      const r = by[periodKey(new Date(`${d.date}T12:00:00`), group, tz)];
      if (!r) continue;
      r.sold += d.occupied;
      r.available += d.capacity - d.blocked;
      r.blocked += d.blocked;
      r.untracked += d.untrackedRooms;
    }
    rows.forEach((r) => (r.rate = r.available > 0 ? Math.min(1, r.sold / r.available) : null));
    const sold = rows.reduce((s, r) => s + r.sold, 0);
    const avail = rows.reduce((s, r) => s + r.available, 0);
    return {
      title: 'Occupancy',
      note: occ.capacity
        ? `Room-nights in the ${occ.tracked} room type(s) with rooms set up (${occ.capacity} rooms). ${occ.tracked < occ.totalTypes ? 'Other room types are counted separately as "not tracked".' : ''}`
        : 'No physical rooms are set up yet (Rooms → add rooms), so occupancy cannot be calculated. Room-nights sold are shown as "not tracked".',
      columns: [
        { key: 'period', label: GROUP_LABEL[group] },
        { key: 'sold', label: 'Room-nights sold', type: 'number' },
        { key: 'available', label: 'Room-nights available', type: 'number' },
        { key: 'blocked', label: 'Blocked', type: 'number' },
        { key: 'rate', label: 'Occupancy', type: 'percent' },
        { key: 'untracked', label: 'Sold, not tracked', type: 'number' },
      ],
      rows,
      totals: { period: 'Total', sold, available: avail, blocked: rows.reduce((s, r) => s + r.blocked, 0), rate: avail ? sold / avail : null, untracked: rows.reduce((s, r) => s + r.untracked, 0) },
      chart: { x: 'period', series: ['rate'] },
    };
  },

  async packages({ from, to }) {
    const list = await Booking.find({ ...LIVE, checkIn: { $gte: from, $lt: to } }).select('travellerInfo finalPrice nights').lean();
    const by = {};
    for (const b of list) {
      const n = b.travellerInfo?.length || 1;
      const seen = new Set();
      for (const t of b.travellerInfo || []) {
        const r = (by[t.package] ||= { package: t.package, guests: 0, bookings: 0, guestNights: 0, value: 0 });
        r.guests += 1;
        r.guestNights += b.nights || 0;
        r.value += (b.finalPrice || 0) / n;
        if (!seen.has(t.package)) {
          r.bookings += 1;
          seen.add(t.package);
        }
      }
    }
    const rows = Object.values(by).sort((a, b) => b.guests - a.guests);
    const guests = rows.reduce((s, r) => s + r.guests, 0);
    rows.forEach((r) => {
      r.value = toCents(r.value);
      r.share = guests ? r.guests / guests : 0;
    });
    return {
      title: 'Package performance',
      note: 'Stays checking in during the period, not counting cancelled or rejected. Value is each booking’s total shared equally between its guests.',
      columns: [
        { key: 'package', label: 'Package' },
        { key: 'bookings', label: 'Bookings', type: 'number' },
        { key: 'guests', label: 'Guests', type: 'number' },
        { key: 'share', label: 'Share of guests', type: 'percent' },
        { key: 'guestNights', label: 'Guest-nights', type: 'number' },
        { key: 'value', label: 'Value', type: 'money' },
      ],
      rows,
      totals: { package: 'Total', bookings: list.length, guests, share: guests ? 1 : 0, guestNights: rows.reduce((s, r) => s + r.guestNights, 0), value: sum(rows, 'value') },
      chart: { x: 'package', series: ['guests'] },
    };
  },

  async customers({ from, to }) {
    const list = await Booking.find({ ...LIVE, checkIn: { $gte: from, $lt: to } }).select('leadEmail leadName travellerInfo finalPrice amountPaid nights').lean();
    const by = {};
    const countries = {};
    for (const b of list) {
      const lead = b.travellerInfo?.[0] || {};
      const r = (by[b.leadEmail] ||= { name: b.leadName, email: b.leadEmail, country: lead.country || '', bookings: 0, guests: 0, nights: 0, value: 0, paid: 0 });
      r.bookings += 1;
      r.guests += b.travellerInfo?.length || 0;
      r.nights += b.nights || 0;
      r.value += b.finalPrice || 0;
      r.paid += b.amountPaid || 0;
      const c = lead.country || 'Not given';
      countries[c] = (countries[c] || 0) + (b.travellerInfo?.length || 0);
    }
    const rows = Object.values(by).sort((a, b) => b.value - a.value);
    rows.forEach((r) => {
      r.value = toCents(r.value);
      r.paid = toCents(r.paid);
    });
    return {
      title: 'Customers',
      note: `${rows.length} customer(s) with stays in the period. Guests by country: ${Object.entries(countries).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([c, n]) => `${c} ${n}`).join(', ') || 'none'}.`,
      columns: [
        { key: 'name', label: 'Customer' },
        { key: 'email', label: 'Email' },
        { key: 'country', label: 'Country' },
        { key: 'bookings', label: 'Bookings', type: 'number' },
        { key: 'guests', label: 'Guests', type: 'number' },
        { key: 'nights', label: 'Nights', type: 'number' },
        { key: 'value', label: 'Booking value', type: 'money' },
        { key: 'paid', label: 'Paid', type: 'money' },
      ],
      rows,
      totals: { name: 'Total', bookings: list.length, guests: rows.reduce((s, r) => s + r.guests, 0), nights: rows.reduce((s, r) => s + r.nights, 0), value: sum(rows, 'value'), paid: sum(rows, 'paid') },
    };
  },

  async payments({ from, to }) {
    const list = await Payment.find({ receivedAt: { $gte: from, $lt: to } }).sort({ receivedAt: 1 }).lean();
    const names = Object.fromEntries((await Booking.find({ _id: { $in: [...new Set(list.map((p) => p.bookingId))] } }).select('leadName').lean()).map((b) => [b._id, b.leadName]));
    const rows = list.map((p) => ({
      date: p.receivedAt,
      bookingId: p.bookingId,
      customer: names[p.bookingId] || '',
      kind: p.kind,
      method: p.method.replace('_', ' '),
      reference: p.reference,
      amount: p.voided ? 0 : p.amount,
      status: p.voided ? `Void (${p.voidReason || ''})` : p.verification === 'gateway' ? 'Verified (gateway)' : `Recorded by ${p.recordedBy}`,
    }));
    return {
      title: 'Payments',
      note: 'Every payment and refund recorded in the period. Void payments count as zero.',
      columns: [
        { key: 'date', label: 'Date', type: 'date' },
        { key: 'bookingId', label: 'Booking' },
        { key: 'customer', label: 'Customer' },
        { key: 'kind', label: 'Type' },
        { key: 'method', label: 'Method' },
        { key: 'reference', label: 'Reference' },
        { key: 'amount', label: 'Amount', type: 'money' },
        { key: 'status', label: 'Status' },
      ],
      rows,
      totals: { date: null, bookingId: 'Total', amount: sum(rows, 'amount') },
    };
  },
};

reportsAdmin.get('/reports/:type', requirePermission('reports.view'), async (req, res) => {
  const build = REPORTS[req.params.type];
  if (!build) throw new HttpError(404, 'Unknown report.');
  const catalog = await getCatalog();
  const tz = catalog.settings.timezone;
  const today = new Date();
  const from = queryDate(req.query.from) || new Date(today.getFullYear(), today.getMonth(), 1);
  const toDay = queryDate(req.query.to) || new Date(today.getFullYear(), today.getMonth() + 1, 0);
  const to = new Date(toDay.getTime() + DAY); // the end date is included
  if (to <= from) throw new HttpError(400, 'The end date must be on or after the start date.');
  if ((to - from) / DAY > 3700) throw new HttpError(400, 'Choose a period of at most 10 years.');
  let group = GROUPS.includes(req.query.group) ? req.query.group : 'month';
  if (group === 'day' && (to - from) / DAY > 400) group = 'week';

  const report = await build({ from, to, group, tz, catalog });
  const fmt = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  report.subtitle = `${fmt(from)} – ${fmt(toDay)}${report.note ? ` · ${report.note}` : ''}`;
  report.group = group;

  const format = req.query.format || 'json';
  if (format === 'json') return res.json(report);
  if (!['csv', 'xlsx', 'pdf'].includes(format)) throw new HttpError(400, 'Choose csv, xlsx or pdf.');
  logActivity(req, 'report.export', { entity: 'report', summary: `Exported ${report.title} (${format.toUpperCase()}), ${fmt(from)} – ${fmt(toDay)}` });
  await sendReport(res, format, report, { filename: `hummingbird-${req.params.type}-${req.query.from || ''}-${req.query.to || ''}`.replace(/-+$/, ''), tz });
});
