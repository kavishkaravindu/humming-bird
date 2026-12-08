import { useState, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { X, ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react';
import { RESORT_MEDIA } from '../data/hotelData';
import { ResilientImage } from './ResilientImage';
import { useBodyLock, BrandMark, EASE_LUXE } from './ui';

interface ResortFilmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBookStay: () => void;
}

const CHAPTER_MS = 7000;

const STORY_CHAPTERS = [
  {
    chapter: 'Chapter 01 · Welcome to Weligama',
    title: 'A Relaxed Surf House',
    description:
      'Hummingbird Surf House sits in Denipitiya, Weligama, a 15-minute walk from Weligama Beach and close to the surf breaks of Sri Lanka’s southern coast.',
    image: RESORT_MEDIA.surfWaves,
    imageAlt: 'The coast near Hummingbird Surf House in Weligama',
    framed: false,
  },
  {
    chapter: 'Chapter 02 · Your Room',
    title: 'Simple Comfort',
    description:
      'Every room has air conditioning, a desk, and a private bathroom with a shower, free toiletries, and a hairdryer — plus free WiFi throughout.',
    image: RESORT_MEDIA.welcomeSuite,
    imageAlt: 'Guest room at Hummingbird Surf House',
    framed: true,
  },
  {
    chapter: 'Chapter 03 · The Garden',
    title: 'Rest Between Sessions',
    description:
      'Relax in the garden after a morning in the water, with free parking on site and airport transfers available on request.',
    image: RESORT_MEDIA.spaSanctuary,
    imageAlt: 'Garden at Hummingbird Surf House',
    framed: true,
  },
  {
    chapter: 'Chapter 04 · Food',
    title: 'Breakfast, Lunch & Dinner',
    description:
      'Our restaurant serves Sri Lankan and Western breakfasts, rice and curry, and fresh local fish — or order room service to your room.',
    image: RESORT_MEDIA.crabHopper,
    imageAlt: 'Tea being poured at breakfast in the garden at Hummingbird Surf House',
    framed: false,
  },
];

export function ResortFilmModal({ isOpen, onClose, onBookStay }: ResortFilmModalProps) {
  const reduce = useReducedMotion() ?? false;
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);

  useBodyLock(isOpen);

  useEffect(() => {
    if (isOpen) {
      setStep(0);
      setPlaying(!reduce);
    }
  }, [isOpen, reduce]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setStep((s) => (s + 1) % STORY_CHAPTERS.length);
      if (e.key === 'ArrowLeft') setStep((s) => (s - 1 + STORY_CHAPTERS.length) % STORY_CHAPTERS.length);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  // Auto-advance through the chapters
  useEffect(() => {
    if (!isOpen || !playing) return;
    const t = window.setTimeout(() => setStep((s) => (s + 1) % STORY_CHAPTERS.length), CHAPTER_MS);
    return () => window.clearTimeout(t);
  }, [isOpen, playing, step]);

  const current = STORY_CHAPTERS[step];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.7, ease: EASE_LUXE }}
          className="fixed inset-0 z-[90] bg-forest text-ivory overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Hummingbird Surf House — Resort Story"
        >
          {/* Imagery */}
          <AnimatePresence initial={false}>
            <motion.div
              key={step}
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.4, ease: EASE_LUXE }}
            >
              <motion.div
                className="w-full h-full"
                initial={{ scale: 1.12 }}
                animate={{ scale: reduce ? 1.12 : 1.0 }}
                transition={{ duration: CHAPTER_MS / 1000 + 1.4, ease: 'linear' }}
              >
                <ResilientImage
                  src={current.image}
                  alt={current.imageAlt}
                  fallbackTitle={current.title}
                  loading="eager"
                  className={`w-full h-full object-cover ${current.framed ? 'xl:blur-2xl xl:opacity-60 xl:scale-110' : ''}`}
                />
              </motion.div>
            </motion.div>
          </AnimatePresence>

          {/* Property photographs are shown as a framed print rather than stretched */}
          <AnimatePresence>
            {current.framed && (
              <motion.figure
                key={`frame-${step}`}
                className="hidden xl:block absolute z-[5] right-16 top-[13vh] bg-ivory p-3"
                style={{ width: 'min(34vw, 500px, 44vh)' }}
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 1.2, ease: EASE_LUXE }}
              >
                <div className="aspect-[4/5] overflow-hidden bg-sand">
                  <ResilientImage
                    src={current.image}
                    alt=""
                    loading="eager"
                    className="w-full h-full object-cover"
                  />
                </div>
              </motion.figure>
            )}
          </AnimatePresence>
          <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/35 to-forest/40" aria-hidden="true" />
          <div className="grain absolute inset-0" aria-hidden="true" />

          {/* Top bar */}
          <div className="relative z-10 max-w-[1480px] mx-auto px-6 lg:px-12 pt-6">
            <div className="flex items-center justify-between gap-6">
              <span className="inline-flex items-center gap-3">
                <BrandMark className="h-8 w-auto" />
                <span className="eyebrow text-ivory/80">Resort Story</span>
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close resort story"
                className="inline-flex items-center gap-3 text-[11px] tracking-[0.24em] uppercase text-ivory/80 hover:text-ivory transition-colors cursor-pointer"
              >
                Close <X className="w-5 h-5" strokeWidth={1.25} />
              </button>
            </div>

            {/* Chapter progress */}
            <div className="mt-6 grid grid-cols-4 gap-2" aria-hidden="true">
              {STORY_CHAPTERS.map((c, i) => (
                <button
                  key={c.title}
                  type="button"
                  tabIndex={-1}
                  onClick={() => setStep(i)}
                  className="relative h-6 cursor-pointer group"
                >
                  <span className="absolute inset-x-0 top-1/2 h-px bg-ivory/25 group-hover:bg-ivory/45 transition-colors" />
                  <motion.span
                    key={`${i}-${step}-${playing}`}
                    className="absolute left-0 top-1/2 h-px bg-champagne origin-left w-full"
                    initial={{ scaleX: i < step ? 1 : 0 }}
                    animate={{ scaleX: i < step ? 1 : i === step ? 1 : 0 }}
                    transition={
                      i === step && playing
                        ? { duration: CHAPTER_MS / 1000, ease: 'linear' }
                        : { duration: 0 }
                    }
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Chapter copy */}
          <div className="absolute inset-x-0 bottom-0 z-10">
            <div className="max-w-[1480px] mx-auto px-6 lg:px-12 pb-10 lg:pb-14">
              <AnimatePresence mode="wait">
                <motion.div
                  key={step}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.9, ease: EASE_LUXE }}
                  className="max-w-3xl xl:max-w-[50%]"
                  aria-live="polite"
                >
                  <div className="eyebrow text-champagne mb-6">{current.chapter}</div>
                  <h3 className="display-lg text-ivory">{current.title}</h3>
                  <p className="lede text-ivory/80 mt-6 max-w-xl">{current.description}</p>
                </motion.div>
              </AnimatePresence>

              <div className="mt-12 pt-6 border-t border-ivory/15 flex flex-wrap items-center justify-between gap-6">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setStep((s) => (s - 1 + STORY_CHAPTERS.length) % STORY_CHAPTERS.length)}
                    aria-label="Previous chapter"
                    className="w-12 h-12 rounded-full border border-ivory/30 flex items-center justify-center hover:bg-ivory hover:text-forest transition-colors duration-500 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" strokeWidth={1.25} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlaying((p) => !p)}
                    aria-label={playing ? 'Pause story' : 'Play story'}
                    className="w-12 h-12 rounded-full border border-ivory/30 flex items-center justify-center hover:bg-ivory hover:text-forest transition-colors duration-500 cursor-pointer"
                  >
                    {playing ? <Pause className="w-4 h-4" strokeWidth={1.25} /> : <Play className="w-4 h-4" strokeWidth={1.25} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep((s) => (s + 1) % STORY_CHAPTERS.length)}
                    aria-label="Next chapter"
                    className="w-12 h-12 rounded-full border border-ivory/30 flex items-center justify-center hover:bg-ivory hover:text-forest transition-colors duration-500 cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" strokeWidth={1.25} />
                  </button>
                  <span className="ml-3 eyebrow text-ivory/60 tabular-nums">
                    {String(step + 1).padStart(2, '0')} / {String(STORY_CHAPTERS.length).padStart(2, '0')}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onBookStay();
                  }}
                  className="btn btn-light"
                >
                  Reserve Your Stay
                  <ArrowRight className="w-4 h-4" strokeWidth={1.25} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
