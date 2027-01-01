'use client';

import { useEffect, useId, useState } from 'react';
import type { WorkType } from '@lifemuseum/domain';
import {
  findCinemaLibraryEntry,
  syntheticPosterProfile,
  type CinemaLibraryEntry,
  type PosterMotif,
} from './cinema-library';
import { resolveCinemaCover } from './cover-resolver';
import { getWebStore } from './store-singleton';
import { readMediaBlob } from '../storage/web-media-files';

const TYPE_BADGES: Record<WorkType, string> = {
  movie: '电影',
  series: '剧集',
  anime: '动漫',
  variety: '综艺',
  documentary: '纪录片',
  short_drama: '短剧',
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * 36-variant Criterion / Mondo-inspired architectural SVG poster illustration engine
 * (12 thematic motifs × 3 bespoke compositions + title-seeded geometry — 100% offline, crisp at any DPI).
 */
function MotifArtwork({
  motif,
  palette,
  seed,
  uid,
}: {
  motif: PosterMotif;
  palette: readonly [string, string, string];
  seed: number;
  uid: string;
}) {
  const [c0, c1, c2] = palette;
  const variant = seed % 3;
  const shift = (seed % 32) - 16;

  switch (motif) {
    case 'cosmos':
      if (variant === 0) {
        // Saturn / Gargantua black-hole accretion disc
        return (
          <g>
            <circle cx={150 + shift} cy="158" r="92" fill={`url(#glow-${uid})`} opacity="0.9" />
            <ellipse cx={150 + shift} cy="162" rx="116" ry="26" fill="none" stroke={c2} strokeWidth="2.2" opacity="0.78" transform={`rotate(-18 ${150 + shift} 162)`} />
            <ellipse cx={150 + shift} cy="162" rx="86" ry="18" fill="none" stroke="#ffffff" strokeWidth="1" opacity="0.42" transform={`rotate(-18 ${150 + shift} 162)`} />
            <circle cx={150 + shift} cy="162" r="38" fill={c0} stroke={c2} strokeWidth="1.6" />
            {[[42, 62, 1.8], [248, 74, 2.2], [78, 112, 1.2], [228, 128, 1.5], [56, 232, 1.4], [254, 214, 1.8]].map(([x, y, r], i) => (
              <circle key={i} cx={x} cy={y} r={r} fill={c2} opacity={0.48 + (i % 3) * 0.2} />
            ))}
          </g>
        );
      }
      if (variant === 1) {
        // Orbital astrolabe & twin eclipsing moons
        return (
          <g>
            <circle cx="150" cy="154" r="96" fill={`url(#glow-${uid})`} opacity="0.72" />
            <circle cx="150" cy="154" r="82" fill="none" stroke={c2} strokeWidth="1" strokeDasharray="4 5" opacity="0.65" />
            <circle cx="150" cy="154" r="56" fill="none" stroke={c2} strokeWidth="1.6" opacity="0.82" />
            <line x1="150" y1="54" x2="150" y2="254" stroke={c2} strokeWidth="0.9" opacity="0.4" />
            <line x1="50" y1="154" x2="250" y2="154" stroke={c2} strokeWidth="0.9" opacity="0.4" />
            <circle cx={126 + shift * 0.4} cy="142" r="24" fill={c2} opacity="0.85" />
            <circle cx={136 + shift * 0.4} cy="138" r="22" fill={c0} />
            <circle cx={192} cy="196" r="10" fill={c2} opacity="0.6" />
          </g>
        );
      }
      // Wormhole hyper-tunnel rings
      return (
        <g>
          <rect x="0" y="0" width="300" height="280" fill={`url(#glow-${uid})`} opacity="0.55" />
          {[104, 82, 62, 44, 28, 14].map((r, i) => (
            <circle key={r} cx={150 + shift * (i * 0.14)} cy={152 - i * 4} r={r} fill="none" stroke={i % 2 === 0 ? c2 : '#ffffff'} strokeWidth={1.6 - i * 0.14} opacity={0.28 + i * 0.12} />
          ))}
          <circle cx={150 + shift * 0.8} cy="128" r="8" fill="#fffaf0" opacity="0.95" />
        </g>
      );

    case 'sakura':
      if (variant === 0) {
        return (
          <g>
            <circle cx={150 + shift} cy="146" r="78" fill={`url(#glow-${uid})`} opacity="0.92" />
            <circle cx={150 + shift} cy="146" r="52" fill={c2} opacity="0.24" />
            <path d="M-10 250 Q80 198 160 226 T310 212 L310 450 L-10 450 Z" fill={c0} opacity="0.8" />
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <ellipse key={i} cx={44 + ((seed + i * 41) % 210)} cy={62 + ((seed + i * 35) % 180)} rx="8" ry="3.5" fill={c2} opacity={0.48 + (i % 3) * 0.18} transform={`rotate(${i * 34} ${44 + ((seed + i * 41) % 210)} ${62 + ((seed + i * 35) % 180)})`} />
            ))}
          </g>
        );
      }
      if (variant === 1) {
        // Moonlit Japanese lattice window & blossom branch
        return (
          <g>
            <circle cx="150" cy="148" r="86" fill={`url(#glow-${uid})`} opacity="0.82" />
            <circle cx="150" cy="148" r="68" fill={c1} opacity="0.55" stroke={c2} strokeWidth="2" />
            <line x1="150" y1="80" x2="150" y2="216" stroke={c0} strokeWidth="2.4" opacity="0.7" />
            <line x1="82" y1="148" x2="218" y2="148" stroke={c0} strokeWidth="2.4" opacity="0.7" />
            <path d="M30 220 Q120 165 256 110" fill="none" stroke={c0} strokeWidth="4" strokeLinecap="round" />
            {[[118, 174], [156, 152], [196, 134], [228, 120], [174, 166]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={5 + (i % 2) * 3} fill={c2} opacity="0.9" />
            ))}
          </g>
        );
      }
      // Twin paper fan petals
      return (
        <g>
          <path d="M150 224 L56 108 A128 128 0 0 1 244 108 Z" fill={`url(#glow-${uid})`} opacity="0.88" stroke={c2} strokeWidth="1.4" />
          {[-42, -21, 0, 21, 42].map((deg) => (
            <line key={deg} x1="150" y1="224" x2={150 + Math.sin((deg * Math.PI) / 180) * 145} y2={224 - Math.cos((deg * Math.PI) / 180) * 145} stroke={c2} strokeWidth="0.9" opacity="0.42" />
          ))}
          <circle cx="150" cy="224" r="24" fill={c0} stroke={c2} strokeWidth="1.5" />
        </g>
      );

    case 'neon':
      if (variant === 0) {
        return (
          <g>
            <rect x="0" y="0" width="300" height="270" fill={`url(#glow-${uid})`} opacity="0.58" />
            {[38, 82, 130, 182, 232].map((x, idx) => (
              <rect key={x} x={x} y={108 + ((seed + idx * 19) % 68)} width={26 + (idx % 2) * 14} height={180} fill={c0} stroke={idx % 2 === 0 ? c2 : c1} strokeWidth="1.3" opacity="0.88" />
            ))}
            <line x1="18" y1="212" x2="282" y2="122" stroke={c2} strokeWidth="2.4" opacity="0.8" />
            <line x1="18" y1="228" x2="282" y2="138" stroke={c1} strokeWidth="1.4" opacity="0.65" />
          </g>
        );
      }
      if (variant === 1) {
        // Cyberpunk prism triangle & neon rain streaks
        return (
          <g>
            <polygon points="150,62 244,228 56,228" fill={`url(#glow-${uid})`} opacity="0.65" stroke={c2} strokeWidth="2" />
            <polygon points="150,96 212,208 88,208" fill="none" stroke="#ffffff" strokeWidth="1" opacity="0.48" />
            {[46, 86, 122, 178, 214, 254].map((x, i) => (
              <line key={x} x1={x} y1={52 + i * 12} x2={x} y2={140 + i * 18} stroke={c2} strokeWidth="1.2" opacity={0.28 + (i % 3) * 0.16} />
            ))}
          </g>
        );
      }
      // Perspective synthwave corridor grid
      return (
        <g>
          <circle cx="150" cy="142" r="56" fill={`url(#glow-${uid})`} opacity="0.92" />
          {[0, 1, 2, 3, 4].map((i) => (
            <line key={i} x1="0" y1={174 + i * 18} x2="300" y2={174 + i * 18} stroke={c2} strokeWidth="1" opacity={0.22 + i * 0.14} />
          ))}
          {[-120, -60, 0, 60, 120].map((dx) => (
            <line key={dx} x1={150 + dx * 0.25} y1="168" x2={150 + dx * 1.4} y2="270" stroke={c2} strokeWidth="1" opacity="0.4" />
          ))}
        </g>
      );

    case 'ocean':
      if (variant === 0) {
        return (
          <g>
            <circle cx={150 + shift} cy="128" r="56" fill={c2} opacity="0.24" />
            <circle cx={150 + shift} cy="128" r="32" fill={c2} opacity="0.72" />
            <path d="M0 198 Q75 174 150 198 T300 198 L300 450 L0 450 Z" fill={c1} opacity="0.58" />
            <path d="M0 226 Q75 204 150 226 T300 226 L300 450 L0 450 Z" fill={c0} opacity="0.86" />
            <line x1="88" y1="196" x2="212" y2="196" stroke={c2} strokeWidth="1.8" opacity="0.6" />
          </g>
        );
      }
      if (variant === 1) {
        // Lighthouse beam sweeping across deep waves
        return (
          <g>
            <polygon points="148,96 296,52 296,154" fill={`url(#glow-${uid})`} opacity="0.68" />
            <polygon points="148,96 4,62 4,142" fill={`url(#glow-${uid})`} opacity="0.34" />
            <rect x="138" y="96" width="20" height="148" fill={c0} stroke={c2} strokeWidth="1.4" />
            <circle cx="148" cy="94" r="10" fill={c2} opacity="0.95" />
            <path d="M0 226 Q90 202 180 224 T300 218 L300 450 L0 450 Z" fill={c1} opacity="0.62" />
          </g>
        );
      }
      // Deep-sea bioluminescent sonar rings
      return (
        <g>
          {[98, 70, 44, 20].map((r, i) => (
            <circle key={r} cx={150 + shift * 0.4} cy="158" r={r} fill="none" stroke={c2} strokeWidth={1.8 - i * 0.2} opacity={0.2 + i * 0.2} />
          ))}
          <circle cx={150 + shift * 0.4} cy="158" r="10" fill={c2} opacity="0.9" />
          <path d="M0 236 Q150 200 300 236 L300 450 L0 450 Z" fill={c0} opacity="0.88" />
        </g>
      );

    case 'mist':
      if (variant === 0) {
        return (
          <g>
            <circle cx={158 + shift} cy="112" r="46" fill={c2} opacity="0.28" />
            <path d="M-10 228 L72 142 L138 196 L216 126 L310 224 L310 450 L-10 450 Z" fill={c1} opacity="0.62" />
            <path d="M-10 264 L96 178 L178 228 L256 168 L310 248 L310 450 L-10 450 Z" fill={c0} opacity="0.86" />
            <ellipse cx="150" cy="212" rx="140" ry="18" fill={c2} opacity="0.18" />
          </g>
        );
      }
      if (variant === 1) {
        // Ink-wash bamboo vertical stems in fog
        return (
          <g>
            <circle cx="150" cy="134" r="84" fill={`url(#glow-${uid})`} opacity="0.72" />
            {[78, 124, 186, 224].map((x, i) => (
              <g key={x} opacity={0.48 + (i % 2) * 0.3}>
                <line x1={x} y1="48" x2={x + (i % 2 === 0 ? 8 : -6)} y2="262" stroke={c0} strokeWidth={5 - i * 0.6} />
                <line x1={x - 4} y1={110 + i * 16} x2={x + 8} y2={110 + i * 16} stroke={c2} strokeWidth="1.4" />
              </g>
            ))}
            <ellipse cx="150" cy="232" rx="150" ry="26" fill={c0} opacity="0.82" />
          </g>
        );
      }
      // Pagoda moon reflection
      return (
        <g>
          <circle cx="150" cy="130" r="56" fill={c2} opacity="0.32" />
          <path d="M92 174 Q150 150 208 174 L190 184 L110 184 Z" fill={c0} stroke={c2} strokeWidth="1.1" />
          <path d="M74 206 Q150 178 226 206 L206 218 L94 218 Z" fill={c0} stroke={c2} strokeWidth="1.1" />
          <rect x="0" y="218" width="300" height="232" fill={c0} opacity="0.88" />
        </g>
      );

    case 'desert':
      if (variant === 0) {
        return (
          <g>
            <circle cx={150 + shift} cy="134" r="64" fill={c2} opacity="0.76" />
            <path d="M-10 226 Q90 176 190 218 T310 202 L310 450 L-10 450 Z" fill={c1} opacity="0.75" />
            <path d="M-10 262 Q120 218 225 256 T310 244 L310 450 L-10 450 Z" fill={c0} opacity="0.92" />
          </g>
        );
      }
      if (variant === 1) {
        // Twin desert suns + monolithic dune ridge
        return (
          <g>
            <circle cx="116" cy="118" r="42" fill={c2} opacity="0.82" />
            <circle cx="188" cy="148" r="24" fill={c2} opacity="0.46" stroke={c2} strokeWidth="1.4" />
            <polygon points="-10,256 146,162 310,248 310,450 -10,450" fill={c1} opacity="0.78" />
            <polygon points="146,162 310,248 310,450 146,450" fill={c0} opacity="0.84" />
          </g>
        );
      }
      // Canyon mesa silhouette & golden dust bands
      return (
        <g>
          <rect x="0" y="0" width="300" height="260" fill={`url(#glow-${uid})`} opacity="0.72" />
          <path d="M0 240 L44 240 L62 162 L116 162 L134 222 L182 222 L198 148 L254 148 L272 238 L300 238 L300 450 L0 450 Z" fill={c0} opacity="0.92" />
          <line x1="24" y1="118" x2="276" y2="118" stroke={c2} strokeWidth="1" opacity="0.45" />
        </g>
      );

    case 'snow':
      if (variant === 0) {
        return (
          <g>
            <circle cx={150 + shift} cy="126" r="78" fill={`url(#glow-${uid})`} opacity="0.78" />
            <polygon points="0,256 96,132 178,224 238,148 300,256" fill={c1} opacity="0.68" />
            <polygon points="96,132 126,170 76,174" fill={c2} opacity="0.58" />
            <polygon points="238,148 260,180 218,182" fill={c2} opacity="0.52" />
            <rect x="0" y="246" width="300" height="204" fill={c0} opacity="0.86" />
          </g>
        );
      }
      if (variant === 1) {
        // Crystalline snowflake mandala
        return (
          <g>
            <circle cx="150" cy="148" r="88" fill={`url(#glow-${uid})`} opacity="0.7" />
            {[0, 30, 60, 90, 120, 150].map((deg) => (
              <line key={deg} x1={150 - Math.cos((deg * Math.PI) / 180) * 76} y1={148 - Math.sin((deg * Math.PI) / 180) * 76} x2={150 + Math.cos((deg * Math.PI) / 180) * 76} y2={148 + Math.sin((deg * Math.PI) / 180) * 76} stroke={c2} strokeWidth="1.4" opacity="0.65" />
            ))}
            <polygon points="150,96 195,122 195,174 150,200 105,174 105,122" fill="none" stroke={c2} strokeWidth="1.6" opacity="0.82" />
          </g>
        );
      }
      // Polar aurora ribbons over glacier
      return (
        <g>
          <path d="M-10 156 Q80 86 168 136 T310 92" fill="none" stroke={c2} strokeWidth="18" opacity="0.34" />
          <path d="M-10 156 Q80 86 168 136 T310 92" fill="none" stroke="#ffffff" strokeWidth="2" opacity="0.65" />
          <polygon points="0,256 122,184 218,224 300,196 300,450 0,450" fill={c0} opacity="0.88" />
        </g>
      );

    case 'noir':
      if (variant === 0) {
        return (
          <g>
            <polygon points="36,0 182,0 264,340 18,340" fill={`url(#glow-${uid})`} opacity="0.52" />
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <rect key={i} x="0" y={28 + i * 28} width="300" height="10" fill={c0} opacity="0.54" />
            ))}
            <circle cx={150 + shift} cy="156" r="56" fill="none" stroke={c2} strokeWidth="1.6" opacity="0.68" />
          </g>
        );
      }
      if (variant === 1) {
        // Spiral Hitchcockian vortex & keyhole doorway
        return (
          <g>
            <rect x="96" y="64" width="108" height="186" fill={`url(#glow-${uid})`} opacity="0.65" stroke={c2} strokeWidth="1.5" />
            <circle cx="150" cy="134" r="24" fill={c0} stroke={c2} strokeWidth="1.5" />
            <polygon points="150,152 174,242 126,242" fill={c0} />
          </g>
        );
      }
      // Diagonal chiaroscuro spotlight cross
      return (
        <g>
          <polygon points="0,42 132,42 260,260 128,260" fill={`url(#glow-${uid})`} opacity="0.58" />
          <polygon points="300,42 168,42 40,260 172,260" fill={`url(#glow-${uid})`} opacity="0.34" />
          <circle cx="150" cy="152" r="44" fill="none" stroke={c2} strokeWidth="2" opacity="0.72" />
        </g>
      );

    case 'emerald':
      if (variant === 0) {
        return (
          <g>
            <circle cx={150 + shift} cy="142" r="88" fill={`url(#glow-${uid})`} opacity="0.78" />
            <path d="M150 264 Q102 184 150 86 Q198 184 150 264 Z" fill={c2} opacity="0.26" />
            <path d="M150 264 Q124 196 150 118 Q176 196 150 264 Z" fill="none" stroke={c2} strokeWidth="1.6" opacity="0.72" />
            <path d="M-10 250 Q150 212 310 254 L310 450 L-10 450 Z" fill={c0} opacity="0.82" />
          </g>
        );
      }
      if (variant === 1) {
        // Botanical greenhouse arches
        return (
          <g>
            <circle cx="150" cy="148" r="92" fill={`url(#glow-${uid})`} opacity="0.64" />
            {[46, 82, 118].map((rx) => (
              <path key={rx} d={`M${150 - rx} 254 L${150 - rx} 152 A${rx} ${rx} 0 0 1 ${150 + rx} 152 L${150 + rx} 254`} fill="none" stroke={c2} strokeWidth="1.3" opacity="0.58" />
            ))}
            <circle cx="150" cy="152" r="18" fill={c2} opacity="0.75" />
          </g>
        );
      }
      // Forest canopy layered hills & fireflies
      return (
        <g>
          <path d="M-10 214 Q92 146 198 206 T310 184 L310 450 L-10 450 Z" fill={c1} opacity="0.65" />
          <path d="M-10 250 Q114 192 224 242 T310 226 L310 450 L-10 450 Z" fill={c0} opacity="0.9" />
          {[[66, 98], [134, 78], [218, 104], [182, 152], [96, 148]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={3.4 + (i % 2) * 2} fill={c2} opacity="0.85" />
          ))}
        </g>
      );

    case 'crimson':
      if (variant === 0) {
        return (
          <g>
            <rect x="0" y="0" width="300" height="280" fill={`url(#glow-${uid})`} opacity="0.72" />
            <path d="M0 0 Q58 96 36 270 L0 270 Z" fill={c0} opacity="0.82" />
            <path d="M300 0 Q242 96 264 270 L300 270 Z" fill={c0} opacity="0.82" />
            <path d="M62 252 L62 128 A88 88 0 0 1 238 128 L238 252" fill="none" stroke={c2} strokeWidth="2" opacity="0.76" />
            <line x1="150" y1="42" x2="150" y2="112" stroke={c2} strokeWidth="1.2" opacity="0.65" />
            <ellipse cx={150 + Math.round(shift * 0.35)} cy="134" rx="22" ry="30" fill={c2} opacity="0.32" stroke={c2} strokeWidth="1.4" />
            <circle cx={150 + Math.round(shift * 0.35)} cy="134" r="10" fill={c2} opacity="0.88" />
            <rect x="0" y="246" width="300" height="204" fill={c0} opacity="0.88" />
          </g>
        );
      }
      if (variant === 1) {
        // Dramatic diagonal silk ribbon & crimson sun seal
        return (
          <g>
            <circle cx="150" cy="146" r="76" fill={`url(#glow-${uid})`} opacity="0.85" />
            <path d="M-10 218 Q126 112 310 132 L310 174 Q138 158 -10 256 Z" fill={c2} opacity="0.28" />
            <rect x="108" y="96" width="84" height="104" fill="none" stroke={c2} strokeWidth="2" opacity="0.82" />
            <circle cx="150" cy="148" r="26" fill={c1} stroke={c2} strokeWidth="1.5" />
          </g>
        );
      }
      // Twin opera mask / spotlight arcs
      return (
        <g>
          <circle cx="122" cy="152" r="62" fill={c1} opacity="0.65" stroke={c2} strokeWidth="1.6" />
          <circle cx="178" cy="152" r="62" fill="none" stroke={c2} strokeWidth="1.6" opacity="0.78" />
          <circle cx="150" cy="152" r="14" fill={c2} opacity="0.9" />
          <rect x="0" y="240" width="300" height="210" fill={c0} opacity="0.88" />
        </g>
      );

    case 'gold':
      if (variant === 0) {
        return (
          <g>
            <circle cx="150" cy="184" r="96" fill={`url(#glow-${uid})`} opacity="0.9" />
            {[-64, -44, -24, -8, 8, 24, 44, 64].map((deg) => (
              <line key={deg} x1="150" y1="196" x2={150 + Math.sin((deg * Math.PI) / 180) * 185} y2={196 - Math.cos((deg * Math.PI) / 180) * 185} stroke={c2} strokeWidth="1.3" opacity="0.34" />
            ))}
            <polygon points="150,78 214,178 150,240 86,178" fill="none" stroke={c2} strokeWidth="1.8" opacity="0.78" />
            <polygon points="150,104 192,178 150,218 108,178" fill={c2} opacity="0.18" />
            <rect x="52" y="218" width="196" height="10" fill={c1} opacity="0.72" />
            <rect x="0" y="246" width="300" height="204" fill={c0} opacity="0.92" />
          </g>
        );
      }
      if (variant === 1) {
        // Golden vinyl / cinema reel geometry
        return (
          <g>
            <circle cx="150" cy="150" r="84" fill={c0} stroke={c2} strokeWidth="2" />
            {[68, 52, 36].map((r) => (
              <circle key={r} cx="150" cy="150" r={r} fill="none" stroke={c2} strokeWidth="1" opacity="0.42" />
            ))}
            <circle cx="150" cy="150" r="18" fill={c2} opacity="0.86" />
            <circle cx="150" cy="150" r="6" fill={c0} />
          </g>
        );
      }
      // Monumental classical colonnade
      return (
        <g>
          <circle cx="150" cy="132" r="76" fill={`url(#glow-${uid})`} opacity="0.84" />
          {[56, 102, 198, 244].map((x) => (
            <rect key={x} x={x - 9} y="92" width="18" height="156" fill={c0} stroke={c2} strokeWidth="1.2" opacity="0.86" />
          ))}
          <rect x="38" y="80" width="224" height="14" fill={c1} stroke={c2} strokeWidth="1.2" />
          <rect x="0" y="242" width="300" height="208" fill={c0} opacity="0.9" />
        </g>
      );

    case 'sunset':
    default:
      if (variant === 0) {
        return (
          <g>
            <circle cx={150 + shift} cy="138" r="88" fill={`url(#glow-${uid})`} opacity="0.85" />
            <circle cx={150 + shift} cy="146" r="46" fill={c2} opacity="0.84" />
            <path d="M-10 212 Q78 156 164 198 Q232 164 310 206 L310 230 L-10 230 Z" fill={c1} opacity="0.76" />
            <rect x="0" y="204" width="300" height="246" fill={c0} opacity="0.86" />
            {[0, 1, 2, 3, 4].map((i) => (
              <line key={i} x1={84 + i * 16 + shift * 0.4} y1={216 + i * 11} x2={216 - i * 16 + shift * 0.4} y2={216 + i * 11} stroke={c2} strokeWidth={2.4 - i * 0.35} opacity={0.72 - i * 0.12} />
            ))}
          </g>
        );
      }
      if (variant === 1) {
        // Golden hour bridge / horizon arch
        return (
          <g>
            <circle cx="150" cy="154" r="82" fill={`url(#glow-${uid})`} opacity="0.88" />
            <path d="M22 224 Q150 96 278 224" fill="none" stroke={c2} strokeWidth="3" opacity="0.82" />
            <line x1="22" y1="224" x2="278" y2="224" stroke={c2} strokeWidth="1.6" opacity="0.65" />
            {[74, 112, 150, 188, 226].map((x) => (
              <line key={x} x1={x} y1="164" x2={x} y2="224" stroke={c2} strokeWidth="1" opacity="0.42" />
            ))}
            <rect x="0" y="224" width="300" height="226" fill={c0} opacity="0.9" />
          </g>
        );
      }
      // Horizon cloud bands & rising amber moon
      return (
        <g>
          <circle cx="150" cy="116" r="38" fill={c2} opacity="0.9" />
          {[156, 178, 200, 222].map((y, i) => (
            <rect key={y} x={26 + i * 14} y={y} width={248 - i * 28} height="8" rx="4" fill={i % 2 === 0 ? c1 : c2} opacity={0.62 - i * 0.1} />
          ))}
          <rect x="0" y="236" width="300" height="214" fill={c0} opacity="0.9" />
        </g>
      );
  }
}

