// /api/public — read-only data for the website and the booking engine.
// Only active items, and only the public subset of settings.
import { Router } from 'express';
import { Service, Venue, MenuItem, GalleryImage } from '../models/catalog.js';
import { activeCatalog, getCatalog, getContent } from '../lib/catalog-store.js';
import { availabilityFor } from '../lib/availability.js';
import { packagePrice } from '../catalog.js';
import { parseDay } from '../lib/booking-rules.js';
import { HttpError } from '../lib/validate.js';

export const publicApi = Router();

// Short browser cache: admin changes show on the site within a minute.
publicApi.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'public, max-age=30');
  next();
});

/** Uploaded files are stored as /uploads/...; the website needs the full address. */
const baseUrl = (req) => (process.env.PUBLIC_API_ORIGIN || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
const absolute = (req, url) => (url && url.startsWith('/uploads/') ? `${baseUrl(req)}${url}` : url || '');
const imgs = (req, list) => (list || []).map((i) => ({ url: absolute(req, i.url), alt: i.alt || '' }));
const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null);

function publicSettings(s) {
  return {
    propertyName: s.propertyName,
    location: s.location,
    currency: s.currency,
    depositRate: s.depositRate,
    checkInTime: s.checkInTime,
    checkOutTime: s.checkOutTime,
    transferPrices: s.transferPrices,
    bookingEngineUrl: s.bookingEngineUrl,
  };
}

function publicRoom(req, r) {
  const images = imgs(req, r.images);
  return {
    id: r.slug,
    name: r.name,
    category: r.category,
    sizeSqm: r.sizeSqm,
    view: r.view,
    maxGuests: r.maxGuests,
    bedding: r.bedding,
    pricePerNight: r.pricePerNight,
    shortDescription: r.shortDescription,
    fullDescription: r.fullDescription,
    amenities: r.amenities,
    images,
    image: images[0]?.url || '',
    imageAlt: images[0]?.alt || r.name,
  };
}

function publicPackage(req, p, rooms) {
  const images = imgs(req, p.images);
  const room = rooms.find((r) => r.name === p.recommendedRoom);
  return {
    id: p.slug,
    title: p.title,
    short: p.short,
    name: p.name,
    category: p.category,
    nights: p.nights,
    pricePerGuest: p.pricePerGuest,
    specialPrice: p.specialPrice ?? null,
    price: packagePrice(p),
    summary: p.summary,
    description: p.description,
    inclusions: p.inclusions,
    exclusions: p.exclusions,
    terms: p.terms,
    includesAirportTransfer: p.includesAirportTransfer,
    recommendedRoomId: room?.slug || '',
    recommendedSuiteName: p.recommendedRoom || '',
    capacity: p.capacity,
    availableFrom: day(p.availableFrom),
    availableTo: day(p.availableTo),
    isRoomOnly: p.isRoomOnly,
    images,
    image: images[0]?.url || '',
    imageAlt: images[0]?.alt || p.title,
    files: (p.files || []).map((f) => ({ url: absolute(req, f.url), name: f.name })),
  };
}

