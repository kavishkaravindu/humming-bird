import { useRef } from 'react';
import { motion, useScroll, useTransform, useReducedMotion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { RESORT_MEDIA } from '../data/hotelData';
import { useSiteData } from '../lib/siteData';
import { ResilientImage } from './ResilientImage';
import { Eyebrow } from './ui';

interface SurfBandProps {
  onViewSurfPackages: () => void;
}

/** Full-bleed parallax interlude leading to the surf packages. */
export function SurfBand({ onViewSurfPackages }: SurfBandProps) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], reduce ? ['0%', '0%'] : ['-12%', '12%']);

  const { surfPackages } = useSiteData();
  const prices = surfPackages.map((p) => p.pricePerGuest).filter((p) => p > 0);
  const fromPrice = prices.length ? Math.min(...prices) : null;

  return (
    <section ref={ref} className="relative min-h-[min(88svh,960px)] overflow-hidden bg-forest text-ivory flex items-center">
      <motion.div className="absolute inset-[-12%_0]" style={{ y }} aria-hidden="true">
        <ResilientImage
          src={RESORT_MEDIA.surfPavilion}
          alt=""
          className="w-full h-full object-cover"
        />
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-r from-forest/85 via-forest/45 to-forest/10" aria-hidden="true" />
      <div className="grain absolute inset-0" aria-hidden="true" />

      <div className="relative z-10 w-full max-w-[1480px] mx-auto px-6 lg:px-12 py-28">
        <div className="max-w-2xl" data-reveal>
          <Eyebrow tone="light" className="mb-8">
            Surf Weligama
          </Eyebrow>
          <h2 className="display-lg text-ivory">
            Lessons, boards &amp; <span className="italic text-champagne">surf stays</span> for every level
          </h2>
          <p className="lede text-ivory/80 mt-8 max-w-lg">
            From Weligama’s gentle beach break to the reef and point breaks nearby — join a lesson, rent a board, or head out with a guide.
          </p>

          <div className="mt-12 flex flex-wrap items-center gap-x-10 gap-y-6">
            <button type="button" onClick={onViewSurfPackages} className="btn btn-light">
              View Surf Packages
              <ArrowRight className="w-4 h-4" strokeWidth={1.25} aria-hidden="true" />
            </button>
            {fromPrice !== null && (
              <p className="text-ivory/70 text-[14px]">
                From <span className="font-serif text-[26px] text-ivory tabular-nums">${fromPrice.toLocaleString()}</span> per guest
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
