// src/lib/seo.ts
//
// Metadata for the booking steps. Each step folder has a small layout.tsx that
// calls buildTransactionalMetadata() for its <title>; the steps themselves are
// client components and cannot export metadata.
import type { Metadata } from 'next';

export const SITE_NAME = 'Hummingbird Surf House';

export function buildTransactionalMetadata({
  title,
  description,
  index = false,
}: {
  title: string;
  description?: string;
  index?: boolean;
  path?: string;
}): Metadata {
  return {
    title,
    description,
    // A date picker or a payment result means nothing without the session
    // behind it, so the steps are kept out of search results.
    robots: index ? { index: true, follow: true } : { index: false, follow: false },
  };
}
