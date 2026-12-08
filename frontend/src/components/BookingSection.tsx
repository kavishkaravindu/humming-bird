import { useState, useMemo, useEffect, type FormEvent, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Minus, Plus, ArrowRight } from 'lucide-react';
import { useSiteData } from '../lib/siteData';
import { SectionIntro, EASE_LUXE } from './ui';

export interface StayQuery {
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
}

interface BookingSectionProps {
  selectedRoomId: string;
  onSelectRoomId: (roomId: string) => void;
  prefilledNote: string;
  /** Dates and guests carried over from the hero availability bar. */
  stayQuery?: StayQuery | null;
  showHeader?: boolean;
}

/** YYYY-MM-DD in the visitor's local time zone, offset by a number of days. */
export function localDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function formatDisplayDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function Step({ number, title, children }: { number: string; title: string; children: ReactNode }) {
  return (
    <fieldset className="grid grid-cols-1 md:grid-cols-[120px_1fr] gap-6 md:gap-10 py-12 border-t border-hairline first:border-t-0 first:pt-0">
      <legend className="sr-only">{title}</legend>
      <div aria-hidden="true">
        <div className="font-serif font-light text-[56px] leading-none text-champagne-deep/70 tabular-nums">{number}</div>
        <div className="eyebrow text-muted mt-3">{title}</div>
      </div>
      <div className="space-y-8">{children}</div>
    </fieldset>
  );
}

