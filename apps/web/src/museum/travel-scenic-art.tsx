'use client';

import { useId, useState } from 'react';
import { resolveTravelCityCover } from './cover-resolver';

export type ScenicMotif =
  | 'palace'
  | 'skyline'
  | 'mountain_town'
  | 'bamboo_panda'
  | 'pagoda_lantern'
  | 'snow_peak'
  | 'tropical_bay'
  | 'fuji_sakura'
  | 'eiffel_river'
  | 'alps_train'
  | 'aurora_ice'
  | 'aegean_dome'
  | 'desert_pyramid'
  | 'canyon_balloon'
  | 'water_town'
  | 'harbor_sails';

const SCENIC_PALETTES: Record<ScenicMotif, readonly [string, string, string, string]> = {
  palace: ['#1c0a0d', '#7c1d24', '#f6c86e', '#ffe9b8'],
  skyline: ['#091224', '#1d4d82', '#5be0ff', '#ffd684'],
  mountain_town: ['#170d16', '#6e2336', '#ff9b54', '#ffe49c'],
  bamboo_panda: ['#081c16', '#1e5c45', '#82ebb8', '#f5f2e6'],
  pagoda_lantern: ['#1c0c09', '#8a2b19', '#ffb25c', '#ffe8af'],
  snow_peak: ['#081729', '#255a8a', '#b6e6ff', '#ffffff'],
  tropical_bay: ['#071e2b', '#137b8c', '#ff9e68', '#ffe39f'],
  fuji_sakura: ['#16122b', '#6d3b75', '#ffb4cf', '#fff4f8'],
  eiffel_river: ['#0d1126', '#333b78', '#f4c77b', '#ffeac2'],
  alps_train: ['#081c24', '#1f6470', '#96f0d2', '#f2fbff'],
  aurora_ice: ['#05131f', '#124e5e', '#4cf5b6', '#a8dcff'],
  aegean_dome: ['#071d38', '#1766b3', '#7cd4ff', '#ffffff'],
  desert_pyramid: ['#211106', '#9e521b', '#f6bd60', '#ffeaad'],
  canyon_balloon: ['#211019', '#8f3942', '#ffa963', '#ffe5a8'],
  water_town: ['#0c191c', '#2b585e', '#9de0d4', '#f6e4b8'],
  harbor_sails: ['#07192e', '#1a5a8a', '#78dcff', '#fff5de'],
};

/**
 * Rich atmospheric scenic landmark panorama for City & Hot-Spot cards.
 * Uses real uploaded travel photos when present; otherwise renders bespoke architectural & landscape scenery.
 */
