// Customers: one record per guest email, kept in step with bookings.
import { Router } from 'express';
import { Booking } from '../../models/Booking.js';
import { Customer } from '../../models/ops.js';
import { HttpError, str } from '../../lib/validate.js';
import { clean } from '../../lib/fields.js';
import { logActivity } from '../../lib/records.js';
import { requirePermission } from '../../lib/auth.js';
import { getCatalog } from '../../lib/catalog-store.js';
import { sendReport } from '../../lib/documents.js';
import { escapeRegex, loadById, pageParams } from './helpers.js';

export const customersAdmin = Router();
const canView = requirePermission('customers.view');

const customerSpec = {
  firstName: { type: 'string', label: 'First name', max: 80 },
  lastName: { type: 'string', label: 'Last name', max: 80 },
  phone: { type: 'string', label: 'Phone', max: 40 },
  countryCode: { type: 'string', label: 'Country code', max: 10 },
  country: { type: 'string', label: 'Country', max: 80 },
  notes: { type: 'text', label: 'Notes', max: 5000 },
  tags: { type: 'strings', label: 'Tags', maxItems: 20, max: 40 },
};

function customerFilter(query) {
  const filter = {};
  const q = str(query.q, 80);
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ email: rx }, { firstName: rx }, { lastName: rx }, { phone: rx }];
  }
  const country = str(query.country, 80);
  if (country) filter.country = country;
  const tag = str(query.tag, 40);
  if (tag) filter.tags = tag;
  return filter;
}

/** Booking totals per customer (cancelled and rejected bookings are not counted as spend). */
const STATS = [
  {
    $lookup: {
      from: 'bookings',
      let: { email: '$email' },
      pipeline: [
        { $match: { $expr: { $eq: ['$leadEmail', '$$email'] } } },
        {
          $group: {
            _id: null,
            bookings: { $sum: 1 },
            stays: { $sum: { $cond: [{ $in: ['$status', ['CANCELLED', 'REJECTED']] }, 0, 1] } },
            spent: { $sum: { $cond: [{ $in: ['$status', ['CANCELLED', 'REJECTED']] }, 0, '$finalPrice'] } },
            paid: { $sum: '$amountPaid' },
            lastStay: { $max: '$checkIn' },
          },
        },
      ],
      as: 'stats',
    },
  },
  { $addFields: { stats: { $ifNull: [{ $arrayElemAt: ['$stats', 0] }, { bookings: 0, stays: 0, spent: 0, paid: 0, lastStay: null }] } } },
];

const SORTS = {
  recent: { updatedAt: -1 },
  name: { lastName: 1, firstName: 1 },
  spent: { 'stats.spent': -1 },
  bookings: { 'stats.bookings': -1 },
  lastStay: { 'stats.lastStay': -1 },
};

customersAdmin.get('/customers', canView, async (req, res) => {
  const filter = customerFilter(req.query);
  const { page, pageSize, skip } = pageParams(req.query);
  const [items, total, countries] = await Promise.all([
    Customer.aggregate([{ $match: filter }, ...STATS, { $sort: SORTS[req.query.sort] || SORTS.recent }, { $skip: skip }, { $limit: pageSize }]),
    Customer.countDocuments(filter),
    Customer.distinct('country'),
  ]);
  res.json({ page, pageSize, total, items, countries: countries.filter(Boolean).sort() });
});

customersAdmin.get('/customers/export/:format', canView, async (req, res) => {
  const format = req.params.format;
  if (!['csv', 'xlsx', 'pdf'].includes(format)) throw new HttpError(400, 'Choose csv, xlsx or pdf.');
  const { settings } = await getCatalog();
  const rows = await Customer.aggregate([{ $match: customerFilter(req.query) }, ...STATS, { $sort: { lastName: 1 } }, { $limit: 20000 }]);
  await sendReport(
    res,
    format,
    {
      title: 'Customers',
      subtitle: `${rows.length} customer(s)`,
      columns: [
        { key: 'name', label: 'Name' },
        { key: 'email', label: 'Email' },
        { key: 'phone', label: 'Phone' },
        { key: 'country', label: 'Country' },
        { key: 'bookings', label: 'Bookings', type: 'number' },
        { key: 'spent', label: 'Booking value', type: 'money' },
        { key: 'paid', label: 'Paid', type: 'money' },
        { key: 'lastStay', label: 'Last stay', type: 'date' },
        { key: 'tags', label: 'Tags' },
      ],
      rows: rows.map((c) => ({
        name: `${c.firstName} ${c.lastName}`.trim(),
        email: c.email,
        phone: `${c.countryCode || ''} ${c.phone || ''}`.trim(),
        country: c.country,
        bookings: c.stats.bookings,
        spent: c.stats.spent,
        paid: c.stats.paid,
        lastStay: c.stats.lastStay,
        tags: (c.tags || []).join(', '),
      })),
    },
    { filename: `hummingbird-customers-${new Date().toISOString().slice(0, 10)}`, tz: settings.timezone },
  );
});

customersAdmin.get('/customers/:id', canView, async (req, res) => {
  const customer = await loadById(Customer, req.params.id, 'Customer');
  const bookings = await Booking.find({ leadEmail: customer.email })
    .sort({ checkIn: -1 })
    .select('checkIn checkOut nights status paymentStatus finalPrice amountPaid selectedPackages selectedRooms travellerInfo source createdAt')
    .lean();
  const counted = bookings.filter((b) => !['CANCELLED', 'REJECTED'].includes(b.status));
  res.json({
    ...customer.toObject(),
    stats: {
      bookings: bookings.length,
      stays: counted.length,
      nights: counted.reduce((s, b) => s + (b.nights || 0), 0),
      spent: counted.reduce((s, b) => s + (b.finalPrice || 0), 0),
      paid: bookings.reduce((s, b) => s + (b.amountPaid || 0), 0),
    },
    bookings: bookings.map(({ travellerInfo, ...b }) => ({ ...b, guests: travellerInfo?.length || 0 })),
  });
});

customersAdmin.patch('/customers/:id', requirePermission('customers.edit'), async (req, res) => {
  const customer = await loadById(Customer, req.params.id, 'Customer');
  const data = clean(customerSpec, req.body || {}, { partial: true });
  const changed = Object.keys(data).filter((k) => JSON.stringify(data[k]) !== JSON.stringify(customer[k]));
  customer.set(data);
  await customer.save();
  if (changed.length) logActivity(req, 'customer.update', { entity: 'customer', entityId: customer._id, summary: `Updated ${customer.email}: ${changed.join(', ')}` });
  res.json(customer);
});
