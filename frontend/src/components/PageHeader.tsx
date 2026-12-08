import { useRef, type ReactNode } from 'react';
import { motion, useScroll, useTransform, useReducedMotion } from 'motion/react';
import { ResilientImage } from './ResilientImage';
import { EASE_LUXE } from './ui';

interface PageHeaderProps {
  eyebrow: string;
  title: ReactNode;
  /** Plain-text title for assistive tech when `title` contains markup. */
  titleLabel?: string;
  description: string;
  onNavigateHome: () => void;
  currentPageLabel: string;
  /** Full-bleed background photograph. Omit for a quiet typographic header. */
  image?: string;
  imagePosition?: string;
}

export function PageHeader({
  eyebrow,
  title,
  titleLabel,
  description,
  onNavigateHome,
  currentPageLabel,
  image,
  imagePosition = 'center',
}: PageHeaderProps) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const imageY = useTransform(scrollYProgress, [0, 1], reduce ? ['0%', '0%'] : ['0%', '20%']);
  const copyY = useTransform(scrollYProgress, [0, 1], reduce ? ['0%', '0%'] : ['0%', '-25%']);

  const light = Boolean(image);

  const copy = (
    <>
      <motion.nav
        aria-label="Breadcrumb"
        className={`eyebrow flex items-center gap-3 mb-10 ${light ? 'text-ivory/70' : 'text-muted'}`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1, delay: 0.5 }}
      >
        <button type="button" onClick={onNavigateHome} className={`cursor-pointer transition-colors ${light ? 'hover:text-ivory' : 'hover:text-charcoal'}`}>
          Home
        </button>
        <span className={`block w-6 h-px ${light ? 'bg-ivory/40' : 'bg-hairline'}`} aria-hidden="true" />
        <span className={light ? 'text-champagne' : 'text-champagne-deep'} aria-current="page">
          {currentPageLabel}
        </span>
      </motion.nav>

      <motion.div
        className={`eyebrow mb-7 ${light ? 'text-champagne' : 'text-champagne-deep'}`}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.1, delay: 0.55, ease: EASE_LUXE }}
      >
        {eyebrow}
      </motion.div>

      <h1 className={`display-lg max-w-4xl ${light ? 'text-ivory' : 'text-charcoal'}`} aria-label={titleLabel}>
        <span className="block overflow-hidden pb-[0.14em]">
          <motion.span
            className="block"
            initial={{ y: '105%' }}
            animate={{ y: '0%' }}
            transition={{ duration: 1.4, delay: 0.6, ease: EASE_LUXE }}
          >
            {title}
          </motion.span>
        </span>
      </h1>

      <motion.p
        className={`lede mt-8 max-w-xl ${light ? 'text-ivory/80' : 'text-muted'}`}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.2, delay: 0.95, ease: EASE_LUXE }}
      >
        {description}
      </motion.p>
    </>
  );

  if (!image) {
    return (
      <section ref={ref} className="bg-ivory pt-44 pb-20 lg:pt-56 lg:pb-24 border-b border-hairline">
        <div className="max-w-[1480px] mx-auto px-6 lg:px-12">{copy}</div>
      </section>
    );
  }

  return (
    <section ref={ref} className="relative h-[82svh] min-h-[580px] max-h-[920px] overflow-hidden bg-forest">
      <motion.div className="absolute inset-0" style={{ y: imageY }} aria-hidden="true">
        <motion.div
          className="w-full h-full"
          initial={{ scale: reduce ? 1.02 : 1.12 }}
          animate={{ scale: 1.02 }}
          transition={{ duration: 2.8, ease: EASE_LUXE }}
        >
          <ResilientImage
            src={image}
            alt=""
            loading="eager"
            fetchPriority="high"
            className="w-full h-full object-cover"
            style={{ objectPosition: imagePosition }}
          />
        </motion.div>
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-t from-forest/90 via-forest/30 to-black/25" aria-hidden="true" />
      <div className="absolute inset-0 bg-gradient-to-r from-forest/50 to-transparent" aria-hidden="true" />
      <div className="grain absolute inset-0" aria-hidden="true" />

      <motion.div
        className="relative z-10 h-full max-w-[1480px] mx-auto px-6 lg:px-12 flex flex-col justify-end pb-20 lg:pb-24"
        style={{ y: copyY }}
      >
        {copy}
      </motion.div>
    </section>
  );
}
