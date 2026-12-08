import { TESTIMONIALS } from '../data/hotelData';
import { SectionIntro } from './ui';

interface TestimonialsSectionProps {
  showHeader?: boolean;
}

/**
 * Guest reflections. Currently not rendered: the property has no verified guest
 * reviews yet. Replace TESTIMONIALS with real reviews before re-enabling in App.tsx.
 */
export function TestimonialsSection({ showHeader = true }: TestimonialsSectionProps) {
  return (
    <section id="testimonials" className="bg-cream py-28 lg:py-40">
      <div className="max-w-[1480px] mx-auto px-6 lg:px-12">
        {showHeader && (
          <SectionIntro
            eyebrow="Guest Reflections"
            title={
              <>
                Words from <span className="italic">recent stays</span>
              </>
            }
            size="lg"
            className="max-w-2xl mb-20"
          />
        )}

        <div data-reveal-stagger className="grid grid-cols-1 md:grid-cols-3 border-t border-hairline">
          {TESTIMONIALS.map((review, i) => (
            <figure
              key={review.id}
              className={`pt-12 pb-8 md:pr-10 flex flex-col justify-between ${
                i > 0 ? 'border-t md:border-t-0 md:border-l border-hairline md:pl-10' : ''
              }`}
            >
              <blockquote className="font-serif font-light italic text-[24px] leading-[1.45] text-charcoal">
                “{review.quote}”
              </blockquote>
              <figcaption className="mt-10 pt-6 border-t border-hairline">
                <div className="text-[15px] text-charcoal">{review.guestName}</div>
                <div className="eyebrow !text-[10px] text-muted mt-2">
                  {review.origin} · {review.stayDate}
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
