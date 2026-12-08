// Loads rooms, packages and settings from the database for pricing and the
// public API, with a short cache that every admin change clears.
import { RoomType, Package, SiteDoc } from '../models/catalog.js';
import { config } from '../config.js';

export const DEFAULT_SETTINGS = {
  propertyName: 'Hummingbird Surf House',
  location: 'Denipitiya, Weligama, Sri Lanka',
  currency: 'USD',
  depositRate: 0.25,
  checkInTime: '14:00',
  checkOutTime: '11:00',
  timezone: 'Asia/Colombo',
  transferPrices: { pickup: 25, dropoff: 25 },
  staffEmail: '',
  bookingEngineUrl: '',
  galleryCategories: ['Property', 'Rooms', 'Food & Garden', 'Beach & Surf'],
  menuCategories: ['Breakfast', 'Lunch & Dinner', 'Drinks'],
  packageCategories: ['Beginner', 'Intermediate', 'Private Guiding'],
  serviceCategories: ['Facility', 'Activity', 'Transport', 'Dining'],
  roomCategories: ['Double Rooms', 'Family Rooms'],
  invoice: { address: 'Denipitiya, Weligama, Sri Lanka', taxId: '', footer: 'Thank you for staying with us.', bankDetails: '' },
};

export const DEFAULT_CONTENT = {
  hero: { eyebrow: '', heading: '', subheading: '', images: [] },
  about: { eyebrow: '', heading: '', body: '', image: null },
  rooms: { heading: '', intro: '' },
  facilities: { heading: '', intro: '' },
  restaurant: { heading: '', description: '', openingHours: [], images: [] },
  gallery: { heading: '', intro: '' },
  promo: { active: false, text: '', linkText: '', linkUrl: '' },
  contact: { phone: '', email: '', whatsapp: '', address: '', mapUrl: '' },
  footer: { about: '', copyright: '' },
  social: { facebook: '', instagram: '', tiktok: '', youtube: '', tripadvisor: '' },
};

/** Deep-merge saved values over defaults, so new fields always exist. */
const merge = (base, saved) => {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return saved ?? base;
  const out = { ...base };
  for (const [k, v] of Object.entries(saved)) {
    out[k] = base && typeof base[k] === 'object' && base[k] !== null && !Array.isArray(base[k]) ? merge(base[k], v) : v;
  }
  return out;
};

export async function getSettings() {
  const doc = await SiteDoc.findById('settings').lean();
  const s = merge(DEFAULT_SETTINGS, doc?.data);
  if (!s.staffEmail) s.staffEmail = config.staffEmail;
  if (!s.bookingEngineUrl) s.bookingEngineUrl = config.bookingEngineUrl;
  return s;
}

export async function getContent() {
  const doc = await SiteDoc.findById('content').lean();
  return merge(DEFAULT_CONTENT, doc?.data);
}

let cache = null;
let cacheAt = 0;
const TTL = 30_000;

/** { rooms, packages, settings }, including inactive items (callers filter). */
export async function getCatalog() {
  if (cache && Date.now() - cacheAt < TTL) return cache;
  const [rooms, packages, settings] = await Promise.all([
    RoomType.find().sort({ sortOrder: 1, pricePerNight: 1 }).lean(),
    Package.find().sort({ sortOrder: 1, pricePerGuest: 1 }).lean(),
    getSettings(),
  ]);
  cache = { rooms, packages, settings };
  cacheAt = Date.now();
  return cache;
}

/** Call after any change to rooms, packages or settings. */
export const invalidateCatalog = () => {
  cache = null;
};

/** Only what guests can book right now. */
export const activeCatalog = (c) => ({
  ...c,
  rooms: c.rooms.filter((r) => r.active),
  packages: c.packages.filter((p) => p.active),
});
