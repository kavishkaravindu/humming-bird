'use client';
import React, { useState } from 'react';
import Image from 'next/image';
import { toPublicSrc, FALLBACK_IMAGE, isRemoteSrc as isRemote } from '@/lib/image-src';

/**
 * Image carousel for the booking-engine room cards. Fills the parent
 * (absolute inset-0), so it must sit inside a `relative` aspect box.
 * With a single image it renders one next/image fill (no controls).
 *
 * TWO SEPARATE FLAGS, BECAUSE THEY SOLVE TWO DIFFERENT PROBLEMS.
 *
 *   `eager`    — do not lazy-load this card's visible slide. Set it on every
 *                card that can be inside the first viewport.
 *   `priority` — additionally PRELOAD at high fetchpriority. At most one card
 *                per page, per Next's guidance and the note in
 *                (booking)/camp/CampClient.tsx: preloading a whole row makes
 *                the images compete and the real LCP arrive later.
 *
 * WHY BOTH, AND WHY `priority` ALONE WAS NOT ENOUGH. `loading="lazy"` was once
 * hardcoded here for every image. That made the first room card on /room the
 * page's LCP while deferred, and Next said so by name. Marking only card 0
 * fixed that card — and immediately moved the warning to card 1, because on
 * desktop the grid is a single row and every card is the same size at the same
 * offset:
 *   people=2, 1440px:  Dorm / Single / Double / Twin  all top=453, all above
 *                      the fold, all area=22969 — only Dorm was eager.
 * Among equal-sized candidates the LAST one to paint wins LCP, so whichever
 * card stayed lazy became the new LCP. Eager has to cover the whole visible
 * row, not just its first member.
 *
 * THE MOBILE COST WAS MEASURED, NOT ASSUMED. At 390px only card 0 is above the
 * fold (the others sit at y=866, 1283, 1699), so eager there does load images
 * that are not yet visible. Each optimised first slide is 13-18 KB — about
 * 45 KB for the three extra cards — on a page whose entire purpose is comparing
 * rooms, where the guest scrolls through all of them within seconds anyway.
 * That is why this is a flat `eager` rather than a viewport-aware count: the
 * saving would be a few tens of KB that get spent moments later regardless, and
 * the complexity would be a matchMedia branch in a render path.
 *
 * WITHIN a carousel both flags apply to slide 0 ONLY. The other slides are
 * stacked at opacity 0 behind it; eager-loading four hidden images to fix one
 * visible one would trade the problem for a worse one.
 */
const RoomCarousel = ({
  images,
  alt,
  priority = false,
  eager = false,
}: {
  images: string[];
  alt: string;
  priority?: boolean;
  eager?: boolean;
}) => {
  const [index, setIndex] = useState(0);
  // toPublicSrc, not a raw filter: `images` is DATA (room lists), and a
  // relative path here makes next/image throw and kills the whole booking
  // step. See src/lib/image-src.ts.
  const safe = images.filter(Boolean).map((s) => toPublicSrc(s));

  if (safe.length <= 1) {
    return (
      <Image
        src={safe[0] || FALLBACK_IMAGE}
        alt={alt}
        fill
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
        quality={70}
        unoptimized={isRemote(safe[0] || FALLBACK_IMAGE)}
        priority={priority}
        loading={priority || eager ? 'eager' : 'lazy'}
        className="object-cover transition-transform duration-500 group-hover:scale-105"
      />
    );
  }

  const go = (e: React.MouseEvent, n: number) => {
    e.preventDefault();
    e.stopPropagation();
    setIndex((n + safe.length) % safe.length);
  };

  return (
    <>
      {safe.map((src, i) => (
        <Image
          key={i}
          src={src}
          alt={`${alt} - ${i + 1}`}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          quality={70}
          unoptimized={isRemote(src)}
          // Slide 0 only — see the flags note on the component above.
          priority={priority && i === 0}
          loading={(priority || eager) && i === 0 ? 'eager' : 'lazy'}
          aria-hidden={i === index ? 'false' : 'true'}
          className={`absolute inset-0 w-full h-full object-cover transition-all duration-500 group-hover:scale-105 ${
            i === index ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}

      {/* Prev / Next — VISIBLE WITHOUT HOVER.
          These were `opacity-0 group-hover:opacity-100`. A touch device never
          fires hover, so on every phone the arrows stayed at opacity 0: present
          in the DOM, focusable, clickable — and completely invisible. The dots
          below were unaffected, which is why a phone showed dots and no arrows.

          `opacity-80` + hover-to-full is the pattern the camp room sliders
          already use (see beach_camp/RoomImageSlider). focus-visible is added
          so keyboard users get the same affordance.

          The touch target also grows to 32px on small screens (w-8) and keeps
          the compact 28px on sm+ where a mouse is precise. */}
      {/* Prev */}
      <button
        type="button"
        onClick={(e) => go(e, index - 1)}
        aria-label="Previous image"
        className="absolute left-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-7 sm:h-7 rounded-full bg-white/90 backdrop-blur-md text-gray-800 shadow ring-1 ring-black/5 flex items-center justify-center opacity-80 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-cyan-400 hover:bg-white transition-all duration-300"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
      </button>

      {/* Next */}
      <button
        type="button"
        onClick={(e) => go(e, index + 1)}
        aria-label="Next image"
        className="absolute right-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-7 sm:h-7 rounded-full bg-white/90 backdrop-blur-md text-gray-800 shadow ring-1 ring-black/5 flex items-center justify-center opacity-80 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-cyan-400 hover:bg-white transition-all duration-300"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
        </svg>
      </button>

      {/* Dots */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 px-2 py-1 rounded-full bg-black/30 backdrop-blur-md ring-1 ring-white/15">
        {safe.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={(e) => go(e, i)}
            aria-label={`Go to image ${i + 1}`}
            aria-current={i === index ? 'true' : 'false'}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              i === index ? 'w-4 bg-white' : 'w-1.5 bg-white/55 hover:bg-white/85'
            }`}
          />
        ))}
      </div>
    </>
  );
};

export default RoomCarousel;
