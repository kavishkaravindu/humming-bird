import { useState, type CSSProperties } from 'react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  loading?: 'lazy' | 'eager';
  /** Apply the site-wide photographic grade (default true). */
  grade?: boolean;
  fetchPriority?: 'high' | 'low' | 'auto';
  style?: CSSProperties;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  loading = 'lazy',
  grade = true,
  fetchPriority,
  style,
}: ResilientImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-cream text-muted p-6 text-center ${className}`}
      >
        <span className="eyebrow text-champagne-deep mb-3">Hummingbird Surf House</span>
        <span className="font-serif text-xl text-charcoal/80">{fallbackTitle || alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      style={style}
      className={`${grade ? 'photo-grade' : ''} ${className}`}
    />
  );
}
