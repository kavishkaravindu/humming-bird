import { useRef } from 'react';
import { motion, useScroll, useTransform, useReducedMotion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { RESORT_MEDIA } from '../data/hotelData';
import { accentTitle, paragraphs, useSiteData } from '../lib/siteData';
import { ResilientImage } from './ResilientImage';
import { Eyebrow } from './ui';

interface WelcomeSectionProps {
  onExploreExperiences: () => void;
}

export function WelcomeSection({ onExploreExperiences }: WelcomeSectionProps) {
  const { text } = useSiteData();
  const aboutImage = text.about.image;
  const compRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  const { scrollYProgress } = useScroll({ target: compRef, offset: ['start end', 'end start'] });
  const largeY = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [-30, 30]);
  const smallY = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [60, -60]);

  return (
    <section id="welcome" className="relative bg-ivory pt-28 pb-28 lg:pt-40 lg:pb-40 overflow-hidden">
      <div className="max-w-[1480px] mx-auto px-6 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 lg:gap-12 items-center">
          {/* Narrative */}
          <div className="lg:col-span-5 lg:pr-8" data-reveal>
            <Eyebrow className="mb-8">{text.about.eyebrow || 'Welcome to Hummingbird Surf House'}</Eyebrow>
            <h2 className="display-lg text-charcoal">
              {text.about.heading ? (
                accentTitle(text.about.heading, 'text-olive')
              ) : (
                <>
                  Your surf base <span className="italic text-olive">in Weligama</span>
                </>
              )}
            </h2>

            <div className="mt-10 space-y-5 max-w-md">
              {text.about.body ? (
                paragraphs(text.about.body).map((para, i) => (
                  <p key={i} className={i === 0 ? 'lede text-muted' : 'text-[15.5px] leading-[1.8] text-muted font-light'}>
                    {para}
                  </p>
                ))
              ) : (
                <>
                  <p className="lede text-muted">
                    Hummingbird Surf House is set in Denipitiya, Weligama, on Sri Lanka’s southern coast. The property has a garden and a restaurant, offers room service, and provides free WiFi throughout.
                  </p>
                  <p className="text-[15.5px] leading-[1.8] text-muted font-light">
                    Every room includes air conditioning, a desk, and a private bathroom with a shower, free toiletries, and a hairdryer. Weligama Beach is a 15-minute walk away, and Koggala Airport is 13 km from the property.
                  </p>
                </>
              )}
            </div>

            <button type="button" onClick={onExploreExperiences} className="link-line text-forest mt-12">
              Discover Our Facilities
              <ArrowRight className="w-4 h-4" strokeWidth={1.25} aria-hidden="true" />
            </button>
          </div>

          {/* Layered photography */}
          <div ref={compRef} className="lg:col-span-7 relative">
            <div className="relative ml-auto w-[88%] lg:w-[82%]">
              <motion.div style={{ y: largeY }}>
                <div data-reveal="img" className="relative aspect-[4/5] overflow-hidden bg-cream">
                  <ResilientImage
                    src={aboutImage?.url || RESORT_MEDIA.welcomeSuite}
                    alt={aboutImage ? aboutImage.alt || 'Hummingbird Surf House in Weligama' : 'Guest room at Hummingbird Surf House in Weligama'}
                    className="w-full h-full object-cover"
                  />
                </div>
              </motion.div>
              <div className="hidden sm:block absolute -right-4 lg:-right-8 top-10 eyebrow text-muted [writing-mode:vertical-rl]">
                Rooms · Denipitiya
              </div>
            </div>

            <motion.figure
              style={{ y: smallY }}
              className="absolute left-0 bottom-[-6%] w-[46%] lg:w-[40%] bg-ivory p-2.5 sm:p-3"
            >
              <div data-reveal="img" data-reveal-delay="250" className="aspect-[3/4] overflow-hidden bg-cream">
                <ResilientImage
                  src={RESORT_MEDIA.hero}
                  alt="Guests enjoying breakfast in the garden at Hummingbird Surf House, Weligama"
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption className="pt-3 pb-1 font-serif italic text-[15px] text-muted">
                Garden mornings · Weligama
              </figcaption>
            </motion.figure>
          </div>
        </div>
      </div>
    </section>
  );
}
