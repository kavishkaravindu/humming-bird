'use client';
import React from 'react';

/**
 * Lightweight placeholder shown while a booking-engine step's client bundle
 * downloads and mounts. All step pages use `dynamic(..., { ssr: false })`
 * because they read localStorage during initialization, so without this the
 * user sees a blank screen for the duration of the JS download + React mount
 * on slow connections.
 *
 * Mirrors the BookingNavbar bar height and shows a centered spinner so the
 * page never looks broken.
 */
const BookingStepSkeleton: React.FC = () => (
  <div className="min-h-screen bg-ivory flex flex-col">
    <div className="h-[68px] sm:h-[76px] bg-ivory border-b border-hairline flex items-center px-4 sm:px-8">
      <div className="h-3 w-16 bg-cream animate-pulse" />
      <div className="mx-auto h-8 w-40 bg-cream animate-pulse" />
      <div className="h-3 w-16 bg-cream animate-pulse" />
    </div>
    <div className="flex-1 flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div
          className="w-9 h-9 border border-olive border-t-transparent rounded-full animate-spin"
          role="status"
          aria-label="Loading"
        />
        <span className="eyebrow text-champagne-deep">Loading</span>
      </div>
    </div>
  </div>
);

export default BookingStepSkeleton;
