// src/lib/hummingbird.ts
//
// THE SINGLE SOURCE OF TRUTH for what this booking engine sells: Hummingbird
// Surf House's rooms, surf packages, transfer prices and the pricing rule.
//
// The catalog (rooms, packages, prices, deposit, times, transfers) is loaded
// from the booking API at startup — GET /public/catalog, see src/lib/catalog.ts
// and applyCatalog() below. The values written in this file are the BUILT-IN
// FALLBACK, used as they are when the API cannot be reached. ROOMS and
// PACKAGES are filled in place and the scalar settings are `let` exports
// (live bindings), so every synchronous call site sees the API values.
//
// The booking steps identify rooms and packages by their TITLE strings
// ("2 x Family Room", "1 x Learn to Surf Package") — that is how selections are
// stored between steps — so every lookup in this file is by title.

export let PROPERTY_NAME = 'Hummingbird Surf House';
export let PROPERTY_LOCATION = 'Denipitiya, Weligama, Sri Lanka';

/** Address of the main website, for the logo and "back to website" links. */
const CONFIGURED_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '');
export const SITE_URL = CONFIGURED_SITE_URL || 'http://localhost:3000';

/**
 * The website's address as seen from this browser. Without
 * NEXT_PUBLIC_SITE_URL it is port 3000 on the host this page was opened on, so
 * "Back to website" also works from another device on the network.
 */
export function siteUrl(): string {
  if (CONFIGURED_SITE_URL || typeof window === 'undefined') return SITE_URL;
  return `${window.location.protocol}//${window.location.hostname}:3000`;
}

export const CURRENCY_CODE = 'USD';
export const CURRENCY_SYMBOL = '$';
/** Round to whole cents. */
export const toCents = (amount: number) => Math.round(Number(amount || 0) * 100) / 100;

