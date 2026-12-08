import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { Wordmark, useBodyLock, EASE_LUXE } from './ui';
import { telHref, useSiteData } from '../lib/siteData';

export type PageRoute =
  | 'home'
  | 'rooms'
  | 'experiences'
  | 'dining'
  | 'surf'
  | 'gallery'
  | 'booking';

interface HeaderProps {
  currentPage: PageRoute;
  onNavigate: (page: PageRoute) => void;
  /** True when the page opens on a dark, full-bleed image. */
  overImage: boolean;
}

const NAV_LEFT: { label: string; page: PageRoute }[] = [
  { label: 'Rooms', page: 'rooms' },
  { label: 'Experiences', page: 'experiences' },
  { label: 'Dining', page: 'dining' },
];

const NAV_RIGHT: { label: string; page: PageRoute }[] = [
  { label: 'Surf Packages', page: 'surf' },
  { label: 'Gallery', page: 'gallery' },
];

const MOBILE_LINKS: { label: string; page: PageRoute }[] = [
  { label: 'Home', page: 'home' },
  ...NAV_LEFT,
  ...NAV_RIGHT,
  { label: 'Book Your Stay', page: 'booking' },
];

export function Header({ currentPage, onNavigate, overImage }: HeaderProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { contact, promoVisible } = useSiteData();
  const enquiryEmail = contact.email || 'info@hummingbirdsurfhouse.com';

  useBodyLock(menuOpen);

  useEffect(() => {
    // The bar stays pinned; past the first few pixels it settles into a compact solid state.
    const handleScroll = () => setIsScrolled(window.scrollY > 40);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const go = (page: PageRoute) => {
    setMenuOpen(false);
    onNavigate(page);
  };

  const solid = isScrolled || !overImage;
  const light = !solid || menuOpen;

  const linkClass = (page: PageRoute) => {
    const active = currentPage === page;
    return `relative py-2 text-[11px] font-medium tracking-[0.24em] uppercase whitespace-nowrap transition-colors duration-500 after:absolute after:left-0 after:right-0 after:bottom-0 after:h-px after:origin-left after:transition-transform after:duration-700 after:ease-[cubic-bezier(0.22,1,0.36,1)] ${
      light ? 'after:bg-champagne' : 'after:bg-champagne-deep'
    } ${
      active
        ? `${light ? 'text-ivory' : 'text-charcoal'} after:scale-x-100`
        : `${light ? 'text-ivory/80 hover:text-ivory' : 'text-ink/75 hover:text-charcoal'} after:scale-x-0 hover:after:scale-x-100`
    }`;
  };

  const NavLink = ({ label, page }: { label: string; page: PageRoute }) => (
    <a
      href={`#/${page}`}
      onClick={(e) => {
        e.preventDefault();
        go(page);
      }}
      aria-current={currentPage === page ? 'page' : undefined}
      className={linkClass(page)}
    >
      {label}
    </a>
  );

  return (
    <>
      <header
        className={`fixed ${promoVisible ? 'top-9' : 'top-0'} inset-x-0 z-50 transition-[background-color,border-color,padding,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          menuOpen
            ? 'bg-transparent border-b border-transparent py-5'
            : solid
              ? 'bg-ivory border-b border-hairline py-3 shadow-[0_10px_30px_-24px_rgba(28,38,32,0.35)]'
              : 'bg-transparent border-b border-ivory/15 py-6'
        }`}
      >
        {/* Soft top shade keeps light navigation legible over bright skies */}
        {!solid && !menuOpen && (
          <div
            className="absolute inset-x-0 top-0 h-36 -z-10 bg-gradient-to-b from-black/35 to-transparent pointer-events-none"
            aria-hidden="true"
          />
        )}

        <div className="max-w-[1480px] mx-auto px-6 lg:px-12 grid grid-cols-[1fr_auto_1fr] items-center gap-6">
          {/* Left — primary links (desktop) */}
          <nav className="hidden xl:flex items-center gap-9" aria-label="Primary">
            {NAV_LEFT.map((l) => (
              <NavLink key={l.page} {...l} />
            ))}
          </nav>
          <div className="xl:hidden" />

          {/* Centre — wordmark */}
          <a
            href="#/home"
            onClick={(e) => {
              e.preventDefault();
              go('home');
            }}
            className="justify-self-center"
            aria-label="Hummingbird Surf House — home"
          >
            <Wordmark tone={light ? 'light' : 'dark'} />
          </a>

          {/* Right — secondary links + reservation */}
          <div className="flex items-center justify-end gap-9">
            <nav className="hidden xl:flex items-center gap-9" aria-label="Secondary">
              {NAV_RIGHT.map((l) => (
                <NavLink key={l.page} {...l} />
              ))}
            </nav>

            <button
              type="button"
              onClick={() => go('booking')}
              className={`hidden sm:inline-flex btn btn-sm ${light ? 'btn-outline-light' : 'btn-primary'}`}
            >
              Reserve
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className={`xl:hidden inline-flex items-center gap-3 py-2 cursor-pointer ${light ? 'text-ivory' : 'text-charcoal'}`}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="site-menu"
            >
              <span className="hidden md:inline text-[11px] font-medium tracking-[0.24em] uppercase">
                {menuOpen ? 'Close' : 'Menu'}
              </span>
              <span className="relative block w-7 h-3" aria-hidden="true">
                <span
                  className={`absolute left-0 right-0 h-px bg-current transition-all duration-500 ${
                    menuOpen ? 'top-1/2 rotate-45' : 'top-0'
                  }`}
                />
                <span
                  className={`absolute left-0 h-px bg-current transition-all duration-500 ${
                    menuOpen ? 'top-1/2 right-0 -rotate-45' : 'bottom-0 right-2'
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Full-screen menu */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            id="site-menu"
            className="grain fixed inset-0 z-40 bg-forest text-ivory overflow-y-auto"
            initial={{ clipPath: 'inset(0 0 100% 0)' }}
            animate={{ clipPath: 'inset(0 0 0% 0)' }}
            exit={{ clipPath: 'inset(0 0 100% 0)' }}
            transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
          >
            <div className="min-h-full max-w-[1480px] mx-auto px-6 lg:px-12 pt-32 pb-12 flex flex-col justify-between gap-16">
              <nav aria-label="Mobile">
                <ul className="space-y-1">
                  {MOBILE_LINKS.map((link, i) => (
                    <motion.li
                      key={link.page}
                      initial={{ opacity: 0, y: 30 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.9, delay: 0.25 + i * 0.06, ease: EASE_LUXE }}
                    >
                      <a
                        href={`#/${link.page}`}
                        onClick={(e) => {
                          e.preventDefault();
                          go(link.page);
                        }}
                        className="group flex items-baseline gap-5 py-1.5"
                      >
                        <span className="eyebrow text-champagne/70 w-6 tabular-nums">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <span
                          className={`font-serif font-light text-[clamp(2.4rem,7vw,4.25rem)] leading-[1.05] transition-colors duration-500 ${
                            currentPage === link.page ? 'italic text-champagne' : 'group-hover:text-champagne'
                          }`}
                        >
                          {link.label}
                        </span>
                      </a>
                    </motion.li>
                  ))}
                </ul>
              </nav>

              <motion.div
                className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-10 border-t border-ivory/15 text-[14px] text-ivory/70"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.8, delay: 0.7 }}
              >
                <div>
                  <div className="eyebrow text-champagne mb-3">Find us</div>
                  {contact.address || 'Denipitiya, 81700 Weligama, Sri Lanka'}
                </div>
                <div>
                  <div className="eyebrow text-champagne mb-3">Enquiries</div>
                  <a href={`mailto:${enquiryEmail}`} className="hover:text-ivory transition-colors">
                    {enquiryEmail}
                  </a>
                  {contact.phone && (
                    <div className="mt-1.5">
                      <a href={telHref(contact.phone)} className="hover:text-ivory transition-colors tabular-nums">
                        {contact.phone}
                      </a>
                    </div>
                  )}
                </div>
                <button type="button" onClick={() => go('booking')} className="btn btn-light sm:hidden">
                  Book Your Stay <ArrowRight className="w-4 h-4" strokeWidth={1.25} aria-hidden="true" />
                </button>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
