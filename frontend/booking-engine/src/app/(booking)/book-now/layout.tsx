// src/app/(booking)/book-now/layout.tsx
//
// Metadata-only layout. The page itself is a client component and cannot
// export `metadata`.
import type { Metadata } from 'next';
import { buildTransactionalMetadata } from '@/lib/seo';

const STEP_TITLE = 'Book Your Stay';

export const metadata: Metadata = buildTransactionalMetadata({
  title: STEP_TITLE,
  description:
    'Book your stay at Hummingbird Surf House: pick your dates, room and surf package.',
  path: '/book-now',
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
