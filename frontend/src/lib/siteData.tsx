/**
 * Site content, served by the backend API (GET /api/public/site) and managed
 * in the admin.
 *
 * The provider starts with the website's built-in content (src/data/hotelData.ts),
 * so the first render is exactly the original site and the site keeps working
 * when the API is down. Once the API answers, its content replaces the built-in
 * one. The last good answer is kept in sessionStorage so a reload does not
 * flash the built-in content first.
 *
 * Text fields the admin left empty ("") keep the website's built-in text: the
 * components read them as `text.x.y || 'Built-in text'`.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  BOOKING_ADDONS,
  DINING_MENUS,
  FACILITIES,
  GALLERY_CATEGORIES,
  GALLERY_ITEMS,
  RESORT_MEDIA,
  RESTAURANTS,
  ROOMS,
  SURF_PACKAGES,
  type BookingAddon,
  type FacilityExperience,
  type GalleryItem,
  type MenuItem,
  type RestaurantVenue,
  type Room,
  type SurfPackage,
} from '../data/hotelData';
import { apiBaseUrl } from './api';

/* --------------------------------------------------------------------------
   Shapes used by the components
   -------------------------------------------------------------------------- */
export interface SiteImage {
  url: string;
  alt: string;
}

export interface SiteHeading {
  heading: string;
  intro: string;
}

export interface SiteText {
  hero: { eyebrow: string; heading: string; subheading: string; images: SiteImage[] };
  about: { eyebrow: string; heading: string; body: string; image: SiteImage | null };
  rooms: SiteHeading;
  facilities: SiteHeading;
  gallery: SiteHeading;
  restaurant: {
    heading: string;
    description: string;
    openingHours: { label: string; hours: string }[];
    images: SiteImage[];
  };
  footer: { about: string; copyright: string };
}

export interface SiteContact {
  phone: string;
  email: string;
  whatsapp: string;
  address: string;
  mapUrl: string;
}

export interface SiteSocialLink {
  key: string;
  label: string;
  url: string;
}

export interface SitePromo {
  text: string;
  linkText: string;
  linkUrl: string;
}

export interface SiteData {
  /** Where the content came from. */
  source: 'built-in' | 'api';
  rooms: Room[];
  /** Room categories present, in display order (without 'All'). */
  roomCategories: string[];
  facilities: FacilityExperience[];
  diningMenus: Record<string, MenuItem[]>;
  /** Menu categories present, in display order. */
  menuCategories: string[];
  restaurants: RestaurantVenue[];
  galleryItems: GalleryItem[];
  /** Gallery categories present, in display order (without 'All'). */
  galleryCategories: string[];
  surfPackages: SurfPackage[];
  /** Package levels present, in display order (without 'All Levels'). */
  surfLevels: string[];
  bookingAddons: BookingAddon[];
  /** Admin-managed texts; an empty string means "keep the built-in text". */
  text: SiteText;
  /** Contact details; an empty string means "keep the built-in detail". */
  contact: SiteContact;
  /** Only the social networks that have a link. */
  social: SiteSocialLink[];
  /** The promotion banner, when one is active. */
  promo: SitePromo | null;
  checkInTime: string;
  checkOutTime: string;
}

/* --------------------------------------------------------------------------
   Built-in content (the fallback)
   -------------------------------------------------------------------------- */
const unique = (values: string[]) => Array.from(new Set(values.filter(Boolean)));

const EMPTY_HEADING: SiteHeading = { heading: '', intro: '' };

const EMPTY_TEXT: SiteText = {
  hero: { eyebrow: '', heading: '', subheading: '', images: [] },
  about: { eyebrow: '', heading: '', body: '', image: null },
  rooms: EMPTY_HEADING,
  facilities: EMPTY_HEADING,
  gallery: EMPTY_HEADING,
  restaurant: { heading: '', description: '', openingHours: [], images: [] },
  footer: { about: '', copyright: '' },
};

const EMPTY_CONTACT: SiteContact = { phone: '', email: '', whatsapp: '', address: '', mapUrl: '' };

/** The six masonry shapes of the built-in gallery, reused in order for API photos. */
const GALLERY_ASPECT_CLASSES = GALLERY_ITEMS.map((item) => item.aspectClass);

