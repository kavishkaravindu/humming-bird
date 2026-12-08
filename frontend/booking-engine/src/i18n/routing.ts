// src/i18n/routing.ts
//
// The booking engine is English-only. The navbar and footer read this to strip
// a locale prefix from the path, so it stays as a plain object.
export const routing = {
  locales: ['en'],
  defaultLocale: 'en',
} as const;
