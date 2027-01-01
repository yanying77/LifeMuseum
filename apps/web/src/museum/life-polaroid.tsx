'use client';

import {
  LIFE_ATMOSPHERE_LABELS,
  LIFE_FACET_LABELS,
  type LifeAtmosphere,
  type LifeFacet,
} from '@lifemuseum/domain';

const ATMOS_THEMES: Readonly<
  Record<LifeAtmosphere, { sky1: string; sky2: string; sun: string; frame: string }>
> = {
  sunlit_afternoon: { sky1: '#3a2d1b', sky2: '#1a150e', sun: '#ffd884', frame: '#efe8da' },
  rainy_lamp: { sky1: '#1b2633', sky2: '#0f141c', sun: '#f4c17a', frame: '#eae5dc' },
  morning_breeze: { sky1: '#19302c', sky2: '#0d1917', sun: '#8ae8c6', frame: '#eef0ea' },
  autumn_gold: { sky1: '#382116', sky2: '#1a100b', sun: '#f6a868', frame: '#f1e7d8' },
  quiet_midnight: { sky1: '#1d1a30', sky2: '#0c0b16', sun: '#c6afff', frame: '#e8e4ec' },
};

export function LifePolaroidCard({
  title,
  facet,
  atmosphere,
  spaceOrPlace,
  seasonOrTime,
  cherished = false,
  compact = false,
}: {
  title: string;
  facet: LifeFacet;
  atmosphere: LifeAtmosphere;
  spaceOrPlace?: string | null;
  seasonOrTime?: string | null;
  cherished?: boolean;
  compact?: boolean;
}) {
  const theme = ATMOS_THEMES[atmosphere] ?? ATMOS_THEMES.sunlit_afternoon;

  return (
    <div className={`lf-polaroid${compact ? ' lf-polaroid--compact' : ''}`}>
      <div
        className="lf-polaroid-window"
        style={{ background: `linear-gradient(165deg, ${theme.sky1} 0%, ${theme.sky2} 100%)` }}
        aria-hidden="true"
      >
        <div className="lf-polaroid-top">
          <span>20 · {LIFE_FACET_LABELS[facet]}</span>
          <span>{cherished ? '★ 珍藏日常' : LIFE_ATMOSPHERE_LABELS[atmosphere]}</span>
        </div>
        <svg viewBox="0 0 180 96" width="100%" height="84" fill="none">
          {/* Sunlit window frame & warm beam */}
          <rect x="46" y="12" width="88" height="72" rx="4" stroke="rgba(255,244,220,0.34)" strokeWidth="1.5" />
          <line x1="90" y1="12" x2="90" y2="84" stroke="rgba(255,244,220,0.24)" strokeWidth="1.2" />
          <line x1="46" y1="48" x2="134" y2="48" stroke="rgba(255,244,220,0.24)" strokeWidth="1.2" />
          <circle cx="112" cy="30" r="10" fill={theme.sun} opacity="0.82" />
          <path d="M54 84 L82 48 L128 84 Z" fill={theme.sun} opacity="0.12" />
        </svg>
      </div>

      <div className="lf-polaroid-caption">
        <strong>{title}</strong>
        <small>
          {[spaceOrPlace, seasonOrTime ?? LIFE_ATMOSPHERE_LABELS[atmosphere]].filter(Boolean).join(' · ')}
        </small>
      </div>
    </div>
  );
}
