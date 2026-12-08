/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback } from 'react';
import { openBookingEngine } from './lib/bookingEngine';
import { MotionConfig, AnimatePresence, motion } from 'motion/react';
import { ROOMS, type Room, type SurfPackage } from './data/hotelData';
import { Header, type PageRoute } from './components/Header';
import { PromoBanner } from './components/PromoBanner';
import { Hero } from './components/Hero';
import { WelcomeSection } from './components/WelcomeSection';
import { AccommodationSection } from './components/AccommodationSection';
import { RoomDetailModal } from './components/RoomDetailModal';
import { ExperiencesSection } from './components/ExperiencesSection';
import { DiningSection } from './components/DiningSection';
import { SurfBand } from './components/SurfBand';
import { GallerySection } from './components/GallerySection';
// import { TestimonialsSection } from './components/TestimonialsSection';
import { BookingSection, type StayQuery } from './components/BookingSection';
import { ResortFilmModal } from './components/ResortFilmModal';
import { Footer } from './components/Footer';
import { RoomsPage } from './pages/RoomsPage';
import { ExperiencesPage } from './pages/ExperiencesPage';
import { DiningPage } from './pages/DiningPage';
import { SurfPackagesPage } from './pages/SurfPackagesPage';
import { GalleryPage } from './pages/GalleryPage';
import { BookingPage } from './pages/BookingPage';
import { MotionLayer } from './components/fx/MotionLayer';
import { PageCurtain } from './components/fx/PageCurtain';
import { ScrollHummingbird } from './components/fx/ScrollHummingbird';

const PAGE_LABELS: Record<PageRoute, string> = {
  home: 'Welcome',
  rooms: 'Rooms',
  experiences: 'Facilities',
  dining: 'Dining',
  surf: 'Surf Packages',
  gallery: 'Gallery',
  booking: 'Book Your Stay',
};

const VALID_PAGES: PageRoute[] = ['home', 'rooms', 'experiences', 'dining', 'surf', 'gallery', 'booking'];

/** Pages that open on a full-bleed photograph (the header sits transparently over it). */
const PAGES_WITH_IMAGE_HERO: PageRoute[] = ['home', 'rooms', 'experiences', 'dining', 'surf', 'gallery'];

function getPageFromHash(): PageRoute {
  const raw = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  if (VALID_PAGES.includes(raw as PageRoute)) {
    return raw as PageRoute;
  }
  return 'home';
}

