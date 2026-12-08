// src/app/payment-request/layout.tsx
//
// Metadata-only layout. The page itself is a client component and cannot
// export `metadata`, so without this the route inherits the root layout's
// generic site title and is eligible for indexing as a duplicate.
import type { Metadata } from 'next';
import { buildTransactionalMetadata } from '@/lib/seo';

/**
 * Declared once and used twice: as the document <title> and as this step's
 * visually-hidden <h1>. The booking flow rendered NO heading at all on any of
 * its thirteen steps, so a screen-reader user moving through checkout had no
 * announced page structure - only the tab title told them where they were.
 */
const STEP_TITLE = 'Review Your Booking';

export const metadata: Metadata = buildTransactionalMetadata({
  title: STEP_TITLE,
  description: 'Complete the payment for your booking.',
});

export default function TransactionalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <h1 className="sr-only">{STEP_TITLE}</h1>
      {children}
    </>
  );
}
