// src/app/(booking)/layout.tsx
//
// ROOT LAYOUT for the booking flow: dates, room, package, guests, transfers,
// details, then the payment pages and online check-in.
//
// Per-route titles and the noindex directive come from the small metadata
// layouts inside each route folder (buildTransactionalMetadata in lib/seo.ts).
import type { Metadata, Viewport } from 'next';
import { routing } from '@/i18n/routing';
import MotionProvider from '@/components/MotionProvider';
import BookingFlowGuard from '@/components/booking_engine/BookingFlowGuard';
import CatalogGate from '@/components/booking_engine/CatalogGate';
import { fontVariables } from '../fonts';
import '../globals.css';
// ORDER MATTERS: booking.css must come second so its rules win over globals.css.
import '../booking.css';

export const metadata: Metadata = {
  title: { default: 'Book Your Stay | Hummingbird Surf House', template: '%s | Hummingbird Surf House' },
  description:
    'Book your stay at Hummingbird Surf House in Weligama, Sri Lanka: choose your dates, room and surf package.',
  icons: {
    icon: '/brand/favicon.png',
    apple: '/brand/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#1C2620',
  colorScheme: 'light',
};

export default function BookingRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // No `data-scroll-behavior="smooth"` and no smooth scrolling in CSS: the
    // booking pages never animate their scroll position, on load or between
    // steps. Manual scrolling is untouched.
    <html lang={routing.defaultLocale} className={fontVariables} suppressHydrationWarning>
      {/* suppressHydrationWarning on <body> as well as <html>: browser
          extensions stamp their own attributes on both before React hydrates.
          It silences mismatches in these elements' own attributes only. */}
      <body suppressHydrationWarning>
        {/* No analytics and no payment-gateway script are loaded yet.
            See src/lib/api.ts. */}
        <MotionProvider>
          <BookingFlowGuard>
            {/* Waits for the rooms, packages and prices from the API (or the
                built-in fallback): see src/lib/catalog.ts. */}
            <CatalogGate>{children}</CatalogGate>
          </BookingFlowGuard>
        </MotionProvider>
      </body>
    </html>
  );
}
