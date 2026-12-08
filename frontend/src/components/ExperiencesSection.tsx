import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import type { FacilityExperience } from '../data/hotelData';
import { accentTitle, useSiteData } from '../lib/siteData';
import { ResilientImage } from './ResilientImage';
import { SectionIntro, EASE_LUXE } from './ui';

/** "$25 per person" for charged services, else nothing. */
export function facilityPrice(facility: FacilityExperience): { amount: string; unit: string } | null {
  if (facility.price === null || facility.price === undefined) return null;
  return { amount: `$${facility.price.toLocaleString()}`, unit: facility.priceUnit ?? '' };
}

/** The note shown for a service that is currently unavailable, else null. */
export function facilityUnavailableNote(facility: FacilityExperience): string | null {
  if (facility.available !== false) return null;
  return facility.availabilityNote || 'Currently unavailable';
}

interface ExperiencesSectionProps {
  onInquireExperience: (experienceTitle: string) => void;
  showHeader?: boolean;
  onViewAllExperiences?: () => void;
}

export function ExperiencesSection({
  onInquireExperience,
  showHeader = true,
  onViewAllExperiences,
}: ExperiencesSectionProps) {
  const { facilities: FACILITIES, text } = useSiteData();
  const [selectedId, setSelectedId] = useState<string>(FACILITIES[0].id);
  const active = FACILITIES.find((f) => f.id === selectedId) ?? FACILITIES[0];
  const activePrice = facilityPrice(active);
  const activeUnavailable = facilityUnavailableNote(active);

  return (
    <section id="experiences" className="grain relative bg-forest text-ivory py-28 lg:py-40 overflow-hidden">
      <div className="relative max-w-[1480px] mx-auto px-6 lg:px-12">
        {showHeader && (
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-10 mb-20 lg:mb-28">
            <SectionIntro
              tone="light"
              eyebrow="Facilities & Experiences"
              title={
                text.facilities.heading ? (
                  accentTitle(text.facilities.heading, 'text-champagne')
                ) : (
                  <>
                    Our <span className="italic text-champagne">Facilities</span>
                  </>
                )
              }
              lede={
                text.facilities.intro ||
                'A garden, an on-site restaurant, breakfast, room service, free WiFi, free parking, and airport transfers — with Weligama Beach a short walk away.'
              }
              size="lg"
              className="max-w-2xl"
            />
            {onViewAllExperiences && (
              <button type="button" onClick={onViewAllExperiences} className="link-line text-ivory shrink-0 self-start lg:self-end">
                View All Facilities
                <ArrowRight className="w-4 h-4" strokeWidth={1.25} aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-16 items-start">
          {/* Index */}
          <ul className="lg:col-span-5 border-t border-ivory/15" role="tablist" aria-label="Facilities" aria-orientation="vertical">
            {FACILITIES.map((facility) => {
              const isSelected = facility.id === active.id;
              return (
                <li key={facility.id} className="border-b border-ivory/15">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-controls="facility-panel"
                    onClick={() => setSelectedId(facility.id)}
                    onMouseEnter={() => setSelectedId(facility.id)}
                    className="group w-full text-left py-6 lg:py-7 flex items-baseline gap-6 cursor-pointer"
                  >
                    <span className={`eyebrow tabular-nums transition-colors duration-500 ${isSelected ? 'text-champagne' : 'text-ivory/40'}`}>
                      {facility.number}
                    </span>
                    <span className="flex-1">
                      <span
                        className={`block font-serif font-light text-[28px] lg:text-[34px] leading-tight transition-all duration-700 ${
                          isSelected ? 'text-ivory italic translate-x-2' : 'text-ivory/55 group-hover:text-ivory/85'
                        }`}
                      >
                        {facility.title}
                      </span>
                      <span
                        className={`block text-[13px] tracking-wide mt-1.5 transition-colors duration-500 ${
                          isSelected ? 'text-ivory/70' : 'text-ivory/35'
                        }`}
                      >
                        {facility.subtitle}
                        {facility.available === false && (
                          <span className="ml-2 italic text-ivory/40">· {facilityUnavailableNote(facility)}</span>
                        )}
                      </span>
                    </span>
                    <ArrowUpRight
                      className={`w-4 h-4 shrink-0 self-center transition-all duration-700 ${
                        isSelected ? 'text-champagne opacity-100 rotate-45' : 'text-ivory/40 opacity-0 group-hover:opacity-100'
                      }`}
                      strokeWidth={1.25}
                      aria-hidden="true"
                    />
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Spotlight */}
          <div id="facility-panel" role="tabpanel" className="lg:col-span-7 lg:sticky lg:top-28">
            <div className="relative aspect-[16/11] overflow-hidden bg-forest-soft">
              <AnimatePresence initial={false}>
                <motion.div
                  key={active.id}
                  className="absolute inset-0"
                  initial={{ opacity: 0, scale: 1.06 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.1, ease: EASE_LUXE }}
                >
                  <ResilientImage
                    src={active.image}
                    alt={active.imageAlt}
                    fallbackTitle={active.title}
                    loading="eager"
                    className="w-full h-full object-cover"
                  />
                </motion.div>
              </AnimatePresence>
              <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-forest/60 to-transparent pointer-events-none" aria-hidden="true" />
              <span className="absolute left-6 bottom-5 eyebrow text-ivory/85 tabular-nums">{active.hours}</span>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active.id}
                className="pt-10 grid grid-cols-1 sm:grid-cols-[1.4fr_1fr] gap-10"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.5, ease: EASE_LUXE }}
              >
                <div>
                  <h3 className="font-serif font-light text-[36px] leading-tight text-ivory">{active.title}</h3>
                  <p className="mt-4 text-[15.5px] leading-[1.8] font-light text-ivory/70">{active.description}</p>
                  {(activePrice || activeUnavailable) && (
                    <div className="mt-5 flex flex-wrap items-baseline gap-x-6 gap-y-2">
                      {activePrice && (
                        <p className="text-ivory/60 text-[14px]">
                          <span className="font-serif text-[24px] text-ivory tabular-nums">{activePrice.amount}</span>
                          {activePrice.unit && <span className="ml-1.5">{activePrice.unit}</span>}
                        </p>
                      )}
                      {activeUnavailable && (
                        <p className="eyebrow !text-[10px] text-champagne/80">{activeUnavailable}</p>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onInquireExperience(active.title)}
                    className="btn btn-outline-light btn-sm mt-8"
                  >
                    Ask at Reception
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.25} aria-hidden="true" />
                  </button>
                </div>
                <ul className="space-y-3.5 sm:pt-3 sm:border-l sm:border-ivory/15 sm:pl-8">
                  {active.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-[14px] text-ivory/80">
                      <span className="mt-2 w-1 h-1 rotate-45 bg-champagne shrink-0" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
