'use client';
// book-now/BookNowClient.tsx — booking entry.
//
// Hummingbird Surf House is a single property, so there is no destination or
// camp to choose: a booking starts on the Date step. This entry clears any
// previous booking from this browser, records the property the way the later
// steps expect (`selectedCamp`), and moves on to /date.
//
// `router.replace` (not push) means the browser Back button leaves the booking
// engine instead of returning to this blank entry.
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import BookingStepSkeleton from '@/components/booking_engine/BookingStepSkeleton';
import { PACKAGE_PRESET_KEY, PROPERTY_NAME, resolvePackagePreset } from '@/lib/hummingbird';

const BOOKING_KEYS = [
  'selectedEndDate',
  'selectedStartDate',
  'dateRange',
  'peakCharge',
  'addons',
  'amounts',
  'peopleCount',
  'selectedPackages',
  'selectedRooms',
  'totalPrice',
  'travellerInfo',
  'isSubmitted',
  'selectedCamp',
  'selectedCountry',
  'selectedWeeks',
  'soulSurferFlow',
  PACKAGE_PRESET_KEY,
];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The website's "Check Availability" bar opens this page with
 * ?checkIn=YYYY-MM-DD&checkOut=YYYY-MM-DD. Valid, future dates are stored the
 * way the Date step saves them, so that step opens with the stay already
 * selected. Anything else is ignored and the guest picks dates as usual.
 */
function prefillDatesFromQuery() {
  const params = new URLSearchParams(window.location.search);
  const checkIn = params.get('checkIn') ?? '';
  const checkOut = params.get('checkOut') ?? '';
  if (!ISO_DATE.test(checkIn) || !ISO_DATE.test(checkOut)) return;

  // Local midnight, not UTC: `new Date('2026-12-13')` would be the 12th in
  // time zones west of Greenwich.
  const toLocal = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  const start = toLocal(checkIn);
  const end = toLocal(checkOut);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return;
  if (start < today || end <= start) return;

  const opt: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' };
  const range = `${start.toLocaleDateString('en-US', opt)} - ${end.toLocaleDateString('en-US', opt)}`;
  localStorage.setItem('dateRange', JSON.stringify(range));
  localStorage.setItem('selectedStartDate', start.toLocaleDateString('en-US'));
  localStorage.setItem('selectedEndDate', end.toLocaleDateString('en-US'));
}

/**
 * The website's "Reserve Surf Package" buttons open this page with
 * ?package=<package title>&room=<room title>. A package this engine sells is
 * remembered, and the Date step then skips the Room and Package steps.
 */
function prefillPackageFromQuery() {
  const params = new URLSearchParams(window.location.search);
  const preset = resolvePackagePreset(params.get('package'), params.get('room'));
  if (!preset) return;
  localStorage.setItem(
    PACKAGE_PRESET_KEY,
    JSON.stringify({ package: preset.pkg.title, room: preset.room.title }),
  );
}

export default function BookNowEntry() {
  const router = useRouter();

  useEffect(() => {
    try {
      BOOKING_KEYS.forEach((key) => localStorage.removeItem(key));
      localStorage.setItem('selectedCamp', PROPERTY_NAME);
      prefillDatesFromQuery();
      prefillPackageFromQuery();
    } catch {
      /* localStorage unavailable — the date step will still open */
    }
    router.replace('/date');
  }, [router]);

  return <BookingStepSkeleton />;
}
