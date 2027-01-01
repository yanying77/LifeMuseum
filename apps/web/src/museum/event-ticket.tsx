'use client';

import {
  EVENT_CATEGORIES,
  EVENT_CATEGORY_LABELS,
  type EventCategory,
  type TicketFoilPalette,
} from '@lifemuseum/domain';

const FOIL_THEMES: Readonly<
  Record<TicketFoilPalette, { bg1: string; bg2: string; foil: string; edge: string; text: string }>
> = {
  gold: { bg1: '#231b12', bg2: '#110d08', foil: '#f3cf85', edge: 'rgba(243, 207, 133, 0.42)', text: '#fdf6e7' },
  crimson: { bg1: '#2a1319', bg2: '#13080b', foil: '#f59aa8', edge: 'rgba(245, 154, 168, 0.4)', text: '#fff0f2' },
  emerald: { bg1: '#102520', bg2: '#07120f', foil: '#6be4ba', edge: 'rgba(107, 228, 186, 0.4)', text: '#ebfff8' },
  cobalt: { bg1: '#121f35', bg2: '#080e1a', foil: '#84baff', edge: 'rgba(132, 186, 255, 0.42)', text: '#eef5ff' },
  violet: { bg1: '#211632', bg2: '#0e0918', foil: '#cca3ff', edge: 'rgba(204, 163, 255, 0.42)', text: '#f7f0ff' },
  ivory: { bg1: '#27241e', bg2: '#14120f', foil: '#eee4d2', edge: 'rgba(238, 228, 210, 0.36)', text: '#fcf8f0' },
};

function barcodeBars(seed: string): number[] {
  const bars: number[] = [];
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  for (let i = 0; i < 18; i++) {
    h = Math.imul(h ^ (i * 73), 1664525) + 1013904223;
    bars.push((Math.abs(h) % 3) + 1);
  }
  return bars;
}

export function EventTicketStub({
  title,
  category,
  dateLabel,
  venue,
  city,
  seatOrZone,
  ticketSerial,
  companion,
  foil,
  memorable = false,
  compact = false,
}: {
  title: string;
  category: EventCategory;
  dateLabel?: string | null;
  venue?: string | null;
  city?: string | null;
  seatOrZone?: string | null;
  ticketSerial?: string | null;
  companion?: string | null;
  foil: TicketFoilPalette;
  memorable?: boolean;
  compact?: boolean;
}) {
  const theme = FOIL_THEMES[foil] ?? FOIL_THEMES.gold;
  const badge = EVENT_CATEGORIES.find((c) => c.code === category)?.badge ?? 'LIVE';
  const serial = ticketSerial || 'LM-ADMIT-ONE';
  const bars = barcodeBars(serial + title);

  return (
    <div
      className={`ev-ticket${compact ? ' ev-ticket--compact' : ''}`}
      style={{
        background: `linear-gradient(135deg, ${theme.bg1} 0%, ${theme.bg2} 100%)`,
        borderColor: theme.edge,
      }}
    >
      <div className="ev-ticket-main">
        <div className="ev-ticket-top">
          <span className="ev-ticket-badge" style={{ color: theme.foil, borderColor: theme.edge }}>
            17 · {badge} · {EVENT_CATEGORY_LABELS[category]}
          </span>
          {memorable ? <span className="ev-ticket-star" style={{ color: theme.foil }}>★ 难忘现场</span> : null}
        </div>

        <strong className="ev-ticket-title" style={{ color: theme.text }}>{title}</strong>

        <div className="ev-ticket-meta">
          {dateLabel ? <span>{dateLabel}</span> : null}
          {city || venue ? <span>{[city, venue].filter(Boolean).join(' · ')}</span> : null}
          {seatOrZone ? <span>{seatOrZone}</span> : null}
          {companion ? <span>同行：{companion}</span> : null}
        </div>
      </div>

      <div className="ev-ticket-stub" style={{ borderColor: theme.edge }}>
        <span className="ev-ticket-admit" style={{ color: theme.foil }}>ADMIT ONE</span>
        <svg viewBox="0 0 60 26" width="60" height="26" className="ev-ticket-barcode" aria-hidden="true">
          {bars.reduce<{ x: number; els: React.ReactNode[] }>(
            (acc, w, idx) => {
              acc.els.push(
                <rect key={idx} x={acc.x} y={2} width={w} height={22} fill={theme.foil} opacity={idx % 2 === 0 ? 0.85 : 0.45} />,
              );
              acc.x += w + 1.4;
              return acc;
            },
            { x: 1, els: [] },
          ).els}
        </svg>
        <code className="ev-ticket-serial">{serial}</code>
      </div>
    </div>
  );
}
