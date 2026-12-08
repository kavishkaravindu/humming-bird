import type { Room } from '../data/hotelData';
import { RESORT_MEDIA, ROOM_PHOTOS } from '../data/hotelData';
import { ResilientImage } from '../components/ResilientImage';
import { PageHeader } from '../components/PageHeader';
import { AccommodationSection } from '../components/AccommodationSection';
import { SectionIntro } from '../components/ui';

interface RoomsPageProps {
  onNavigateHome: () => void;
  onViewDetails: (room: Room) => void;
  onBookRoom: (room: Room) => void;
}

const SUITE_PRIVILEGES = [
  {
    title: 'Breakfast Available',
    description:
      'Breakfast is available at the property, served in our restaurant or brought to your room with room service.',
  },
  {
    title: 'Room Service & Transfers',
    description:
      'Room service is offered at the property, and airport pick-up and drop-off can be arranged. Koggala Airport is 13 km away.',
  },
  {
    title: 'Walk to the Beach',
    description:
      'Weligama Beach is a 15-minute walk from the property, and Kumbalgama railway station is 600 m away.',
  },
];

export function RoomsPage({ onNavigateHome, onViewDetails, onBookRoom }: RoomsPageProps) {
  return (
    <div>
      <PageHeader
        eyebrow="Accommodation"
        title={
          <>
            Rooms <span className="italic text-champagne">to rest in</span>
          </>
        }
        titleLabel="Rooms"
        description="Double and family rooms — all with air conditioning, a desk, free WiFi, and a private bathroom with a shower, free toiletries, and a hairdryer."
        onNavigateHome={onNavigateHome}
        currentPageLabel="Rooms"
        image={RESORT_MEDIA.surfPavilion}
        imagePosition="center 40%"
      />

      <AccommodationSection showHeader={false} onViewDetails={onViewDetails} onBookRoom={onBookRoom} />

      <section className="bg-cream pb-28 lg:pb-40">
        <div className="max-w-[1480px] mx-auto px-6 lg:px-12">
          <SectionIntro
            eyebrow="Room Photos"
            title={
              <>
                Inside <span className="italic text-olive">the rooms</span>
              </>
            }
            className="max-w-2xl mb-16"
          />

          <div data-reveal-stagger className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 lg:gap-4">
            {ROOM_PHOTOS.map((photo) => (
              <div key={photo.src} className="relative aspect-[3/4] overflow-hidden bg-sand">
                <ResilientImage src={photo.src} alt={photo.alt} className="img-zoom w-full h-full object-cover" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-ivory py-28 lg:py-40">
        <div className="max-w-[1480px] mx-auto px-6 lg:px-12">
          <SectionIntro
            eyebrow="Included With Every Stay"
            title={
              <>
                Included with <span className="italic text-olive">your stay</span>
              </>
            }
            className="max-w-2xl mb-20"
          />

          <div data-reveal-stagger className="grid grid-cols-1 md:grid-cols-3 border-t border-hairline">
            {SUITE_PRIVILEGES.map((item, i) => (
              <div
                key={item.title}
                className={`pt-10 pb-6 md:pb-0 ${i > 0 ? 'border-t md:border-t-0 md:border-l border-hairline md:pl-10' : ''} md:pr-10`}
              >
                <div className="font-serif font-light text-[56px] leading-none text-champagne-deep/60 tabular-nums">
                  {String(i + 1).padStart(2, '0')}
                </div>
                <h3 className="mt-8 font-serif font-light text-[30px] leading-tight text-charcoal">{item.title}</h3>
                <p className="mt-4 text-[15.5px] leading-[1.8] font-light text-muted">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
