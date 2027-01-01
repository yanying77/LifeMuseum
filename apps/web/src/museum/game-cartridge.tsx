'use client';

import { useState } from 'react';
import { GAME_PLATFORMS, type CartridgeStyle, type GamePlatform } from '@lifemuseum/domain';
import { resolveGameCover } from './cover-resolver';

const CARTRIDGE_THEMES: Record<
  CartridgeStyle,
  { shell0: string; shell1: string; accent: string }
> = {
  cyber_cyan: { shell0: '#18202c', shell1: '#0c1017', accent: '#e4e8f0' },
  famicom_gold: { shell0: '#281f14', shell1: '#120e09', accent: '#edd298' },
  crimson_blade: { shell0: '#2a151b', shell1: '#12090c', accent: '#f0b8c0' },
  emerald_hyrule: { shell0: '#152720', shell1: '#0a1410', accent: '#b7ebd4' },
  cobalt_odyssey: { shell0: '#172138', shell1: '#0b101c', accent: '#c5d9f8' },
  obsidian_souls: { shell0: '#201f26', shell1: '#0f0f13', accent: '#e5dac2' },
};

/**
 * Physical Collector's Game Box Art Case with platform header strip & playtime/platinum badge.
 */
export function GameCartridge({
  workId,
  title,
  studio,
  platform = 'pc',
  cartridgeStyle = 'cyber_cyan',
  platinum = false,
  playtimeHours = null,
  coverUrl,
  size = 'md',
}: {
  workId?: string | null;
  title: string;
  studio?: string | null;
  platform?: GamePlatform;
  cartridgeStyle?: CartridgeStyle;
  platinum?: boolean;
  playtimeHours?: number | null;
  coverUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [failed, setFailed] = useState(false);
  const pal = CARTRIDGE_THEMES[cartridgeStyle];
  const platShort = GAME_PLATFORMS.find((p) => p.code === platform)?.short ?? 'GAME';
  const resolvedCover = !failed ? (coverUrl ?? resolveGameCover(workId, title)) : null;

  return (
    <div
      className={`gm-cart gm-cart--${size}`}
      data-platinum={platinum ? 'true' : undefined}
      style={{ background: `linear-gradient(160deg, ${pal.shell0}, ${pal.shell1})` }}
    >
      {resolvedCover ? (
        <img
          src={resolvedCover}
          alt={`《${title}》游戏封面`}
          className="gm-cart-photo"
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : null}
      <div className={`gm-cart-overlay${resolvedCover ? ' gm-cart-overlay--photo' : ''}`}>
        <div className="gm-cart-top">
          <span className="gm-cart-plat">{platShort}</span>
          {platinum ? (
            <span className="gm-cart-plat-seal">白金</span>
          ) : playtimeHours ? (
            <span className="gm-cart-hours">{playtimeHours}h</span>
          ) : null}
        </div>
        {!resolvedCover ? (
          <div className="gm-cart-bottom">
            <strong>{title}</strong>
            {studio ? <span>{studio}</span> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