/** Everything the website shows. */
publicApi.get('/site', async (req, res) => {
  const catalog = activeCatalog(await getCatalog());
  const [content, services, venues, menu, gallery] = await Promise.all([
    getContent(),
    Service.find({ active: true }).sort({ sortOrder: 1, createdAt: 1 }).lean(),
    Venue.find({ active: true }).sort({ sortOrder: 1, createdAt: 1 }).lean(),
    MenuItem.find({ active: true }).sort({ sortOrder: 1, createdAt: 1 }).lean(),
    GalleryImage.find({ active: true }).sort({ sortOrder: 1, createdAt: 1 }).lean(),
  ]);
  const s = catalog.settings;

  const menuByCategory = s.menuCategories
    .map((category) => ({
      category,
      items: menu.filter((m) => m.category === category).map((m) => ({ name: m.name, origin: m.origin, description: m.description, price: m.price })),
    }))
    .filter((c) => c.items.length);

  const withImages = (obj) => {
    if (!obj || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(withImages);
    const out = {};
    for (const [k, v] of Object.entries(obj)) out[k] = k === 'url' && typeof v === 'string' ? absolute(req, v) : withImages(v);
    return out;
  };

  res.json({
    settings: { ...publicSettings(s), contact: content.contact, social: content.social },
    content: withImages(content),
    rooms: catalog.rooms.map((r) => publicRoom(req, r)),
    packages: catalog.packages.map((p) => publicPackage(req, p, catalog.rooms)),
    services: services.map((sv) => {
      const images = imgs(req, sv.images);
      return {
        id: sv.slug,
        title: sv.title,
        subtitle: sv.subtitle,
        category: sv.category,
        hours: sv.hours,
        description: sv.description,
        highlights: sv.highlights,
        price: sv.price,
        priceUnit: sv.priceUnit,
        available: sv.available,
        availabilityNote: sv.availabilityNote,
        images,
        image: images[0]?.url || '',
        imageAlt: images[0]?.alt || sv.title,
      };
    }),
    restaurant: {
      venues: venues.map((v) => {
        const images = imgs(req, v.images);
        return {
          id: v.slug,
          name: v.name,
          category: v.category,
          hours: v.hours,
          setting: v.setting,
          description: v.description,
          signatureDish: v.signatureDish,
          images,
          image: images[0]?.url || '',
          imageAlt: images[0]?.alt || v.name,
        };
      }),
      menu: menuByCategory,
    },
    gallery: {
      categories: s.galleryCategories.filter((c) => gallery.some((g) => g.category === c)),
      items: gallery.map((g) => ({ id: String(g._id), title: g.title, caption: g.caption, category: g.category, image: absolute(req, g.url), imageAlt: g.alt || g.title })),
    },
  });
});

/** What the booking engine sells, in the shapes its src/lib/hummingbird.ts uses. */
publicApi.get('/catalog', async (req, res) => {
  const catalog = activeCatalog(await getCatalog());
  const s = catalog.settings;
  res.json({
    propertyName: s.propertyName,
    location: s.location,
    currency: s.currency,
    depositRate: s.depositRate,
    checkInTime: s.checkInTime,
    checkOutTime: s.checkOutTime,
    transfers: { 'Airport Pick-up': s.transferPrices.pickup, 'Airport Drop-off': s.transferPrices.dropoff },
    rooms: catalog.rooms.map((r) => {
      const images = imgs(req, r.images);
      return {
        id: r.slug,
        title: r.name,
        people: r.maxGuests,
        pricePerNight: r.pricePerNight,
        bedding: r.bedding,
        sizeSqm: r.sizeSqm,
        image: images[0]?.url || '',
        images: images.map((i) => i.url),
        details: r.shortDescription,
      };
    }),
    packages: catalog.packages.map((p) => ({
      id: p.slug,
      title: p.title,
      short: p.short,
      name: p.name,
      level: p.category || (p.isRoomOnly ? 'No surf package' : ''),
      nights: p.nights,
      pricePerGuest: p.isRoomOnly ? 0 : packagePrice(p),
      regularPrice: p.pricePerGuest,
      info: p.summary,
      includes: p.inclusions,
      exclusions: p.exclusions,
      terms: p.terms,
      includesAirportTransfer: p.includesAirportTransfer,
      capacity: p.capacity,
      availableFrom: day(p.availableFrom),
      availableTo: day(p.availableTo),
      isRoomOnly: p.isRoomOnly,
      recommendedRoom: p.recommendedRoom,
    })),
  });
});

/** GET /availability?checkIn=YYYY-MM-DD&checkOut=YYYY-MM-DD */
publicApi.get('/availability', async (req, res) => {
  const checkIn = parseDay(req.query.checkIn);
  const checkOut = parseDay(req.query.checkOut);
  if (!checkIn || !checkOut || checkOut <= checkIn) throw new HttpError(400, 'Give checkIn and checkOut as YYYY-MM-DD.');
  if ((checkOut - checkIn) / 86_400_000 > 365) throw new HttpError(400, 'Choose a shorter stay.');
  res.setHeader('Cache-Control', 'no-store');
  const catalog = activeCatalog(await getCatalog());
  res.json({
    checkIn: req.query.checkIn,
    checkOut: req.query.checkOut,
    nights: Math.round((checkOut - checkIn) / 86_400_000),
    rooms: await availabilityFor(catalog, checkIn, checkOut),
  });
});
