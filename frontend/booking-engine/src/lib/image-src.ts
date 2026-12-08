// src/lib/image-src.ts
//
// Normalize a /public image path before it reaches next/image.
//
// WHY THIS EXISTS
//   next/image does not render a broken image for a relative src — it THROWS:
//
//     Failed to parse src "booking_engine/beach1.jpg" on `next/image`, if using
//     relative image it must start with a leading slash "/" or be an absolute
//     URL (http:// or https://)
//
//   An uncaught throw during render takes the entire route down to the error
//   boundary. That is what happened to /camp and /room: 26 image paths written
//   without a leading slash, every file present, two steps of the BOOKING FUNNEL
//   dead. TypeScript could not help — they are just strings — and `next build`
//   could not either, because those pages are `ssr: false` so nothing evaluates
//   them until a browser does.
//
//   scripts/check-image-paths.js is the primary defence and fails the build on a
//   relative path. This is the second layer: on the revenue path, a bad value
//   arriving at runtime should cost a wonky image, never the whole page.
//
// Use it for image paths that come from DATA (package arrays, room lists, API or
// localStorage). A hardcoded literal in JSX does not need it.

/** A last-resort image, used when a src is empty or unusable. */
export const FALLBACK_IMAGE = '/rooms/humming-bird-surf-house-bedroom-01.jpg';

/**
 * True for an image on another host (room photos from the booking API, whose
 * address is configurable). Pass it as next/image's `unoptimized` so the
 * browser loads the file directly: the optimizer would need every possible
 * API host listed in next.config.ts `images.remotePatterns`.
 */
export const isRemoteSrc = (src: string | null | undefined) => /^(https?:)?\/\//i.test((src ?? '').trim());

/**
 * Return a src next/image will accept.
 *
 * - absolute URLs and data URIs pass through untouched
 * - "foo/bar.jpg" becomes "/foo/bar.jpg"
 * - empty / nullish becomes `fallback`
 */
export function toPublicSrc(src: string | null | undefined, fallback = FALLBACK_IMAGE): string {
  const value = (src ?? '').trim();
  if (!value) return fallback;
  if (/^(https?:)?\/\//i.test(value) || value.startsWith('data:') || value.startsWith('blob:')) {
    return value;
  }
  return value.startsWith('/') ? value : `/${value}`;
}