/** "$320" for whole amounts, "$956.67" otherwise: never "$956.7". */
export const money = (amount: number) => {
  const value = toCents(amount);
  return `${CURRENCY_SYMBOL}${value.toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
};

/** Standard times, as published in the website footer. */
export let CHECK_IN_TIME = '14:00';
export let CHECK_OUT_TIME = '11:00';

/**
 * Deposit taken at checkout, as a share of the total. Carried over from the
 * booking engine this was adapted from; NOT yet confirmed as Hummingbird's
 * policy. Change it here and every page follows.
 */
export let DEPOSIT_RATE = 0.25;
export const depositFor = (total: number) => toCents(Number(total || 0) * DEPOSIT_RATE);
export const balanceAfterDeposit = (total: number) => toCents(Number(total || 0) - depositFor(total));

/* ------------------------------------------------------------------ rooms */

export type HbRoom = {
  id: number;
  title: string;
  /** How many guests the room sleeps. */
  people: number;
  /** USD per room, per night. */
  pricePerNight: number;
  bedding: string;
  sizeSqm: number;
  image: string;
  images: string[];
  details: string;
  /** The API's id for the room (its slug). Not set on the built-in rooms. */
  slug?: string;
};

const photo = (n: string) => `/rooms/humming-bird-surf-house-bedroom-${n}.jpg`;

export const ROOMS: HbRoom[] = [
  {
    id: 1,
    title: 'Standard Double Room',
    people: 2,
    pricePerNight: 35,
    bedding: '1 Double Bed',
    sizeSqm: 18,
    image: photo('01'),
    images: [photo('01')],
    details:
      'A simple, comfortable air-conditioned room with a double bed, desk, and private bathroom. Ideal for surfers and couples.',
  },
  {
    id: 2,
    title: 'Deluxe Double Room',
    people: 2,
    pricePerNight: 45,
    bedding: '1 Large Double Bed',
    sizeSqm: 22,
    image: photo('05'),
    images: [photo('05')],
    details:
      'A slightly larger double room looking onto the garden, with a desk, air conditioning, and private bathroom.',
  },
  {
    id: 4,
    title: 'Family Room',
    people: 4,
    pricePerNight: 70,
    bedding: '1 Double Bed + 2 Single Beds',
    sizeSqm: 30,
    image: photo('03'),
    images: [photo('03')],
    details:
      'A spacious family room sleeping up to four, with air conditioning, a desk, and a private bathroom.',
  },
];

export const findRoom = (title: string | null | undefined) =>
  ROOMS.find((room) => room.title === (title || '').trim());

/** How many guests one room of this type sleeps (1 if the title is unknown). */
export const getRoomCapacity = (title: string | null | undefined) => findRoom(title)?.people ?? 1;

/* --------------------------------------------------------------- packages */

export type HbPackage = {
  id: string;
  /** `${title} ${short}` is the name stored with a selection. */
  title: string;
  short: string;
  level: string;
  /** Nights the package price covers. 0 for the room-only stay. */
  nights: number;
  /** USD per guest for the whole package. 0 for the room-only stay. */
  pricePerGuest: number;
  info: string;
  includes: string[];
  /** The package price already covers a round-trip airport transfer. */
  includesAirportTransfer?: boolean;
  /** The room-only stay (exactly one package). */
  isRoomOnly?: boolean;
  /** Price before a special offer; shown struck through when above pricePerGuest. */
  regularPrice?: number;
  exclusions?: string[];
  terms?: string;
  /** Most guests on this package in one booking; 0 or unset = no limit. */
  capacity?: number;
  /** Check-in dates the package is sold for, 'YYYY-MM-DD' (inclusive); null = open. */
  availableFrom?: string | null;
  availableTo?: string | null;
  /** Title of the room the package is sold with. */
  recommendedRoom?: string;
};

/** Name of the room-only package (`packageName` of it). */
export let ROOM_ONLY = 'Room Only Stay';

export const PACKAGES: HbPackage[] = [
  {
    id: 'room-only',
    title: 'Room Only',
    short: 'Stay',
    level: 'No surf package',
    nights: 0,
    pricePerGuest: 0,
    isRoomOnly: true,
    info: 'Just the room, at the nightly room rate. Surf lessons and board rental can be arranged at the house.',
    includes: [
      'Air-conditioned room with private bathroom',
      'Free WiFi and parking',
      'Garden and on-site restaurant',
      'Weligama Beach a 15-minute walk away',
    ],
  },
  {
    id: 'learn-to-surf',
    title: 'Learn to Surf',
    short: 'Package',
    level: 'Beginner',
    nights: 3,
    pricePerGuest: 180,
    info: 'A simple introduction to surfing on Weligama’s gentle beach break, with daily lessons and comfortable rooms to rest in.',
    includes: [
      '3 nights accommodation',
      '3 surf lessons (80 minutes each)',
      'Surfboard & rashguard included',
      'Daily breakfast',
    ],
  },
  {
    id: 'surf-weekend',
    title: 'Surf Weekend',
    short: 'Package',
    level: 'Intermediate',
    nights: 4,
    pricePerGuest: 260,
    info: 'A short break with morning and evening surf sessions, relaxed garden afternoons, and local food.',
    includes: [
      '4 nights accommodation',
      '4 guided surf sessions',
      'Board rental included',
      'Daily breakfast & one rice and curry dinner',
    ],
  },
  {
    id: 'surf-progression-week',
    title: 'Surf Progression Week',
    short: 'Package',
    level: 'Intermediate',
    nights: 5,
    pricePerGuest: 320,
    info: 'For surfers ready to move beyond the beach break, with guided sessions at nearby reef and point breaks.',
    includes: [
      '5 nights accommodation',
      '4 guided surf sessions at nearby breaks',
      'Board rental for the whole stay',
      'Daily breakfast',
    ],
  },
  {
    id: 'family-surf-holiday',
    title: 'Family Surf Holiday',
    short: 'Package',
    level: 'Private Guiding',
    nights: 7,
    pricePerGuest: 520,
    info: 'A week-long stay with private surf lessons for all levels and an airport transfer included.',
    includes: [
      '7 nights accommodation',
      '5 private surf lessons',
      'Round-trip airport transfer',
      'Daily breakfast',
    ],
    includesAirportTransfer: true,
  },
];

/** The name a package is stored and looked up by. */
export const packageName = (pkg: HbPackage) => `${pkg.title} ${pkg.short}`;

export const findPackage = (name: string | null | undefined) =>
  PACKAGES.find((pkg) => packageName(pkg) === (name || '').trim());

/** Does this package include surf lessons (and so need a surf level)? */
export const isSurfPackage = (name: string | null | undefined) => {
  const pkg = findPackage(name);
  return Boolean(pkg && !pkg.isRoomOnly);
};

/**
 * Is the package sold for a stay starting on `checkInIso` ('YYYY-MM-DD')?
 * Without a check-in date, or without a window, it is.
 */
export const packageAvailableOn = (pkg: HbPackage, checkInIso: string | null | undefined) => {
  if (!checkInIso) return true;
  if (pkg.availableFrom && checkInIso < pkg.availableFrom) return false;
  if (pkg.availableTo && checkInIso > pkg.availableTo) return false;
  return true;
};

/** Most guests this package can be booked for at once (Infinity = no limit). */
export const packageCapacity = (pkg: HbPackage) =>
  pkg.capacity && pkg.capacity > 0 ? pkg.capacity : Infinity;

/* ------------------------------------------------- package chosen on website */

/**
 * A guest who presses "Reserve Surf Package" on the website has already chosen
 * a package (and the room it is sold with). The booking then needs only dates
 * and a number of guests: the Room and Package steps are skipped.
 *
 * Stored under this key by the entry page, read by the Date step.
 */
export const PACKAGE_PRESET_KEY = 'hbPackagePreset';
/** Most guests one package booking can be made for online. */
export const PRESET_MAX_GUESTS = 8;

export type PackagePreset = { pkg: HbPackage; room: HbRoom };

/** Match the website's package and room titles to what this engine sells. */
export function resolvePackagePreset(
  packageTitle: string | null | undefined,
  roomTitle: string | null | undefined,
): PackagePreset | null {
  const wanted = (packageTitle || '').trim().toLowerCase();
  if (!wanted) return null;
  const pkg = PACKAGES.find(
    (p) => !p.isRoomOnly && (p.title.toLowerCase() === wanted || packageName(p).toLowerCase() === wanted),
  );
  if (!pkg) return null;
  const room = findRoom(roomTitle) ?? findRoom(pkg.recommendedRoom) ?? ROOMS[0];
  if (!room) return null;
  return { pkg, room };
}

/** Most guests a preset (website) package booking can be made for. */
export const presetMaxGuests = (preset: PackagePreset | null) =>
  Math.max(1, Math.min(PRESET_MAX_GUESTS, preset ? packageCapacity(preset.pkg) : PRESET_MAX_GUESTS));

export function readPackagePreset(): PackagePreset | null {
  try {
    const raw = JSON.parse(localStorage.getItem(PACKAGE_PRESET_KEY) || 'null');
    return raw ? resolvePackagePreset(raw.package, raw.room) : null;
  } catch {
    return null;
  }
}

/**
 * Save the room and package selection for a preset booking, in exactly the
 * form the Room and Package steps save theirs, so every later step (and those
 * two steps, if the guest goes back to change something) reads it unchanged.
 */
export function savePresetSelection(preset: PackagePreset, guests: number): void {
  const rooms = Math.ceil(guests / preset.room.people);
  const amounts = PACKAGES.map((p) => (p.id === preset.pkg.id ? guests : 0));
  localStorage.setItem('peopleCount', String(guests));
  localStorage.setItem('selectedRooms', JSON.stringify([`${rooms} x ${preset.room.title}`]));
  localStorage.setItem('amounts', JSON.stringify(amounts));
  localStorage.setItem('selectedPackages', JSON.stringify([`${guests} x ${packageName(preset.pkg)}`]));
  localStorage.removeItem('travellerInfo');
  localStorage.removeItem('totalPrice');
  localStorage.removeItem('addons');
}
/* -------------------------------------------------------------- transfers */

/** USD per vehicle, each way (website: "Airport Transfer", $25). */
export let AIRPORT_PICKUP_PRICE = 25;
export let AIRPORT_DROP_PRICE = 25;

/** Names the two transfers are stored and looked up by. */
export const PICKUP_TITLE = 'Airport Pick-up';
export const DROPOFF_TITLE = 'Airport Drop-off';

/**
 * True when a guest in the booking is on a package that already includes a
 * round-trip airport transfer. The transfer is then not charged again.
 */
export const bookingIncludesTransfer = (travellers: Array<{ package?: string }>) =>
  travellers.some((t) => Boolean(findPackage(t.package)?.includesAirportTransfer));

/* ---------------------------------------------------------------- pricing */

export type PricedTraveller = {
  room: string;
  package: string;
  /** Which physical room this guest is in (0, 1, 2…). */
  roomNo?: number;
  firstName?: string;
  lastName?: string;
};

/** One guest's part of the total, shown in the booking summary. */
export type PriceLine = { label: string; detail: string; amount: number };

export const nightsBetween = (start: string, end: string): number => {
  if (!start || !end) return 0;
  const a = new Date(start);
  const b = new Date(end);
  a.setHours(12, 0, 0, 0);
  b.setHours(12, 0, 0, 0);
  const nights = Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
  return Number.isFinite(nights) && nights > 0 ? nights : 0;
};

/**
 * Total for the stay, in USD.
 *
 * THE RULE (confirmed by the property, 7 Dec 2026: the package price includes
 * the room for the package's nights; extra nights cost only the room price)
 *   - A room costs its nightly rate, shared equally by the guests in it.
 *   - A guest on "Room Only" pays their share of the room for every night.
 *   - A guest on a surf package pays the package price, which already covers
 *     the package's nights of accommodation; nights beyond that are charged at
 *     their share of the room rate.
 *
 * So a room booked room-only costs exactly rate x nights, and a surf package
 * booked for its own length costs exactly its advertised per-guest price.
 *
 * A guest with no package chosen yet is not counted. `missing` reports a room
 * or package this file does not know, so a bad name can never price as 0
 * silently.
 */
export function priceBooking(travellers: PricedTraveller[], nights: number) {
  let total = 0;
  let missing = false;
  const lines: PriceLine[] = [];
  const nightsText = (n: number) => `${n} ${n === 1 ? 'night' : 'nights'}`;

  const occupants: Record<string, number> = {};
  travellers.forEach((t, i) => {
    const key = `${t.room}#${t.roomNo ?? i}`;
    occupants[key] = (occupants[key] || 0) + 1;
  });

  travellers.forEach((t, i) => {
    if (!t.package) return;
    const room = findRoom(t.room);
    const pkg = findPackage(t.package);
    if (!room || !pkg) {
      missing = true;
      return;
    }
    const sharing = occupants[`${t.room}#${t.roomNo ?? i}`] || 1;
    const share = room.pricePerNight / sharing;
    const shareText =
      sharing > 1
        ? `${money(share)} per night (${room.title}, ${money(room.pricePerNight)} shared by ${sharing} guests)`
        : `${money(share)} per night (${room.title})`;
    const name = `${t.firstName || ''} ${t.lastName || ''}`.trim();
    const label = name ? `Guest ${i + 1} · ${name}` : `Guest ${i + 1}`;

    let amount: number;
    let detail: string;
    // Same test as the API's re-pricing (backend src/catalog.js).
    if (!pkg.isRoomOnly && pkg.pricePerGuest > 0) {
      const extra = Math.max(0, nights - pkg.nights);
      amount = pkg.pricePerGuest + extra * share;
      detail =
        `${packageName(pkg)}: ${money(pkg.pricePerGuest)}, ${nightsText(pkg.nights)} included` +
        (extra > 0 ? `. Plus ${nightsText(extra)} at ${shareText}` : '');
    } else {
      amount = nights * share;
      detail = `Room only: ${nightsText(nights)} at ${shareText}`;
    }
    // Each guest's amount is rounded to the cent and the total is the sum of
    // those amounts, so the lines a guest sees always add up to the total.
    amount = toCents(amount);
    lines.push({ label, detail, amount });
    total += amount;
  });

  return { total: toCents(total), missing, lines };
}