export interface CinemaPosterProps {
  readonly workId?: string | null;
  readonly title: string;
  readonly originalTitle?: string | null;
  readonly workType: WorkType;
  readonly releaseYear?: number | null;
  readonly entry?: CinemaLibraryEntry | null;
  readonly coverAssetId?: string | null;
  readonly remotePosterUrl?: string | null;
  readonly size?: 'sm' | 'md' | 'lg';
  readonly className?: string;
}

/**
 * Unified 2:3 Cinema Poster:
 * 1. User-uploaded custom local cover (MediaAsset) when present.
 * 2. Live TMDB official poster URL when provided & reachable.
 * 3. 36-variant Bespoke Criterion-style illustrated SVG Art Poster (100% offline & crisp).
 */
export function CinemaPoster({
  workId,
  title,
  originalTitle,
  workType,
  releaseYear,
  entry,
  coverAssetId,
  remotePosterUrl,
  size = 'md',
  className = '',
}: CinemaPosterProps) {
  const uid = useId().replace(/:/g, '');
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const [remoteFailed, setRemoteFailed] = useState(false);
  const [builtinFailed, setBuiltinFailed] = useState(false);

  useEffect(() => {
    setRemoteFailed(false);
  }, [remotePosterUrl]);

  useEffect(() => {
    setBuiltinFailed(false);
  }, [workId, title]);

  useEffect(() => {
    let cancelled = false;
    let createdUrl: string | null = null;
    if (!coverAssetId) {
      setLocalUrl(null);
      return;
    }
    void (async () => {
      const { store } = await getWebStore();
      const row = await store.first<{ local_relative_path: string; mime_type: string }>(
        'SELECT local_relative_path, mime_type FROM media_asset WHERE id = ?',
        [coverAssetId],
      );
      if (!row) return;
      const blob = await readMediaBlob(row.local_relative_path);
      if (!blob || cancelled) return;
      createdUrl = URL.createObjectURL(new Blob([blob], { type: row.mime_type }));
      setLocalUrl(createdUrl);
    })().catch(() => {
      if (!cancelled) setLocalUrl(null);
    });
    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [coverAssetId]);

  const resolvedEntry = entry ?? findCinemaLibraryEntry(workId, title);
  const fallback = syntheticPosterProfile(title, workType);
  const motif = resolvedEntry?.motif ?? fallback.motif;
  const palette = resolvedEntry?.palette ?? fallback.palette;
  const [c0, c1, c2] = palette;
  const seed = hashSeed(title);

  if (localUrl) {
    return (
      <div className={`cinema-poster cinema-poster--${size} ${className}`} style={{ backgroundColor: c0 }}>
        <img src={localUrl} alt={`${title} 海报`} className="cinema-poster-img" />
      </div>
    );
  }

  if (remotePosterUrl && !remoteFailed) {
    return (
      <div className={`cinema-poster cinema-poster--${size} ${className}`} style={{ backgroundColor: c0 }}>
        <img
          src={remotePosterUrl}
          alt={`${title} 海报`}
          className="cinema-poster-img"
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setRemoteFailed(true)}
        />
      </div>
    );
  }

  const builtinCover = resolveCinemaCover(
    workId ?? resolvedEntry?.id,
    title,
    originalTitle ?? resolvedEntry?.originalTitle,
  );

  if (builtinCover && !builtinFailed) {
    return (
      <div className={`cinema-poster cinema-poster--${size} ${className}`} style={{ backgroundColor: c0 }}>
        <img
          src={builtinCover}
          alt={`${title} 海报`}
          className="cinema-poster-img"
          loading="lazy"
          onError={() => setBuiltinFailed(true)}
        />
      </div>
    );
  }

  const displayTitle = title.length > 10 ? `${title.slice(0, 10)}…` : title;
  const titleSize = title.length <= 4 ? 32 : title.length <= 7 ? 26 : 21;
  const sub = (originalTitle || resolvedEntry?.originalTitle || '').slice(0, 26);

  return (
    <div className={`cinema-poster cinema-poster--${size} ${className}`} style={{ backgroundColor: c0 }}>
      <svg viewBox="0 0 300 450" className="cinema-poster-svg" role="img" aria-label={`${title} 艺术海报`}>
        <defs>
          <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="0.2" y2="1">
            <stop offset="0%" stopColor={c1} stopOpacity="0.92" />
            <stop offset="52%" stopColor={c0} stopOpacity="0.98" />
            <stop offset="100%" stopColor="#07080b" />
          </linearGradient>
          <radialGradient id={`glow-${uid}`} cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor={c2} stopOpacity="0.88" />
            <stop offset="55%" stopColor={c1} stopOpacity="0.42" />
            <stop offset="100%" stopColor={c0} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`fade-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={c0} stopOpacity="0" />
            <stop offset="55%" stopColor={c0} stopOpacity="0.88" />
            <stop offset="100%" stopColor="#07080b" stopOpacity="0.98" />
          </linearGradient>
        </defs>

        <rect width="300" height="450" fill={`url(#bg-${uid})`} />
        <MotifArtwork motif={motif} palette={palette} seed={seed} uid={uid} />
        <rect x="0" y="236" width="300" height="214" fill={`url(#fade-${uid})`} />

        {/* Criterion-style fine double border */}
        <rect x="12" y="12" width="276" height="426" fill="none" stroke={c2} strokeOpacity="0.36" strokeWidth="1" />
        <line x1="24" y1="42" x2="276" y2="42" stroke={c2} strokeOpacity="0.26" strokeWidth="0.8" />

        {/* Top metadata */}
        <text x="24" y="32" fill={c2} fontSize="11" letterSpacing="2.4" fontWeight="600" opacity="0.92">
          {TYPE_BADGES[workType]}
        </text>
        {releaseYear ? (
          <text x="276" y="32" textAnchor="end" fill={c2} fontSize="11" letterSpacing="1.6" opacity="0.84">
            {releaseYear}
          </text>
        ) : null}

        {/* Bottom theatrical serif typography */}
        {resolvedEntry?.genres && resolvedEntry.genres.length > 0 ? (
          <text x="24" y="308" fill={c2} fontSize="10" letterSpacing="2" opacity="0.86">
            {resolvedEntry.genres.slice(0, 3).join(' · ')}
          </text>
        ) : null}
        <text
          x="24"
          y={346}
          fill="#faf5ea"
          fontSize={titleSize}
          fontWeight="600"
          letterSpacing="1.2"
          fontFamily="'Noto Serif SC', 'Songti SC', 'STSong', Georgia, serif"
        >
          {displayTitle}
        </text>
        {sub ? (
          <text x="24" y="372" fill="#d8d4c8" fontSize="10.5" letterSpacing="1.2" opacity="0.68">
            {sub.toUpperCase()}
          </text>
        ) : null}
        <line x1="24" y1="392" x2="276" y2="392" stroke={c2} strokeOpacity="0.3" strokeWidth="0.8" />
        <text x="24" y="416" fill="#d8d4c8" fontSize="10" letterSpacing="1.2" opacity="0.72">
          {resolvedEntry?.director ? `DIR. ${resolvedEntry.director}` : 'LIFEMUSEUM ARCHIVE'}
        </text>
        {resolvedEntry?.region ? (
          <text x="276" y="416" textAnchor="end" fill={c2} fontSize="10" opacity="0.75">
            {resolvedEntry.region}
          </text>
        ) : null}
      </svg>
    </div>
  );
}
