import { ArrowRight } from 'lucide-react';
import { RESORT_MEDIA } from '../data/hotelData';
import { useSiteData } from '../lib/siteData';
import { PageHeader } from '../components/PageHeader';
import { ExperiencesSection, facilityPrice, facilityUnavailableNote } from '../components/ExperiencesSection';
import { ResilientImage } from '../components/ResilientImage';
import { SectionIntro } from '../components/ui';

interface ExperiencesPageProps {
  onNavigateHome: () => void;
  onInquireExperience: (title: string) => void;
}

export function ExperiencesPage({ onNavigateHome, onInquireExperience }: ExperiencesPageProps) {
  const { facilities: FACILITIES } = useSiteData();
  return (
    <div>
      <PageHeader
        eyebrow="Facilities & Wellness"
        title={
          <>
            Experiences shaped by <span className="italic text-champagne">sea &amp; nature</span>
          </>
        }
        titleLabel="Experiences Shaped by Sea & Nature"
        description="Garden, restaurant, breakfast, room service, free WiFi and parking, airport transfers, and Weligama Beach a 15-minute walk away — everything available at Hummingbird Surf House."
        onNavigateHome={onNavigateHome}
        currentPageLabel="Experiences"
        image={RESORT_MEDIA.beachCove}
        imagePosition="center 65%"
      />

      <ExperiencesSection showHeader={false} onInquireExperience={onInquireExperience} />

      {/* Directory */}
      <section className="bg-ivory py-28 lg:py-40">
        <div className="max-w-[1480px] mx-auto px-6 lg:px-12">
          <SectionIntro
            eyebrow="Our Facilities"
            title={
              <>
                All facilities <span className="italic text-olive">at a glance</span>
              </>
            }
            className="max-w-2xl mb-20"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 lg:gap-x-14 gap-y-20">
            {FACILITIES.map((facility, i) => {
              const price = facilityPrice(facility);
              const unavailable = facilityUnavailableNote(facility);
              return (
              <article
                key={facility.id}
                data-reveal
                data-reveal-delay={String((i % 3) * 120)}
                className={`group flex flex-col ${i % 3 === 1 ? 'lg:mt-20' : ''}`}
              >
                <div className="aspect-[4/5] overflow-hidden bg-sand">
                  <ResilientImage
                    src={facility.image}
                    alt={facility.imageAlt}
                    fallbackTitle={facility.title}
                    className="img-zoom w-full h-full object-cover"
                  />
                </div>
                <div className="pt-8 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-4 eyebrow text-muted tabular-nums">
                    <span className="text-champagne-deep">{facility.number}</span>
                    <span>{facility.hours}</span>
                  </div>
                  <h3 className="mt-5 font-serif font-light text-[32px] leading-tight text-charcoal">{facility.title}</h3>
                  <div className="mt-1.5 text-[13px] tracking-wide text-muted">{facility.subtitle}</div>
                  <p className="mt-5 text-[15px] leading-[1.8] font-light text-muted flex-1">{facility.description}</p>
                  {(price || unavailable) && (
                    <div className="mt-5 flex flex-wrap items-baseline gap-x-6 gap-y-2">
                      {price && (
                        <p className="text-muted text-[14px]">
                          <span className="font-serif text-[24px] text-charcoal tabular-nums">{price.amount}</span>
                          {price.unit && <span className="ml-1.5">{price.unit}</span>}
                        </p>
                      )}
                      {unavailable && <p className="eyebrow !text-[10px] text-champagne-deep">{unavailable}</p>}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onInquireExperience(facility.title)}
                    className="link-line text-forest mt-8 self-start"
                  >
                    Inquire
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.25} aria-hidden="true" />
                  </button>
                </div>
              </article>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