/** Shown when an API item has no photo. */
const PLACEHOLDER_IMAGE = RESORT_MEDIA.entrance;

export const BUILT_IN_SITE_DATA: SiteData = {
  source: 'built-in',
  rooms: ROOMS,
  roomCategories: unique(ROOMS.map((r) => r.category)),
  facilities: FACILITIES,
  diningMenus: DINING_MENUS,
  menuCategories: Object.keys(DINING_MENUS),
  restaurants: RESTAURANTS,
  galleryItems: GALLERY_ITEMS,
  galleryCategories: GALLERY_CATEGORIES,
  surfPackages: SURF_PACKAGES,
  surfLevels: unique(SURF_PACKAGES.map((p) => p.level)),
  bookingAddons: BOOKING_ADDONS,
  text: EMPTY_TEXT,
  contact: EMPTY_CONTACT,
  social: [],
  promo: null,
  checkInTime: '14:00',
  checkOutTime: '11:00',
};

/* --------------------------------------------------------------------------
   API → website mapping (defensive: the API is read as untyped JSON)
   -------------------------------------------------------------------------- */
type Raw = Record<string, unknown>;

const obj = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string =>
  typeof v === 'string' ? v.trim() : typeof v === 'number' && Number.isFinite(v) ? String(v) : '';
const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : 0;
};
const numOrNull = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const strs = (v: unknown): string[] => list(v).map(str).filter(Boolean);
const images = (v: unknown): SiteImage[] =>
  list(v)
    .map((i) => (typeof i === 'string' ? { url: i.trim(), alt: '' } : { url: str(obj(i).url), alt: str(obj(i).alt) }))
    .filter((i) => i.url);
const image = (v: unknown): SiteImage | null => images([v])[0] ?? null;
const pad2 = (n: number) => String(n).padStart(2, '0');

/** Picks an item's main photo: `image`, else the first of `images`, else a placeholder. */
function mainImage(raw: Raw, fallbackAlt: string): { image: string; imageAlt: string; images: SiteImage[] } {
  const all = images(raw.images);
  const url = str(raw.image) || all[0]?.url || PLACEHOLDER_IMAGE;
  const alt = str(raw.imageAlt) || all[0]?.alt || fallbackAlt;
  return { image: url, imageAlt: alt, images: all };
}

/** An API list mapped to website items; an empty list keeps the built-in items. */
function mapList<T>(raw: unknown, map: (item: Raw, index: number) => T | null, builtIn: T[]): T[] {
  const mapped = list(raw)
    .map((item, i) => map(obj(item), i))
    .filter((item): item is T => item !== null);
  return mapped.length ? mapped : builtIn;
}

function mapRoom(r: Raw, i: number): Room | null {
  const name = str(r.name);
  if (!name) return null;
  const { image: img, imageAlt, images: all } = mainImage(r, name);
  return {
    id: str(r.id) || `room-${i + 1}`,
    name,
    category: str(r.category) || 'Rooms',
    sizeSqm: num(r.sizeSqm),
    view: str(r.view),
    maxGuests: num(r.maxGuests) || 2,
    bedding: str(r.bedding),
    pricePerNight: num(r.pricePerNight),
    shortDescription: str(r.shortDescription),
    fullDescription: str(r.fullDescription) || str(r.shortDescription),
    amenities: strs(r.amenities),
    image: img,
    imageAlt,
    images: all,
  };
}

