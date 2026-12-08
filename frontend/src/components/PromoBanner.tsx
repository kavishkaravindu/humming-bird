import { X } from 'lucide-react';
import { useSiteData } from '../lib/siteData';

/** Height of the banner; the fixed header moves down by the same amount (Tailwind `top-9`). */
export const PROMO_BANNER_HEIGHT_CLASS = 'h-9';

/**
 * A slim, dismissible promotion strip pinned above the header. Shown only when
 * the admin has an active promotion with text; dismissal lasts for the session.
 */
export function PromoBanner() {
  const { promo, promoVisible, dismissPromo } = useSiteData();
  if (!promo || !promoVisible) return null;

  const external = /^https?:\/\//i.test(promo.linkUrl);

  return (
    <div
      role="region"
      aria-label="Promotion"
      className={`fixed top-0 inset-x-0 z-[55] ${PROMO_BANNER_HEIGHT_CLASS} bg-forest text-ivory border-b border-ivory/10`}
    >
      <div className="h-full max-w-[1480px] mx-auto pl-6 pr-2 lg:pl-12 lg:pr-8 flex items-center justify-center gap-4">
        <p className="flex-1 min-w-0 truncate text-center text-[11px] font-medium tracking-[0.2em] uppercase text-ivory/85">
          <span className="inline-block w-1 h-1 rotate-45 bg-champagne mr-3 align-middle" aria-hidden="true" />
          {promo.text}
          {promo.linkUrl && (
            <a
              href={promo.linkUrl}
              {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className="ml-4 text-champagne underline underline-offset-4 decoration-champagne/50 hover:decoration-champagne transition-colors"
            >
              {promo.linkText || 'Learn more'}
            </a>
          )}
        </p>
        <button
          type="button"
          onClick={dismissPromo}
          aria-label="Dismiss promotion"
          className="shrink-0 w-8 h-8 flex items-center justify-center text-ivory/60 hover:text-ivory transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.25} />
        </button>
      </div>
    </div>
  );
}