/** Jump to the top without the smooth-scroll animation — the page curtain covers the change. */
function resetScroll() {
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
}

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageRoute>(() => getPageFromHash());
  const [detailRoom, setDetailRoom] = useState<Room | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<string>(ROOMS[0].id);
  const [bookingPrefillNote, setBookingPrefillNote] = useState<string>('');
  const [stayQuery, setStayQuery] = useState<StayQuery | null>(null);
  const [isStoryOpen, setIsStoryOpen] = useState<boolean>(false);

  useEffect(() => {
    const onHashChange = () => {
      setCurrentPage(getPageFromHash());
      window.setTimeout(resetScroll, 440);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateTo = useCallback((page: PageRoute) => {
    setCurrentPage(page);
    const targetHash = `#/${page}`;
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
    }
    // Wait until the curtain has covered the viewport, then reset the scroll position.
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(resetScroll, reduce ? 0 : 440);
  }, []);

  // Every Book Now / Reserve button opens the booking engine in a NEW browser
  // tab — never inside this page, an iframe or a modal. This tab stays put.
  const handleBookRoom = useCallback((_room: Room) => {
    openBookingEngine();
  }, []);

  /** Header and footer navigation: "Book Your Stay" opens the booking engine too. */
  const handleNavigate = useCallback(
    (page: PageRoute) => {
      if (page === 'booking') openBookingEngine();
      else navigateTo(page);
    },
    [navigateTo]
  );

  const handleInquireExperience = useCallback(
    (experienceTitle: string) => {
      setBookingPrefillNote(`Concierge arrangement inquiry: ${experienceTitle}`);
      navigateTo('booking');
    },
    [navigateTo]
  );

  const handleReserveDining = useCallback(() => {
    openBookingEngine();
  }, []);

  const handleReserveSurfPackage = useCallback((pkg: SurfPackage) => {
    openBookingEngine({ package: pkg.title, room: pkg.recommendedSuiteName });
  }, []);

  const handleCheckAvailability = useCallback((stay: StayQuery) => {
    openBookingEngine({ checkIn: stay.checkIn, checkOut: stay.checkOut });
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-ivory text-ink flex flex-col">
        <MotionLayer />
        <PageCurtain key={currentPage} label={PAGE_LABELS[currentPage]} />

        <PromoBanner />

        <Header
          currentPage={currentPage}
          onNavigate={handleNavigate}
          overImage={PAGES_WITH_IMAGE_HERO.includes(currentPage)}
        />

        <main className="flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentPage}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              {currentPage === 'home' && (
                <div className="relative">
                  <ScrollHummingbird />

                  <Hero
                    onExploreRooms={() => navigateTo('rooms')}
                    onBookStay={() => openBookingEngine()}
                    onOpenStory={() => setIsStoryOpen(true)}
                    onCheckAvailability={handleCheckAvailability}
                  />

                  <WelcomeSection onExploreExperiences={() => navigateTo('experiences')} />

                  <AccommodationSection
                    onViewDetails={(room) => setDetailRoom(room)}
                    onBookRoom={handleBookRoom}
                    onViewAllRooms={() => navigateTo('rooms')}
                  />

                  <ExperiencesSection
                    onInquireExperience={handleInquireExperience}
                    onViewAllExperiences={() => navigateTo('experiences')}
                  />

                  <DiningSection onReserveTable={handleReserveDining} onViewFullDining={() => navigateTo('dining')} />

                  <SurfBand onViewSurfPackages={() => navigateTo('surf')} />

                  <GallerySection onViewFullGallery={() => navigateTo('gallery')} />

                  {/* Reviews hidden: the property has no guest reviews yet on Booking.com. Re-enable once real reviews exist. */}
                  {/* <TestimonialsSection /> */}

                  <BookingSection
                    selectedRoomId={selectedRoomId}
                    onSelectRoomId={setSelectedRoomId}
                    prefilledNote={bookingPrefillNote}
                    stayQuery={stayQuery}
                  />
                </div>
              )}

              {currentPage === 'rooms' && (
                <RoomsPage
                  onNavigateHome={() => navigateTo('home')}
                  onViewDetails={(room) => setDetailRoom(room)}
                  onBookRoom={handleBookRoom}
                />
              )}

              {currentPage === 'experiences' && (
                <ExperiencesPage
                  onNavigateHome={() => navigateTo('home')}
                  onInquireExperience={handleInquireExperience}
                />
              )}

              {currentPage === 'dining' && (
                <DiningPage onNavigateHome={() => navigateTo('home')} onReserveTable={handleReserveDining} />
              )}

              {currentPage === 'surf' && (
                <SurfPackagesPage
                  onNavigateHome={() => navigateTo('home')}
                  onReservePackage={handleReserveSurfPackage}
                />
              )}

              {currentPage === 'gallery' && (
                <GalleryPage onNavigateHome={() => navigateTo('home')} onBookStay={() => openBookingEngine()} />
              )}

              {currentPage === 'booking' && (
                <BookingPage
                  onNavigateHome={() => navigateTo('home')}
                  selectedRoomId={selectedRoomId}
                  onSelectRoomId={setSelectedRoomId}
                  prefilledNote={bookingPrefillNote}
                  stayQuery={stayQuery}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        <Footer onNavigate={handleNavigate} birdPerch={currentPage === 'home'} />

        <RoomDetailModal room={detailRoom} onClose={() => setDetailRoom(null)} onBookRoom={handleBookRoom} />

        <ResortFilmModal
          isOpen={isStoryOpen}
          onClose={() => setIsStoryOpen(false)}
          onBookStay={() => openBookingEngine()}
        />
      </div>
    </MotionConfig>
  );
}