function Stepper({
  label,
  hint,
  value,
  onDecrease,
  onIncrease,
}: {
  label: string;
  hint: string;
  value: number;
  onDecrease: () => void;
  onIncrease: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-hairline pb-4">
      <div>
        <div className="field-label">{label}</div>
        <div className="text-[13px] text-muted mt-1">{hint}</div>
      </div>
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={onDecrease}
          aria-label={`Decrease ${label.toLowerCase()}`}
          className="w-9 h-9 rounded-full border border-hairline flex items-center justify-center text-ink hover:border-forest hover:bg-forest hover:text-ivory transition-colors duration-500 cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <span className="w-6 text-center font-serif text-[26px] text-charcoal tabular-nums" aria-live="polite">
          {value}
        </span>
        <button
          type="button"
          onClick={onIncrease}
          aria-label={`Increase ${label.toLowerCase()}`}
          className="w-9 h-9 rounded-full border border-hairline flex items-center justify-center text-ink hover:border-forest hover:bg-forest hover:text-ivory transition-colors duration-500 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function BookingSection({
  selectedRoomId,
  onSelectRoomId,
  prefilledNote,
  stayQuery,
  showHeader = true,
}: BookingSectionProps) {
  const [checkIn, setCheckIn] = useState<string>(() => stayQuery?.checkIn ?? localDate(14));
  const [checkOut, setCheckOut] = useState<string>(() => stayQuery?.checkOut ?? localDate(18));
  const [adults, setAdults] = useState<number>(() => stayQuery?.adults ?? 2);
  const [children, setChildren] = useState<number>(() => stayQuery?.children ?? 0);
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [guestName, setGuestName] = useState<string>('');
  const [guestEmail, setGuestEmail] = useState<string>('');
  const [guestPhone, setGuestPhone] = useState<string>('');
  const [specialRequests, setSpecialRequests] = useState<string>('');
  const [formError, setFormError] = useState<string>('');
  const [confirmationRef, setConfirmationRef] = useState<string | null>(null);

  useEffect(() => {
    if (prefilledNote) {
      setSpecialRequests(prefilledNote);
      setConfirmationRef(null);
    }
  }, [prefilledNote]);

  useEffect(() => {
    if (!stayQuery) return;
    setCheckIn(stayQuery.checkIn);
    setCheckOut(stayQuery.checkOut);
    setAdults(stayQuery.adults);
    setChildren(stayQuery.children);
    setConfirmationRef(null);
  }, [stayQuery]);

  const { rooms: ROOMS, bookingAddons: BOOKING_ADDONS } = useSiteData();
  const selectedRoom = useMemo(
    () => ROOMS.find((r) => r.id === selectedRoomId) ?? ROOMS[0],
    [ROOMS, selectedRoomId]
  );

  const nights = useMemo(() => {
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    return Number.isFinite(diff) && diff > 0 ? diff : 0;
  }, [checkIn, checkOut]);

  const addonsTotal = useMemo(
    () => BOOKING_ADDONS.filter((a) => selectedAddons.includes(a.id)).reduce((sum, item) => sum + item.price, 0),
    [BOOKING_ADDONS, selectedAddons]
  );

  const roomSubtotal = nights * selectedRoom.pricePerNight;
  const serviceTax = Math.round((roomSubtotal + addonsTotal) * 0.12);
  const grandTotal = roomSubtotal + addonsTotal + serviceTax;

  const toggleAddon = (id: string) => {
    setSelectedAddons((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (nights <= 0) {
      setFormError('Please ensure your check-out date is at least one night after check-in.');
      return;
    }
    if (adults + children > selectedRoom.maxGuests) {
      setFormError(
        `The ${selectedRoom.name} accommodates up to ${selectedRoom.maxGuests} guests. Please adjust the guest count or select a larger room.`
      );
      return;
    }
    if (guestName.trim().length < 2) {
      setFormError('Please enter your full name for the reservation.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(guestEmail.trim())) {
      setFormError('Please enter a valid email address so we can reply to your request.');
      return;
    }

    setConfirmationRef(`HSH-${Math.floor(100000 + Math.random() * 900000)}`);
  };

  return (
    <section id="booking" className="bg-ivory py-28 lg:py-40">
      <div className="max-w-[1480px] mx-auto px-6 lg:px-12">
        {showHeader && (
          <SectionIntro
            eyebrow="Reservations"
            title={
              <>
                Book Your <span className="italic text-olive">Stay</span>
              </>
            }
            lede="Breakfast, free WiFi, and free on-site parking are available, and airport transfers can be arranged on request."
            size="lg"
            className="max-w-2xl mb-20 lg:mb-28"
          />
        )}

        {confirmationRef ? (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: EASE_LUXE }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-12"
            role="status"
          >
            <div className="lg:col-span-7">
              <div className="eyebrow text-champagne-deep mb-6">Reservation Request Received</div>
              <h3 className="display-md text-charcoal">
                We look forward to welcoming you, <span className="italic">{guestName}</span>.
              </h3>
              <p className="lede text-muted mt-8 max-w-xl">
                Your stay request has been sent to Hummingbird Surf House. We will reply to{' '}
                <span className="text-charcoal">{guestEmail}</span> to confirm availability.
              </p>
              <button type="button" onClick={() => setConfirmationRef(null)} className="btn btn-outline mt-12">
                Modify or Create Another Request
              </button>
            </div>

            <dl className="lg:col-span-5 bg-forest text-ivory p-8 sm:p-10 grid grid-cols-1 gap-7 self-start">
              {[
                ['Reference', confirmationRef],
                ['Room', selectedRoom.name],
                ['Stay', `${formatDisplayDate(checkIn)} — ${formatDisplayDate(checkOut)} · ${nights} ${nights === 1 ? 'night' : 'nights'}`],
                ['Estimated Total (incl. 12% taxes)', `$${grandTotal.toLocaleString()}`],
              ].map(([k, v]) => (
                <div key={k} className="flex flex-col-reverse border-b border-ivory/15 pb-6 last:border-b-0 last:pb-0">
                  <dd className="font-serif text-[24px] mt-1.5 tabular-nums">{v}</dd>
                  <dt className="eyebrow !text-[10px] text-champagne">{k}</dt>
                </div>
              ))}
            </dl>
          </motion.div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 lg:grid-cols-12 gap-16 lg:gap-20 items-start">
            <div className="lg:col-span-7">
              <Step number="01" title="Dates & Guests">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                  <label htmlFor="booking-checkin" className="block">
                    <span className="field-label">Check-In Date</span>
                    <input
                      id="booking-checkin"
                      type="date"
                      value={checkIn}
                      min={localDate(0)}
                      onChange={(e) => setCheckIn(e.target.value)}
                      className="field font-serif !text-[22px] tabular-nums cursor-pointer"
                    />
                  </label>
                  <label htmlFor="booking-checkout" className="block">
                    <span className="field-label">Check-Out Date</span>
                    <input
                      id="booking-checkout"
                      type="date"
                      value={checkOut}
                      min={checkIn}
                      onChange={(e) => setCheckOut(e.target.value)}
                      className="field font-serif !text-[22px] tabular-nums cursor-pointer"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                  <Stepper
                    label="Adults"
                    hint="Ages 13+"
                    value={adults}
                    onDecrease={() => setAdults((v) => Math.max(1, v - 1))}
                    onIncrease={() => setAdults((v) => Math.min(6, v + 1))}
                  />
                  <Stepper
                    label="Children"
                    hint="Ages 2–12"
                    value={children}
                    onDecrease={() => setChildren((v) => Math.max(0, v - 1))}
                    onIncrease={() => setChildren((v) => Math.min(4, v + 1))}
                  />
                </div>
              </Step>

              <Step number="02" title="Room & Add-Ons">
                <div role="radiogroup" aria-label="Room type" className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-hairline border border-hairline">
                  {ROOMS.map((room) => {
                    const active = room.id === selectedRoom.id;
                    return (
                      <button
                        key={room.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => onSelectRoomId(room.id)}
                        className={`text-left p-5 sm:p-6 transition-colors duration-500 cursor-pointer ${
                          active ? 'bg-forest text-ivory' : 'bg-ivory hover:bg-cream text-charcoal'
                        }`}
                      >
                        <span className="flex items-baseline justify-between gap-4">
                          <span className="font-serif text-[22px] leading-tight">{room.name}</span>
                          <span className="font-serif text-[20px] tabular-nums shrink-0">${room.pricePerNight}</span>
                        </span>
                        <span className={`block mt-1.5 text-[12.5px] tracking-wide ${active ? 'text-ivory/65' : 'text-muted'}`}>
                          {room.bedding} · Max {room.maxGuests} guests
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <div className="field-label mb-4">Add-Ons — Transfers &amp; Surf (Optional)</div>
                  <div className="divide-y divide-hairline border-y border-hairline">
                    {BOOKING_ADDONS.map((addon) => {
                      const isChecked = selectedAddons.includes(addon.id);
                      return (
                        <label key={addon.id} className="flex items-start justify-between gap-6 py-5 cursor-pointer group">
                          <span className="flex items-start gap-4">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleAddon(addon.id)}
                              className="peer sr-only"
                            />
                            <span
                              className={`mt-1 w-4 h-4 border flex items-center justify-center shrink-0 transition-colors duration-300 peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-champagne peer-focus-visible:outline-offset-2 ${
                                isChecked ? 'bg-forest border-forest' : 'border-ink/30 group-hover:border-forest'
                              }`}
                              aria-hidden="true"
                            >
                              {isChecked && <span className="w-1.5 h-1.5 bg-champagne" />}
                            </span>
                            <span>
                              <span className="block font-serif text-[21px] text-charcoal leading-tight">{addon.name}</span>
                              <span className="block text-[13.5px] text-muted mt-1 font-light">{addon.description}</span>
                            </span>
                          </span>
                          <span className="font-serif text-[20px] text-charcoal tabular-nums shrink-0">+${addon.price}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </Step>

              <Step number="03" title="Guest Details">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                  <label htmlFor="guest-name" className="block">
                    <span className="field-label">Full Name *</span>
                    <input
                      id="guest-name"
                      type="text"
                      required
                      autoComplete="name"
                      placeholder="Your full name"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      className="field"
                    />
                  </label>
                  <label htmlFor="guest-email" className="block">
                    <span className="field-label">Email Address *</span>
                    <input
                      id="guest-email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      className="field"
                    />
                  </label>
                </div>
                <label htmlFor="guest-phone" className="block">
                  <span className="field-label">Telephone (Optional)</span>
                  <input
                    id="guest-phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="Including country code"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    className="field"
                  />
                </label>
                <label htmlFor="guest-requests" className="block">
                  <span className="field-label">Special Requests or Dietary Notes</span>
                  <textarea
                    id="guest-requests"
                    rows={3}
                    placeholder="Arrival times, surf level, dietary needs…"
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    className="field resize-none leading-relaxed"
                  />
                </label>
              </Step>
            </div>

            {/* Summary */}
            <aside className="lg:col-span-5 lg:sticky lg:top-28" aria-label="Stay summary">
              <div className="grain relative bg-forest text-ivory p-8 sm:p-10">
                <div className="relative">
                  <div className="eyebrow text-champagne mb-4">Stay Summary</div>
                  <h3 className="font-serif font-light text-[36px] leading-tight">{selectedRoom.name}</h3>
                  <p className="text-[13px] tracking-wide text-ivory/60 mt-2 tabular-nums">
                    {selectedRoom.sizeSqm} m² · {selectedRoom.view} · {selectedRoom.bedding}
                  </p>

                  <dl className="mt-8 py-6 border-y border-ivory/15 space-y-4 text-[14px]">
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-ivory/60">Dates</dt>
                      <dd className="tabular-nums text-right">
                        {formatDisplayDate(checkIn)} — {formatDisplayDate(checkOut)}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-ivory/60">Guests</dt>
                      <dd className="tabular-nums">
                        {adults} {adults === 1 ? 'Adult' : 'Adults'}
                        {children > 0 ? `, ${children} ${children === 1 ? 'Child' : 'Children'}` : ''}
                      </dd>
                    </div>
                  </dl>

                  <dl className="mt-6 space-y-3 text-[14px]">
                    <div className="flex items-center justify-between text-ivory/70">
                      <dt className="tabular-nums">
                        ${selectedRoom.pricePerNight} × {nights} {nights === 1 ? 'night' : 'nights'}
                      </dt>
                      <dd className="text-ivory tabular-nums">${roomSubtotal.toLocaleString()}</dd>
                    </div>
                    {addonsTotal > 0 && (
                      <div className="flex items-center justify-between text-ivory/70">
                        <dt>Add-ons</dt>
                        <dd className="text-ivory tabular-nums">${addonsTotal.toLocaleString()}</dd>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-ivory/70">
                      <dt>Service &amp; Taxes (12%)</dt>
                      <dd className="text-ivory tabular-nums">${serviceTax.toLocaleString()}</dd>
                    </div>
                    <div className="pt-6 mt-3 border-t border-ivory/15 flex items-baseline justify-between">
                      <dt className="eyebrow text-champagne">Total Estimate</dt>
                      <dd className="font-serif font-light text-[48px] leading-none tabular-nums">
                        ${grandTotal.toLocaleString()}
                      </dd>
                    </div>
                  </dl>

                  {formError && (
                    <div role="alert" className="mt-8 border-l-2 border-[#D08A6E] pl-4 py-1 text-[13.5px] text-[#F2C9B8]">
                      {formError}
                    </div>
                  )}

                  <button type="submit" className="btn btn-light w-full mt-8">
                    Send Reservation Request
                    <ArrowRight className="w-4 h-4" strokeWidth={1.25} aria-hidden="true" />
                  </button>

                  <p className="mt-5 text-[12.5px] leading-relaxed text-ivory/55 text-center">
                    No immediate prepayment required. Complimentary cancellation up to 7 days prior to arrival.
                  </p>
                </div>
              </div>
            </aside>
          </form>
        )}
      </div>
    </section>
  );
}