/**
 * Spread `people` guests over the chosen rooms: one guest per room first, then
 * fill the remaining beds in order. Returns the number of guests in each room.
 */
export function assignGuests(roomTitles: string[], people: number): number[] {
  const counts = roomTitles.map(() => 0);
  let left = people;
  roomTitles.forEach((_, i) => {
    if (left > 0) {
      counts[i] = 1;
      left -= 1;
    }
  });
  roomTitles.forEach((title, i) => {
    const space = getRoomCapacity(title) - counts[i];
    const add = Math.max(0, Math.min(space, left));
    counts[i] += add;
    left -= add;
  });
  return counts;
}

/* ------------------------------------------------------- catalog from API */

/** The shape of GET /public/catalog (see src/lib/catalog.ts). */
export type ApiCatalog = {
  propertyName?: string;
  location?: string;
  currency?: string;
  depositRate?: number;
  checkInTime?: string;
  checkOutTime?: string;
  transfers?: Record<string, number>;
  rooms: Array<{
    id?: string | number;
    title: string;
    people: number;
    pricePerNight: number;
    bedding?: string;
    sizeSqm?: number;
    image?: string;
    images?: string[];
    details?: string;
  }>;
  packages: Array<{
    id?: string | number;
    title: string;
    short?: string;
    name?: string;
    level?: string;
    nights?: number;
    pricePerGuest?: number;
    regularPrice?: number;
    info?: string;
    includes?: string[];
    exclusions?: string[];
    terms?: string;
    includesAirportTransfer?: boolean;
    capacity?: number;
    availableFrom?: string | null;
    availableTo?: string | null;
    isRoomOnly?: boolean;
    recommendedRoom?: string;
  }>;
};

