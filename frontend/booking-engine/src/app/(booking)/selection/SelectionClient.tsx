'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { m as motion } from 'framer-motion';
import {
  ArrowRight,
  BedDouble,
  Users,
  User,
  Package as PackageIcon,
  Check,
  AlertTriangle,
  Waves,
  ChevronDown,
  Info,
} from 'lucide-react';

import Summary from '@/components/booking_engine/Summary';
import BookingNavbar from '@/components/booking_engine/BookingNavbar';
import BookingFooter from '@/components/booking_engine/BookingFooter';
import {
  findRoom,
  findPackage,
  isSurfPackage,
  priceBooking,
  type PriceLine,
  nightsBetween,
  assignGuests,
} from '@/lib/hummingbird';

/* ---------- PRICING ----------
   Rooms, packages and the pricing rule live in src/lib/hummingbird.ts
   (priceBooking). Nothing is priced in this file. */

/* ---------- SURF LEVEL DATA ---------- */
type SurfLevel = {
  value: string;
  title: string;
  blurb: string;
  points: string[];
  footer?: string;
};

const SURF_LEVELS: SurfLevel[] = [
  {
    value: 'Beginner',
    title: 'Beginner',
    blurb:
      'Perfect if you are a complete beginner, have never surfed before, or have only tried surfing a few times.',
    points: [
      'You are still learning the basics, including paddling, standing up, board control, and surf safety.',
    ],
  },
  {
    value: 'Beginner to Intermediate',
    title: 'Beginner to Intermediate',
    blurb: 'Choose this level if you can:',
    points: [
      'Stand up on a green, unbroken wave',
      'Ride the wave straight with reasonable control',
      'Perform a turtle roll confidently - this is a must',
    ],
    footer:
      'You are ready to improve your wave selection, paddling, and overall control on green waves.',
  },
  {
    value: 'Intermediate - Line-Up Lessons at Beach Breaks',
    title: 'Intermediate - Line-Up Lessons at Beach Breaks',
    blurb: 'Choose this level if you can:',
    points: [
      'Paddle into the line-up',
      'Catch your own green waves, with some help or independently',
      'Ride both left and right',
      'Perform a turtle roll confidently - this is a must',
    ],
    footer:
      'These lessons focus on improving your independence, positioning, wave selection, and surfing technique at beach breaks.',
  },
  {
    value: 'Intermediate Plus - Reef Break Lessons',
    title: 'Intermediate Plus - Reef Break Lessons',
    blurb: 'Choose this level if you:',
    points: [
      'Are confident surfing waves of up to 2 metres',
      'Can confidently ride both left and right',
      'Can perform a turtle roll - this is a must',
      'Are a confident paddler',
      'Feel comfortable and confident in open water',
    ],
    footer:
      'This level is for experienced surfers who are ready to progress from beach breaks to reef breaks with our instructors.',
  },
  {
    value: 'Advanced - Reef Break Surf Guiding',
    title: 'Advanced - Reef Break Surf Guiding',
    blurb: 'Choose this level only if you:',
    points: [
      'Have a strong understanding of surf etiquette and line-up rules',
      'Are confident in waves of up to 2 metres',
      'Are a strong and confident paddler',
      'Can confidently surf both left and right',
      'Have previous experience surfing reef breaks',
      'Are highly confident and independent in the water',
    ],
    footer:
      'This level is for surf guiding only. It is designed for experienced surfers who want to explore different reef breaks, discover a variety of waves, and surf multiple spots with our experienced local surf guides.',
  },
];

type Traveller = {
  room: string;
  package: string;
  firstName: string;
  lastName: string;
  surfLevel: string;
  /** Which physical room this guest is in (0, 1, 2…). */
  roomNo: number;
};

/**
 * A traveller as it comes back out of localStorage, before the shape and
 * camp-ownership checks below have run. `surfLevel` is optional because
 * records written before that field existed do not carry it — the restore
 * path backfills it.
 */
type StoredTraveller = Omit<Traveller, 'surfLevel' | 'roomNo'> & { surfLevel?: string; roomNo?: number };

/**
 * Expand the stored "2 x Learn to Surf Package" strings into one entry per
 * seat, which is the pool the per-guest dropdowns draw from.
 */
