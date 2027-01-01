'use client';

import { useState } from 'react';
import type { BookSpinePalette } from '@lifemuseum/domain';
import { resolveNovelCover } from './cover-resolver';

const PALETTE_SWATCHES: Record<
  BookSpinePalette,
  { bg0: string; bg1: string; foil: string; text: string; band: string }
> = {
  burgundy: { bg0: '#4a1c22', bg1: '#230d10', foil: '#e0c07d', text: '#f7f1e3', band: '#7a2c35' },
  forest: { bg0: '#1c382e', bg1: '#0e1e18', foil: '#dcc084', text: '#f3f1e6', band: '#2b5949' },
  navy: { bg0: '#1a2840', bg1: '#0d1523', foil: '#e0c387', text: '#f2f4f8', band: '#29426b' },
  ochre: { bg0: '#5e3d1c', bg1: '#301e0c', foil: '#f0d499', text: '#fbf5e8', band: '#875928' },
  plum: { bg0: '#351f3d', bg1: '#1a0f1f', foil: '#e3c1d4', text: '#f8eff8', band: '#573266' },
  slate: { bg0: '#272f38', bg1: '#14181d', foil: '#d2dae6', text: '#f2f5f9', band: '#414e5c' },
  parchment: { bg0: '#dcd1ba', bg1: '#bfb296', foil: '#5e431d', text: '#21190f', band: '#a89168' },
};

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Authentic Book Edition Cover with physical spine-hinge crease & subtle paper texture.
 */
export function NovelCover({
  workId,
  title,
  author,
  palette = 'burgundy',
  coverUrl,
  size = 'md',
}: {
  workId?: string | null;
  title: string;
  author?: string | null;
  palette?: BookSpinePalette;
  coverUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [failed, setFailed] = useState(false);
  const swatch = PALETTE_SWATCHES[palette];
  const resolvedCover = !failed ? (coverUrl ?? resolveNovelCover(workId, title)) : null;

  return (
    <div
      className={`nv-cover nv-cover--${size}`}
      style={{ background: `linear-gradient(155deg, ${swatch.bg0}, ${swatch.bg1})` }}
    >
      {resolvedCover ? (
        <>
          <img
            src={resolvedCover}
            alt={`《${title}》封面`}
            className="nv-cover-photo"
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
          />
          <span className="nv-cover-crease" aria-hidden="true" />
        </>
      ) : (
        <>
          <span className="nv-cover-crease" aria-hidden="true" />
          <div className="nv-cover-typo" style={{ color: swatch.text }}>
            <span className="nv-cover-kicker" style={{ color: swatch.foil }}>馆藏书目</span>
            <strong className="nv-cover-title">{title}</strong>
            {author ? <span className="nv-cover-author">{author}</span> : null}
          </div>
        </>
      )}
    </div>
  );
}

/** Tactile standing hardcover spine for the Nocturnal Bookshelf View. */
export function getSpineStyle(title: string, palette: BookSpinePalette) {
  const swatch = PALETTE_SWATCHES[palette];
  const seed = hashSeed(title);
  const heightPx = 216 + (seed % 38);
  const widthPx = 42 + (seed % 14);
  return { swatch, heightPx, widthPx };
}
