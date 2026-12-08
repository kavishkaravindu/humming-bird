import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { RESORT_MEDIA, type DiningCategory } from '../data/hotelData';
import { accentTitle, activeOption, useSiteData } from '../lib/siteData';
import { ResilientImage } from './ResilientImage';
import { Eyebrow, TextTabs, EASE_LUXE } from './ui';

interface DiningSectionProps {
  onReserveTable: () => void;
  showHeader?: boolean;
  onViewFullDining?: () => void;
}

const SERVICE_HOURS = [
  { label: 'Restaurant', hours: '07:00 – 22:00' },
  { label: 'Garden Breakfast', hours: '07:00 – 10:30' },
  { label: 'Room Service', hours: '08:00 – 21:00' },
];

/** The menu opens on this tab when it exists. */
const PREFERRED_TAB: DiningCategory = 'Lunch & Dinner';

export function DiningSection({ onReserveTable, showHeader = true, onViewFullDining }: DiningSectionProps) {
  const { diningMenus, menuCategories, text } = useSiteData();
  const [chosenTab, setActiveTab] = useState<DiningCategory>(PREFERRED_TAB);
  const activeTab = activeOption(menuCategories, chosenTab, PREFERRED_TAB);
  const items = diningMenus[activeTab] ?? [];
  const serviceHours = text.restaurant.openingHours.length ? text.restaurant.openingHours : SERVICE_HOURS;
  const photo = text.restaurant.images[0];

  return (
    <section id="dining" className="bg-ivory py-28 lg:py-40">
      <div className="max-w-[1480px] mx-auto px-6 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 lg:gap-20 items-start">
          {/* Photography */}
          <div className="lg:col-span-5 relative lg:sticky lg:top-28">
            <div data-reveal="img" className="relative aspect-[3/4] overflow-hidden bg-cream group">
              <ResilientImage
                src={photo?.url || RESORT_MEDIA.diningPavilion}
                alt={photo ? photo.alt || 'Hummingbird Restaurant' : 'Dining area at Hummingbird Restaurant, Hummingbird Surf House'}
                fallbackTitle="Hummingbird Restaurant"
                className="img-zoom w-full h-full object-cover"
              />
            </div>

            <div
              data-reveal
              data-reveal-delay="300"
              className="relative -mt-20 ml-auto w-[86%] sm:w-[72%] bg-forest text-ivory p-7 sm:p-8"
            >
              <div className="eyebrow text-champagne mb-3">Rice &amp; Curry Night</div>
              <div className="flex items-end justify-between gap-6">
                <p className="text-[14px] leading-[1.7] text-ivory/75 font-light">
                  A spread of homemade Sri Lankan curries, sambols, and rice.
                </p>
                <p className="shrink-0 text-right">
                  <span className="block font-serif text-[34px] leading-none tabular-nums">$12</span>
                  <span className="text-[11px] tracking-[0.18em] uppercase text-ivory/60">per guest</span>
                </p>
              </div>
            </div>
          </div>

          {/* Carte */}
          <div className="lg:col-span-7">
            {showHeader && (
              <div data-reveal>
                <Eyebrow className="mb-8">Coastal Gastronomy</Eyebrow>
                <h2 className="display-lg text-charcoal">
                  {text.restaurant.heading ? (
                    accentTitle(text.restaurant.heading, 'text-olive')
                  ) : (
                    <>
                      Hummingbird <span className="italic text-olive">Restaurant</span>
                    </>
                  )}
                </h2>
                <p className="lede text-muted mt-8 max-w-xl">
                  {text.restaurant.description ||
                    'Our on-site restaurant serves Sri Lankan and Western breakfasts, rice and curry, fresh local fish, and simple post-surf meals. Room service is also available.'}
                </p>
              </div>
            )}

            <dl
              className={`grid grid-cols-3 border-y border-hairline ${showHeader ? 'mt-12' : ''}`}
              style={
                serviceHours.length !== 3
                  ? { gridTemplateColumns: `repeat(${Math.min(serviceHours.length, 4)}, minmax(0, 1fr))` }
                  : undefined
              }
            >
              {serviceHours.map((s, i) => (
                <div key={s.label} className={`py-6 flex flex-col-reverse ${i > 0 ? 'pl-4 sm:pl-8 border-l border-hairline' : 'pr-4'}`}>
                  <dd className="mt-1.5 font-serif text-[19px] sm:text-[22px] text-charcoal tabular-nums">{s.hours}</dd>
                  <dt className="eyebrow !tracking-[0.2em] text-muted">{s.label}</dt>
                </div>
              ))}
            </dl>

            <TextTabs
              options={menuCategories}
              value={activeTab}
              onChange={setActiveTab}
              label="Menu selections"
              className="mt-14"
            />

            <AnimatePresence mode="wait" initial={false}>
              <motion.ul
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.5, ease: EASE_LUXE }}
                className="mt-4"
              >
                {items.map((item) => (
                  <li key={item.name} className="py-7 border-b border-hairline/70 last:border-b-0">
                    <div className="flex items-baseline gap-4">
                      <h3 className="font-serif text-[25px] lg:text-[28px] font-light text-charcoal leading-tight">
                        {item.name}
                      </h3>
                      <span className="flex-1 border-b border-dotted border-champagne/60 translate-y-[-5px]" aria-hidden="true" />
                      <span className="font-serif text-[24px] text-charcoal tabular-nums shrink-0">${item.price}</span>
                    </div>
                    <div className="mt-2 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-5">
                      <span className="eyebrow !text-[10px] text-champagne-deep shrink-0 sm:w-36">{item.origin}</span>
                      <p className="text-[14.5px] leading-[1.7] font-light text-muted">{item.description}</p>
                    </div>
                  </li>
                ))}
              </motion.ul>
            </AnimatePresence>

            <div className="mt-12 flex flex-wrap items-center gap-x-10 gap-y-5">
              <button type="button" onClick={onReserveTable} className="btn btn-primary">
                Reserve Dining &amp; Stay
                <ArrowRight className="w-4 h-4" strokeWidth={1.25} aria-hidden="true" />
              </button>
              {onViewFullDining && (
                <button type="button" onClick={onViewFullDining} className="link-line text-forest">
                  Explore Restaurants &amp; Recipes
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
