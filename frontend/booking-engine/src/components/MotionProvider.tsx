'use client';
// src/components/MotionProvider.tsx
//
// Loads framer-motion's animation features once, for the whole app, OFF the
// critical path.
//
// WHY
//   `motion.div` pulls framer-motion's ENTIRE feature set — animations, exit,
//   gestures, drag, layout projection — into the initial bundle of every route
//   that imports it, and 91 files here import it. `m` is the same component
//   with no features baked in; LazyMotion supplies them separately.
//
// WHY THE FEATURES ARE LOADED ASYNCHRONOUSLY
//   Passing `domAnimation` directly still bundles it eagerly, which measured as
//   roughly a wash: -14 KB on the homepage, +1 KB on lighter routes. Loading it
//   through a dynamic import takes it out of initial JS entirely. Measured
//   gzip, initial JS per route:
//
//     /en        279.9 -> 250.2 KB     /en/blogs  268.7 -> 240.4 KB
//     /en/terms  250.3 -> 233.6 KB     /date      214.6 -> 198.0 KB
//     /en/rates  284.1 -> 285.8 KB   (the one route that got marginally worse)
//
//   The tradeoff is that animations begin one small chunk-fetch later. That is
//   safe HERE specifically because every animated element already renders its
//   `initial` state in the server HTML and only animates after hydration — the
//   prerendered markup is byte-for-byte identical before and after this change,
//   so nothing became more JS-dependent than it already was. The LCP <h1> is
//   deliberately NOT a motion component (see HomeClient), so the largest
//   above-the-fold element never waits on this at all.
//
// WHICH BUNDLE
//   `domAnimation` covers animation, exit, whileInView, hover, tap and focus —
//   checked against every framer-motion prop used in this codebase. `domMax`
//   additionally covers drag and layout animations; nothing here uses either,
//   and switching to it would give back most of the saving.
//
// WHY `strict`
//   With strict, rendering a full `motion.*` component inside this provider
//   throws instead of silently loading the full bundle a second time — which is
//   exactly how this optimisation quietly rots. Every call site imports
//   `{ m as motion }`, so the JSX still reads `<motion.div>` and the alias keeps
//   the diff to one line per file.
//
//   If you hit "You have rendered a `motion` component within a `LazyMotion`
//   component", that file still has a plain `import { motion } from
//   'framer-motion'`. Change it to `{ m as motion }`.
//
//   STRICT IS NOT ENOUGH ON ITS OWN. framer-motion guards that check with
//   `process.env.NODE_ENV !== "production"`, so a production build with a stray
//   `motion` import throws nothing and silently ships the whole feature set.
//   Eight components were missed exactly this way — they wrote
//   `from "framer-motion"` with double quotes, `next build` passed, and the
//   problem only appeared when someone opened /contact in `next dev`.
//   scripts/check-motion-imports.js is the real enforcement and runs on
//   prebuild; strict mode is the fast feedback loop on top of it.
//
// MOUNTED IN BOTH ROOT LAYOUTS: (site)/[locale]/providers.tsx and
// (booking)/layout.tsx. The booking flow has its own root layout and eight of
// its own animated components, so it needs its own provider.
import { LazyMotion } from 'framer-motion';
import type { ReactNode } from 'react';

const loadFeatures = () => import('./motion-features').then((mod) => mod.default);

export default function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      {children}
    </LazyMotion>
  );
}
