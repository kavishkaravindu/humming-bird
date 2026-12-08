// Rooms, packages, facilities & services, restaurant, gallery, website content,
// system settings and file uploads. Every change clears the public catalog
// cache, so the website and booking engine show it within seconds.
import { Router } from 'express';
import { RoomType, Package, Service, Venue, MenuItem, GalleryImage, SiteDoc, UNIT_STATUSES } from '../../models/catalog.js';
import { Booking, ACTIVE_STATUSES } from '../../models/Booking.js';
import { Block } from '../../models/ops.js';
import { HttpError, str } from '../../lib/validate.js';
import { clean } from '../../lib/fields.js';
import { DEFAULT_CONTENT, DEFAULT_SETTINGS, getContent, getSettings, invalidateCatalog } from '../../lib/catalog-store.js';
import { summarise } from '../../lib/booking-rules.js';
import { handleUpload } from '../../lib/uploads.js';
import { logActivity } from '../../lib/records.js';
import { requirePermission } from '../../lib/auth.js';
import { emailEnabled } from '../../lib/mailer.js';
import { crudRouter, isObjectId, loadById, startOfDay } from './helpers.js';

export const catalogAdmin = Router();

/* ------------------------------------------------------------------ specs */

const IMAGES = { type: 'images', label: 'Images', maxItems: 30 };

const roomSpec = {
  name: { type: 'string', required: true, label: 'Room name', max: 120 },
  category: { type: 'string', label: 'Category', max: 80 },
  sizeSqm: { type: 'number', label: 'Size', min: 0, max: 10000 },
  view: { type: 'string', label: 'View', max: 120 },
  maxGuests: { type: 'number', required: true, label: 'Capacity', min: 1, max: 40, integer: true, default: 2 },
  bedding: { type: 'string', label: 'Bedding', max: 200 },
  pricePerNight: { type: 'number', required: true, label: 'Price per night', min: 0, max: 100000 },
  shortDescription: { type: 'text', label: 'Short description', max: 500 },
  fullDescription: { type: 'text', label: 'Description', max: 5000 },
  amenities: { type: 'strings', label: 'Facilities', maxItems: 40, max: 120 },
  images: IMAGES,
  active: { type: 'boolean' },
  sortOrder: { type: 'number', integer: true, min: 0, max: 100000 },
};

const packageSpec = {
  title: { type: 'string', required: true, label: 'Package name', max: 120 },
  short: { type: 'string', label: 'Name suffix', max: 40 },
  category: { type: 'string', label: 'Category', max: 80 },
  nights: { type: 'number', label: 'Duration (nights)', min: 0, max: 90, integer: true },
  pricePerGuest: { type: 'number', required: true, label: 'Price', min: 0, max: 100000 },
  specialPrice: { type: 'number', label: 'Special price', min: 0, max: 100000, nullable: true },
  summary: { type: 'text', label: 'Summary', max: 600 },
  description: { type: 'text', label: 'Description', max: 8000 },
  inclusions: { type: 'strings', label: 'Inclusions', maxItems: 40, max: 200 },
  exclusions: { type: 'strings', label: 'Exclusions', maxItems: 40, max: 200 },
  terms: { type: 'text', label: 'Terms', max: 5000 },
  includesAirportTransfer: { type: 'boolean' },
  recommendedRoom: { type: 'string', label: 'Recommended room', max: 120 },
  capacity: { type: 'number', label: 'Capacity', min: 0, max: 200, integer: true },
  availableFrom: { type: 'date', label: 'Available from' },
  availableTo: { type: 'date', label: 'Available to' },
  images: IMAGES,
  files: { type: 'files', label: 'Files', maxItems: 10 },
  active: { type: 'boolean' },
  sortOrder: { type: 'number', integer: true, min: 0, max: 100000 },
};

const serviceSpec = {
  title: { type: 'string', required: true, label: 'Name', max: 120 },
  subtitle: { type: 'string', label: 'Subtitle', max: 200 },
  category: { type: 'string', label: 'Category', max: 80 },
  hours: { type: 'string', label: 'Hours', max: 120 },
  description: { type: 'text', label: 'Description', max: 5000 },
  highlights: { type: 'strings', label: 'Highlights', maxItems: 20, max: 200 },
  price: { type: 'number', label: 'Price', min: 0, max: 100000, nullable: true },
  priceUnit: { type: 'string', label: 'Price unit', max: 60 },
  available: { type: 'boolean' },
  availabilityNote: { type: 'string', label: 'Availability note', max: 200 },
  images: IMAGES,
  active: { type: 'boolean' },
  sortOrder: { type: 'number', integer: true, min: 0, max: 100000 },
};

