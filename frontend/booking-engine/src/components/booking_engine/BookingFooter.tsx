'use client';
import React from 'react';
import { m as motion } from 'framer-motion';
import { usePathname } from 'next/navigation';
import { routing } from '@/i18n/routing';

/**
 * Booking-flow stepper, fixed to the bottom of the screen. In the main
 * website's style: tracked small caps on ivory with a hairline, the current
 * step marked by a champagne rule.
 */

type Step = { title: string; path: string };

const STEPS: Step[] = [
  { title: 'Dates', path: '/date' },
  { title: 'Room', path: '/room' },
  { title: 'Package', path: '/package' },
  { title: 'Guests', path: '/selection' },
  { title: 'Transfers', path: '/air-port' },
  { title: 'Details', path: '/information' },
];

const BookingFooter = () => {
  const rawPathname = usePathname() ?? '/';
  const localeRegex = new RegExp(`^/(${routing.locales.join('|')})(?=/|$)`);
  const pathname = (rawPathname.replace(localeRegex, '') || '/').replace(/(.)\/$/, '$1');

  const found = STEPS.findIndex((step) => step.path === pathname);
  const active = found === -1 ? 0 : found;
  const progressPct = ((active + 1) / STEPS.length) * 100;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[11] bg-ivory/95 backdrop-blur-md border-t border-hairline">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Mobile: step count + name over a thin progress line */}
        <div className="md:hidden py-3">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[10px] font-medium tracking-[0.24em] uppercase text-champagne-deep tabular-nums">
              Step {String(active + 1).padStart(2, '0')} / {String(STEPS.length).padStart(2, '0')}
            </span>
            <span className="text-[10px] font-medium tracking-[0.24em] uppercase text-ink">
              {STEPS[active].title}
            </span>
          </div>
          <div className="relative h-px w-full bg-hairline">
            <motion.div
              className="absolute inset-y-0 left-0 bg-forest"
              initial={false}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </div>

        {/* Desktop: all steps */}
        <ol className="hidden md:grid grid-cols-6">
          {STEPS.map((step, idx) => {
            const state = idx < active ? 'done' : idx === active ? 'active' : 'upcoming';
            return (
              <li
                key={step.path}
                aria-current={state === 'active' ? 'step' : undefined}
                className="relative flex items-center gap-3 py-4 lg:py-5"
              >
                <span
                  className={`absolute top-[-1px] left-0 right-3 h-px transition-colors duration-700 ${
                    state === 'active' ? 'bg-champagne' : state === 'done' ? 'bg-forest' : 'bg-transparent'
                  }`}
                  aria-hidden="true"
                />
                <span
                  className={`font-montserrat text-lg lg:text-xl tabular-nums leading-none ${
                    state === 'upcoming' ? 'text-muted/45' : state === 'active' ? 'text-champagne-deep' : 'text-forest'
                  }`}
                >
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span
                  className={`text-[10px] lg:text-[10.5px] font-medium tracking-[0.24em] uppercase whitespace-nowrap ${
                    state === 'upcoming' ? 'text-muted/55' : 'text-ink'
                  }`}
                >
                  {step.title}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
};

export default BookingFooter;
