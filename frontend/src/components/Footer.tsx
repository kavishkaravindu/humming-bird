import { useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import type { PageRoute } from './Header';
import { Wordmark } from './ui';
import { telHref, useSiteData, whatsappHref } from '../lib/siteData';

interface FooterProps {
  onNavigate: (page: PageRoute) => void;
  /** Reserve a spot inside the Book Your Stay button where the home-page hummingbird lands. */
  birdPerch?: boolean;
}

const EXPLORE: { label: string; page: PageRoute }[] = [
  { label: 'Home', page: 'home' },
  { label: 'Rooms', page: 'rooms' },
  { label: 'Facilities', page: 'experiences' },
  { label: 'Dining', page: 'dining' },
  { label: 'Surf Packages', page: 'surf' },
  { label: 'Gallery', page: 'gallery' },
  { label: 'Reservations', page: 'booking' },
];

const PLAN: { label: string; page: PageRoute }[] = [
  { label: 'Photo Journal', page: 'gallery' },
  { label: 'Airport Transfers', page: 'experiences' },
  { label: 'Surf Breaks Guide', page: 'surf' },
];

export function Footer({ onNavigate, birdPerch = false }: FooterProps) {
  const { text, contact, social, checkInTime, checkOutTime } = useSiteData();
  const address = contact.address || 'Denipitiya, 81700 Weligama, Sri Lanka';
  const phone = contact.phone;
  const contactEmail = contact.email || 'info@hummingbirdsurfhouse.com';
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [error, setError] = useState('');

  const handleSubscribe = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    setSubscribed(true);
    setEmail('');
  };

  const link = (label: string, page: PageRoute) => (
    <a
      href={`#/${page}`}
      onClick={(e) => {
        e.preventDefault();
        onNavigate(page);
      }}
      className="text-ivory/65 hover:text-ivory transition-colors duration-500"
    >
      {label}
    </a>
  );

  return (
    <footer className="grain relative bg-forest text-ivory overflow-hidden">
      <div className="relative max-w-[1480px] mx-auto px-6 lg:px-12">
        {/* Invitation */}
        <div className="py-28 lg:py-40 border-b border-ivory/12 grid grid-cols-1 lg:grid-cols-12 gap-12 items-end">
          <div className="lg:col-span-8" data-reveal>
            <div className="eyebrow text-champagne mb-8 flex items-center gap-4">
              <span className="block w-10 h-px bg-champagne/70" aria-hidden="true" />
              Denipitiya · Weligama · Sri Lanka
            </div>
            <p className="display-lg text-ivory">
              Stay a while <span className="italic text-champagne">by the sea.</span>
            </p>
          </div>
          <div className="lg:col-span-4 lg:justify-self-end" data-reveal data-reveal-delay="150">
            <button type="button" onClick={() => onNavigate('booking')} className="btn btn-light">
              {birdPerch && (
                <span
                  data-bird-perch
                  className="hidden md:block motion-reduce:md:hidden w-11 h-8 -ml-3 -mr-1 shrink-0"
                  aria-hidden="true"
                />
              )}
              Book Your Stay
              <ArrowRight className="w-4 h-4" strokeWidth={1.25} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Directory */}
        <div className="py-20 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-14">
          <div className="lg:col-span-4 space-y-8">
            <button type="button" onClick={() => onNavigate('home')} className="cursor-pointer" aria-label="Hummingbird Surf House — home">
              <Wordmark tone="light" size="lg" />
            </button>
            <p className="text-[14.5px] leading-[1.8] text-ivory/60 max-w-xs font-light">
              {text.footer.about ||
                'A relaxed surf house in Weligama with a garden, restaurant, air-conditioned rooms, free WiFi, and a 15-minute walk to Weligama Beach.'}
            </p>
            <address className="not-italic space-y-2 text-[14px] text-ivory/65">
              <div>
                {contact.mapUrl ? (
                  <a href={contact.mapUrl} target="_blank" rel="noopener noreferrer" className="hover:text-ivory transition-colors">
                    {address}
                  </a>
                ) : (
                  address
                )}
              </div>
              <div>
                <a href={phone ? telHref(phone) : 'tel:+94410000000'} className="hover:text-ivory transition-colors tabular-nums">
                  {phone || '+94 41 000 0000'}
                </a>
              </div>
              <div>
                <a href={`mailto:${contactEmail}`} className="hover:text-ivory transition-colors">
                  {contactEmail}
                </a>
              </div>
              {contact.whatsapp && (
                <div>
                  <a
                    href={whatsappHref(contact.whatsapp)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-ivory transition-colors tabular-nums"
                  >
                    WhatsApp{/^https?:/i.test(contact.whatsapp) ? '' : ` ${contact.whatsapp}`}
                  </a>
                </div>
              )}
            </address>
            {social.length > 0 && (
              <ul className="flex flex-wrap items-center gap-x-6 gap-y-3" aria-label="Follow Hummingbird Surf House">
                {social.map((s) => (
                  <li key={s.key}>
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-medium tracking-[0.24em] uppercase text-ivory/65 hover:text-champagne transition-colors duration-500"
                    >
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <nav className="lg:col-span-2" aria-label="Footer">
            <h3 className="eyebrow text-champagne mb-6">Explore</h3>
            <ul className="space-y-3 text-[14.5px]">
              {EXPLORE.map((l) => (
                <li key={l.label}>{link(l.label, l.page)}</li>
              ))}
            </ul>
          </nav>

          <div className="lg:col-span-2">
            <h3 className="eyebrow text-champagne mb-6">Plan</h3>
            <ul className="space-y-3 text-[14.5px]">
              {PLAN.map((l) => (
                <li key={l.label}>{link(l.label, l.page)}</li>
              ))}
            </ul>
            <dl className="mt-8 pt-6 border-t border-ivory/12 text-[13.5px] text-ivory/60 space-y-1.5 tabular-nums">
              <div className="flex gap-2">
                <dt>Check-in</dt>
                <dd className="text-ivory/85">{checkInTime}</dd>
              </div>
              <div className="flex gap-2">
                <dt>Check-out</dt>
                <dd className="text-ivory/85">{checkOutTime}</dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-4">
            <h3 className="eyebrow text-champagne mb-6">Newsletter</h3>
            <p className="text-[14.5px] leading-[1.8] text-ivory/60 mb-8 font-light max-w-sm">
              Get surf updates, special offers, and news from Hummingbird Surf House in Weligama.
            </p>

            {subscribed ? (
              <p role="status" className="font-serif italic text-[22px] text-champagne">
                Thank you — you’re on the list.
              </p>
            ) : (
              <form onSubmit={handleSubscribe} noValidate>
                <label htmlFor="footer-newsletter" className="sr-only">
                  Email address for newsletter
                </label>
                <div className="flex items-center border-b border-ivory/30 focus-within:border-champagne transition-colors duration-500">
                  <input
                    id="footer-newsletter"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Your email address"
                    autoComplete="email"
                    className="flex-1 min-w-0 bg-transparent py-3.5 text-[15px] text-ivory placeholder:text-ivory/40 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2.5 py-3 text-[11px] tracking-[0.24em] uppercase text-ivory/85 hover:text-champagne transition-colors cursor-pointer"
                  >
                    Subscribe <ArrowRight className="w-4 h-4" strokeWidth={1.25} aria-hidden="true" />
                  </button>
                </div>
                {error && (
                  <p role="alert" className="text-[12.5px] text-[#F2C9B8] mt-3">
                    {error}
                  </p>
                )}
              </form>
            )}
          </div>
        </div>

        <div className="py-8 border-t border-ivory/12 flex flex-col sm:flex-row items-center justify-between gap-4 text-[12px] tracking-wide text-ivory/45">
          <div>
            {text.footer.copyright ? (
              text.footer.copyright.includes('©') ? (
                text.footer.copyright
              ) : (
                <>
                  &copy; {new Date().getFullYear()} {text.footer.copyright}
                </>
              )
            ) : (
              <>&copy; {new Date().getFullYear()} Hummingbird Surf House · Weligama, Sri Lanka</>
            )}
          </div>
          <div className="flex items-center gap-8">
            {link('Getting Here', 'experiences')}
            {link('Reservation Policy', 'booking')}
          </div>
        </div>
      </div>
    </footer>
  );
}
