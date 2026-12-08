import { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ArrowRight } from 'lucide-react';
import type { Room } from '../data/hotelData';
import { ResilientImage } from './ResilientImage';
import { useBodyLock, EASE_LUXE } from './ui';

interface RoomDetailModalProps {
  room: Room | null;
  onClose: () => void;
  onBookRoom: (room: Room) => void;
}

export function RoomDetailModal({ room, onClose, onBookRoom }: RoomDetailModalProps) {
  useBodyLock(Boolean(room));

  useEffect(() => {
    if (!room) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [room, onClose]);

  return (
    <AnimatePresence>
      {room && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: EASE_LUXE }}
          onClick={onClose}
          className="fixed inset-0 z-[90] bg-forest/70 backdrop-blur-[2px] flex items-stretch sm:items-center justify-center sm:p-6 lg:p-10"
          role="dialog"
          aria-modal="true"
          aria-labelledby="room-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.8, ease: EASE_LUXE }}
            onClick={(e) => e.stopPropagation()}
            className="relative bg-ivory w-full max-w-6xl max-h-full sm:max-h-[92vh] overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-2"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close room details"
              className="absolute top-4 right-4 z-10 w-11 h-11 rounded-full bg-ivory/95 text-charcoal flex items-center justify-center hover:bg-forest hover:text-ivory transition-colors duration-500 cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.25} />
            </button>

            <div className="relative aspect-[4/3] lg:aspect-auto lg:min-h-[640px] bg-sand overflow-hidden">
              <motion.div
                className="absolute inset-0"
                initial={{ scale: 1.1 }}
                animate={{ scale: 1 }}
                transition={{ duration: 1.6, ease: EASE_LUXE }}
              >
                <ResilientImage
                  src={room.image}
                  alt={room.imageAlt}
                  fallbackTitle={room.name}
                  loading="eager"
                  className="w-full h-full object-cover"
                />
              </motion.div>
            </div>

            <div className="p-8 sm:p-12 lg:overflow-y-auto lg:max-h-[92vh]">
              <div className="eyebrow text-champagne-deep mb-5">{room.category}</div>
              <h3 id="room-modal-title" className="display-md text-charcoal">
                {room.name}
              </h3>
              <p className="mt-5 text-muted text-[14px]">
                <span className="font-serif text-[32px] text-charcoal tabular-nums">${room.pricePerNight}</span>
                <span className="ml-2">per night</span>
              </p>

              <p className="mt-8 text-[15.5px] leading-[1.85] font-light text-muted">{room.fullDescription}</p>

              <dl className="mt-10 grid grid-cols-2 border-t border-hairline">
                {[
                  ['Room Size', `${room.sizeSqm} m²`],
                  ['Occupancy', `Up to ${room.maxGuests} Guests`],
                  ['Outlook', room.view],
                  ['Bedding', room.bedding],
                ].map(([k, v], i) => (
                  <div
                    key={k}
                    className={`flex flex-col-reverse py-5 border-b border-hairline ${i % 2 ? 'pl-6 border-l' : 'pr-6'}`}
                  >
                    <dd className="font-serif text-[21px] text-charcoal mt-1 tabular-nums">{v}</dd>
                    <dt className="field-label">{k}</dt>
                  </div>
                ))}
              </dl>

              <div className="mt-10">
                <h4 className="field-label mb-5">Room Facilities</h4>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-6 text-[14.5px] text-ink/85">
                  {room.amenities.map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <span className="mt-2 w-1 h-1 rotate-45 bg-champagne shrink-0" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-4">
                <button
                  type="button"
                  onClick={() => {
                    const selected = room;
                    onClose();
                    onBookRoom(selected);
                  }}
                  className="btn btn-primary"
                >
                  Book This Room
                  <ArrowRight className="w-4 h-4" strokeWidth={1.25} aria-hidden="true" />
                </button>
                <button type="button" onClick={onClose} className="link-line text-muted">
                  Close
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