function mapPackage(p: Raw, i: number): SurfPackage | null {
  if (p.isRoomOnly === true) return null;
  const title = str(p.title) || str(p.name);
  if (!title) return null;
  const regular = num(p.pricePerGuest);
  const special = numOrNull(p.specialPrice);
  const onOffer = special !== null && special < regular;
  const effective = numOrNull(p.price) ?? (onOffer ? special : regular);
  const file = list(p.files)
    .map(obj)
    .find((f) => str(f.url));
  const { image: img, imageAlt } = mainImage(p, title);
  const exclusions = strs(p.exclusions);
  const terms = str(p.terms);
  return {
    id: str(p.id) || `package-${i + 1}`,
    title,
    level: str(p.category) || 'Surf Package',
    nights: num(p.nights),
    recommendedRoomId: str(p.recommendedRoomId),
    recommendedSuiteName: str(p.recommendedSuiteName),
    pricePerGuest: effective,
    summary: str(p.summary) || str(p.short) || str(p.description),
    inclusions: strs(p.inclusions),
    image: img,
    imageAlt,
    ...(onOffer && regular > effective ? { regularPrice: regular } : {}),
    ...(exclusions.length ? { exclusions } : {}),
    ...(terms ? { terms } : {}),
    ...(file ? { brochure: { url: str(file.url), name: str(file.name) || 'Package Brochure' } } : {}),
  };
}

function mapService(s: Raw, i: number): FacilityExperience | null {
  const title = str(s.title);
  if (!title) return null;
  const { image: img, imageAlt } = mainImage(s, title);
  return {
    id: str(s.id) || `service-${i + 1}`,
    number: pad2(i + 1),
    title,
    subtitle: str(s.subtitle),
    hours: str(s.hours),
    description: str(s.description),
    highlights: strs(s.highlights),
    image: img,
    imageAlt,
    available: s.available !== false,
    availabilityNote: str(s.availabilityNote),
    price: numOrNull(s.price),
    priceUnit: str(s.priceUnit),
  };
}

function mapVenue(v: Raw, i: number): RestaurantVenue | null {
  const name = str(v.name);
  if (!name) return null;
  const { image: img, imageAlt } = mainImage(v, name);
  return {
    id: str(v.id) || `venue-${i + 1}`,
    name,
    category: str(v.category),
    hours: str(v.hours),
    setting: str(v.setting),
    description: str(v.description),
    signatureDish: str(v.signatureDish),
    image: img,
    imageAlt,
  };
}

function mapGalleryItem(g: Raw, i: number): GalleryItem | null {
  const title = str(g.title);
  const { image: img, imageAlt } = mainImage(g, title || 'Hummingbird Surf House');
  if (!str(g.image) && !images(g.images).length) return null;
  return {
    id: str(g.id) || `gallery-${i + 1}`,
    title,
    caption: str(g.caption),
    category: str(g.category) || 'Property',
    image: img,
    imageAlt,
    aspectClass: GALLERY_ASPECT_CLASSES[i % GALLERY_ASPECT_CLASSES.length],
  };
}

const SOCIAL_NETWORKS: { key: string; label: string }[] = [
  { key: 'instagram', label: 'Instagram' },
  { key: 'facebook', label: 'Facebook' },
  { key: 'tiktok', label: 'TikTok' },
  { key: 'youtube', label: 'YouTube' },
  { key: 'tripadvisor', label: 'Tripadvisor' },
];