const venueSpec = {
  name: { type: 'string', required: true, label: 'Name', max: 120 },
  category: { type: 'string', label: 'Type', max: 80 },
  hours: { type: 'string', label: 'Opening hours', max: 120 },
  setting: { type: 'string', label: 'Setting', max: 200 },
  description: { type: 'text', label: 'Description', max: 5000 },
  signatureDish: { type: 'string', label: 'Signature dish', max: 200 },
  images: IMAGES,
  active: { type: 'boolean' },
  sortOrder: { type: 'number', integer: true, min: 0, max: 100000 },
};

const menuSpec = {
  category: { type: 'string', required: true, label: 'Menu', max: 80 },
  name: { type: 'string', required: true, label: 'Item name', max: 120 },
  origin: { type: 'string', label: 'Origin', max: 80 },
  description: { type: 'text', label: 'Description', max: 1000 },
  price: { type: 'number', required: true, label: 'Price', min: 0, max: 100000 },
  active: { type: 'boolean' },
  sortOrder: { type: 'number', integer: true, min: 0, max: 100000 },
};

const gallerySpec = {
  title: { type: 'string', label: 'Title', max: 150 },
  caption: { type: 'text', label: 'Description', max: 1000 },
  category: { type: 'string', required: true, label: 'Category', max: 80 },
  url: { type: 'string', required: true, label: 'Image', max: 500, pattern: /^(\/(uploads|assets)\/|https?:\/\/)[^\s<>"]+$/, patternMessage: 'must be an uploaded image' },
  alt: { type: 'string', label: 'Alt text', max: 200 },
  active: { type: 'boolean' },
  sortOrder: { type: 'number', integer: true, min: 0, max: 100000 },
};

/* --------------------------------------------- names used inside bookings */

/** Bookings store room and package names; keep them in step when one is renamed. */
async function renameInBookings(field, oldName, newName) {
  if (!oldName || oldName === newName) return 0;
  const bookings = await Booking.find({ [`travellerInfo.${field}`]: oldName });
  for (const b of bookings) {
    b.travellerInfo = b.travellerInfo.map((t) => (t?.[field] === oldName ? { ...t, [field]: newName } : t));
    if (field === 'room') b.assignments.forEach((a) => { if (a.roomType === oldName) a.roomType = newName; });
    const { selectedRooms, selectedPackages } = summarise(b.travellerInfo);
    b.selectedRooms = selectedRooms;
    b.selectedPackages = selectedPackages;
    b.markModified('travellerInfo');
    await b.save();
  }
  return bookings.length;
}

const usedBy = (field, name) => Booking.countDocuments({ [`travellerInfo.${field}`]: name });

/* ------------------------------------------------------------------ rooms */

const rooms = crudRouter({
  model: RoomType,
  spec: roomSpec,
  permission: 'rooms.manage',
  entity: 'room',
  label: 'Room',
  slugFrom: 'name',
  search: ['name', 'category'],
  sort: { sortOrder: 1, pricePerNight: 1 },
  async afterSave(doc, before) {
    if (before && before.name !== doc.name) {
      await renameInBookings('room', before.name, doc.name);
      await Package.updateMany({ recommendedRoom: before.name }, { $set: { recommendedRoom: doc.name } });
    }
  },
  async beforeDelete(doc) {
    const n = await usedBy('room', doc.name);
    if (n) throw new HttpError(409, `${doc.name} is used by ${n} booking(s), so it cannot be deleted. Deactivate it instead to stop new bookings.`);
    await Block.deleteMany({ roomTypeId: doc._id });
    await Package.updateMany({ recommendedRoom: doc.name }, { $set: { recommendedRoom: '' } });
  },
});

// Physical rooms (units) of a room type.
const unitSpec = {
  name: { type: 'string', required: true, label: 'Room name or number', max: 60 },
  status: { type: 'enum', values: UNIT_STATUSES, label: 'Status' },
  notes: { type: 'text', label: 'Notes', max: 1000 },
};

rooms.post('/:id/units', requirePermission('rooms.manage'), async (req, res) => {
  const room = await loadById(RoomType, req.params.id, 'Room');
  const data = clean(unitSpec, { status: 'available', ...req.body });
  if (room.units.some((u) => u.name.toLowerCase() === data.name.toLowerCase())) throw new HttpError(409, `${room.name} already has a room called "${data.name}".`);
  if (room.units.length >= 200) throw new HttpError(400, 'Too many rooms for one type.');
  room.units.push(data);
  await room.save();
  invalidateCatalog();
  logActivity(req, 'room.unit_add', { entity: 'room', entityId: room._id, summary: `Added ${data.name} to ${room.name}` });
  res.status(201).json(room);
});

rooms.patch('/:id/units/:unitId', requirePermission('rooms.manage'), async (req, res) => {
  const room = await loadById(RoomType, req.params.id, 'Room');
  const unit = room.units.id(req.params.unitId);
  if (!unit) throw new HttpError(404, 'Room not found');
  const data = clean(unitSpec, req.body || {}, { partial: true });
  if (data.name && room.units.some((u) => u !== unit && u.name.toLowerCase() === data.name.toLowerCase())) {
    throw new HttpError(409, `${room.name} already has a room called "${data.name}".`);
  }
  const before = { name: unit.name, status: unit.status };
  unit.set(data);
  await room.save();
  if (data.name && data.name !== before.name) {
    await Booking.updateMany({ 'assignments.unitId': unit._id }, { $set: { 'assignments.$[a].unitName': data.name } }, { arrayFilters: [{ 'a.unitId': unit._id }] });
  }
  invalidateCatalog();
  logActivity(req, 'room.unit_update', {
    entity: 'room',
    entityId: room._id,
    summary: `${room.name} / ${unit.name}: ${before.status !== unit.status ? `status ${before.status} → ${unit.status}` : 'details updated'}`,
  });
  res.json(room);
});

rooms.delete('/:id/units/:unitId', requirePermission('rooms.manage'), async (req, res) => {
  const room = await loadById(RoomType, req.params.id, 'Room');
  const unit = room.units.id(req.params.unitId);
  if (!unit) throw new HttpError(404, 'Room not found');
  const upcoming = await Booking.countDocuments({ 'assignments.unitId': unit._id, status: { $in: ACTIVE_STATUSES }, checkOut: { $gt: startOfDay() } });
  if (upcoming) throw new HttpError(409, `${unit.name} has ${upcoming} current or upcoming booking(s). Move them to another room first (Calendar), or set the room to maintenance.`);
  await Block.deleteMany({ unitId: unit._id });
  unit.deleteOne();
  await room.save();
  invalidateCatalog();
  logActivity(req, 'room.unit_delete', { entity: 'room', entityId: room._id, summary: `Removed ${unit.name} from ${room.name}` });
  res.json(room);
});

catalogAdmin.use('/rooms', rooms);

/* --------------------------------------------------------------- packages */

catalogAdmin.use(
  '/packages',
  crudRouter({
    model: Package,
    spec: packageSpec,
    permission: 'packages.manage',
    entity: 'package',
    label: 'Package',
    slugFrom: 'title',
    search: ['title', 'category', 'name'],
    sort: { sortOrder: 1, pricePerGuest: 1 },
    async beforeSave(doc) {
      if (!doc.short) doc.short = 'Package';
      if (doc.specialPrice !== null && doc.specialPrice !== undefined && doc.specialPrice >= doc.pricePerGuest && doc.pricePerGuest > 0) {
        throw new HttpError(400, 'The special price must be lower than the regular price.');
      }
      if (doc.availableFrom && doc.availableTo && doc.availableTo < doc.availableFrom) {
        throw new HttpError(400, '"Available to" must be after "Available from".');
      }
      if (doc.recommendedRoom && !(await RoomType.exists({ name: doc.recommendedRoom }))) {
        throw new HttpError(400, 'The recommended room does not exist.');
      }
      const name = `${doc.title} ${doc.short}`.trim();
      if (await Package.exists({ name, _id: { $ne: doc._id } })) throw new HttpError(409, `A package called "${name}" already exists.`);
    },
    async afterSave(doc, before) {
      if (before && before.name !== doc.name) await renameInBookings('package', before.name, doc.name);
    },
    async beforeDelete(doc) {
      if (doc.isRoomOnly) throw new HttpError(409, 'The room-only option cannot be deleted. Deactivate it instead.');
      const n = await usedBy('package', doc.name);
      if (n) throw new HttpError(409, `${doc.name} is used by ${n} booking(s), so it cannot be deleted. Deactivate it instead.`);
    },
  }),
);

/* ------------------------------------------------- services and restaurant */

catalogAdmin.use(
  '/services',
  crudRouter({ model: Service, spec: serviceSpec, permission: 'services.manage', entity: 'service', label: 'Service', slugFrom: 'title', search: ['title', 'category', 'subtitle'] }),
);
catalogAdmin.use(
  '/venues',
  crudRouter({ model: Venue, spec: venueSpec, permission: 'restaurant.manage', entity: 'venue', label: 'Venue', slugFrom: 'name', search: ['name', 'category'] }),
);
catalogAdmin.use(
  '/menu',
  crudRouter({ model: MenuItem, spec: menuSpec, permission: 'restaurant.manage', entity: 'menu', label: 'Menu item', search: ['name', 'category', 'origin'], sort: { category: 1, sortOrder: 1 } }),
);
catalogAdmin.use(
  '/gallery',
  crudRouter({ model: GalleryImage, spec: gallerySpec, permission: 'gallery.manage', entity: 'gallery', label: 'Image', nameOf: (d) => d.title || d.url, search: ['title', 'caption', 'category'] }),
);

/* -------------------------------------------------- website content */

const IMG = { type: 'images', maxItems: 12 };
const section = (extra = {}) => ({ type: 'object', fields: { heading: { type: 'string', label: 'Heading', max: 200 }, intro: { type: 'text', label: 'Intro', max: 2000 }, ...extra } });
const contentSpec = {
  hero: {
    type: 'object',
    label: 'Hero',
    fields: {
      eyebrow: { type: 'string', label: 'Eyebrow', max: 120 },
      heading: { type: 'string', label: 'Heading', max: 200 },
      subheading: { type: 'text', label: 'Subheading', max: 600 },
      images: { ...IMG, label: 'Images' },
    },
  },
  about: {
    type: 'object',
    label: 'About',
    fields: {
      eyebrow: { type: 'string', label: 'Eyebrow', max: 120 },
      heading: { type: 'string', label: 'Heading', max: 200 },
      body: { type: 'text', label: 'Text', max: 5000 },
      image: { type: 'image', label: 'Image' },
    },
  },
  rooms: { ...section(), label: 'Rooms' },
  facilities: { ...section(), label: 'Facilities' },
  gallery: { ...section(), label: 'Gallery' },
  restaurant: {
    type: 'object',
    label: 'Restaurant',
    fields: {
      heading: { type: 'string', label: 'Heading', max: 200 },
      description: { type: 'text', label: 'Description', max: 3000 },
      openingHours: {
        type: 'list',
        label: 'Opening hours',
        maxItems: 14,
        fields: { label: { type: 'string', required: true, label: 'Day or meal', max: 60 }, hours: { type: 'string', required: true, label: 'Hours', max: 60 } },
      },
      images: { ...IMG, label: 'Images' },
    },
  },
  promo: {
    type: 'object',
    label: 'Promotion banner',
    fields: {
      active: { type: 'boolean' },
      text: { type: 'string', label: 'Text', max: 200 },
      linkText: { type: 'string', label: 'Button text', max: 60 },
      linkUrl: { type: 'link', label: 'Link' },
    },
  },
  contact: {
    type: 'object',
    label: 'Contact',
    fields: {
      phone: { type: 'string', label: 'Phone', max: 40 },
      email: { type: 'email', label: 'Email' },
      whatsapp: { type: 'string', label: 'WhatsApp', max: 40 },
      address: { type: 'text', label: 'Address', max: 400 },
      mapUrl: { type: 'url', label: 'Map link' },
    },
  },
  footer: {
    type: 'object',
    label: 'Footer',
    fields: { about: { type: 'text', label: 'About text', max: 600 }, copyright: { type: 'string', label: 'Copyright', max: 200 } },
  },
  social: {
    type: 'object',
    label: 'Social',
    fields: Object.fromEntries(['facebook', 'instagram', 'tiktok', 'youtube', 'tripadvisor'].map((k) => [k, { type: 'url', label: k[0].toUpperCase() + k.slice(1) }])),
  },
};

catalogAdmin.get('/content', async (_req, res) => {
  res.json({ content: await getContent(), defaults: DEFAULT_CONTENT });
});

/** Saves one or more sections: { hero: {...}, contact: {...} }. */
catalogAdmin.put('/content', requirePermission('content.manage'), async (req, res) => {
  const update = clean(contentSpec, req.body || {}, { partial: true });
  const sections = Object.keys(update);
  if (!sections.length) throw new HttpError(400, 'Nothing to save.');
  const doc = (await SiteDoc.findById('content')) || new SiteDoc({ _id: 'content', data: {} });
  doc.data = { ...(doc.data || {}), ...update };
  doc.markModified('data');
  await doc.save();
  invalidateCatalog();
  logActivity(req, 'content.update', { entity: 'content', summary: `Updated website content: ${sections.join(', ')}` });
  res.json({ content: await getContent() });
});

/* -------------------------------------------------------- system settings */

const categoryList = (label) => ({ type: 'strings', label, maxItems: 30, max: 80 });
const settingsSpec = {
  propertyName: { type: 'string', required: true, label: 'Property name', max: 120 },
  location: { type: 'string', label: 'Location', max: 200 },
  depositRate: { type: 'number', label: 'Deposit', min: 0, max: 1 },
  checkInTime: { type: 'string', label: 'Check-in time', max: 5, pattern: /^\d{2}:\d{2}$/, patternMessage: 'must look like 14:00' },
  checkOutTime: { type: 'string', label: 'Check-out time', max: 5, pattern: /^\d{2}:\d{2}$/, patternMessage: 'must look like 11:00' },
  timezone: { type: 'string', label: 'Time zone', max: 60 },
  transferPrices: {
    type: 'object',
    label: 'Transfers',
    fields: { pickup: { type: 'number', label: 'Airport pick-up', min: 0, max: 10000 }, dropoff: { type: 'number', label: 'Airport drop-off', min: 0, max: 10000 } },
  },
  staffEmail: { type: 'email', label: 'Staff email' },
  bookingEngineUrl: { type: 'url', label: 'Booking engine address' },
  galleryCategories: categoryList('Gallery categories'),
  menuCategories: categoryList('Menu categories'),
  packageCategories: categoryList('Package categories'),
  serviceCategories: categoryList('Service categories'),
  roomCategories: categoryList('Room categories'),
  invoice: {
    type: 'object',
    label: 'Invoice',
    fields: {
      address: { type: 'text', label: 'Address', max: 400 },
      taxId: { type: 'string', label: 'Tax ID', max: 60 },
      footer: { type: 'text', label: 'Footer', max: 400 },
      bankDetails: { type: 'text', label: 'Bank details', max: 1000 },
    },
  },
};

catalogAdmin.get('/settings', async (_req, res) => {
  res.json({ settings: await getSettings(), defaults: DEFAULT_SETTINGS, emailEnabled });
});

catalogAdmin.put('/settings', requirePermission('settings.manage'), async (req, res) => {
  const update = clean(settingsSpec, req.body || {}, { partial: true });
  if (update.timezone) {
    try {
      new Intl.DateTimeFormat('en', { timeZone: update.timezone });
    } catch {
      throw new HttpError(400, 'Time zone is not valid (example: Asia/Colombo).');
    }
  }
  const doc = (await SiteDoc.findById('settings')) || new SiteDoc({ _id: 'settings', data: {} });
  doc.data = { ...(doc.data || {}), ...update };
  doc.markModified('data');
  await doc.save();
  invalidateCatalog();
  logActivity(req, 'settings.update', { entity: 'settings', summary: `Changed settings: ${Object.keys(update).join(', ')}` });
  res.json({ settings: await getSettings() });
});

/* ----------------------------------------------------------------- uploads */

const UPLOADERS = ['rooms.manage', 'packages.manage', 'services.manage', 'restaurant.manage', 'gallery.manage', 'content.manage'];
catalogAdmin.post(
  '/uploads',
  (req, _res, next) => (UPLOADERS.some((p) => req.admin.permissions.includes(p)) ? next() : next(new HttpError(403, 'Your role does not allow uploads.'))),
  (req, res, next) => {
    res.on('finish', () => {
      if (req.uploaded?.length) logActivity(req, 'upload', { entity: 'upload', summary: `Uploaded ${req.uploaded.map((f) => f.name).join(', ')}`.slice(0, 500) });
    });
    handleUpload(req, res, next);
  },
);

export { isObjectId, str };
