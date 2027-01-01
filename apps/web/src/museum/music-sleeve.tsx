'use client';

import { useState } from 'react';
import type { VinylStyle } from '@lifemuseum/domain';
import { resolveMusicCover } from './cover-resolver';

const VINYL_PALETTES: Record<
  VinylStyle,
  { bg0: string; bg1: string; accent: string; secondary: string; label: string }
> = {
  midnight_gold: { bg0: '#1c1812', bg1: '#0b0a09', accent: '#f2cf88', secondary: '#9a7538', label: '#d8ae5e' },
  crimson_jazz: { bg0: '#3c141c', bg1: '#14090d', accent: '#f28a72', secondary: '#b33845', label: '#c63b48' },
  violet_synth: { bg0: '#24153c', bg1: '#0d0919', accent: '#c09bff', secondary: '#5eead4', label: '#8b5cf6' },
  emerald_folk: { bg0: '#132d25', bg1: '#091512', accent: '#7ce8be', secondary: '#e9c882', label: '#389978' },
  cobalt_classic: { bg0: '#13243e', bg1: '#08101e', accent: '#7ec8ff', secondary: '#e4c788', label: '#3b82c4' },
  amber_soul: { bg0: '#3f2511', bg1: '#170e08', accent: '#f8be6e', secondary: '#e07a52', label: '#cf7d36' },
};

/**
 * Authentic Vinyl Album Sleeve with sliding grooved 12-inch vinyl record disc.
 * Resolves real album cover artwork automatically by ID or title + artist, with minimal editorial jacket fallback.
 */
export function MusicSleeve({
  workId,
  title,
  artist,
  year,
  vinylStyle = 'midnight_gold',
  coverUrl,
  size = 'md',
  showDiscPeek = true,
}: {
  workId?: string | null;
  title: string;
  artist: string;
  year?: number | null;
  vinylStyle?: VinylStyle;
  coverUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
  showDiscPeek?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const pal = VINYL_PALETTES[vinylStyle];
  const resolvedCover = !failed ? (coverUrl ?? resolveMusicCover(workId, title, artist)) : null;

  return (
    <div className={`mu-sleeve-wrap mu-sleeve-wrap--${size}`}>
      {showDiscPeek ? (
        <div className="mu-disc-peek" aria-hidden="true">
          <div
            className="mu-disc-peek-label"
            style={
              resolvedCover
                ? { backgroundImage: `url(${resolvedCover})`, backgroundSize: 'cover', backgroundPosition: 'center' }
                : { background: pal.label }
            }
          />
        </div>
      ) : null}
      <div className="mu-sleeve" style={{ background: `linear-gradient(155deg, ${pal.bg0}, ${pal.bg1})` }}>
        {resolvedCover ? (
          <>
            <img
              src={resolvedCover}
              alt={`${title} · ${artist} 专辑封面`}
              className="mu-sleeve-photo"
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setFailed(true)}
            />
            <span className="mu-sleeve-sheen" aria-hidden="true" />
          </>
        ) : (
          <div className="mu-sleeve-typo mu-sleeve-typo--fallback">
            <div className="mu-sleeve-top">
              <span style={{ color: pal.accent }}>{artist}</span>
              {year ? <span>{year}</span> : null}
            </div>
            <strong className="mu-sleeve-title">{title}</strong>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Interactive Analog Vinyl Turntable Deck with spinning album-cover center label & pivoting tonearm.
 */
export function VinylTurntableStage({
  workId,
  title,
  artist,
  vinylStyle = 'midnight_gold',
  spinning,
  onToggleSpin,
}: {
  workId?: string | null;
  title: string;
  artist: string;
  vinylStyle?: VinylStyle;
  spinning: boolean;
  onToggleSpin: () => void;
}) {
  const pal = VINYL_PALETTES[vinylStyle];
  const resolvedCover = resolveMusicCover(workId, title, artist);

  return (
    <div className="mu-turntable" data-spinning={spinning ? 'true' : undefined}>
      <div className="mu-platter-well">
        <div className="mu-vinyl-disc">
          <div className="mu-vinyl-grooves" aria-hidden="true" />
          <div className="mu-vinyl-sheen" aria-hidden="true" />
          <div
            className="mu-vinyl-center"
            style={
              resolvedCover
                ? {
                    backgroundImage: `url(${resolvedCover})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }
                : { background: pal.label }
            }
          >
            {!resolvedCover ? (
              <>
                <span className="mu-vinyl-center-title">{title.slice(0, 8)}</span>
                <span className="mu-vinyl-center-artist">{artist.slice(0, 10)}</span>
              </>
            ) : null}
            <span className="mu-vinyl-spindle" aria-hidden="true" />
          </div>
        </div>
      </div>

      <div className="mu-tonearm-pivot" aria-hidden="true">
        <div className="mu-tonearm-arm">
          <div className="mu-tonearm-head" />
        </div>
      </div>

      <div className="mu-eq-bars" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <span
            key={i}
            style={{
              background: pal.accent,
              animationDelay: `${i * 0.14}s`,
            }}
          />
        ))}
      </div>

      <button type="button" className="mu-spin-btn" aria-pressed={spinning} onClick={onToggleSpin}>
        {spinning ? '暂停唱盘' : '落下唱针'}
      </button>
    </div>
  );
}
