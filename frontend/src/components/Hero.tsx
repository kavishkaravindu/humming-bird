import { useEffect, useRef, useState, type FormEvent } from 'react';
import { motion, AnimatePresence, useScroll, useTransform, useReducedMotion } from 'motion/react';
import { ArrowRight, Play, Minus, Plus } from 'lucide-react';
import { RESORT_MEDIA } from '../data/hotelData';
import { useSiteData, type SiteImage } from '../lib/siteData';

const SLIDE_MS = 6000;

/** Real photographs of Hummingbird Surf House. */
const HERO_SLIDES = [
  {
    src: RESORT_MEDIA.entrance,
    alt: 'The entrance of Hummingbird Surf House in Weligama',
    caption: 'The entrance · Denipitiya',
    position: 'center 55%',
  },
  {
    src: RESORT_MEDIA.hero,
    alt: 'Guests enjoying breakfast in the garden at Hummingbird Surf House',
    caption: 'Garden mornings · Weligama',
    position: 'center 40%',
  },
  {
    src: RESORT_MEDIA.roomDesk,
    alt: 'A double room at Hummingbird Surf House',
    caption: 'Rest & recharge',
    position: 'center 60%',
  },
];
import { EASE_LUXE } from './ui';
import { localDate, type StayQuery } from './BookingSection';

interface HeroProps {
  onExploreRooms: () => void;
  onBookStay: () => void;
  onOpenStory: () => void;
  onCheckAvailability: (stay: StayQuery) => void;
}

const HIGHLIGHTS = [
  { title: 'Comfortable Rooms', subtitle: 'Air-conditioned, with private bath' },
  { title: 'Restaurant', subtitle: 'Breakfast & room service' },
  { title: 'Beach Access', subtitle: '15-minute walk to the beach' },
  { title: 'Garden', subtitle: 'Free WiFi & parking' },
];

const HEADLINE: { text: string; accent?: boolean }[] = [
  { text: 'Experience True' },
  { text: 'Relaxation', accent: true },
];

/**
 * An admin headline in the hero's two-line layout: line breaks split it into
 * lines, otherwise the last word becomes the italic accent line — so
 * "Experience True Relaxation" reads exactly like the built-in headline.
 */
function headlineLines(heading: string): { text: string; accent?: boolean }[] {
  const lines = heading.split(/\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length > 1) return lines.map((text, i) => ({ text, accent: i === lines.length - 1 }));
  const words = heading.trim().split(/\s+/);
  if (words.length < 2) return [{ text: heading.trim(), accent: true }];
  const last = words.pop() as string;
  return [{ text: words.join(' ') }, { text: last, accent: true }];
}

/** Admin hero photographs as slides; the alt text doubles as the caption. */
function apiSlides(images: SiteImage[]) {
  return images.map((img, i) => ({
    src: img.url,
    alt: img.alt || 'Hummingbird Surf House, Weligama',
    caption: img.alt || HERO_SLIDES[i % HERO_SLIDES.length].caption,
    position: 'center 50%',
  }));
}