const num = (v: unknown, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};
const str = (v: unknown, fallback = '') => (typeof v === 'string' && v.trim() ? v.trim() : fallback);
const strList = (v: unknown) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : [];
const isoDay = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);

/**
 * Replace the built-in catalog with the API's. Returns false (and changes
 * nothing) when the data is not usable: no rooms, no packages, or no
 * room-only package. ROOMS and PACKAGES keep their identity — they are filled
 * in place — so modules that captured them keep working.
 */
export function applyCatalog(data: ApiCatalog | null | undefined): boolean {
  if (!data || !Array.isArray(data.rooms) || !Array.isArray(data.packages)) return false;

  const rooms: HbRoom[] = data.rooms
    .filter((r) => r && str(r.title) && Number.isFinite(Number(r.pricePerNight)))
    .map((r, i) => {
      const images = strList(r.images);
      const image = str(r.image, images[0] || '');
      return {
        // Numeric ids, as the Room step keys its counters by number; the
        // API's own id is kept as `slug`. Selections are stored by title.
        id: i + 1,
        slug: r.id === undefined ? undefined : String(r.id),
        title: str(r.title),
        people: Math.max(1, Math.round(num(r.people, 1))),
        pricePerNight: num(r.pricePerNight, 0),
        bedding: str(r.bedding),
        sizeSqm: num(r.sizeSqm, 0),
        image,
        images: images.length ? images : image ? [image] : [],
        details: str(r.details),
      };
    });

  const packages: HbPackage[] = data.packages
    .filter((p) => p && str(p.title))
    .map((p, i) => {
      const isRoomOnly = Boolean(p.isRoomOnly);
      const pricePerGuest = isRoomOnly ? 0 : num(p.pricePerGuest, 0);
      return {
        id: p.id === undefined ? `package-${i + 1}` : String(p.id),
        title: str(p.title),
        short: str(p.short),
        level: str(p.level, isRoomOnly ? 'No surf package' : ''),
        nights: isRoomOnly ? 0 : Math.round(num(p.nights, 0)),
        pricePerGuest,
        regularPrice: num(p.regularPrice, pricePerGuest),
        info: str(p.info),
        includes: strList(p.includes),
        exclusions: strList(p.exclusions),
        terms: str(p.terms),
        includesAirportTransfer: Boolean(p.includesAirportTransfer),
        isRoomOnly,
        capacity: Math.round(num(p.capacity, 0)),
        availableFrom: isoDay(p.availableFrom),
        availableTo: isoDay(p.availableTo),
        recommendedRoom: str(p.recommendedRoom),
      };
    });

  const roomOnly = packages.filter((p) => p.isRoomOnly);
  if (!rooms.length || !packages.length || roomOnly.length !== 1) return false;

  ROOMS.splice(0, ROOMS.length, ...rooms);
  PACKAGES.splice(0, PACKAGES.length, ...packages);
  ROOM_ONLY = packageName(roomOnly[0]);

  PROPERTY_NAME = str(data.propertyName, PROPERTY_NAME);
  PROPERTY_LOCATION = str(data.location, PROPERTY_LOCATION);
  CHECK_IN_TIME = str(data.checkInTime, CHECK_IN_TIME);
  CHECK_OUT_TIME = str(data.checkOutTime, CHECK_OUT_TIME);
  const rate = Number(data.depositRate);
  if (Number.isFinite(rate) && rate >= 0 && rate <= 1) DEPOSIT_RATE = rate;
  const transfers = data.transfers || {};
  AIRPORT_PICKUP_PRICE = num(transfers[PICKUP_TITLE], AIRPORT_PICKUP_PRICE);
  AIRPORT_DROP_PRICE = num(transfers[DROPOFF_TITLE], AIRPORT_DROP_PRICE);
  return true;
}