const buildAvailablePackageArray = (packagesList: string[]) => {
  const counts: Record<string, number> = {};
  packagesList.forEach((pkgStr) => {
    const [countStr, ...titleParts] = pkgStr.split(' x ');
    const title = titleParts.join(' x ');
    const count = parseInt(countStr, 10) || 0;
    counts[title] = (counts[title] || 0) + count;
  });
  return Object.entries(counts).flatMap(([pkg, count]) =>
    Array(count).fill(pkg),
  );
};

const Selection = () => {
  const [selectedCamp, setSelectedCamp] = useState('');
  const [dateRange, setDateRange] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedPackages, setSelectedPackages] = useState<string[]>([]);
  const [selectedRooms, setSelectedRooms] = useState<string[]>([]);
  const [totalPrice, setTotalPrice] = useState(0);
  const [priceLines, setPriceLines] = useState<PriceLine[]>([]);
  const [travellerInfo, setTravellerInfo] = useState<Traveller[]>([]);
  const [peakCharge, setPeakCharge] = useState(false);
  const [availablePackages, setAvailablePackages] = useState<string[]>([]);
  // Set when a traveller's camp/package/room combination has no price entry.
  // Surfaced as a notice; it deliberately does NOT block navigation, so the
  // existing flow is unchanged — it only makes a silent 0 impossible to miss.
  const [priceWarning, setPriceWarning] = useState(false);
  const [weeksSelected, setWeeksSelected] = useState<number | null>(null);
  const [showLevelGuide, setShowLevelGuide] = useState(false);

  // Hydrate state from localStorage on mount
  useEffect(() => {
    const storedCamp = localStorage.getItem('selectedCamp');
    if (storedCamp) setSelectedCamp(storedCamp);

    const rawDate = localStorage.getItem('dateRange');
    try {
      setDateRange(rawDate ? JSON.parse(rawDate) : '');
    } catch {
      setDateRange(rawDate || '');
    }

    const s = localStorage.getItem('selectedStartDate');
    const e = localStorage.getItem('selectedEndDate');
    if (s) setStartDate(s);
    if (e) setEndDate(e);

    const storedPackages = localStorage.getItem('selectedPackages');
    try {
      setSelectedPackages(storedPackages ? JSON.parse(storedPackages) : []);
    } catch {}

    const storedRooms = localStorage.getItem('selectedRooms');
    try {
      setSelectedRooms(storedRooms ? JSON.parse(storedRooms) : []);
    } catch {}

    const storedPrice = localStorage.getItem('totalPrice');
    try {
      setTotalPrice(storedPrice ? JSON.parse(storedPrice) : 0);
    } catch {}

    const storedInfo = localStorage.getItem('travellerInfo');
    try {
      setTravellerInfo(storedInfo ? JSON.parse(storedInfo) : []);
    } catch {}

    const storedPeak = localStorage.getItem('peakCharge');
    try {
      setPeakCharge(storedPeak ? JSON.parse(storedPeak) : false);
    } catch {}

    const rawWeeks = localStorage.getItem('selectedWeeks');
    const n = parseInt(rawWeeks || '', 10);
    setWeeksSelected(Number.isFinite(n) && n > 0 ? n : null);
  }, []);

  /**
   * Build one traveller row per bed from the room selections, and refill the
   * package pool. Declared above the effect that calls it: it used to sit below,
   * which read as a use-before-declaration even though the effect body runs late
   * enough for it to work.
   */
  const initializeTravellerInfo = () => {
    const newAvailable = buildAvailablePackageArray(selectedPackages);
    // When every guest is on the same package there is nothing to choose: each
    // guest is given it straight away (a booking started from a surf package on
    // the website always lands here).
    const headCount = parseInt(localStorage.getItem('peopleCount') || '0', 10) || 0;
    const samePackage =
      newAvailable.length > 0 &&
      newAvailable.length === headCount &&
      newAvailable.every((p) => p === newAvailable[0])
        ? newAvailable[0]
        : '';
    setAvailablePackages(samePackage ? [] : newAvailable);

    // One entry per physical room ("2 x Family Room" -> two rooms)…
    const roomList = selectedRooms.flatMap((roomStr) => {
      const [roomCountStr, ...roomParts] = roomStr.split(' x ');
      const roomType = roomParts.join(' x ');
      return Array(parseInt(roomCountStr, 10) || 0).fill(roomType) as string[];
    });
    // …then spread the guests over them. Rooms are sold per room, so a room
    // may have empty beds: rows are created per GUEST, not per bed.
    const people = parseInt(localStorage.getItem('peopleCount') || '0', 10) || 0;
    const guestsPerRoom = assignGuests(roomList, people);

    const newTravellerInfo: Traveller[] = roomList.flatMap((roomType, roomNo) =>
      Array(guestsPerRoom[roomNo])
        .fill(null)
        .map(() => ({
          room: roomType,
          package: samePackage,
          firstName: '',
          lastName: '',
          surfLevel: '',
          roomNo,
        })),
    );

    setTravellerInfo(newTravellerInfo);
  };

  // Initialize traveller info from selections (or reuse valid saved data)
  useEffect(() => {
    if (selectedPackages.length > 0 && selectedRooms.length > 0) {
      const storedInfo = localStorage.getItem('travellerInfo');
      if (storedInfo) {
        try {
          const parsed = JSON.parse(storedInfo);
          const shapeValid =
            Array.isArray(parsed) &&
            parsed.every(
              (p: unknown) =>
                !!p &&
                typeof p === 'object' &&
                'room' in p &&
                'package' in p &&
                'firstName' in p &&
                'lastName' in p,
            );

          // THE SHAPE BEING RIGHT IS NOT ENOUGH — IT MUST MATCH THIS BOOKING.
          // Saved travellers are only reused when every room and package is
          // one Hummingbird sells and the head count still matches; otherwise
          // they are rebuilt from the real selections, so a stale record can
          // never be priced wrongly.
          const people = parseInt(localStorage.getItem('peopleCount') || '0', 10) || 0;
          const belongsToCamp =
            shapeValid &&
            parsed.length === people &&
            parsed.every(
              (p: StoredTraveller) =>
                !!findRoom(p.room) &&
                typeof p.roomNo === 'number' &&
                (!p.package || !!findPackage(p.package)),
            );

          if (shapeValid && belongsToCamp) {
            // Backfill surfLevel for travellers saved before this field existed.
            const restored: Traveller[] = parsed.map((p: StoredTraveller) => ({
              ...p,
              surfLevel: p.surfLevel ?? '',
              roomNo: p.roomNo ?? 0,
            }));
            setTravellerInfo(restored);

            // POOL MINUS WHAT IS ALREADY ASSIGNED.
            //
            // This used to rebuild the FULL pool while the restored travellers
            // kept their packages, so every assignment was counted twice: the
            // dropdown adds one for the current selection (so it stays
            // selectable), and the pool still held that same package. One
            // package bought and assigned to one guest therefore read
            // "(2 available)" on any return to this step. Subtracting the
            // assignments makes the restored pool identical to the pool the
            // first pass leaves behind.
            const pool = buildAvailablePackageArray(selectedPackages);
            restored.forEach((p: Traveller) => {
              if (!p.package) return;
              const i = pool.indexOf(p.package);
              if (i !== -1) pool.splice(i, 1);
            });
            setAvailablePackages(pool);
            return;
          }
        } catch {}
      }
      // Rebuilding from scratch means nobody holds a package any more, so any
      // add-ons chosen against the previous make-up no longer apply.
      localStorage.removeItem('addons');
      initializeTravellerInfo();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPackages, selectedRooms, selectedCamp]);

  const handleNameChange = (
    index: number,
    field: 'firstName' | 'lastName',
    value: string,
  ) => {
    setTravellerInfo((prev) => {
      // `[...prev]` is a SHALLOW copy, so `next[index]` is the very same object
      // as `prev[index]` — the old `next[index][field] = value` edited previous
      // state in place. It happened to repaint because the array identity
      // changed, but it breaks the moment a traveller row is memoised, and it
      // is inconsistent with handleSurfLevelChange right below, which already
      // replaces the object. Replace, never mutate.
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const handleSurfLevelChange = (index: number, value: string) => {
    setTravellerInfo((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], surfLevel: value };
      return next;
    });
  };

  /**
   * Apply one surf level to EVERY traveller, from the guide panel.
   *
   * The guide lists all five levels and guests kept clicking them expecting
   * the dropdowns to follow — they are the obvious thing to click. The level
   * is stored per traveller, though, so a click has to say who it applies to
   * rather than guess: the button that calls this is labelled with the exact
   * effect ("Use for all 3 travellers"), and the guide closes afterwards so
   * the updated dropdowns are visible rather than hidden behind the panel.
   *
   * Persistence is automatic — the effect on `travellerInfo` writes to
   * localStorage, same as the per-person <select>.
   */
  const applySurfLevelToAll = (value: string) => {
    // Only guests on a surf package have a surf level.
    setTravellerInfo((prev) =>
      prev.map((p) => (isSurfPackage(p.package) ? { ...p, surfLevel: value } : p)),
    );
    setShowLevelGuide(false);
  };

  // Price calculation — the rule itself is priceBooking() in lib/hummingbird.ts.
  useEffect(() => {
    if (travellerInfo.length === 0) return;
    const nights = nightsBetween(startDate, endDate);
    if (!nights) return;

    const { total, missing, lines } = priceBooking(travellerInfo, nights);
    setPriceLines(lines);
    // A PRICE THAT CANNOT BE FOUND IS AN ERROR, NOT A ZERO: surfaced as a
    // notice instead of quietly reducing the total.
    setPriceWarning(missing);
    setTotalPrice(total);
    localStorage.setItem('totalPrice', JSON.stringify(total));
  }, [travellerInfo, startDate, endDate]);

  // Persist traveller info
  useEffect(() => {
    if (travellerInfo.length > 0) {
      localStorage.setItem('travellerInfo', JSON.stringify(travellerInfo));
    }
  }, [travellerInfo]);

  const handlePackageChange = (index: number, pkg: string) => {
    const previousPkg = travellerInfo[index]?.package;

    setTravellerInfo((prev) =>
      prev.map((p, i) =>
        i === index
          ? // A room-only guest has no surf level to keep.
            { ...p, package: pkg, surfLevel: isSurfPackage(pkg) ? p.surfLevel : '' }
          : p,
      ),
    );

    // Return the old package to the pool and take the new one out of it.
    setAvailablePackages((availPrev) => {
      const availNext = [...availPrev];
      if (previousPkg) availNext.push(previousPkg);
      const i = availNext.indexOf(pkg);
      if (i !== -1) availNext.splice(i, 1);
      return availNext;
    });
  };

  const getAvailablePackageOptions = (current: string) => {
    const counts: Record<string, number> = {};
    availablePackages.forEach((p) => (counts[p] = (counts[p] || 0) + 1));
    if (current) counts[current] = (counts[current] || 0) + 1;

    return Object.entries(counts).map(([pkg, count]) => ({
      pkg,
      count,
      disabled: count <= 0 && pkg !== current,
    }));
  };

  const isPersonComplete = (p: Traveller) =>
    Boolean(
      p.package &&
        p.firstName?.trim() &&
        p.lastName?.trim(),
    );

  const completedCount = travellerInfo.filter(isPersonComplete).length;
  const totalCount = travellerInfo.length;
  const allFieldsFilled = totalCount > 0 && completedCount === totalCount;
  const remaining = totalCount - completedCount;

  // Group travellers by room
  const groupedTravellers = travellerInfo.reduce<Traveller[][]>(
    (acc, person) => {
      const last = acc[acc.length - 1];
      if (
        last &&
        last[0].room === person.room &&
        last[0].roomNo === person.roomNo
      ) {
        last.push(person);
      } else {
        acc.push([person]);
      }
      return acc;
    },
    [],
  );

  return (
    <>
      <BookingNavbar />

      <main className="min-h-screen bg-ivory pt-[110px] sm:pt-[120px] pb-[130px] sm:pb-[140px]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <motion.div
            className="text-center mb-7 sm:mb-9 max-w-2xl mx-auto"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
          >
            <span className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[0.3em] uppercase text-cyan-700">
              <span className="block w-5 h-px bg-cyan-500" />
              Booking · Step 4
              <span className="block w-5 h-px bg-cyan-500" />
            </span>
            <h1 className="mt-1.5 font-montserrat text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-gray-800">
              Guest Details
            </h1>
            <motion.div
              initial={{ opacity: 0, scaleX: 0 }}
              animate={{ opacity: 1, scaleX: 1 }}
              transition={{ duration: 0.5, delay: 0.25, ease: 'easeOut' }}
              className="mt-3 flex justify-center"
            >
              <span className="block h-[3px] w-12 sm:w-14 rounded-full bg-gradient-to-r from-cyan-500 to-cyan-300 shadow-[0_0_18px_rgba(43,39,34,0.35)]" />
            </motion.div>
            <p className="mt-3 text-xs sm:text-sm text-gray-500 leading-relaxed">
              Choose a package and add the name of each guest in every room.
            </p>
          </motion.div>

          {/* Two-column layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 max-w-6xl mx-auto">
            {/* LEFT - Room groups with traveller forms */}
            <motion.div
              className="lg:col-span-8 space-y-5 sm:space-y-6"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1, ease: 'easeOut' }}
            >
              {/* Missing-price notice. Deliberately NON-BLOCKING: the flow,
                  the step order and the Continue rules are untouched. It only
                  makes a traveller who resolved to 0 visible, instead of that
                  guest quietly reducing the total. */}
              {priceWarning && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl bg-amber-50 ring-1 ring-amber-200 px-3.5 py-2.5 text-[11px] sm:text-xs text-amber-800 leading-relaxed"
                >
                  <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" strokeWidth={2.25} />
                  <span>
                    We could not price one of your selections. Please check the
                    room and package for each traveller, or contact us before
                    continuing so we can confirm your total.
                  </span>
                </div>
              )}

              {/* Inline status header */}
              {totalCount > 0 && (
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h2 className="font-montserrat text-base sm:text-lg font-bold tracking-tight text-gray-800">
                    Your Rooms
                  </h2>
                  <span
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-bold tracking-wider ring-1 ${
                      allFieldsFilled
                        ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                        : 'bg-amber-50 text-amber-700 ring-amber-200'
                    }`}
                  >
                    {allFieldsFilled ? (
                      <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                    ) : (
                      <span className="block w-2 h-2 rounded-full bg-amber-500" />
                    )}
                    {completedCount} / {totalCount} complete
                  </span>
                </div>
              )}

              {/* Room cards */}
              {groupedTravellers.length === 0 ? (
                <div className="rounded-2xl bg-cream/60 ring-1 ring-cyan-100/60 p-8 text-center">
                  <div className="mx-auto inline-flex items-center justify-center w-12 h-12 rounded-full bg-white ring-1 ring-cyan-200 shadow-sm mb-3">
                    <BedDouble className="w-5 h-5 text-cyan-600" strokeWidth={2} />
                  </div>
                  <p className="text-sm font-bold text-gray-800 tracking-tight mb-1">
                    No rooms selected
                  </p>
                  <p className="text-xs text-gray-500 max-w-sm mx-auto leading-relaxed">
                    Go back to the room and package steps to set up your booking. Guests will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {groupedTravellers.map((roomGroup, groupIndex) => {
                    const rawRoom = roomGroup[0]?.room || '';
                    const roomName = rawRoom.replace(' Per Person', '') || 'Room';
                    const capacity = roomGroup.length;
                    const roomCompleted = roomGroup.filter(isPersonComplete).length;
                    const roomFullyDone = roomCompleted === roomGroup.length;

                    return (
                      <motion.div
                        key={groupIndex}
                        layout
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: groupIndex * 0.06, ease: 'easeOut' }}
                        className={`overflow-hidden rounded-2xl bg-white shadow-md ring-1 transition-all duration-300 ${
                          roomFullyDone
                            ? 'ring-emerald-200 shadow-emerald-500/10'
                            : 'ring-gray-100'
                        }`}
                      >
                        {/* Room header */}
                        <div className="px-4 sm:px-5 py-4 bg-cream/60 border-b border-gray-100 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-gradient-to-br from-[var(--ss-c1)] to-[var(--ss-c2)] shadow-md shadow-cyan-500/25">
                              <BedDouble className="w-4 h-4 text-white" strokeWidth={2.25} />
                            </div>
                            <div>
                              <span className="block text-[10px] font-bold tracking-[0.22em] uppercase text-cyan-700">
                                Room {String(groupIndex + 1).padStart(2, '0')}
                              </span>
                              <h3 className="font-montserrat text-sm sm:text-base font-bold tracking-tight text-gray-800 leading-tight">
                                {roomName}
                              </h3>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-[0.18em] uppercase text-gray-500">
                              <Users className="w-3 h-3" strokeWidth={2.5} />
                              {capacity} {capacity === 1 ? 'guest' : 'guests'}
                            </span>
                          </div>
                        </div>

                        {/* Person rows */}
                        <div className="divide-y divide-gray-100">
                          {roomGroup.map((person, personIndex) => {
                            const globalIndex = travellerInfo.indexOf(person);
                            const pkgOptions = getAvailablePackageOptions(person.package);
                            const personDone = isPersonComplete(person);

                            return (
                              <div
                                key={personIndex}
                                className={`p-4 sm:p-5 transition-colors duration-300 ${
                                  personDone ? 'bg-emerald-50/20' : 'bg-white'
                                }`}
                              >
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4">
                                  {/* Person badge */}
                                  <div className="sm:col-span-3 flex items-center gap-2.5">
                                    <span
                                      className={`inline-flex items-center justify-center w-8 h-8 rounded-full text-xs font-bold tabular-nums ring-1 transition-all duration-300 ${
                                        personDone
                                          ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30 ring-emerald-300'
                                          : 'bg-cyan-50 text-cyan-700 ring-cyan-200'
                                      }`}
                                    >
                                      {personDone ? (
                                        <Check className="w-3.5 h-3.5" strokeWidth={3} />
                                      ) : (
                                        personIndex + 1
                                      )}
                                    </span>
                                    <div className="min-w-0">
                                      <span className="block text-[10px] font-bold tracking-[0.18em] uppercase text-gray-500">
                                        Guest
                                      </span>
                                      <span className="block text-xs font-semibold text-gray-800">
                                        Guest {personIndex + 1}
                                      </span>
                                    </div>
                                  </div>

                                  {/* Package */}
                                  <div className="sm:col-span-4">
                                    <label className="block text-[10px] font-bold tracking-[0.18em] uppercase text-gray-400 mb-1">
                                      Package
                                    </label>
                                    <div className="relative">
                                      <PackageIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-cyan-500 pointer-events-none" strokeWidth={2.25} />
                                      <select
                                        value={person.package || ''}
                                        onChange={(e) =>
                                          handlePackageChange(globalIndex, e.target.value)
                                        }
                                        className={`block w-full appearance-none rounded-xl bg-white pl-8 pr-8 py-2 text-xs sm:text-sm font-medium shadow-sm ring-1 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-cyan-300 ${
                                          person.package
                                            ? 'text-gray-800 ring-cyan-200'
                                            : 'text-gray-500 ring-gray-200 hover:ring-gray-300'
                                        }`}
                                      >
                                        <option value="">Select package</option>
                                        {pkgOptions.map((opt, i) => (
                                          <option
                                            key={i}
                                            value={opt.pkg}
                                            disabled={opt.disabled}
                                          >
                                            {opt.pkg}
                                            {opt.count > 0 ? ` (${opt.count} to assign)` : ''}
                                          </option>
                                        ))}
                                      </select>
                                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">▾</span>
                                    </div>
                                  </div>

                                  {/* Names */}
                                  <div className="sm:col-span-5">
                                    <label className="block text-[10px] font-bold tracking-[0.18em] uppercase text-gray-400 mb-1">
                                      Full name
                                    </label>
                                    <div className="grid grid-cols-2 gap-2">
                                      <div className="relative">
                                        <User className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" strokeWidth={2.25} />
                                        <input
                                          type="text"
                                          value={person.firstName || ''}
                                          onChange={(e) =>
                                            handleNameChange(globalIndex, 'firstName', e.target.value)
                                          }
                                          placeholder="First Name"
                                          className={`w-full rounded-xl bg-white pl-8 pr-3 py-2 text-xs sm:text-sm shadow-sm ring-1 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-cyan-300 ${
                                            person.firstName?.trim()
                                              ? 'text-gray-800 ring-cyan-200'
                                              : 'text-gray-700 ring-gray-200 hover:ring-gray-300'
                                          }`}
                                        />
                                      </div>
                                      <input
                                        type="text"
                                        value={person.lastName || ''}
                                        onChange={(e) =>
                                          handleNameChange(globalIndex, 'lastName', e.target.value)
                                        }
                                        placeholder="Last Name"
                                        className={`w-full rounded-xl bg-white px-3 py-2 text-xs sm:text-sm shadow-sm ring-1 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-cyan-300 ${
                                          person.lastName?.trim()
                                            ? 'text-gray-800 ring-cyan-200'
                                            : 'text-gray-700 ring-gray-200 hover:ring-gray-300'
                                        }`}
                                      />
                                    </div>
                                  </div>

                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </motion.div>

            {/* RIGHT - Sticky aside */}
            <motion.aside
              className="lg:col-span-4 flex flex-col gap-4 lg:sticky lg:top-32 lg:self-start"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.15, ease: 'easeOut' }}
            >
              {/* Progress card */}
              {totalCount > 0 && (
                <div className="rounded-2xl bg-white ring-1 ring-gray-100 shadow-md p-4 sm:p-5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold tracking-[0.22em] uppercase text-cyan-700">
                      Guests
                    </span>
                    <span className="text-xs font-bold text-gray-800 tabular-nums">
                      {completedCount} / {totalCount}
                    </span>
                  </div>
                  <div className="relative h-2 rounded-full bg-gray-100 overflow-hidden">
                    <motion.div
                      className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[var(--ss-c1)] via-cyan-500 to-cyan-400 shadow-[0_0_10px_rgba(43,39,34,0.35)]"
                      initial={{ width: 0 }}
                      animate={{
                        width: `${(completedCount / totalCount) * 100}%`,
                      }}
                      transition={{ duration: 0.4, ease: 'easeOut' }}
                    />
                  </div>
                  {!allFieldsFilled && remaining > 0 && (
                    <p className="mt-2.5 text-[11px] text-amber-700 flex items-start gap-1.5">
                      <AlertTriangle
                        className="w-3 h-3 mt-0.5 shrink-0"
                        strokeWidth={2.5}
                      />
                      Finish {remaining} more{' '}
                      {remaining === 1 ? 'guest' : 'guests'} to continue.
                    </p>
                  )}
                  {allFieldsFilled && (
                    <p className="mt-2.5 text-[11px] text-emerald-700 flex items-center gap-1.5">
                      <Check className="w-3 h-3 shrink-0" strokeWidth={3} />
                      All guests complete.
                    </p>
                  )}
                </div>
              )}

              {/* Summary */}
              <div className="rounded-2xl bg-white ring-1 ring-gray-100 shadow-md overflow-hidden">
                <Summary
                  dateRange={dateRange}
                  selectedPackages={selectedPackages}
                  selectedRooms={selectedRooms}
                  totalPrice={totalPrice}
                  priceLines={priceLines}
                />
              </div>

              {/* CTA */}
              <Link
                href={allFieldsFilled ? '/air-port' : '#'}
                onClick={(e) => {
                  if (!allFieldsFilled) e.preventDefault();
                }}
                className="block"
                aria-disabled={!allFieldsFilled}
              >
                <div
                  className={`group btn w-full ${
                    allFieldsFilled
                      ? 'btn-primary'
                      : 'btn-disabled'
                  }`}
                >
                  Continue to Transfers
                  <ArrowRight
                    className={`w-4 h-4 transition-transform duration-300 ${
                      allFieldsFilled ? 'group-hover:translate-x-1' : ''
                    }`}
                  />
                </div>
              </Link>
            </motion.aside>
          </div>
        </div>
      </main>

      <BookingFooter />
    </>
  );
};

export default Selection;