export function TravelScenicBanner({
  motif,
  placeId,
  placeName,
  photoUrl,
  badge,
  subtitle,
  compact = false,
}: {
  motif: ScenicMotif;
  placeId?: string | null;
  placeName?: string | null;
  photoUrl?: string | null;
  badge?: string;
  subtitle?: string;
  compact?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const [builtinFailed, setBuiltinFailed] = useState(false);
  const [c0, c1, c2, c3] = SCENIC_PALETTES[motif] ?? SCENIC_PALETTES.skyline;
  const effectivePhoto = photoUrl ?? (!builtinFailed ? resolveTravelCityCover(placeId, placeName) : null);

  return (
    <div className={`tr-scenic-banner${compact ? ' tr-scenic-banner--compact' : ''}`} style={{ background: c0 }}>
      {effectivePhoto ? (
        <img
          src={effectivePhoto}
          alt={placeName ? `${placeName} 风景` : ''}
          className="tr-scenic-photo"
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => {
            if (!photoUrl) setBuiltinFailed(true);
          }}
        />
      ) : (
        <svg viewBox="0 0 360 156" className="tr-scenic-svg" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id={`sky-${uid}`} x1="0" y1="0" x2="0.15" y2="1">
              <stop offset="0%" stopColor={c0} />
              <stop offset="58%" stopColor={c1} />
              <stop offset="100%" stopColor={c0} />
            </linearGradient>
            <radialGradient id={`sun-${uid}`} cx="72%" cy="32%" r="48%">
              <stop offset="0%" stopColor={c3} stopOpacity="0.92" />
              <stop offset="38%" stopColor={c2} stopOpacity="0.46" />
              <stop offset="100%" stopColor={c1} stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect width="360" height="156" fill={`url(#sky-${uid})`} />
          <rect width="360" height="156" fill={`url(#sun-${uid})`} />

          {motif === 'palace' ? (
            <g>
              <circle cx="268" cy="44" r="22" fill={c3} opacity="0.86" />
              {/* Imperial Forbidden City double-eave golden roof & crimson walls */}
              <path d="M58 96 Q180 62 302 96 L284 104 L76 104 Z" fill={c2} opacity="0.9" />
              <path d="M88 76 Q180 48 272 76 L256 84 L104 84 Z" fill={c3} opacity="0.88" />
              <rect x="86" y="104" width="188" height="36" fill="#5e1218" stroke={c2} strokeWidth="1.2" />
              <path d="M164 140 L164 118 A16 16 0 0 1 196 118 L196 140 Z" fill={c0} stroke={c2} strokeWidth="1.1" />
              {[112, 136, 224, 248].map((x) => (
                <line key={x} x1={x} y1="105" x2={x} y2="139" stroke={c2} strokeWidth="1.3" opacity="0.65" />
              ))}
              <rect x="0" y="138" width="360" height="18" fill={c0} opacity="0.9" />
            </g>
          ) : motif === 'skyline' ? (
            <g>
              {/* Bund & Oriental Pearl futuristic riverfront skyline */}
              <circle cx="278" cy="40" r="18" fill={c3} opacity="0.78" />
              {[36, 62, 92, 124, 208, 236, 268, 302].map((x, i) => (
                <rect key={x} x={x} y={66 + ((i * 17) % 38)} width={18 + (i % 2) * 6} height="66" fill={c0} stroke={i % 2 === 0 ? c2 : c3} strokeWidth="1" opacity="0.86" />
              ))}
              {/* Pearl tower silhouette */}
              <line x1="172" y1="24" x2="172" y2="124" stroke={c2} strokeWidth="2.4" />
              <circle cx="172" cy="56" r="7" fill="#ff6b9d" stroke={c3} strokeWidth="1.2" />
              <circle cx="172" cy="88" r="10" fill="#ff6b9d" stroke={c3} strokeWidth="1.2" />
              <path d="M158 124 L172 96 L186 124" fill="none" stroke={c2} strokeWidth="2" />
              {/* River shimmer */}
              <rect x="0" y="124" width="360" height="32" fill="#050b17" opacity="0.92" />
              {[48, 118, 172, 242, 296].map((x, i) => (
                <line key={x} x1={x - 16} y1={134 + (i % 3) * 5} x2={x + 18} y2={134 + (i % 3) * 5} stroke={i % 2 === 0 ? c2 : c3} strokeWidth="1.4" opacity="0.58" />
              ))}
            </g>
          ) : motif === 'mountain_town' ? (
            <g>
              {/* Chongqing Hongyadong tiered glowing cliffside stilt houses & bridge */}
              <path d="M0 112 Q95 42 210 78 T360 58 L360 156 L0 156 Z" fill="#120912" opacity="0.82" />
              {[0, 1, 2].map((tier) => {
                const y = 62 + tier * 20;
                const w = 130 + tier * 36;
                const x = 104 - tier * 18;
                return (
                  <g key={tier}>
                    <path d={`M${x - 10} ${y} Q${x + w / 2} ${y - 10} ${x + w + 10} ${y}`} fill="none" stroke={c2} strokeWidth="2" />
                    <rect x={x} y={y} width={w} height="17" fill="#2a1118" stroke={c2} strokeWidth="1" />
                    {[0.15, 0.35, 0.55, 0.75, 0.88].map((p) => (
                      <rect key={p} x={x + w * p} y={y + 4} width="6" height="8" fill={c3} opacity="0.88" />
                    ))}
                  </g>
                );
              })}
              <rect x="0" y="126" width="360" height="30" fill="#0b060c" />
              <path d="M18 134 L342 134" stroke={c2} strokeWidth="1" strokeDasharray="8 6" opacity="0.55" />
            </g>
          ) : motif === 'bamboo_panda' ? (
            <g>
              {/* Emerald bamboo grove & serene tea pavilion */}
              {[34, 58, 86, 278, 306, 330].map((x, i) => (
                <g key={x} opacity={0.55 + (i % 2) * 0.3}>
                  <line x1={x} y1="12" x2={x + (i % 2 === 0 ? 5 : -4)} y2="148" stroke={c2} strokeWidth={3.5 - (i % 2)} />
                  <ellipse cx={x + 10} cy={44 + i * 11} rx="9" ry="3" fill={c2} transform={`rotate(-24 ${x + 10} ${44 + i * 11})`} />
                </g>
              ))}
              {/* Cute minimalist Panda emblem */}
              <circle cx="164" cy="84" r="9" fill="#101412" />
              <circle cx="196" cy="84" r="9" fill="#101412" />
              <circle cx="180" cy="102" r="24" fill="#f7f5ee" stroke={c2} strokeWidth="1.2" />
              <ellipse cx="171" cy="99" rx="5.5" ry="4.2" fill="#101412" transform="rotate(-18 171 99)" />
              <ellipse cx="189" cy="99" rx="5.5" ry="4.2" fill="#101412" transform="rotate(18 189 99)" />
              <circle cx="172" cy="98" r="1.5" fill="#ffffff" />
              <circle cx="188" cy="98" r="1.5" fill="#ffffff" />
              <ellipse cx="180" cy="107" rx="3.2" ry="2.2" fill="#101412" />
            </g>
          ) : motif === 'pagoda_lantern' ? (
            <g>
              {/* Tang Dynasty multi-tier pagoda & glowing lanterns */}
              <circle cx="256" cy="44" r="24" fill={c3} opacity="0.82" />
              {[0, 1, 2, 3, 4].map((lvl) => {
                const w = 40 + lvl * 18;
                const y = 38 + lvl * 19;
                return (
                  <g key={lvl}>
                    <path d={`M${180 - w / 2 - 8} ${y + 6} Q180 ${y - 3} ${180 + w / 2 + 8} ${y + 6}`} fill="none" stroke={c2} strokeWidth="2" />
                    <rect x={180 - w / 2} y={y + 6} width={w} height="13" fill="#3b140d" stroke={c2} strokeWidth="1" />
                  </g>
                );
              })}
              {[[68, 52], [96, 68], [286, 64], [314, 48]].map(([lx, ly], i) => (
                <g key={i}>
                  <ellipse cx={lx} cy={ly} rx="7" ry="9" fill="#ff5a36" stroke={c3} strokeWidth="1" />
                  <line x1={lx} y1={ly! + 9} x2={lx} y2={ly! + 16} stroke={c3} strokeWidth="1.2" />
                </g>
              ))}
            </g>
          ) : motif === 'snow_peak' ? (
            <g>
              {/* Sacred snow mountains & golden summit */}
              <polygon points="16,138 118,46 206,138" fill="#1d456b" />
              <polygon points="118,46 150,82 118,74 92,86" fill="#ffffff" opacity="0.95" />
              <polygon points="124,138 228,32 338,138" fill="#153554" />
              <polygon points="228,32 268,78 232,68 198,82" fill={c3} opacity="0.96" />
              <rect x="0" y="132" width="360" height="24" fill="#071526" />
              <line x1="60" y1="142" x2="300" y2="142" stroke={c2} strokeWidth="1.2" opacity="0.5" />
            </g>
          ) : motif === 'tropical_bay' ? (
            <g>
              {/* Golden sunset ocean & palm silhouettes */}
              <circle cx="242" cy="68" r="30" fill={c3} opacity="0.9" />
              <rect x="0" y="98" width="360" height="58" fill="#073142" />
              {[106, 115, 125, 136].map((y, i) => (
                <line key={y} x1={212 + i * 5} y1={y} x2={272 - i * 5} y2={y} stroke={c3} strokeWidth="2" opacity={0.8 - i * 0.15} />
              ))}
              <path d="M56 146 Q68 92 92 52" fill="none" stroke="#05131c" strokeWidth="6" strokeLinecap="round" />
              {[-36, -14, 12, 34, 54].map((deg) => (
                <path key={deg} d={`M92 52 Q${92 + deg} ${36 + Math.abs(deg) * 0.3} ${92 + deg * 1.4} ${58 + Math.abs(deg) * 0.4}`} fill="none" stroke="#05131c" strokeWidth="3.2" strokeLinecap="round" />
              ))}
            </g>
          ) : motif === 'fuji_sakura' ? (
            <g>
              {/* Mt. Fuji snow cap + crimson Torii gate & sakura petals */}
              <circle cx="258" cy="48" r="24" fill="#ffd8e6" opacity="0.82" />
              <path d="M48 134 Q146 112 184 52 Q222 112 320 134 Z" fill="#2c244a" />
              <path d="M156 84 Q184 52 212 84 L198 80 L184 88 L170 79 Z" fill="#ffffff" opacity="0.95" />
              {/* Crimson Torii */}
              <path d="M70 86 Q100 80 130 86" fill="none" stroke="#ff4d5e" strokeWidth="4.5" strokeLinecap="round" />
              <line x1="76" y1="96" x2="124" y2="96" stroke="#ff4d5e" strokeWidth="3" />
              <line x1="84" y1="86" x2="84" y2="136" stroke="#ff4d5e" strokeWidth="3.5" />
              <line x1="116" y1="86" x2="116" y2="136" stroke="#ff4d5e" strokeWidth="3.5" />
              <rect x="0" y="132" width="360" height="24" fill="#100c20" />
            </g>
          ) : motif === 'eiffel_river' ? (
            <g>
              {/* Eiffel Tower silhouette & Seine stars */}
              <circle cx="268" cy="42" r="18" fill={c3} opacity="0.84" />
              <path d="M180 20 L165 98 L146 134 M180 20 L195 98 L214 134" fill="none" stroke={c2} strokeWidth="2.4" />
              <line x1="168" y1="74" x2="192" y2="74" stroke={c2} strokeWidth="2.4" />
              <line x1="158" y1="102" x2="202" y2="102" stroke={c2} strokeWidth="2.8" />
              <path d="M156 134 A24 22 0 0 1 204 134" fill="none" stroke={c2} strokeWidth="2.2" />
              {[[64, 38], [108, 56], [234, 66], [308, 52]].map(([sx, sy], i) => (
                <circle key={i} cx={sx} cy={sy} r="1.8" fill={c3} />
              ))}
              <rect x="0" y="132" width="360" height="24" fill="#080a19" />
            </g>
          ) : motif === 'aurora_ice' ? (
            <g>
              {/* Dancing Arctic Aurora ribbons over Kirkjufell mountain */}
              <path d="M-10 76 Q88 18 182 58 T370 28" fill="none" stroke="#4cf5b6" strokeWidth="18" opacity="0.34" />
              <path d="M-10 92 Q104 34 206 72 T370 46" fill="none" stroke="#78c8ff" strokeWidth="10" opacity="0.32" />
              <polygon points="84,136 184,56 276,136" fill="#0d2638" stroke="#7ce8ff" strokeWidth="1" />
              <rect x="0" y="132" width="360" height="24" fill="#04101a" />
            </g>
          ) : motif === 'aegean_dome' ? (
            <g>
              {/* Santorini whitewashed cliff houses & cobalt blue domes */}
              <rect x="74" y="88" width="68" height="44" rx="2" fill="#f5f9ff" />
              <path d="M84 88 A24 22 0 0 1 132 88 Z" fill="#1877d4" />
              <rect x="154" y="76" width="76" height="56" rx="2" fill="#ffffff" />
              <path d="M166 76 A26 24 0 0 1 218 76 Z" fill="#1368bf" />
              <rect x="0" y="128" width="360" height="28" fill="#07284f" />
            </g>
          ) : motif === 'desert_pyramid' ? (
            <g>
              {/* Giza Pyramids under golden desert sun */}
              <circle cx="264" cy="46" r="24" fill={c3} opacity="0.88" />
              <polygon points="62,134 148,54 234,134" fill="#c7782c" />
              <polygon points="148,54 234,134 176,134" fill="#824614" />
              <polygon points="184,134 248,74 312,134" fill="#b56822" />
              <rect x="0" y="130" width="360" height="26" fill="#1a0d05" />
            </g>
          ) : motif === 'canyon_balloon' ? (
            <g>
              {/* Hot air balloons rising over sunrise valleys */}
              {[[124, 56, 18], [208, 42, 22], [272, 70, 14]].map(([bx, by, br], i) => (
                <g key={i}>
                  <circle cx={bx} cy={by} r={br} fill={i === 1 ? c2 : c3} opacity="0.9" />
                  <rect x={bx! - 4} y={by! + br! + 3} width="8" height="6" fill={c0} stroke={c2} strokeWidth="1" />
                </g>
              ))}
              <path d="M0 132 Q90 92 184 118 T360 98 L360 156 L0 156 Z" fill="#210e16" />
            </g>
          ) : motif === 'water_town' ? (
            <g>
              {/* Jiangnan arched stone bridge & whitewashed gables */}
              <rect x="44" y="72" width="76" height="44" fill="#e8eceb" opacity="0.86" />
              <path d="M36 72 L82 48 L128 72 Z" fill="#1d2c30" />
              <path d="M108 124 Q192 78 276 124" fill="none" stroke={c3} strokeWidth="5" />
              <path d="M136 126 A44 26 0 0 1 248 126" fill="#071316" stroke={c2} strokeWidth="1.4" />
              <rect x="0" y="124" width="360" height="32" fill="#071316" />
            </g>
          ) : motif === 'harbor_sails' ? (
            <g>
              {/* Opera house white shells over sapphire harbor */}
              <path d="M96 124 Q112 68 152 84 L144 124 Z" fill="#f7f8fa" />
              <path d="M136 124 Q158 56 206 76 L194 124 Z" fill="#ffffff" />
              <path d="M184 124 Q206 74 244 92 L236 124 Z" fill="#e9eef5" />
              <rect x="0" y="124" width="360" height="32" fill="#05172b" />
            </g>
          ) : (
            <g>
              {/* Alpine mountains & panoramic viaduct */}
              <polygon points="20,132 114,48 202,132" fill="#174c57" />
              <polygon points="146,132 246,38 342,132" fill="#103942" />
              <polygon points="246,38 276,74 246,66 218,76" fill="#ffffff" opacity="0.92" />
              <line x1="24" y1="118" x2="336" y2="118" stroke={c2} strokeWidth="2.2" />
              <rect x="0" y="128" width="360" height="28" fill="#06151c" />
            </g>
          )}
        </svg>
      )}
      <div className="tr-scenic-shade" aria-hidden="true" />
      {badge || subtitle ? (
        <div className="tr-scenic-badges">
          {badge ? <span className="tr-scenic-badge">{badge}</span> : null}
          {subtitle ? <span className="tr-scenic-sub">{subtitle}</span> : null}
        </div>
      ) : null}
    </div>
  );
}
