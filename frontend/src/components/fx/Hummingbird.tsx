import { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';

/* ---------------------------------------------------------------------------
   The brand hummingbird (from the Hummingbird Surf House logo), drawn as
   vector so its wings can beat: teal head and back, orange throat, white
   chest, a long down-swept tail, and wings whose feathers fade from deep
   teal at the base to olive-gold at the tips, with pale streaks.

   Wing geometry is drawn in local space with the shoulder at (0, 0) and the
   wing pointing along −x: a short arm, a stiff leading edge and long
   primaries that lengthen towards the tip, overlapped by small coverts.
--------------------------------------------------------------------------- */

/** One blade-like feather from `b` (base) to `t` (tip), `w` wide at mid. */
function feather([bx, by]: [number, number], [tx, ty]: [number, number], w: number) {
  const mx = (bx + tx) / 2;
  const my = (by + ty) / 2;
  const len = Math.hypot(tx - bx, ty - by) || 1;
  const px = (-(ty - by) / len) * w;
  const py = ((tx - bx) / len) * w;
  const f = (n: number) => n.toFixed(2);
  return `M${f(bx)} ${f(by)} Q${f(mx + px)} ${f(my + py)} ${f(tx)} ${f(ty)} Q${f(mx - px)} ${f(my - py)} ${f(bx)} ${f(by)} Z`;
}

/** Primaries (outer → inner) then secondaries: [base, tip, width]. */
const FEATHERS: [[number, number], [number, number], number][] = [
  [[-14, 0.6], [-48, -0.8], 2.4],
  [[-13, 1.4], [-45.5, 2.8], 2.7],
  [[-12, 2.2], [-42, 6], 2.8],
  [[-11, 3], [-37.5, 8.8], 2.8],
  [[-10, 3.6], [-32.5, 11], 2.7],
  [[-8.5, 4.2], [-27.5, 12.6], 2.6],
  [[-7, 4.6], [-22.5, 13.4], 2.5],
  [[-5, 4.8], [-17.5, 13.2], 2.3],
  [[-3, 4.6], [-12, 11.6], 2.1],
];
const FEATHER_PATHS = FEATHERS.map(([b, t, w]) => feather(b, t, w));

/** Wing outline used for the soft motion-blur trail. */
const WING_SILHOUETTE = 'M0 -1.5 C-14 -2.5, -33 -2.8, -49 -0.8 C-43 5, -31 13, -18 14.5 C-10 14, -4 9.5, 0 5 Z';
/** Covert feathers over the arm. */
const COVERTS = 'M1.5 -2 C-6 -3.2, -15 -2.6, -19 -0.2 C-17 3.4, -11 5.6, -4 6.4 C-1 5.4, 1 3, 1.5 -2 Z';

/** Shoulder position on the body, and the wing's resting angle (raised up and back, as in the logo). */
const SHOULDER = { x: 76, y: 29 };
const REST_ANGLE = 46;

type WingIds = { vane: string; covert: string };

function Wing({ ids, tone }: { ids: WingIds; tone: 'near' | 'far' }) {
  const near = tone === 'near';
  return (
    <g transform={`translate(${SHOULDER.x} ${SHOULDER.y}) rotate(${REST_ANGLE})`}>
      {/* Primaries and secondaries, inner feathers drawn last so they overlap */}
      {[...FEATHER_PATHS].reverse().map((d, i) => (
        <path
          key={i}
          d={d}
          fill={`url(#${ids.vane})`}
          stroke="#0B3F3A"
          strokeWidth={0.4}
          strokeOpacity={near ? 0.55 : 0.3}
        />
      ))}
      {/* Pale streaks along the outer feathers, as in the logo */}
      {near &&
        FEATHERS.slice(0, 5).map(([[bx, by], [tx, ty]], i) => (
          <path
            key={`s${i}`}
            d={`M${(bx + (tx - bx) * 0.18).toFixed(2)} ${(by + (ty - by) * 0.18).toFixed(2)} L${(bx + (tx - bx) * 0.82).toFixed(2)} ${(by + (ty - by) * 0.82).toFixed(2)}`}
            stroke="#FFFDF5"
            strokeWidth={i < 2 ? 0.7 : 0.45}
            strokeOpacity={i < 2 ? 0.85 : 0.45}
            strokeLinecap="round"
          />
        ))}
      {/* Stiff leading edge */}
      <path d="M1 -1.6 C-14 -2.6, -33 -2.6, -48 -0.8" fill="none" stroke="#0B3F3A" strokeWidth={near ? 1 : 0.7} strokeLinecap="round" />
      {/* Coverts, carrying the teal of the back */}
      <path d={COVERTS} fill={`url(#${ids.covert})`} />
      <path d="M-3 0.5 C-8 1.4, -12 1.6, -15 1.2 M-2 3 C-6 3.8, -9 4, -12 3.6" fill="none" stroke="#0B3F3A" strokeWidth={0.35} strokeOpacity={0.5} />
    </g>
  );
}

export function Hummingbird({ className = 'w-full h-full' }: { className?: string }) {
  const reduceMotion = useReducedMotion() ?? false;
  const uid = useId().replace(/:/g, '');
  const id = (name: string) => `hb-${name}-${uid}`;
  const ids: WingIds = { vane: id('vane'), covert: id('covert') };

  // Upstroke: wing raised up-and-back. Downstroke: sweeps forward and down,
  // twisting so the feathers foreshorten (scaleY) — the hummingbird's figure-eight.
  const beat = { duration: 0.12, repeat: Infinity, ease: 'easeInOut' as const };
  const origin = { transformOrigin: `${SHOULDER.x}px ${SHOULDER.y}px`, transformBox: 'view-box' as const };
  const nearStroke = reduceMotion ? undefined : { rotate: [0, -92, 0], scaleY: [1, 0.38, 1], scaleX: [1, 0.9, 1] };
  const farStroke = reduceMotion ? undefined : { rotate: [-6, -84, -6], scaleY: [0.9, 0.35, 0.9] };

  return (
    <svg viewBox="0 0 120 80" className={`${className} overflow-visible`} aria-hidden="true">
      <defs>
        <linearGradient id={id('back')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1F8573" />
          <stop offset="0.5" stopColor="#156B5E" />
          <stop offset="1" stopColor="#0C4A43" />
        </linearGradient>
        <linearGradient id={id('chest')} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFDF5" />
          <stop offset="0.7" stopColor="#F1EBD6" />
          <stop offset="1" stopColor="#C9C79A" />
        </linearGradient>
        <radialGradient id={id('throat')} cx="0.7" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#F58A2E" />
          <stop offset="0.6" stopColor="#E0621C" />
          <stop offset="1" stopColor="#B4470F" />
        </radialGradient>
        {/* Flight feathers: deep teal at the base → olive-gold at the tip */}
        <linearGradient id={ids.vane} x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#0F5E57" />
          <stop offset="0.5" stopColor="#3E8C5F" />
          <stop offset="1" stopColor="#B7BE58" />
        </linearGradient>
        <linearGradient id={ids.covert} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#228A74" />
          <stop offset="1" stopColor="#0E4F48" />
        </linearGradient>
        <linearGradient id={id('tail')} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#13645A" />
          <stop offset="0.6" stopColor="#3C7F4F" />
          <stop offset="1" stopColor="#A9B452" />
        </linearGradient>
        <filter id={id('blur')} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
      </defs>

      {/* Far wing, behind the body */}
      <motion.g opacity={0.5} style={origin} animate={farStroke} transition={{ ...beat, delay: 0.015 }}>
        <g transform="translate(-3 -1)">
          <Wing ids={ids} tone="far" />
        </g>
      </motion.g>

      {/* Long, narrow tail sweeping down and back */}
      <path
        d="M63.5 50.5 C56 59, 47 70, 38 80 C44 76, 50 71, 54 66 C51 72, 49 76, 47 80 C54 73, 60 64, 66 55 Z"
        fill={`url(#${id('tail')})`}
      />
      <path d="M61 55 L41 77 M63 56 L49 76" stroke="#0B3F3A" strokeWidth={0.45} opacity={0.45} />

      {/* Body — diagonal, head up and forward */}
      <path
        d="M84 16 C90 15, 95 19, 95 24 C95 30, 90 35, 84 40 C77 46, 71 51, 65 55.5 C63 55, 61 53.5, 60.5 51.5 C64 45, 67.5 38, 71 31 C74 24, 78 17, 84 16 Z"
        fill={`url(#${id('back')})`}
      />
      {/* White chest */}
      <path
        d="M93.5 28.5 C90.5 35, 84 41, 76 47 C71 51, 68 53.5, 65 55.5 C68.5 50.5, 74 44, 80 37.5 C85 33, 89.5 30.5, 93.5 28.5 Z"
        fill={`url(#${id('chest')})`}
      />
      {/* Darker crown */}
      <path d="M79 21 C82 16.5, 89 14.5, 94 18.5 C89.5 17.8, 84.5 18.6, 79 21 Z" fill="#0B4640" />

      {/* Orange throat */}
      <path d="M95 23.5 C95.2 27.5, 92.5 31, 88.2 33 C85.2 34.2, 83.4 32, 85.4 30.2 C88.4 28.4, 92.4 26.8, 95 23.5 Z" fill={`url(#${id('throat')})`} />

      {/* Long, fine beak */}
      <path d="M94.5 21 L119 17 L94.8 23.4 Z" fill="#161A17" />

      {/* Eye with the pale stripe behind it */}
      <path d="M83.6 21.2 C85.4 23.6, 88.6 24.4, 92.2 23.4" fill="none" stroke="#FFFDF5" strokeWidth={0.9} strokeLinecap="round" opacity={0.9} />
      <circle cx="90.2" cy="21.4" r="1.75" fill="#0B0E0C" />
      <circle cx="90.8" cy="20.8" r="0.55" fill="#FFFFFF" />

      {/* Tiny tucked foot */}
      <path d="M73.5 49.2 L72.4 52.6" stroke="#161A17" strokeWidth={0.8} strokeLinecap="round" />

      {/* Near wing: a soft blur trail that lags the stroke, then the feathered wing */}
      {!reduceMotion && (
        <motion.g
          style={origin}
          animate={{ rotate: [-30, -62, -30], scaleY: [0.7, 0.5, 0.7] }}
          transition={beat}
          filter={`url(#${id('blur')})`}
          opacity={0.3}
        >
          <path
            d={WING_SILHOUETTE}
            transform={`translate(${SHOULDER.x} ${SHOULDER.y}) rotate(${REST_ANGLE})`}
            fill="#3E8C5F"
          />
        </motion.g>
      )}
      <motion.g style={origin} animate={nearStroke} transition={beat}>
        <Wing ids={ids} tone="near" />
      </motion.g>
    </svg>
  );
}
