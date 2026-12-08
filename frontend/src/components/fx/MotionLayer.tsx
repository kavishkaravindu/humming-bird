import { useEffect, useState } from 'react';
import { motion, AnimatePresence, useScroll, useSpring, useReducedMotion } from 'motion/react';
import { ArrowUp } from 'lucide-react';

/**
 * Site-wide motion layer.
 *
 * Mounted once in App. Elements opt in with a `data-reveal` attribute:
 *   data-reveal            → fade + gentle rise
 *   data-reveal="img"      → image curtain lift (on an overflow-hidden wrapper)
 *   data-reveal="line"     → hairline draws in
 *   data-reveal-stagger    → on a parent: each direct child rises in sequence
 * Content that appears later (route changes, filters) is picked up through a
 * MutationObserver. Everything is skipped when the visitor prefers reduced motion.
 */

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const CLASS_FOR: Record<string, string> = {
  img: 'fx-img',
  line: 'fx-line',
  card: 'fx-reveal',
  '': 'fx-reveal',
};

function useReveals(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          io.unobserve(el);
          el.classList.add('fx-in');
          const delay = parseInt(el.style.getPropertyValue('--fx-delay') || '0', 10);
          // Remove reveal classes once settled so nothing lingers on hover states.
          window.setTimeout(() => {
            el.classList.remove('fx-in', CLASS_FOR[el.dataset.fxKind ?? ''] ?? 'fx-reveal');
            el.style.removeProperty('--fx-delay');
          }, delay + 2400);
        }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.08 }
    );

    const prime = (el: HTMLElement, kind: string, delay = 0) => {
      if (el.dataset.fxDone) return;
      el.dataset.fxDone = '1';
      el.dataset.fxKind = kind;
      if (delay) el.style.setProperty('--fx-delay', `${delay}ms`);
      el.classList.add(CLASS_FOR[kind] ?? 'fx-reveal');
      io.observe(el);
    };

    const scan = () => {
      document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
        prime(el, el.dataset.reveal ?? '', parseInt(el.dataset.revealDelay ?? '0', 10));
      });
      document.querySelectorAll<HTMLElement>('[data-reveal-stagger]').forEach((parent) => {
        Array.from(parent.children).forEach((child, i) => {
          prime(child as HTMLElement, 'card', Math.min(i, 6) * 110);
        });
      });
    };

    scan();
    let raf = 0;
    const mo = new MutationObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(scan);
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [enabled]);
}

function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 });
  return (
    <motion.div
      className="fixed top-0 left-0 right-0 h-px z-[60] origin-left bg-champagne pointer-events-none"
      style={{ scaleX }}
      aria-hidden="true"
    />
  );
}

function BackToTop() {
  const { scrollY } = useScroll();
  const [show, setShow] = useState(false);

  useEffect(() => scrollY.on('change', (v) => setShow(v > 900)), [scrollY]);

  return (
    <AnimatePresence>
      {show && (
        <motion.button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-6 right-6 z-[55] w-12 h-12 bg-ivory/95 border border-hairline flex items-center justify-center text-forest hover:bg-forest hover:text-ivory hover:border-forest transition-colors duration-500 cursor-pointer"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          aria-label="Back to top"
        >
          <ArrowUp className="w-4 h-4" strokeWidth={1.25} aria-hidden="true" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}

export function MotionLayer() {
  const reduce = useReducedMotion() ?? false;
  const enabled = !reduce && typeof window !== 'undefined' && !prefersReducedMotion();
  useReveals(enabled);

  return (
    <>
      <ScrollProgress />
      <BackToTop />
    </>
  );
}
