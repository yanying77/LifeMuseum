'use client';

import type { ObjectHallCode, SpecimenPalette } from '@lifemuseum/domain';
import { OBJECT_HALL_TITLES } from '@lifemuseum/domain';

const SPECIMEN_THEMES: Readonly<
  Record<SpecimenPalette, { bg1: string; bg2: string; accent: string; line: string; ink: string }>
> = {
  obsidian: { bg1: '#1a1d24', bg2: '#0b0d12', accent: '#e7c686', line: 'rgba(231, 198, 134, 0.34)', ink: '#f8f2e4' },
  amber: { bg1: '#2d2013', bg2: '#130d08', accent: '#f6cb78', line: 'rgba(246, 203, 120, 0.38)', ink: '#fff6e4' },
  emerald: { bg1: '#122823', bg2: '#081412', accent: '#6ce2b8', line: 'rgba(108, 226, 184, 0.34)', ink: '#ecfff7' },
  cobalt: { bg1: '#142138', bg2: '#09101d', accent: '#82baff', line: 'rgba(130, 186, 255, 0.35)', ink: '#edf5ff' },
  crimson: { bg1: '#2f151b', bg2: '#14080b', accent: '#f38fa0', line: 'rgba(243, 143, 160, 0.35)', ink: '#fff0f2' },
  porcelain: { bg1: '#262420', bg2: '#141310', accent: '#ece2cf', line: 'rgba(236, 226, 207, 0.32)', ink: '#fbf7ef' },
  titanium: { bg1: '#21262e', bg2: '#0f1217', accent: '#b7c8dd', line: 'rgba(183, 200, 221, 0.34)', ink: '#f1f5fa' },
  sandstone: { bg1: '#2d251d', bg2: '#15110d', accent: '#e2bd91', line: 'rgba(226, 189, 145, 0.34)', ink: '#fcf4ea' },
};

const HALL_CODE_NUM: Readonly<Record<ObjectHallCode, string>> = {
  fashion: '12 · ATELIER',
  collection: '13 · ARCHIVE',
  technology: '14 · LAB',
};

export function ObjectSpecimenCard({
  hallCode,
  title,
  category,
  brandOrMaker,
  year,
  palette,
  signaturePiece = false,
  compact = false,
}: {
  hallCode: ObjectHallCode;
  title: string;
  category: string;
  brandOrMaker?: string | null;
  year?: number | null;
  palette: SpecimenPalette;
  signaturePiece?: boolean;
  compact?: boolean;
}) {
  const theme = SPECIMEN_THEMES[palette] ?? SPECIMEN_THEMES.amber;

  return (
    <div
      className={`obj-specimen${compact ? ' obj-specimen--compact' : ''}`}
      style={{
        background: `linear-gradient(155deg, ${theme.bg1} 0%, ${theme.bg2} 100%)`,
        borderColor: theme.line,
      }}
    >
      <div className="obj-specimen-top">
        <span style={{ color: theme.accent }}>{HALL_CODE_NUM[hallCode]}</span>
        <span>{year ? String(year) : OBJECT_HALL_TITLES[hallCode]}</span>
      </div>

      <div className="obj-specimen-art" aria-hidden="true">
        {hallCode === 'fashion' ? (
          <svg viewBox="0 0 180 120" width="100%" height="100%" fill="none">
            <rect x="26" y="10" width="128" height="100" rx="6" stroke={theme.line} strokeDasharray="3 3" />
            <path d="M90 22 C86 22 83 25 83 29 C83 32 86 34 90 36 L60 54 L66 64 L76 58 L76 96 L104 96 L104 58 L114 64 L120 54 L90 36" stroke={theme.accent} strokeWidth="1.8" strokeLinejoin="round" />
            <circle cx="90" cy="28" r="3" fill={theme.accent} />
            <path d="M76 74 H104" stroke={theme.line} strokeWidth="1.2" />
          </svg>
        ) : hallCode === 'collection' ? (
          <svg viewBox="0 0 180 120" width="100%" height="100%" fill="none">
            <circle cx="90" cy="60" r="44" stroke={theme.line} strokeWidth="1.2" />
            <circle cx="90" cy="60" r="34" stroke={theme.accent} strokeWidth="1.5" strokeDasharray="4 4" />
            <polygon points="90,26 116,60 90,94 64,60" stroke={theme.accent} strokeWidth="1.8" fill="rgba(255,255,255,0.03)" />
            <circle cx="90" cy="60" r="7" fill={theme.accent} />
            <path d="M36 60 H52 M128 60 H144" stroke={theme.line} strokeWidth="1.2" />
          </svg>
        ) : (
          <svg viewBox="0 0 180 120" width="100%" height="100%" fill="none">
            <path d="M24 24 H156 M24 96 H156 M36 14 V106 M144 14 V106" stroke={theme.line} strokeWidth="0.8" opacity="0.55" />
            <rect x="54" y="30" width="72" height="60" rx="6" stroke={theme.accent} strokeWidth="1.8" />
            <rect x="66" y="42" width="48" height="36" rx="3" stroke={theme.line} strokeWidth="1.2" />
            <circle cx="90" cy="60" r="9" stroke={theme.accent} strokeWidth="1.6" />
            <path d="M90 30 V18 M90 90 V102 M54 60 H38 M126 60 H142" stroke={theme.accent} strokeWidth="1.4" />
            <circle cx="38" cy="60" r="2.5" fill={theme.accent} />
            <circle cx="142" cy="60" r="2.5" fill={theme.accent} />
          </svg>
        )}
      </div>

      <div className="obj-specimen-foot">
        <div className="obj-specimen-cat" style={{ color: theme.accent }}>
          {category}
          {signaturePiece ? ' · ★ 代表作' : ''}
        </div>
        <strong style={{ color: theme.ink }}>{title}</strong>
        {brandOrMaker ? <small>{brandOrMaker}</small> : null}
      </div>
    </div>
  );
}
