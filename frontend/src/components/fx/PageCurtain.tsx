import { useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { BrandMark } from '../ui';

const SWEEP = [0.76, 0, 0.24, 1] as const;

/**
 * Deep-forest veil that draws over the page on every route change
 * (and lifts away as an intro on first load). Render with `key={currentPage}`.
 */
export function PageCurtain({ label }: { label: string }) {
  const reduce = useReducedMotion();
  const isFirstLoad = useRef(!sessionStorage.getItem('fx-curtain-seen'));

  if (reduce) return null;

  const first = isFirstLoad.current;
  if (first) sessionStorage.setItem('fx-curtain-seen', '1');

  const duration = first ? 2.1 : 1.25;

  return (
    <motion.div
      className="grain fixed inset-0 z-[80] pointer-events-none flex items-center justify-center bg-forest"
      initial={{ y: first ? '0%' : '100%' }}
      animate={{ y: first ? ['0%', '0%', '-100%'] : ['100%', '0%', '0%', '-100%'] }}
      transition={
        first
          ? { duration, times: [0, 0.55, 1], ease: SWEEP }
          : { duration, times: [0, 0.34, 0.52, 1], ease: SWEEP }
      }
      aria-hidden="true"
    >
      <motion.div
        className="flex flex-col items-center text-ivory"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 1, 0] }}
        transition={{ duration: duration * 0.9, times: [0, 0.3, 0.72, 1] }}
      >
        <BrandMark className="h-20 w-auto mb-6" />
        <span className="font-logo font-medium text-[32px] sm:text-[38px] tracking-[0.05em]">HummingBird</span>
        <span className="mt-2 text-[10px] font-medium tracking-[0.42em] uppercase text-lagoon-soft -mr-[0.42em]">Surf House</span>
        <motion.span
          className="block h-px w-24 bg-champagne/70 my-5 origin-center"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: duration * 0.5, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        />
        <span className="eyebrow text-champagne">{label}</span>
      </motion.div>
    </motion.div>
  );
}