export function Hero({ onExploreRooms, onBookStay, onOpenStory, onCheckAvailability }: HeroProps) {
  const { text } = useSiteData();
  const slides = text.hero.images.length ? apiSlides(text.hero.images) : HERO_SLIDES;
  const headline = text.hero.heading ? headlineLines(text.hero.heading) : HEADLINE;
  const headlineLabel = text.hero.heading ? text.hero.heading.replace(/\s+/g, ' ') : 'Experience True Relaxation';
  const reduce = useReducedMotion() ?? false;
  const sectionRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end start'] });
  const imageY = useTransform(scrollYProgress, [0, 1], reduce ? ['0%', '0%'] : ['0%', '18%']);
  const contentY = useTransform(scrollYProgress, [0, 1], reduce ? ['0%', '0%'] : ['0%', '-22%']);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.7], [1, reduce ? 1 : 0]);

  // Rotating hero photographs (paused for reduced motion)
  const [slide, setSlide] = useState(0);
  const current = slide % slides.length;
  useEffect(() => {
    if (reduce || slides.length < 2) return;
    const t = window.setTimeout(() => setSlide((s) => ((s % slides.length) + 1) % slides.length), SLIDE_MS);
    return () => window.clearTimeout(t);
  }, [slide, reduce, slides.length]);

  // Availability bar
  const [checkIn, setCheckIn] = useState(() => localDate(14));
  const [checkOut, setCheckOut] = useState(() => localDate(18));
  const [guests, setGuests] = useState(2);

  const submitAvailability = (e: FormEvent) => {
    e.preventDefault();
    onCheckAvailability({ checkIn, checkOut, adults: guests, children: 0 });
  };

  return (
    <section ref={sectionRef} id="top" className="relative bg-forest">
      {/* Cinematic frame */}
      <div className="relative h-[100svh] min-h-[640px] max-h-[1100px] overflow-hidden">
        {/* Real property photographs, cross-fading with a slow push-in */}
        <motion.div className="absolute inset-0" style={{ y: imageY }}>
          <AnimatePresence initial={false}>
            <motion.div
              key={slide}
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.8, ease: EASE_LUXE }}
            >
              <motion.img
                src={slides[current].src}
                alt={slides[current].alt}
                fetchPriority={current === 0 ? 'high' : 'auto'}
                className="w-full h-full object-cover photo-grade"
                style={{ objectPosition: slides[current].position }}
                initial={{ scale: reduce ? 1.02 : 1.14 }}
                animate={{ scale: reduce ? 1.02 : 1.02 }}
                transition={{ duration: SLIDE_MS / 1000 + 1.8, ease: 'linear' }}
              />
            </motion.div>
          </AnimatePresence>
        </motion.div>

        {/* Atmosphere: these are bright phone photographs, so the grade is deeper here */}
        <div className="absolute inset-0 bg-forest/25 mix-blend-multiply" aria-hidden="true" />
        <div className="absolute inset-0 bg-gradient-to-t from-forest/95 via-forest/35 to-black/30" aria-hidden="true" />
        <div className="absolute inset-0 bg-gradient-to-r from-forest/70 via-forest/20 to-transparent" aria-hidden="true" />

        {/* Slide caption + progress */}
        <div className="hidden sm:flex absolute z-10 right-6 lg:right-12 bottom-32 lg:bottom-36 flex-col items-end gap-3 text-ivory/75">
          <AnimatePresence mode="wait">
            <motion.span
              key={slide}
              className="font-serif italic text-[17px]"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.8, ease: EASE_LUXE }}
            >
              {slides[current].caption}
            </motion.span>
          </AnimatePresence>
          <div className="flex items-center gap-2">
            {slides.map((s, i) => (
              <button
                key={`${i}-${s.caption}`}
                type="button"
                onClick={() => setSlide(i)}
                aria-label={`Show photograph: ${s.caption}`}
                aria-current={i === current}
                className="relative h-6 w-10 cursor-pointer group"
              >
                <span className="absolute inset-x-0 top-1/2 h-px bg-ivory/30 group-hover:bg-ivory/60 transition-colors" />
                {i === current && (
                  <motion.span
                    key={`p-${slide}`}
                    className="absolute left-0 right-0 top-1/2 h-px bg-champagne origin-left"
                    initial={{ scaleX: reduce ? 1 : 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: reduce ? 0 : SLIDE_MS / 1000, ease: 'linear' }}
                  />
                )}
              </button>
            ))}
          </div>
        </div>
        <div className="grain absolute inset-0" aria-hidden="true" />

        {/* Copy */}
        <motion.div
          className="relative z-10 h-full max-w-[1480px] mx-auto px-6 lg:px-12 flex flex-col justify-end pb-36 sm:pb-40 lg:pb-44"
          style={{ y: contentY, opacity: contentOpacity }}
        >
          <motion.div
            className="eyebrow text-champagne flex items-center gap-4 mb-8"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.2, delay: 0.5, ease: EASE_LUXE }}
          >
            <motion.span
              className="block w-12 h-px bg-champagne/80 origin-left"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 1.4, delay: 0.7, ease: EASE_LUXE }}
              aria-hidden="true"
            />
            {text.hero.eyebrow || 'Surf Stay · Weligama, Sri Lanka'}
          </motion.div>

          <h1 className="display-xl text-ivory max-w-5xl" aria-label={headlineLabel}>
            {headline.map((line, i) => (
              <span key={line.text} className="block overflow-hidden pb-[0.14em] -mb-[0.08em]" aria-hidden="true">
                <motion.span
                  className={`block ${line.accent ? 'italic text-champagne/95 pl-[0.6em] sm:pl-[1.2em]' : ''}`}
                  initial={{ y: '110%' }}
                  animate={{ y: '0%' }}
                  transition={{ duration: 1.5, delay: 0.55 + i * 0.16, ease: EASE_LUXE }}
                >
                  {line.text}
                </motion.span>
              </span>
            ))}
          </h1>

          <div className="mt-9 flex flex-col gap-10">
            <motion.p
              className="lede text-ivory/80 max-w-md"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1.2, delay: 1.1, ease: EASE_LUXE }}
            >
              {text.hero.subheading ||
                'Relax and surf from our friendly surf house in Denipitiya, Weligama — a 15-minute walk from Weligama Beach.'}
            </motion.p>

            <motion.div
              className="flex flex-wrap items-center gap-x-8 gap-y-5"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1.2, delay: 1.25, ease: EASE_LUXE }}
            >
              <button type="button" onClick={onBookStay} className="btn btn-light">
                Book Your Stay
                <ArrowRight className="w-4 h-4" strokeWidth={1.25} aria-hidden="true" />
              </button>
              <button type="button" onClick={onExploreRooms} className="link-line text-ivory">
                Explore Rooms
              </button>
              <button
                type="button"
                onClick={onOpenStory}
                className="group inline-flex items-center gap-3 text-ivory cursor-pointer"
              >
                <span className="relative w-11 h-11 rounded-full border border-ivory/50 flex items-center justify-center transition-colors duration-500 group-hover:bg-ivory group-hover:text-forest">
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" aria-hidden="true" />
                </span>
                <span className="text-[11.5px] font-medium tracking-[0.24em] uppercase">Resort Story</span>
              </button>
            </motion.div>
          </div>
        </motion.div>

        {/* Scroll cue */}
        <motion.div
          className="hidden lg:flex absolute right-12 top-1/2 -translate-y-1/2 z-10 flex-col items-center gap-4 text-ivory/60"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.2, delay: 1.8 }}
          aria-hidden="true"
        >
          <span className="eyebrow [writing-mode:vertical-rl] tracking-[0.4em]">Scroll</span>
          <span className="relative block w-px h-16 bg-ivory/20 overflow-hidden">
            {!reduce && (
              <motion.span
                className="absolute inset-x-0 top-0 h-1/2 bg-champagne"
                animate={{ y: ['-100%', '200%'] }}
                transition={{ duration: 2.4, repeat: Infinity, ease: [0.76, 0, 0.24, 1] }}
              />
            )}
          </span>
        </motion.div>
      </div>

      {/* Availability bar — overlaps the frame on large screens */}
      <div className="relative z-20 bg-ivory lg:bg-transparent">
        <div className="max-w-[1480px] mx-auto px-6 lg:px-12">
          <motion.form
            onSubmit={submitAvailability}
            className="lg:-mt-[60px] bg-ivory grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_0.9fr_auto] lg:shadow-[0_30px_60px_-30px_rgba(28,38,32,0.45)]"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.3, delay: 1.5, ease: EASE_LUXE }}
            aria-label="Check availability"
          >
            <label className="block px-0 sm:px-8 py-6 border-b sm:border-r border-hairline lg:border-b-0">
              <span className="field-label">Arrival</span>
              <input
                type="date"
                value={checkIn}
                min={localDate(0)}
                onChange={(e) => {
                  setCheckIn(e.target.value);
                  if (e.target.value >= checkOut) {
                    const d = new Date(`${e.target.value}T00:00:00Z`);
                    d.setUTCDate(d.getUTCDate() + 1);
                    setCheckOut(d.toISOString().slice(0, 10));
                  }
                }}
                className="mt-2 w-full bg-transparent font-serif text-[24px] text-charcoal tabular-nums focus:outline-none cursor-pointer"
              />
            </label>
            <label className="block px-0 sm:px-8 py-6 border-b border-hairline lg:border-b-0 lg:border-r">
              <span className="field-label">Departure</span>
              <input
                type="date"
                value={checkOut}
                min={checkIn}
                onChange={(e) => setCheckOut(e.target.value)}
                className="mt-2 w-full bg-transparent font-serif text-[24px] text-charcoal tabular-nums focus:outline-none cursor-pointer"
              />
            </label>
            <div className="px-0 sm:px-8 py-6 border-b sm:border-b-0 sm:border-r border-hairline">
              <span className="field-label" id="hero-guests-label">Guests</span>
              <div className="mt-2 flex items-center justify-between gap-4" aria-labelledby="hero-guests-label">
                <span className="font-serif text-[24px] text-charcoal tabular-nums" aria-live="polite">
                  {guests} {guests === 1 ? 'Guest' : 'Guests'}
                </span>
                <span className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setGuests((g) => Math.max(1, g - 1))}
                    className="w-8 h-8 border border-hairline flex items-center justify-center text-ink hover:border-forest transition-colors cursor-pointer"
                    aria-label="Fewer guests"
                  >
                    <Minus className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setGuests((g) => Math.min(4, g + 1))}
                    className="w-8 h-8 border border-hairline flex items-center justify-center text-ink hover:border-forest transition-colors cursor-pointer"
                    aria-label="More guests"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                  </button>
                </span>
              </div>
            </div>
            <div className="py-6 sm:p-4 flex items-stretch">
              <button type="submit" className="btn btn-primary w-full lg:h-full lg:px-10">
                Check Availability
                <ArrowRight className="w-4 h-4" strokeWidth={1.25} aria-hidden="true" />
              </button>
            </div>
          </motion.form>
        </div>
      </div>

      {/* Highlights */}
      <div className="bg-ivory">
        <ul
          data-reveal-stagger
          className="max-w-[1480px] mx-auto px-6 lg:px-12 pt-16 pb-6 lg:pt-20 grid grid-cols-2 lg:grid-cols-4 gap-y-10"
        >
          {HIGHLIGHTS.map((item, i) => (
            <li
              key={item.title}
              className={`pr-6 lg:px-8 ${i > 0 ? 'lg:border-l lg:border-hairline' : 'lg:pl-0'} ${i % 2 ? 'border-l border-hairline pl-6 lg:pl-8' : ''}`}
            >
              <div className="eyebrow text-champagne-deep mb-3 tabular-nums">0{i + 1}</div>
              <div className="font-serif text-[24px] lg:text-[26px] text-charcoal leading-tight">{item.title}</div>
              <div className="text-[14px] text-muted mt-1.5">{item.subtitle}</div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
