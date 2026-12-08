'use client';
import React from 'react';
import { m as motion } from 'framer-motion';
import { useRouter, usePathname } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { routing } from '@/i18n/routing';
import { useStoredValue } from '@/lib/use-stored-value';
import { CURRENCY_CODE } from '@/lib/hummingbird';
import { useSiteUrl } from '@/lib/use-site-url';

/**
 * Booking-flow header, in the main website's style: an ivory bar with a
 * hairline, the Hummingbird wordmark in the centre, a Back link on the left
 * and the step context on the right. A thin champagne line shows progress.
 */

type StepMeta = { num: number; name: string };

// In-booking steps the footer stepper shows (Date → Details)
const TOTAL_STEPS = 6;

const STEP_LOOKUP: Record<string, StepMeta> = {
  '/': { num: 0, name: 'Booking' },
  '/book-now': { num: 0, name: 'Booking' },
  '/date': { num: 1, name: 'Dates' },
  '/room': { num: 2, name: 'Room' },
  '/package': { num: 3, name: 'Package' },
  '/selection': { num: 4, name: 'Guests' },
  '/air-port': { num: 5, name: 'Transfers' },
  '/information': { num: 6, name: 'Details' },
};

/** The hummingbird, sun and wave emblem with the lettering set in type. */
export const Wordmark = () => (
  <span className="inline-flex items-center gap-2.5">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img
      src="/brand/hummingbird-emblem.webp"
      alt=""
      width={360}
      height={294}
      decoding="async"
      draggable={false}
      aria-hidden="true"
      className="h-9 sm:h-11 w-auto shrink-0 object-contain select-none"
    />
    <span className="flex flex-col items-center leading-none">
      <span className="font-logo font-medium tracking-[0.05em] text-[16px] sm:text-[20px] text-logo">
        HummingBird
      </span>
      <span className="mt-1.5 flex items-center gap-2 text-[7px] sm:text-[8px] font-medium tracking-[0.42em] uppercase text-lagoon">
        <span className="block h-px w-3 bg-lagoon/60" aria-hidden="true" />
        <span className="-mr-[0.42em]">Surf House</span>
        <span className="block h-px w-3 bg-lagoon/60" aria-hidden="true" />
      </span>
    </span>
  </span>
);

const BookingNavbar = () => {
  const router = useRouter();
  const siteUrl = useSiteUrl();
  const rawPathname = usePathname() ?? '/';
  // Read-only here, so it comes straight from the store. False on the server
  // and the hydration render. See src/lib/use-stored-value.ts.
  const isSubmitted = useStoredValue('isSubmitted') === 'true';

  // Strip locale prefix and look up the current step
  const localeRegex = new RegExp(`^/(${routing.locales.join('|')})(?=/|$)`);
  const pathname = rawPathname.replace(localeRegex, '').replace(/\/$/, '') || '/';
  const currentStep: StepMeta = STEP_LOOKUP[pathname] ?? { num: 0, name: 'Booking' };

  const isFirstStep = currentStep.num <= 1;
  const progressPct = currentStep.num === 0 ? 4 : Math.max(8, (currentStep.num / TOTAL_STEPS) * 100);

  // On the first step there is no earlier step to return to: Back leaves for
  // the website instead.
  const goBack = () => {
    if (isFirstStep) window.location.href = siteUrl;
    else router.back();
  };

  return (
    <header className="fixed top-0 inset-x-0 z-[11] bg-ivory/95 backdrop-blur-md border-b border-hairline">
      <div className="mx-auto max-w-7xl grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 sm:px-6 lg:px-8 h-[68px] sm:h-[76px]">
        {/* LEFT - Back */}
        <div className="flex items-center">
          <button
            type="button"
            onClick={goBack}
            disabled={isSubmitted}
            aria-label={isFirstStep ? 'Back to the website' : 'Go back to previous step'}
            className={`group inline-flex items-center gap-2.5 py-2 text-[10.5px] font-medium tracking-[0.24em] uppercase transition-colors duration-500 ${
              isSubmitted ? 'text-muted/40 cursor-not-allowed' : 'text-ink hover:text-olive cursor-pointer'
            }`}
          >
            <ArrowLeft
              className={`w-4 h-4 ${isSubmitted ? '' : 'transition-transform duration-500 group-hover:-translate-x-1'}`}
              strokeWidth={1.5}
            />
            <span className="hidden sm:inline">{isFirstStep ? 'Website' : 'Back'}</span>
          </button>
        </div>

        {/* CENTER - Logo. A plain link: it leaves the booking app for the
            main website, which is a different site. */}
        <a
          href={siteUrl}
          aria-label="Hummingbird Surf House — back to the website"
          className="justify-self-center transition-opacity duration-500 hover:opacity-80"
        >
          <Wordmark />
        </a>

        {/* RIGHT - Step context + currency */}
        <div className="flex items-center justify-end gap-4 sm:gap-6">
          <span className="hidden md:inline-flex items-center gap-3 text-[10.5px] font-medium tracking-[0.24em] uppercase text-muted">
            {currentStep.num > 0 && (
              <>
                <span className="tabular-nums text-champagne-deep">
                  {String(currentStep.num).padStart(2, '0')} / {String(TOTAL_STEPS).padStart(2, '0')}
                </span>
                <span aria-hidden="true" className="block w-6 h-px bg-champagne" />
              </>
            )}
            <span className="text-ink">{currentStep.name}</span>
          </span>
          <span
            title={`Prices in ${CURRENCY_CODE}`}
            className="text-[10.5px] font-medium tracking-[0.24em] uppercase text-muted"
          >
            {CURRENCY_CODE}
          </span>
        </div>
      </div>

      {/* Progress line */}
      <div className="absolute bottom-[-1px] inset-x-0 h-px bg-transparent">
        <motion.div
          className="h-full bg-champagne"
          initial={false}
          animate={{ width: `${progressPct}%` }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </header>
  );
};

export default BookingNavbar;
