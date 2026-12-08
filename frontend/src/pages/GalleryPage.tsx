import { ArrowRight } from 'lucide-react';
import { RESORT_MEDIA } from '../data/hotelData';
import { PageHeader } from '../components/PageHeader';
import { GallerySection } from '../components/GallerySection';
import { Eyebrow } from '../components/ui';

interface GalleryPageProps {
  onNavigateHome: () => void;
  onBookStay: () => void;
}

export function GalleryPage({ onNavigateHome, onBookStay }: GalleryPageProps) {
  return (
    <div>
      <PageHeader
        eyebrow="Visual Journal"
        title={
          <>
            Photos of <span className="italic text-champagne">Hummingbird</span>
          </>
        }
        titleLabel="Photos of Hummingbird Surf House"
        description="See our rooms, garden, restaurant, and the beaches near our surf house in Weligama."
        onNavigateHome={onNavigateHome}
        currentPageLabel="Gallery"
        image={RESORT_MEDIA.crabHopper}
        imagePosition="center 30%"
      />

      <GallerySection showHeader={false} />

      <section className="bg-ivory py-28 lg:py-36 border-t border-hairline">
        <div
          data-reveal
          className="max-w-[1480px] mx-auto px-6 lg:px-12 flex flex-col lg:flex-row items-start lg:items-end justify-between gap-12"
        >
          <div className="max-w-2xl">
            <Eyebrow className="mb-8">Plan Your Visit</Eyebrow>
            <h2 className="display-md text-charcoal">
              Experience Hummingbird Surf House <span className="italic text-olive">in person</span>
            </h2>
            <p className="lede text-muted mt-6">Choose your dates and room to plan your surf stay in Weligama.</p>
          </div>
          <button type="button" onClick={onBookStay} className="btn btn-primary shrink-0">
            Book Your Stay
            <ArrowRight className="w-4 h-4" strokeWidth={1.25} aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