const absoluteUrl = (url: string) => (/^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url.replace(/^\/+/, '')}`);

/** Maps the /api/public/site answer to the website's content. Throws when it is not a site answer. */
export function mapSiteResponse(json: unknown): SiteData {
  const root = obj(json);
  if (!Object.keys(root).length || (!root.settings && !root.content)) {
    throw new Error('Unexpected response shape');
  }
  const settings = obj(root.settings);
  const content = obj(root.content);

  // Rooms, packages, services
  const rooms = mapList(root.rooms, mapRoom, ROOMS);
  const surfPackages = mapList(root.packages, mapPackage, SURF_PACKAGES);
  const facilities = mapList(root.services, mapService, FACILITIES);

  // Restaurant: venues and menu
  const restaurant = obj(root.restaurant);
  const restaurants = mapList(restaurant.venues, mapVenue, RESTAURANTS);
  const apiMenus: Record<string, MenuItem[]> = {};
  for (const section of list(restaurant.menu).map(obj)) {
    const category = str(section.category);
    const items = list(section.items)
      .map(obj)
      .map((m) => ({ name: str(m.name), origin: str(m.origin), description: str(m.description), price: num(m.price) }))
      .filter((m) => m.name);
    if (category && items.length) apiMenus[category] = [...(apiMenus[category] ?? []), ...items];
  }
  const diningMenus = Object.keys(apiMenus).length ? apiMenus : DINING_MENUS;

  // Gallery
  const gallery = obj(root.gallery);
  const galleryItems = mapList(gallery.items, mapGalleryItem, GALLERY_ITEMS);
  const presentGalleryCategories = unique(galleryItems.map((g) => g.category));
  const galleryCategories =
    galleryItems === GALLERY_ITEMS
      ? GALLERY_CATEGORIES
      : unique([
          ...strs(gallery.categories).filter((c) => presentGalleryCategories.includes(c)),
          ...presentGalleryCategories,
        ]);

  // Booking add-ons: the airport transfer takes the pick-up price
  const pickup = num(obj(settings.transferPrices).pickup);
  const bookingAddons = BOOKING_ADDONS.map((a) => (a.id === 'chauffeur' && pickup > 0 ? { ...a, price: pickup } : a));

  // Texts
  const hero = obj(content.hero);
  const about = obj(content.about);
  const heading = (v: unknown): SiteHeading => ({ heading: str(obj(v).heading), intro: str(obj(v).intro) });
  const rest = obj(content.restaurant);
  const footer = obj(content.footer);
  const text: SiteText = {
    hero: {
      eyebrow: str(hero.eyebrow),
      heading: str(hero.heading),
      subheading: str(hero.subheading),
      images: images(hero.images),
    },
    about: {
      eyebrow: str(about.eyebrow),
      heading: str(about.heading),
      body: str(about.body),
      image: image(about.image),
    },
    rooms: heading(content.rooms),
    facilities: heading(content.facilities),
    gallery: heading(content.gallery),
    restaurant: {
      heading: str(rest.heading),
      description: str(rest.description),
      openingHours: list(rest.openingHours)
        .map(obj)
        .map((h) => ({ label: str(h.label), hours: str(h.hours) }))
        .filter((h) => h.label && h.hours),
      images: images(rest.images),
    },
    footer: { about: str(footer.about), copyright: str(footer.copyright) },
  };

  // Contact & social: settings first, then the content copy
  const sc = obj(settings.contact);
  const cc = obj(content.contact);
  const pick = (key: keyof SiteContact) => str(sc[key]) || str(cc[key]);
  const contact: SiteContact = {
    phone: pick('phone'),
    email: pick('email'),
    whatsapp: pick('whatsapp'),
    address: pick('address'),
    mapUrl: pick('mapUrl'),
  };
  const ss = obj(settings.social);
  const cs = obj(content.social);
  const social = SOCIAL_NETWORKS.map(({ key, label }) => ({ key, label, url: str(ss[key]) || str(cs[key]) }))
    .filter((s) => s.url)
    .map((s) => ({ ...s, url: absoluteUrl(s.url) }));

  // Promotion banner
  const promoRaw = obj(content.promo);
  const promo: SitePromo | null =
    promoRaw.active === true && str(promoRaw.text)
      ? { text: str(promoRaw.text), linkText: str(promoRaw.linkText), linkUrl: str(promoRaw.linkUrl) }
      : null;

  return {
    source: 'api',
    rooms,
    roomCategories: unique(rooms.map((r) => r.category)),
    facilities,
    diningMenus,
    menuCategories: Object.keys(diningMenus),
    restaurants,
    galleryItems,
    galleryCategories,
    surfPackages,
    surfLevels: unique(surfPackages.map((p) => p.level)),
    bookingAddons,
    text,
    contact,
    social,
    promo,
    checkInTime: str(settings.checkInTime) || BUILT_IN_SITE_DATA.checkInTime,
    checkOutTime: str(settings.checkOutTime) || BUILT_IN_SITE_DATA.checkOutTime,
  };
}

/* --------------------------------------------------------------------------
   Provider & hook
   -------------------------------------------------------------------------- */
const CACHE_KEY = 'hsh.site.v1';
const PROMO_DISMISSED_KEY = 'hsh.promo.dismissed';
const FETCH_TIMEOUT_MS = 6000;

let warned = false;
function warnOnce(message: string, error?: unknown) {
  if (warned) return;
  warned = true;
  console.warn(`[site] ${message} — showing the built-in content.`, error ?? '');
}

function readCache(): SiteData | null {
  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY);
    return raw ? mapSiteResponse(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function sessionGet(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function sessionSet(key: string, value: string) {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    /* storage unavailable (private mode, quota): not needed to work */
  }
}

interface SiteDataContextValue extends SiteData {
  /** True while the promotion banner is shown (active and not dismissed). */
  promoVisible: boolean;
  dismissPromo: () => void;
}

const SiteDataContext = createContext<SiteDataContextValue | null>(null);

export function SiteDataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<SiteData>(() => readCache() ?? BUILT_IN_SITE_DATA);
  const [dismissedPromo, setDismissedPromo] = useState<string | null>(() => sessionGet(PROMO_DISMISSED_KEY));

  useEffect(() => {
    const controller = new AbortController();
    let done = false;
    const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    fetch(`${apiBaseUrl()}/api/public/site`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json: unknown) => {
        const mapped = mapSiteResponse(json);
        if (done) return;
        setData(mapped);
        sessionSet(CACHE_KEY, JSON.stringify(json));
      })
      .catch((error: unknown) => {
        if (done) return; // unmounted
        warnOnce('Could not load the site content from the API', error);
      })
      .finally(() => window.clearTimeout(timer));

    return () => {
      done = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const dismissPromo = useCallback(() => {
    const text = data.promo?.text ?? '';
    setDismissedPromo(text);
    sessionSet(PROMO_DISMISSED_KEY, text);
  }, [data.promo]);

  const value = useMemo<SiteDataContextValue>(
    () => ({
      ...data,
      promoVisible: Boolean(data.promo) && dismissedPromo !== data.promo?.text,
      dismissPromo,
    }),
    [data, dismissedPromo, dismissPromo]
  );

  return <SiteDataContext.Provider value={value}>{children}</SiteDataContext.Provider>;
}

/** The site content: the API's when it has answered, else the built-in content. */
export function useSiteData(): SiteDataContextValue {
  const value = useContext(SiteDataContext);
  // Outside the provider (e.g. an isolated component preview) the built-in content is used.
  return value ?? { ...BUILT_IN_SITE_DATA, promoVisible: false, dismissPromo: () => {} };
}

/* --------------------------------------------------------------------------
   Text helpers
   -------------------------------------------------------------------------- */

/**
 * Renders an admin heading in the site's style: the last word set in italic
 * with the accent colour ("Our *Rooms*"). Wrap words in *asterisks* to choose
 * the accented part yourself.
 */
export function accentTitle(text: string, accentClassName = ''): ReactNode {
  const cls = `italic ${accentClassName}`.trim();
  if (text.includes('*')) {
    const parts = text.split(/\*([^*]+)\*/);
    return (
      <>
        {parts.map((part, i) =>
          i % 2 === 1 ? (
            <span key={i} className={cls}>
              {part}
            </span>
          ) : (
            part.replace(/\*/g, '')
          )
        )}
      </>
    );
  }
  const words = text.trim().split(/\s+/);
  const last = words.pop() ?? '';
  return (
    <>
      {words.length ? `${words.join(' ')} ` : ''}
      <span className={cls}>{last}</span>
    </>
  );
}

/** Plain text of a heading (asterisk markers removed), e.g. for aria-label. */
export const plainTitle = (text: string) => text.replace(/\*/g, '');

/** Splits an admin text block into paragraphs (blank lines, else single line breaks). */
export function paragraphs(text: string): string[] {
  const byBlank = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return byBlank.length > 1 ? byBlank : text.split(/\n/).map((p) => p.trim()).filter(Boolean);
}

/** A tel: link from a displayed phone number. */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** A WhatsApp chat link from a number (or a ready-made link). */
export const whatsappHref = (value: string) =>
  /^https?:\/\//i.test(value) ? value : `https://wa.me/${value.replace(/[^\d]/g, '')}`;

/** Picks the active tab: the chosen one while it still exists, else the preferred/first one. */
export function activeOption<T extends string>(options: readonly T[], chosen: T, preferred?: T): T {
  if (options.includes(chosen)) return chosen;
  if (preferred !== undefined && options.includes(preferred)) return preferred;
  return options[0] ?? chosen;
}
