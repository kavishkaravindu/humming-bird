import { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring } from 'motion/react';
import { Hummingbird } from './Hummingbird';

/**
 * Flight path traced from the design mark-up, as fractions of the page:
 * x = share of the page width, y = share of the home page height.
 * It weaves from the hero, left past the rooms, back right, through the
 * facilities and dining, and settles beside the booking form.
 */
const FLIGHT_PATH: [number, number][] = [
  [0.72, 0.055],
  [0.7, 0.095],
  [0.61, 0.13],
  [0.45, 0.16],
  [0.24, 0.185],
  [0.12, 0.21],
  [0.18, 0.235],
  [0.45, 0.245],
  [0.78, 0.25],
  [0.85, 0.27],
  [0.78, 0.295],
  [0.54, 0.32],
  [0.36, 0.35],
  [0.33, 0.39],
  [0.34, 0.425],
  [0.51, 0.465],
  [0.72, 0.5],
  [0.72, 0.54],
  [0.39, 0.575],
  [0.15, 0.61],
  [0.18, 0.645],
  [0.39, 0.665],
  [0.69, 0.695],
  [0.81, 0.735],
  [0.72, 0.78],
  [0.78, 0.83],
  [0.87, 0.88],
  [0.86, 0.93],
];

/** Catmull-Rom interpolation of the path's x at a given page fraction. */
function xAt(f: number): number {
  const pts = FLIGHT_PATH;
  if (f <= pts[0][1]) return pts[0][0];
  const last = pts[pts.length - 1];
  if (f >= last[1]) return last[0];
  let i = 0;
  while (i < pts.length - 2 && f > pts[i + 1][1]) i++;
  const p0 = pts[Math.max(0, i - 1)][0];
  const p1 = pts[i][0];
  const p2 = pts[i + 1][0];
  const p3 = pts[Math.min(pts.length - 1, i + 2)][0];
  const t = (f - pts[i][1]) / (pts[i + 1][1] - pts[i][1]);
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/** Size the bird shrinks to when it lands in the Book Your Stay button. */
const PERCH_SCALE = 0.4;
const BIRD_W = 120;
const BIRD_H = 80;

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Decorative hummingbird that flies down the home page as the visitor scrolls,
 * following FLIGHT_PATH. It stays out of the hero and joins once the visitor
 * scrolls past it. After the page content it dives in an S-curve into the
 * footer's Book Your Stay button (the `[data-bird-perch]` slot) and settles
 * there. Render as a direct child of a `relative` wrapper around the page
 * content. Hidden on small screens and for reduced motion.
 */
export function ScrollHummingbird() {
  const reduce = useReducedMotion() ?? false;
  const ref = useRef<HTMLDivElement>(null);
  const { scrollY } = useScroll();
  const [facing, setFacing] = useState<1 | -1>(1);
  const [landed, setLanded] = useState(false);
  const lastX = useRef<number | null>(null);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 55, damping: 18, mass: 0.9 });
  const y = useSpring(rawY, { stiffness: 70, damping: 20, mass: 0.8 });
  const tilt = useMotionValue(0);
  const rotate = useSpring(tilt, { stiffness: 80, damping: 16 });
  const rawOpacity = useMotionValue(0);
  const opacity = useSpring(rawOpacity, { stiffness: 90, damping: 22 });
  const rawScale = useMotionValue(1);
  const scale = useSpring(rawScale, { stiffness: 90, damping: 20 });

  useEffect(() => {
    if (reduce) return;
    const update = () => {
      const el = ref.current;
      const container = el?.parentElement;
      if (!el || !container) return;
      const rect = container.getBoundingClientRect();
      const pageTop = rect.top + window.scrollY;
      const height = container.offsetHeight;
      if (height <= 0) return;

      // The flight begins below the hero section.
      const hero = container.querySelector<HTMLElement>('#top');
      const start = hero ? hero.offsetTop + hero.offsetHeight : 0;

      // Where the bird is heading: a little above the middle of the screen.
      const target = window.scrollY + window.innerHeight * 0.42 - pageTop;

      // Landing spot inside the Book Your Stay button, relative to the container.
      const perch = document.querySelector<HTMLElement>('[data-bird-perch]');
      const pr = perch?.getBoundingClientRect();
      const hasPerch = Boolean(pr && pr.width > 0);
      const px = hasPerch ? pr!.left - rect.left + pr!.width / 2 : 0;
      const py = hasPerch ? pr!.top - rect.top + pr!.height / 2 : 0;

      // The page may not scroll far enough to bring the button to the 42% line,
      // so land at the furthest reachable point instead.
      const maxTarget =
        document.documentElement.scrollHeight - window.innerHeight + window.innerHeight * 0.42 - pageTop;
      const landAt = hasPerch ? Math.min(py, maxTarget - 8) : Infinity;
      const pathEnd = hasPerch ? Math.min(height, landAt - 260) : height;
      const span = pathEnd - start;
      if (span <= 0) return;

      const first = FLIGHT_PATH[0][1];
      const last = FLIGHT_PATH[FLIGHT_PATH.length - 1][1];
      const endX = xAt(last) * rect.width;

      let nx: number;
      let ny: number;
      let s = 1;
      let isLanded = false;

      if (target < pathEnd) {
        // Main flight along the traced path.
        const progress = Math.min(1, Math.max(0, (target - start) / span));
        nx = xAt(first + progress * (last - first)) * rect.width;
        ny = start + progress * span;
      } else if (target < landAt) {
        // Final dive: an S-curve down into the button.
        const t = (target - pathEnd) / (landAt - pathEnd);
        const e = easeInOut(t);
        nx = lerp(endX, px, e) + Math.sin(t * Math.PI * 2) * -26 * (1 - t);
        ny = lerp(pathEnd, py, t);
        s = lerp(1, PERCH_SCALE, e);
      } else {
        nx = px;
        ny = py;
        s = PERCH_SCALE;
        isLanded = true;
      }

      // Hidden while the hero is in view; fades in over the first stretch below it.
      const visible = target > start;
      rawOpacity.set(visible ? Math.min(1, (target - start) / 160) : 0);
      if (!visible) {
        // Wait at the start of the path so it doesn't swoop in from elsewhere.
        x.jump(nx - BIRD_W / 2);
        y.jump(ny - BIRD_H / 2);
      }
      rawX.set(nx - BIRD_W / 2);
      rawY.set(ny - BIRD_H / 2);
      rawScale.set(s);
      setLanded(isLanded);

      if (isLanded) {
        // Settle facing the button text.
        setFacing(1);
        tilt.set(0);
      } else if (lastX.current !== null) {
        const dx = nx - lastX.current;
        if (dx > 1.5) setFacing(1);
        else if (dx < -1.5) setFacing(-1);
        tilt.set(Math.max(-14, Math.min(14, dx * 0.6)));
      }
      lastX.current = nx;
    };

    update();
    const unsub = scrollY.on('change', update);
    window.addEventListener('resize', update);
    // Content (images, fonts) can change the page height after load.
    const ro = new ResizeObserver(update);
    if (ref.current?.parentElement) ro.observe(ref.current.parentElement);
    const settle = window.setInterval(() => tilt.set(tilt.get() * 0.6), 220);
    return () => {
      unsub();
      window.removeEventListener('resize', update);
      ro.disconnect();
      window.clearInterval(settle);
    };
  }, [reduce, scrollY, rawX, rawY, x, y, tilt, rawOpacity, rawScale]);

  if (reduce) return null;

  return (
    <motion.div
      ref={ref}
      className="hidden md:block absolute top-0 left-0 z-30 w-[120px] h-[80px] pointer-events-none drop-shadow-[0_0_14px_rgba(247,243,235,0.45)]"
      style={{ x, y, rotate, opacity, scale }}
      aria-hidden="true"
    >
      {/* Gentle hover bob, independent of the flight — stilled once it has landed */}
      <motion.div
        className="w-full h-full"
        animate={{ y: landed ? 0 : [0, -8, -2, -10, 0], scaleX: facing }}
        transition={{
          y: landed ? { duration: 0.4, ease: 'easeOut' } : { duration: 4.5, repeat: Infinity, ease: 'easeInOut' },
          scaleX: { duration: 0.35, ease: 'easeOut' },
        }}
      >
        <Hummingbird />
      </motion.div>
    </motion.div>
  );
}
