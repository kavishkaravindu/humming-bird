// src/lib/catalog.ts
//
// Loads what the booking engine sells from the booking API, and asks it which
// rooms are free.
//
//   GET {apiUrl()}/public/catalog       -> rooms, packages, prices, settings
//   GET {apiUrl()}/public/availability  -> rooms free for a stay
//
// The catalog is loaded ONCE per page load (CatalogGate, in the booking
// layout, waits for it) and applied with applyCatalog() in lib/hummingbird.ts.
// If the API fails, answers with unusable data, or takes longer than
// CATALOG_TIMEOUT_MS, the built-in catalog in lib/hummingbird.ts is used
// unchanged. The last good catalog is kept in sessionStorage, so a full page
// load later in the same tab starts instantly (and is refreshed quietly for
// the next one).
import { apiUrl } from '@/lib/api';
import { applyCatalog, type ApiCatalog } from '@/lib/hummingbird';

const CATALOG_TIMEOUT_MS = 5000;
const AVAILABILITY_TIMEOUT_MS = 8000;
const CACHE_KEY = 'hbCatalog';

export type CatalogSource = 'api' | 'cache' | 'fallback';

let loading: Promise<CatalogSource> | null = null;
let loadedFrom: CatalogSource | null = null;

/** Has the catalog been settled (API, cache or built-in) in this page load? */
export const catalogReady = () => loadedFrom !== null;

async function fetchJson<T>(url: string, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    if (!res.ok) throw new Error(`Request failed (${res.status})`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

const fetchCatalog = () => fetchJson<ApiCatalog>(`${apiUrl()}/public/catalog`, CATALOG_TIMEOUT_MS);

function readCache(): ApiCatalog | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as ApiCatalog) : null;
  } catch {
    return null;
  }
}

function writeCache(data: ApiCatalog) {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    /* storage full or blocked: the next page load fetches again */
  }
}

/**
 * Settle the catalog for this page load. Never rejects: on any failure the
 * built-in catalog stays in place.
 */
export function loadCatalog(): Promise<CatalogSource> {
  if (loading) return loading;
  loading = (async (): Promise<CatalogSource> => {
    if (typeof window === 'undefined') return 'fallback';

    const cached = readCache();
    if (cached && applyCatalog(cached)) {
      // Refresh the cache for the next page load; this one keeps what it
      // started with, so prices never change under the guest mid-step.
      fetchCatalog()
        .then((fresh) => {
          if (fresh && Array.isArray(fresh.rooms) && Array.isArray(fresh.packages)) writeCache(fresh);
        })
        .catch(() => {});
      return 'cache';
    }

    try {
      const data = await fetchCatalog();
      if (applyCatalog(data)) {
        writeCache(data);
        return 'api';
      }
    } catch {
      /* API down, slow or offline: use the built-in catalog */
    }
    return 'fallback';
  })().then((source) => {
    loadedFrom = source;
    return source;
  });
  return loading;
}

/* ----------------------------------------------------------- availability */

export type RoomAvailability = {
  title: string;
  total: number;
  /** Rooms of this type free for the whole stay; null when not tracked. */
  available: number | null;
  /** False when the type is not tracked yet: treat it as unlimited. */
  enforced: boolean;
};

const pad = (n: number) => String(n).padStart(2, '0');
const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "Dec 13, 2026" or "12/13/2026" (local) -> "2026-12-13"; '' if unparseable. */
export function isoFromDisplay(value: string | null | undefined): string {
  const v = (value || '').trim();
  if (!v) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '' : toIso(d);
}

/**
 * The stay chosen on the Date step, as ISO days, from localStorage
 * (`selectedStartDate`/`selectedEndDate`, else `dateRange`
 * "MMM D, YYYY - MMM D, YYYY"). Empty strings when unknown.
 */
export function storedStay(): { checkIn: string; checkOut: string } {
  if (typeof window === 'undefined') return { checkIn: '', checkOut: '' };
  let checkIn = isoFromDisplay(localStorage.getItem('selectedStartDate'));
  let checkOut = isoFromDisplay(localStorage.getItem('selectedEndDate'));
  if (!checkIn || !checkOut) {
    let range = localStorage.getItem('dateRange') || '';
    try {
      range = JSON.parse(range);
    } catch {
      /* stored unquoted */
    }
    const [from, to] = String(range || '').split(' - ');
    checkIn = isoFromDisplay(from);
    checkOut = isoFromDisplay(to);
  }
  if (!checkIn || !checkOut || checkOut <= checkIn) return { checkIn: '', checkOut: '' };
  return { checkIn, checkOut };
}

/**
 * Rooms free for the stay, keyed by room title. Resolves null when the API
 * cannot answer: the caller then behaves as if every room were free.
 */
export async function fetchAvailability(
  checkIn: string,
  checkOut: string,
): Promise<Record<string, RoomAvailability> | null> {
  if (!checkIn || !checkOut) return null;
  try {
    const qs = `checkIn=${encodeURIComponent(checkIn)}&checkOut=${encodeURIComponent(checkOut)}`;
    const data = await fetchJson<{ rooms?: RoomAvailability[] }>(
      `${apiUrl()}/public/availability?${qs}`,
      AVAILABILITY_TIMEOUT_MS,
    );
    if (!data || !Array.isArray(data.rooms)) return null;
    const byTitle: Record<string, RoomAvailability> = {};
    data.rooms.forEach((r) => {
      if (!r || typeof r.title !== 'string') return;
      const available = r.available === null || r.available === undefined ? null : Number(r.available);
      byTitle[r.title.trim()] = {
        title: r.title.trim(),
        total: Number(r.total) || 0,
        available: available !== null && Number.isFinite(available) ? Math.max(0, available) : null,
        enforced: Boolean(r.enforced),
      };
    });
    return byTitle;
  } catch {
    return null;
  }
}

/** Most rooms of this type that can be booked (Infinity when not enforced/unknown). */
export const roomLimit = (avail: RoomAvailability | undefined) =>
  avail && avail.enforced && avail.available !== null ? avail.available : Infinity;
