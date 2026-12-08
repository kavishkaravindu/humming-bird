// Pricing rules. Rooms, packages and prices come from the database (see
// lib/catalog-store.js); these functions take that catalog as input so the
// guest booking route, the admin editor and reports all price the same way.

export const CURRENCY = 'USD';
export const PICKUP_TITLE = 'Airport Pick-up';
export const DROPOFF_TITLE = 'Airport Drop-off';

export const toCents = (amount) => Math.round(Number(amount || 0) * 100) / 100;
export const depositFor = (total, rate = 0.25) => toCents(Number(total || 0) * rate);

export const findRoom = (catalog, title) => catalog.rooms.find((r) => r.name === String(title || '').trim());
export const findPackage = (catalog, name) => catalog.packages.find((p) => p.name === String(name || '').trim());

/** The price a guest pays for a package: the special price when one is set. */
export const packagePrice = (pkg) =>
  pkg.specialPrice !== null && pkg.specialPrice !== undefined && pkg.specialPrice >= 0 ? pkg.specialPrice : pkg.pricePerGuest;

/** "Oct 22, 2025 - Oct 24, 2025" -> { checkIn, checkOut } as Dates, or null. */
export function parseDateRange(value) {
  const parts = String(value || '').split(' - ').map((s) => s.trim());
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const checkIn = new Date(`${parts[0]} 12:00`);
  const checkOut = new Date(`${parts[1]} 12:00`);
  if (Number.isNaN(checkIn.getTime()) || Number.isNaN(checkOut.getTime())) return null;
  return { checkIn, checkOut };
}

export const nightsBetween = (checkIn, checkOut) => Math.round((checkOut.getTime() - checkIn.getTime()) / 86_400_000);

/**
 * Same rule as the booking engine's priceBooking():
 *  - a room costs its nightly rate, shared equally by the guests in it;
 *  - room-only guests pay their share for every night;
 *  - package guests pay the package price, which covers the package's nights;
 *    extra nights cost their share of the room rate.
 * Returns { total, unknown } where `unknown` lists names the catalog does not know.
 */
export function priceTravellers(catalog, travellers, nights) {
  const occupants = {};
  travellers.forEach((t, i) => {
    const key = `${t.room}#${t.roomNo ?? i}`;
    occupants[key] = (occupants[key] || 0) + 1;
  });

  let total = 0;
  const unknown = [];
  travellers.forEach((t, i) => {
    const room = findRoom(catalog, t.room);
    const pkg = findPackage(catalog, t.package);
    if (!room) unknown.push(`room "${t.room}"`);
    if (!pkg) unknown.push(`package "${t.package}"`);
    if (!room || !pkg) return;
    const share = room.pricePerNight / (occupants[`${t.room}#${t.roomNo ?? i}`] || 1);
    const price = packagePrice(pkg);
    const amount = !pkg.isRoomOnly && price > 0 ? price + Math.max(0, nights - pkg.nights) * share : nights * share;
    total += toCents(amount);
  });
  return { total: toCents(total), unknown };
}

/** Transfers chosen at the Airport step. Free when a package already includes them. */
export function priceAddons(catalog, addons, travellers) {
  const prices = {
    [PICKUP_TITLE]: catalog.settings.transferPrices?.pickup ?? 25,
    [DROPOFF_TITLE]: catalog.settings.transferPrices?.dropoff ?? 25,
  };
  const included = travellers.some((t) => findPackage(catalog, t.package)?.includesAirportTransfer);
  let total = 0;
  const lines = [];
  const unknown = [];
  const seen = new Set();
  for (const addon of addons) {
    const title = String(addon?.title || '').trim();
    if (!(title in prices)) {
      unknown.push(`extra "${title}"`);
      continue;
    }
    if (seen.has(title)) continue;
    seen.add(title);
    const price = included ? 0 : prices[title];
    lines.push({ title, amount: 1, price });
    total += price;
  }
  return { total: toCents(total), lines, unknown };
}
