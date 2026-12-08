import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  RESORT_MEDIA,
  SURF_BREAKS,
  type SurfLevelCategory,
  type SurfPackage,
} from '../data/hotelData';
import { activeOption, useSiteData } from '../lib/siteData';
import { PageHeader } from '../components/PageHeader';
import { ResilientImage } from '../components/ResilientImage';
import { Eyebrow, SectionIntro, TextTabs } from '../components/ui';

interface SurfPackagesPageProps {
  onNavigateHome: () => void;
  onReservePackage: (pkg: SurfPackage) => void;
}

const ALL_LEVELS: SurfLevelCategory = 'All Levels';

export function SurfPackagesPage({ onNavigateHome, onReservePackage }: SurfPackagesPageProps) {
  const { surfPackages: SURF_PACKAGES, surfLevels } = useSiteData();
  const LEVEL_FILTERS: SurfLevelCategory[] = [ALL_LEVELS, ...surfLevels];
  const [chosenLevel, setActiveLevel] = useState<SurfLevelCategory>(ALL_LEVELS);
  const activeLevel = activeOption(LEVEL_FILTERS, chosenLevel, ALL_LEVELS);

  const filteredPackages =
    activeLevel === 'All Levels' ? SURF_PACKAGES : SURF_PACKAGES.filter((pkg) => pkg.level === activeLevel);

  return (
    <div>
      <PageHeader
        eyebrow="Surf Weligama"
        title={
          <>
            Surf packages &amp; <span className="italic text-champagne">swell retreats</span>
          </>
        }
        titleLabel="Surf Packages & Swell Retreats"
        description="Surf lessons, board rental, and surf stays for every level — from Weligama’s gentle beach break to the reef and point breaks nearby."
        onNavigateHome={onNavigateHome}
        currentPageLabel="Surf Packages"
        image={RESORT_MEDIA.surfWaves}
        imagePosition="70% center"
      />

      {/* Intro */}
      <section className="bg-ivory py-28 lg:py-40">
        <div className="max-w-[1480px] mx-auto px-6 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-20 items-center">
          <div data-reveal="img" className="lg:col-span-7 aspect-[4/3] overflow-hidden bg-sand">
            <ResilientImage
              src={RESORT_MEDIA.surfPavilion}
              alt="Surfboards ready for a lesson"
              fallbackTitle="Weligama Bay"
              className="w-full h-full object-cover"
            />
          </div>

          <div data-reveal data-reveal-delay="150" className="lg:col-span-5">
            <Eyebrow className="mb-8">Surf Lessons &amp; Board Rental</Eyebrow>
            <h2 className="display-md text-charcoal">
              Learn &amp; surf <span className="italic text-olive">in Weligama</span>
            </h2>
            <p className="lede text-muted mt-7">
              Weligama Bay is one of Sri Lanka’s best places to learn to surf. Join a lesson on the gentle beach break, rent a board for your own sessions, or head out with a guide to nearby reef and point breaks.
            </p>

            <dl className="mt-10 grid grid-cols-2 border-t border-hairline">
              <div className="pt-8 pr-6 flex flex-col-reverse">
                <dt className="mt-3 text-[13.5px] text-muted">Year-Round Water Temp</dt>
                <dd className="font-serif font-light text-[52px] leading-none text-charcoal tabular-nums">28°C</dd>
              </div>
              <div className="pt-8 pl-8 border-l border-hairline flex flex-col-reverse">
                <dt className="mt-3 text-[13.5px] text-muted">Lesson Coaching Ratio</dt>
                <dd className="font-serif font-light text-[52px] leading-none text-charcoal tabular-nums">1 : 3</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* Packages */}
      <section className="bg-cream py-28 lg:py-40">
        <div className="max-w-[1480px] mx-auto px-6 lg:px-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-12 mb-16 lg:mb-24">
            <SectionIntro
              eyebrow="Surf Stays"
              title={
                <>
                  Surf <span className="italic">Packages</span>
                </>
              }
              size="lg"
              className="max-w-xl"
            />
            <TextTabs
              options={LEVEL_FILTERS}
              value={activeLevel}
              onChange={setActiveLevel}
              label="Filter surf packages by skill level"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 lg:gap-x-20 gap-y-20 lg:gap-y-8">
            {filteredPackages.map((pkg, idx) => (
              <article
                key={pkg.id}
                data-reveal
                data-reveal-delay={String((idx % 2) * 140)}
                className={`group flex flex-col ${filteredPackages.length > 1 && idx % 2 === 1 ? 'md:mt-40' : ''}`}
              >
                <div className="relative aspect-[5/4] overflow-hidden bg-sand">
                  <ResilientImage
                    src={pkg.image}
                    alt={pkg.imageAlt}
                    fallbackTitle={pkg.title}
                    className="img-zoom w-full h-full object-cover"
                  />
                  <span className="absolute left-5 top-5 bg-ivory/95 px-3.5 py-2 eyebrow !text-[10px] text-forest">
                    {pkg.level}
                  </span>
                </div>

                <div className="pt-8 lg:pt-10 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-6 eyebrow text-muted tabular-nums">
                    <span>
                      {pkg.nights > 0 && (
                        <span className="text-champagne-deep">
                          {pkg.nights} {pkg.nights === 1 ? 'Night' : 'Nights'}
                        </span>
                      )}
                      {pkg.nights > 0 && pkg.recommendedSuiteName && (
                        <span className="mx-3 text-hairline" aria-hidden="true">—</span>
                      )}
                      {pkg.recommendedSuiteName}
                    </span>
                  </div>

                  <div className="mt-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
                    <h3 className="font-serif font-light text-[34px] lg:text-[40px] leading-[1.05] text-charcoal">
                      {pkg.title}
                    </h3>
                    <p className="text-muted text-[14px]">
                      {pkg.regularPrice !== undefined && (
                        <>
                          <s className="font-serif text-[20px] text-muted/70 tabular-nums decoration-1">
                            ${pkg.regularPrice.toLocaleString()}
                          </s>
                          <span className="sr-only"> regular price, now </span>{' '}
                        </>
                      )}
                      <span className="font-serif text-[28px] text-charcoal tabular-nums">
                        ${pkg.pricePerGuest.toLocaleString()}
                      </span>
                      <span className="ml-1.5">/ guest</span>
                    </p>
                  </div>

                  <p className="mt-5 text-[15.5px] leading-[1.8] font-light text-muted max-w-lg">{pkg.summary}</p>

                  <div className="mt-7 flex-1">
                    <ul className="border-t border-hairline divide-y divide-hairline/70">
                      {pkg.inclusions.map((item) => (
                        <li key={item} className="flex items-center gap-4 py-3 text-[14.5px] text-ink/85">
                          <span className="w-1 h-1 rotate-45 bg-champagne shrink-0" aria-hidden="true" />
                          {item}
                        </li>
                      ))}
                    </ul>

                    {pkg.exclusions && pkg.exclusions.length > 0 && (
                      <div className="mt-7">
                        <div className="field-label mb-1">Not Included</div>
                        <ul className="border-t border-hairline divide-y divide-hairline/70">
                          {pkg.exclusions.map((item) => (
                            <li key={item} className="flex items-center gap-4 py-3 text-[14.5px] text-muted">
                              <span className="w-1 h-px bg-muted/60 shrink-0" aria-hidden="true" />
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {pkg.terms && (
                      <p className="mt-6 text-[12.5px] leading-[1.7] text-muted font-light whitespace-pre-line">
                        <span className="eyebrow !text-[10px] text-champagne-deep mr-2">Terms</span>
                        {pkg.terms}
                      </p>
                    )}
                  </div>

                  <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-4">
                    <button
                      type="button"
                      onClick={() => onReservePackage(pkg)}
                      className="btn btn-primary self-start"
                    >
                      Reserve Surf Package
                      <ArrowRight className="w-4 h-4" strokeWidth={1.25} aria-hidden="true" />
                    </button>
                    {pkg.brochure && (
                      <a
                        href={pkg.brochure.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link-line text-forest"
                      >
                        {pkg.brochure.name}
                        <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.25} aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Breaks */}
      <section className="grain relative bg-forest text-ivory py-28 lg:py-40 overflow-hidden">
        <div className="relative max-w-[1480px] mx-auto px-6 lg:px-12">
          <SectionIntro
            tone="light"
            eyebrow="Local Lineups"
            title={
              <>
                Nearby <span className="italic text-champagne">surf breaks</span>
              </>
            }
            size="lg"
            className="max-w-2xl mb-20"
          />

          <ol className="border-t border-ivory/15">
            {SURF_BREAKS.map((spot, i) => (
              <li
                key={spot.name}
                data-reveal
                data-reveal-delay={String(i * 120)}
                className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 py-12 border-b border-ivory/15"
              >
                <div className="lg:col-span-1 eyebrow text-champagne tabular-nums pt-2">
                  {String(i + 1).padStart(2, '0')}
                </div>
                <div className="lg:col-span-4">
                  <h3 className="font-serif font-light text-[34px] lg:text-[40px] leading-tight">{spot.name}</h3>
                  <div className="mt-2 text-[13px] tracking-wide text-ivory/55">{spot.distance}</div>
                </div>
                <p className="lg:col-span-4 text-[15.5px] leading-[1.8] font-light text-ivory/75">{spot.description}</p>
                <dl className="lg:col-span-3 space-y-4 text-[14px]">
                  <div>
                    <dt className="eyebrow !text-[10px] text-champagne">Wave</dt>
                    <dd className="mt-1 text-ivory/85 tabular-nums">{spot.waveType}</dd>
                  </div>
                  <div>
                    <dt className="eyebrow !text-[10px] text-champagne">Peak Swell Window</dt>
                    <dd className="mt-1 text-ivory/85">{spot.season}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
