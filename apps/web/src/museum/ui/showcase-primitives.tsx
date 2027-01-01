'use client';

import Link from 'next/link';
import {
  useRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type PointerEvent,
  type ReactNode,
} from 'react';

/**
 * Restrained Editorial Gallery Ambient Vignette (Apple TV+ / MUBI / Cosmos aesthetic).
 * Zero cyber grids, zero competing neon blobs, zero pointer occlusion.
 */
export function GlobalAuroraSpotlight({ variant = 'hall' }: { variant?: 'hall' | 'atrium' }) {
  return <div className={`lm-aurora-backdrop lm-aurora-backdrop--${variant}`} aria-hidden="true" />;
}

/**
 * Editorial Tactile Action Pill (Warm Ivory Primary & Smoked Translucent Gallery Glass).
 * Replaces noisy spinning conic neon beams with confident, physical editorial controls.
 */
export function ShimmerActionButton({
  variant = 'gold',
  size = 'md',
  icon,
  children,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'gold' | 'aurora' | 'cyber' | 'glass';
  size?: 'sm' | 'md' | 'lg';
  icon?: ReactNode;
}) {
  return (
    <button
      {...rest}
      className={`lm-uiverse-btn lm-uiverse-btn--${variant} lm-uiverse-btn--${size}${className ? ` ${className}` : ''}`}
    >
      <span className="lm-uiverse-surface">
        {icon ? <span className="lm-uiverse-icon" aria-hidden="true">{icon}</span> : null}
        <span className="lm-uiverse-label">{children}</span>
      </span>
    </button>
  );
}

export function ShimmerActionLink({
  href,
  variant = 'glass',
  size = 'md',
  icon,
  children,
  className = '',
}: {
  href: string;
  variant?: 'gold' | 'aurora' | 'cyber' | 'glass';
  size?: 'sm' | 'md' | 'lg';
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`lm-uiverse-btn lm-uiverse-btn--${variant} lm-uiverse-btn--${size}${className ? ` ${className}` : ''}`}
    >
      <span className="lm-uiverse-surface">
        {icon ? <span className="lm-uiverse-icon" aria-hidden="true">{icon}</span> : null}
        <span className="lm-uiverse-label">{children}</span>
      </span>
    </Link>
  );
}

/**
 * Subtle Editorial Bento Surface with soft cursor-reactive warm light reflection.
 */
export function SpotlightBentoCard({
  accent = 'rgba(244, 241, 234, 0.14)',
  className = '',
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & {
  accent?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  const handleMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--spot-x', `${Math.round(e.clientX - rect.left)}px`);
    el.style.setProperty('--spot-y', `${Math.round(e.clientY - rect.top)}px`);
  };

  return (
    <div
      {...rest}
      ref={ref}
      onPointerMove={handleMove}
      style={{ ...rest.style, ['--spot-accent' as string]: accent }}
      className={`lm-spotlight-bento${className ? ` ${className}` : ''}`}
    >
      {children}
    </div>
  );
}

/**
 * Clean Editorial Ticker Strip.
 */
export function InfiniteMarquee({
  items,
  reverse = false,
  durationSec = 42,
}: {
  items: readonly { id: string; badge?: string; text: string; accent?: string; href?: string }[];
  reverse?: boolean;
  durationSec?: number;
}) {
  if (items.length === 0) return null;

  const renderTrack = (suffix: string) => (
    <div
      className="lm-marquee-track"
      data-reverse={reverse ? 'true' : undefined}
      style={{ ['--marquee-duration' as string]: `${durationSec}s` }}
      aria-hidden={suffix === 'clone' ? 'true' : undefined}
    >
      {items.map((item) => {
        const inner = (
          <>
            <span className="lm-marquee-dot" aria-hidden="true" />
            {item.badge ? <span className="lm-marquee-badge">{item.badge}</span> : null}
            <span className="lm-marquee-text">{item.text}</span>
          </>
        );
        return item.href ? (
          <Link key={`${item.id}-${suffix}`} href={item.href} className="lm-marquee-chip">
            {inner}
          </Link>
        ) : (
          <span key={`${item.id}-${suffix}`} className="lm-marquee-chip">
            {inner}
          </span>
        );
      })}
    </div>
  );

  return (
    <div className="lm-marquee" role="region" aria-label="馆藏展厅导览条">
      {renderTrack('main')}
      {renderTrack('clone')}
    </div>
  );
}
