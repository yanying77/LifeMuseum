'use client';

import type { SocialEntry } from '@lifemuseum/application';
import { SOCIAL_CIRCLES, SOCIAL_CIRCLE_LABELS, type SocialCircle } from '@lifemuseum/domain';

const CIRCLE_COLORS: Readonly<Record<SocialCircle, string>> = {
  family: '#f6cb82',
  close_friend: '#f59aa8',
  school_work: '#84baff',
  companion: '#6ee4ba',
  community: '#cca3ff',
};

export function SocialConstellationOrbit({
  entries,
  selectedId,
  onSelect,
}: {
  entries: readonly SocialEntry[];
  selectedId: string | null;
  onSelect: (entry: SocialEntry) => void;
}) {
  const cx = 210;
  const cy = 190;
  const radii = [58, 86, 114, 140, 166];

  const nodes = entries.slice(0, 28).map((entry, idx) => {
    const ringIdx = (SOCIAL_CIRCLES.find((c) => c.code === entry.metadata.circle)?.orbitRing ?? 2) - 1;
    const r = radii[Math.min(4, Math.max(0, ringIdx))]!;
    const sameRing = entries.filter((e) => e.metadata.circle === entry.metadata.circle);
    const posInRing = Math.max(0, sameRing.findIndex((e) => e.id === entry.id));
    const countInRing = Math.max(1, sameRing.length);
    const baseOffset = (ringIdx * 0.85) + (idx % 2) * 0.12;
    const angle = -Math.PI / 2 + baseOffset + (posInRing / countInRing) * Math.PI * 2;
    return {
      entry,
      angle,
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
      color: CIRCLE_COLORS[entry.metadata.circle],
    };
  });

  return (
    <div className="sc-orbit-box">
      <svg viewBox="0 0 420 380" className="sc-orbit-svg" role="img" aria-label="重要的人星轨羁绊图">
        <defs>
          <radialGradient id="sc-core-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(246, 203, 130, 0.38)" />
            <stop offset="100%" stopColor="rgba(246, 203, 130, 0)" />
          </radialGradient>
        </defs>
        <circle cx={cx} cy={cy} r="174" fill="url(#sc-core-glow)" />
        {radii.map((r, i) => (
          <circle
            key={r}
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke="rgba(242, 220, 182, 0.16)"
            strokeWidth={i === 0 ? 1.3 : 1}
            strokeDasharray={i % 2 === 1 ? '4 4' : undefined}
          />
        ))}

        {/* Connection lines for starred bonds */}
        {nodes.map((node) =>
          node.entry.metadata.starredBond || node.entry.id === selectedId ? (
            <line
              key={`line-${node.entry.id}`}
              x1={cx}
              y1={cy}
              x2={node.x}
              y2={node.y}
              stroke={node.color}
              strokeOpacity={node.entry.id === selectedId ? 0.65 : 0.28}
              strokeWidth={node.entry.id === selectedId ? 1.6 : 1}
            />
          ) : null,
        )}

        {/* Center "我" Core */}
        <circle cx={cx} cy={cy} r="18" fill="#1b1610" stroke="#f6cb82" strokeWidth="1.8" />
        <text x={cx} y={cy + 4} textAnchor="middle" fill="#fff6e3" fontSize="11" fontWeight="600">
          我
        </text>

        {/* Companion Star Nodes */}
        {nodes.map((node) => {
          const active = node.entry.id === selectedId;
          const sin = Math.sin(node.angle);
          const cos = Math.cos(node.angle);
          const isSide = Math.abs(sin) <= 0.38;
          const labelX = isSide
            ? node.x + (cos >= 0 ? (active ? 16 : 13) : -(active ? 16 : 13))
            : node.x;
          const labelY = isSide
            ? node.y + 4
            : sin < 0
              ? node.y - (active ? 17 : 14)
              : node.y + (active ? 24 : 20);
          const anchor = isSide ? (cos >= 0 ? 'start' : 'end') : 'middle';
          return (
            <g
              key={node.entry.id}
              className="sc-orbit-node"
              onClick={() => onSelect(node.entry)}
              style={{ cursor: 'pointer' }}
            >
              <circle
                cx={node.x}
                cy={node.y}
                r={active ? 13 : node.entry.metadata.starredBond ? 10 : 8}
                fill="#12161d"
                stroke={node.color}
                strokeWidth={active ? 2.4 : 1.6}
              />
              <circle cx={node.x} cy={node.y} r={active ? 4.5 : 3.2} fill={node.color} />
              <text
                x={labelX}
                y={labelY}
                textAnchor={anchor}
                fill="#f8f2e4"
                fontSize="10.5"
              >
                {node.entry.name.slice(0, 7)}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="sc-orbit-legend">
        {SOCIAL_CIRCLES.map((c) => (
          <span key={c.code} className="sc-legend-item">
            <i style={{ background: CIRCLE_COLORS[c.code] }} aria-hidden="true" />
            {SOCIAL_CIRCLE_LABELS[c.code]}
          </span>
        ))}
      </div>
    </div>
  );
}
