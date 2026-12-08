import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Room, RoomCategory } from '../data/hotelData';
import { accentTitle, activeOption, useSiteData } from '../lib/siteData';
import { ResilientImage } from './ResilientImage';
import { SectionIntro, TextTabs } from './ui';

interface AccommodationSectionProps {
  onViewDetails: (room: Room) => void;
  onBookRoom: (room: Room) => void;
  showHeader?: boolean;
  onViewAllRooms?: () => void;
}

export function AccommodationSection({
  onViewDetails,
  onBookRoom,
  showHeader = true,
  onViewAllRooms,
}: AccommodationSectionProps) {
  const { rooms, roomCategories, text } = useSiteData();
  const categories: RoomCategory[] = ['All', ...roomCategories];
  const [chosenCategory, setActiveCategory] = useState<RoomCategory>('All');
  const activeCategory = activeOption(categories, chosenCategory, 'All');

  const filteredRooms =
    activeCategory === 'All' ? rooms : rooms.filter((room) => room.category === activeCategory);

  return (
    <section id="rooms" className="bg-cream py-28 lg:py-40">
      <div className="max-w-[1480px] mx-auto px-6 lg:px-12">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-12 mb-16 lg:mb-24">
          {showHeader ? (
            <SectionIntro
              eyebrow="Accommodation"
              title={
                text.rooms.heading ? (
                  accentTitle(text.rooms.heading)
                ) : (
                  <>
                    Our <span className="italic">Rooms</span>
                  </>
                )
              }
              lede={
                text.rooms.intro ||
                'Simple, comfortable air-conditioned rooms with a desk and private bathroom — a relaxed base for surfing Weligama.'
              }
              size="lg"
              className="max-w-2xl"
            />
          ) : (
            <p className="eyebrow text-muted tabular-nums" aria-live="polite">
              Showing {filteredRooms.length} {filteredRooms.length === 1 ? 'room' : 'rooms'}
            </p>
          )}

          <TextTabs
            options={categories}
            value={activeCategory}
            onChange={setActiveCategory}
            label="Filter accommodation by type"
            className="lg:min-w-[440px]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 lg:gap-x-20 gap-y-20 lg:gap-y-8">
          {filteredRooms.map((room, index) => (
            <article
              key={room.id}
              data-reveal
              data-reveal-delay={String((index % 2) * 140)}
              className={`group ${filteredRooms.length > 1 && index % 2 === 1 ? 'md:mt-40' : ''}`}
            >
              <button
                type="button"
                onClick={() => onViewDetails(room)}
                className="relative block w-full aspect-[5/4] overflow-hidden bg-sand cursor-pointer"
                aria-label={`View details: ${room.name}`}
              >
                <ResilientImage
                  src={room.image}
                  alt={room.imageAlt}
                  fallbackTitle={room.name}
                  className="img-zoom w-full h-full object-cover"
                />
                <span className="absolute inset-0 bg-forest/0 group-hover:bg-forest/15 transition-colors duration-700" aria-hidden="true" />
                <span className="absolute left-6 bottom-6 eyebrow text-ivory opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-700">
                  View Room
                </span>
              </button>

              <div className="pt-8 lg:pt-10">
                <div className="flex items-center justify-between gap-6 eyebrow text-muted tabular-nums">
                  <span>
                    <span className="text-champagne-deep">{String(index + 1).padStart(2, '0')}</span>
                    <span className="mx-3 text-hairline" aria-hidden="true">—</span>
                    {room.category}
                  </span>
                  <span>
                    {room.sizeSqm > 0 && <>{room.sizeSqm} m² · </>}
                    {room.maxGuests} Guests
                  </span>
                </div>

                <div className="mt-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
                  <h3 className="font-serif font-light text-[34px] lg:text-[40px] leading-[1.05] text-charcoal">
                    {room.name}
                  </h3>
                  <p className="text-muted text-[14px]">
                    <span className="font-serif text-[28px] text-charcoal tabular-nums">${room.pricePerNight}</span>
                    <span className="ml-1.5">/ night</span>
                  </p>
                </div>

                <p className="mt-5 text-[15.5px] leading-[1.8] font-light text-muted max-w-lg">
                  {room.shortDescription}
                </p>

                <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-ink/80">
                  {room.amenities.map((amenity) => (
                    <li key={amenity} className="flex items-center gap-2.5">
                      <span className="w-1 h-1 rotate-45 bg-champagne" aria-hidden="true" />
                      {amenity}
                    </li>
                  ))}
                </ul>

                <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-4">
                  <button type="button" onClick={() => onBookRoom(room)} className="btn btn-primary btn-sm">
                    Book Now
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.25} aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => onViewDetails(room)} className="link-line text-forest">
                    View Details
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>

        {onViewAllRooms && (
          <div className="mt-24 lg:mt-32 flex justify-center" data-reveal>
            <button type="button" onClick={onViewAllRooms} className="btn btn-outline">
              View All Rooms &amp; Details
              <ArrowRight className="w-4 h-4" strokeWidth={1.25} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
