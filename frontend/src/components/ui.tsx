import { useEffect, useId, type ReactNode } from 'react';
import { motion } from 'motion/react';

/* --------------------------------------------------------------------------
   Brand — the Hummingbird Surf House logo: the hummingbird, sun and wave
   emblem (cut out from the master artwork) with the lettering set in type
   so it stays crisp and legible on both ivory and forest grounds.
   -------------------------------------------------------------------------- */
export const LOGO_EMBLEM_SRC = `${import.meta.env.BASE_URL}brand/hummingbird-emblem.webp`;

/** The hummingbird, sun and wave emblem on its own. Sized by `className`. */
export function BrandMark({ className = 'h-10 w-auto' }: { className?: string }) {
  return (
    <img
      src={LOGO_EMBLEM_SRC}
      alt=""
      width={360}
      height={294}
      decoding="async"
      draggable={false}
      className={`${className} object-contain select-none`}
      aria-hidden="true"
    />
  );
}

export function Wordmark({
  tone = 'dark',
  size = 'md',
}: {
  tone?: 'dark' | 'light';
  size?: 'md' | 'lg';
}) {
  const light = tone === 'light';
  const lg = size === 'lg';
  const rule = `block h-px ${lg ? 'w-5' : 'w-3'} ${light ? 'bg-lagoon-soft/60' : 'bg-lagoon/60'}`;
  return (
    <span className={`inline-flex items-center ${lg ? 'gap-4' : 'gap-2.5'}`}>
      <BrandMark className={`${lg ? 'h-[72px]' : 'h-11 lg:h-12'} w-auto shrink-0`} />
      <span className="flex flex-col items-center leading-none">
        <span
          className={`font-logo font-medium tracking-[0.05em] ${lg ? 'text-[30px]' : 'text-[19px] lg:text-[21px]'} ${
            light ? 'text-ivory' : 'text-logo'
          }`}
        >
          HummingBird
        </span>
        <span
          className={`flex items-center gap-2 ${lg ? 'mt-2 text-[10px]' : 'mt-1.5 text-[8px]'} font-medium tracking-[0.42em] uppercase ${
            light ? 'text-lagoon-soft' : 'text-lagoon'
          }`}
        >
          <span className={rule} aria-hidden="true" />
          <span className="-mr-[0.42em]">Surf House</span>
          <span className={rule} aria-hidden="true" />
        </span>
      </span>
    </span>
  );
}

/* --------------------------------------------------------------------------
   Eyebrow — tracked small caps with a drawn hairline
   -------------------------------------------------------------------------- */
export function Eyebrow({
  children,
  tone = 'dark',
  line = true,
  className = '',
}: {
  children: ReactNode;
  tone?: 'dark' | 'light';
  line?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`eyebrow flex items-center gap-4 ${
        tone === 'light' ? 'text-champagne' : 'text-champagne-deep'
      } ${className}`}
    >
      {line && (
        <span
          data-reveal="line"
          className={`block w-10 h-px ${tone === 'light' ? 'bg-champagne/70' : 'bg-champagne'}`}
          aria-hidden="true"
        />
      )}
      <span>{children}</span>
    </div>
  );
}

/* --------------------------------------------------------------------------
   Section intro — eyebrow, display heading, optional lede
   -------------------------------------------------------------------------- */
export function SectionIntro({
  eyebrow,
  title,
  lede,
  tone = 'dark',
  align = 'left',
  size = 'md',
  className = '',
  as: Tag = 'h2',
}: {
  eyebrow: string;
  title: ReactNode;
  lede?: ReactNode;
  tone?: 'dark' | 'light';
  align?: 'left' | 'center';
  size?: 'md' | 'lg';
  className?: string;
  as?: 'h1' | 'h2';
}) {
  const light = tone === 'light';
  return (
    <div
      data-reveal
      className={`${align === 'center' ? 'text-center mx-auto [&_.eyebrow]:justify-center' : ''} ${className}`}
    >
      <Eyebrow tone={tone} className="mb-7">
        {eyebrow}
      </Eyebrow>
      <Tag
        className={`${size === 'lg' ? 'display-lg' : 'display-md'} ${light ? 'text-ivory' : 'text-charcoal'}`}
      >
        {title}
      </Tag>
      {lede && (
        <p
          className={`lede mt-7 max-w-xl ${align === 'center' ? 'mx-auto' : ''} ${
            light ? 'text-ivory/75' : 'text-muted'
          }`}
        >
          {lede}
        </p>
      )}
    </div>
  );
}

/* --------------------------------------------------------------------------
   Tabs — understated text tabs with a sliding champagne underline
   -------------------------------------------------------------------------- */
export function TextTabs<T extends string>({
  options,
  value,
  onChange,
  label,
  tone = 'dark',
  className = '',
}: {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  tone?: 'dark' | 'light';
  className?: string;
}) {
  const id = useId();
  const light = tone === 'light';
  return (
    <div
      role="tablist"
      aria-label={label}
      className={`no-scrollbar flex items-center gap-7 sm:gap-9 overflow-x-auto border-b ${
        light ? 'border-ivory/15' : 'border-hairline'
      } ${className}`}
    >
      {options.map((option) => {
        const active = option === value;
        return (
          <button
            key={option}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option)}
            className={`relative shrink-0 pb-4 pt-1 text-[11px] font-medium tracking-[0.24em] uppercase whitespace-nowrap cursor-pointer transition-colors duration-500 ${
              active
                ? light
                  ? 'text-ivory'
                  : 'text-charcoal'
                : light
                  ? 'text-ivory/50 hover:text-ivory/85'
                  : 'text-muted/80 hover:text-charcoal'
            }`}
          >
            {option}
            {active && (
              <motion.span
                layoutId={`tab-underline-${id}`}
                className="absolute left-0 right-0 -bottom-px h-px bg-champagne"
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

/* --------------------------------------------------------------------------
   Lock page scroll while an overlay is open
   -------------------------------------------------------------------------- */
export function useBodyLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const { overflow, paddingRight } = document.body.style;
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
    return () => {
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
    };
  }, [active]);
}

export const EASE_LUXE = [0.22, 1, 0.36, 1] as const;
