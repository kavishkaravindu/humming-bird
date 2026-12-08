import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ArrowLeft, ArrowRight, Plus } from 'lucide-react';
import type { GalleryCategory } from '../data/hotelData';
import { accentTitle, activeOption, useSiteData } from '../lib/siteData';
import { ResilientImage } from './ResilientImage';
import { SectionIntro, TextTabs, useBodyLock, EASE_LUXE } from './ui';

/** Alternating editorial spans across a 12-column grid. */
const ALL_SPANS = ['md:col-span-8', 'md:col-span-4', 'md:col-span-4', 'md:col-span-8', 'md:col-span-6', 'md:col-span-6'];

interface GallerySectionProps {
  showHeader?: boolean;
  onViewFullGallery?: () => void;
}

export function GallerySection({ showHeader = true, onViewFullGallery }: GallerySectionProps) {
  const { galleryItems: GALLERY_ITEMS, galleryCategories, text } = useSiteData();
  const GALLERY_CATEGORIES: GalleryCategory[] = ['All', ...galleryCategories];
  const [chosenCategory, setActiveCategory] = useState<GalleryCategory>('All');
  const activeCategory = activeOption(GALLERY_CATEGORIES, chosenCategory, 'All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const visibleItems =
    activeCategory === 'All' ? GALLERY_ITEMS : GALLERY_ITEMS.filter((item) => item.category === activeCategory);

  useBodyLock(lightboxIndex !== null);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      else if (e.key === 'ArrowRight')
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % visibleItems.length));
      else if (e.key === 'ArrowLeft')
        setLightboxIndex((prev) => (prev === null ? null : (prev - 1 + visibleItems.length) % visibleItems.length));
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxIndex, visibleItems.length]);

  const current = lightboxIndex !== null ? visibleItems[lightboxIndex] ?? null : null;

  const spanFor = (idx: number) => {
    if (activeCategory === 'All') return ALL_SPANS[idx % ALL_SPANS.length];
    if (visibleItems.length === 1) return 'md:col-span-8 md:col-start-3';
    return 'md:col-span-6';
  };

  return (
    <section id="gallery" className="bg-cream py-28 lg:py-40">
      <div className="max-w-[1480px] mx-auto px-6 lg:px-12">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-12 mb-16 lg:mb-20">
          {showHeader ? (
            <SectionIntro
              eyebrow="Visual Journal"
              title={
                text.gallery.heading ? (
                  accentTitle(text.gallery.heading)
                ) : (
                  <>
                    Around the <span className="italic">Surf House</span>
                  </>
                )
              }
              lede={
                text.gallery.intro ||
                'A look around Hummingbird Surf House — our rooms, garden, restaurant, and the beaches nearby in Weligama.'
              }
              size="lg"
              className="max-w-2xl"
            />
          ) : (
            <p className="eyebrow text-muted tabular-nums" aria-live="polite">
              {visibleItems.length} {visibleItems.length === 1 ? 'photograph' : 'photographs'} in collection
            </p>
          )}

          <TextTabs
            options={GALLERY_CATEGORIES}
            value={activeCategory}
            onChange={(c) => {
              setActiveCategory(c);
              setLightboxIndex(null);
            }}
            label="Filter gallery images"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 auto-rows-[300px] md:auto-rows-[340px] lg:auto-rows-[420px] gap-4 lg:gap-6">
          {visibleItems.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightboxIndex(idx)}
              data-reveal
              data-reveal-delay={String((idx % 3) * 120)}
              className={`group relative overflow-hidden bg-sand text-left cursor-pointer ${spanFor(idx)}`}
              aria-label={`View full photograph: ${item.title}`}
            >
              <ResilientImage
                src={item.image}
                alt={item.imageAlt}
                fallbackTitle={item.title}
                className="img-zoom w-full h-full object-cover"
              />
              <span
                className="absolute inset-0 bg-gradient-to-t from-forest/75 via-forest/5 to-transparent opacity-60 group-hover:opacity-100 transition-opacity duration-700"
                aria-hidden="true"
              />
              <span className="absolute left-6 right-6 bottom-6 flex items-end justify-between gap-4">
                <span>
                  <span className="block eyebrow !text-[10px] text-champagne mb-2">{item.category}</span>
                  <span className="block font-serif font-light text-[24px] lg:text-[28px] text-ivory leading-tight">
                    {item.title}
                  </span>
                </span>
                <span
                  className="w-10 h-10 rounded-full border border-ivory/50 text-ivory flex items-center justify-center opacity-0 scale-75 group-hover:opacity-100 group-hover:scale-100 transition-all duration-700 shrink-0"
                  aria-hidden="true"
                >
                  <Plus className="w-4 h-4" strokeWidth={1.25} />
                </span>
              </span>
            </button>
          ))}
        </div>

        {onViewFullGallery && (
          <div className="mt-20 flex justify-center" data-reveal>
            <button type="button" onClick={onViewFullGallery} className="btn btn-outline">
              Open Full Visual Journal
              <ArrowRight className="w-4 h-4" strokeWidth={1.25} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Lightbox */}
      <AnimatePresence>
        {current && lightboxIndex !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: EASE_LUXE }}
            onClick={() => setLightboxIndex(null)}
            className="fixed inset-0 z-[90] bg-forest/97 flex flex-col"
            role="dialog"
            aria-modal="true"
            aria-label={current.title}
          >
            <div className="flex items-center justify-between px-6 lg:px-12 py-6 text-ivory" onClick={(e) => e.stopPropagation()}>
              <span className="eyebrow text-ivory/70 tabular-nums">
                {String(lightboxIndex + 1).padStart(2, '0')}
                <span className="mx-3 text-ivory/30">/</span>
                {String(visibleItems.length).padStart(2, '0')}
                <span className="mx-4 text-ivory/30">·</span>
                <span className="text-champagne">{current.category}</span>
              </span>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close gallery viewer"
                className="inline-flex items-center gap-3 text-[11px] tracking-[0.24em] uppercase text-ivory/80 hover:text-ivory transition-colors cursor-pointer"
              >
                Close <X className="w-5 h-5" strokeWidth={1.25} />
              </button>
            </div>

            <div className="relative flex-1 min-h-0 flex items-center justify-center px-6 lg:px-24" onClick={(e) => e.stopPropagation()}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={current.id}
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.6, ease: EASE_LUXE }}
                  className="h-full w-full flex items-center justify-center"
                >
                  <ResilientImage
                    src={current.image}
                    alt={current.imageAlt}
                    fallbackTitle={current.title}
                    loading="eager"
                    className="max-h-full max-w-full object-contain"
                  />
                </motion.div>
              </AnimatePresence>

              {visibleItems.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setLightboxIndex((lightboxIndex - 1 + visibleItems.length) % visibleItems.length)}
                    aria-label="Previous photograph"
                    className="absolute left-3 lg:left-8 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full border border-ivory/30 text-ivory flex items-center justify-center hover:bg-ivory hover:text-forest transition-colors duration-500 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" strokeWidth={1.25} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIndex((lightboxIndex + 1) % visibleItems.length)}
                    aria-label="Next photograph"
                    className="absolute right-3 lg:right-8 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full border border-ivory/30 text-ivory flex items-center justify-center hover:bg-ivory hover:text-forest transition-colors duration-500 cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" strokeWidth={1.25} />
                  </button>
                </>
              )}
            </div>

            <div className="px-6 lg:px-12 py-8 text-center" onClick={(e) => e.stopPropagation()}>
              <h3 className="font-serif font-light text-[28px] text-ivory">{current.title}</h3>
              <p className="text-[14px] text-ivory/65 mt-1.5 font-light">{current.caption}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
