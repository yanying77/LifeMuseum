'use client';

import { useState } from 'react';
import type { CulinaryPalette, FoodKind } from '@lifemuseum/domain';
import { resolveFoodCover } from './cover-resolver';

const CULINARY_THEMES: Record<
  CulinaryPalette,
  { bg0: string; bg1: string; rim: string }
> = {
  saffron_bistro: { bg0: '#291b11', bg1: '#120b07', rim: '#e8c488' },
  chili_sichuan: { bg0: '#331512', bg1: '#150807', rim: '#eba08a' },
  matcha_kyoto: { bg0: '#16261e', bg1: '#0a120e', rim: '#a8d4b4' },
  espresso_roast: { bg0: '#241a15', bg1: '#0f0a08', rim: '#d8b48e' },
  berry_patisserie: { bg0: '#2e1624', bg1: '#13090f', rim: '#e4a8c4' },
  porcelain_canton: { bg0: '#162330', bg1: '#091018', rim: '#a4cce6' },
};

/**
 * Editorial Culinary Photography Card for dishes, cafes, drinks & home recipes.
 */
export function FoodPlateCard({
  workId,
  title,
  cuisine,
  cityOrPlace,
  foodKind = 'restaurant',
  palette = 'saffron_bistro',
  coverUrl,
  size = 'md',
}: {
  workId?: string | null;
  title: string;
  cuisine?: string | null;
  cityOrPlace?: string | null;
  foodKind?: FoodKind;
  palette?: CulinaryPalette;
  coverUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [failed, setFailed] = useState(false);
  const pal = CULINARY_THEMES[palette];
  const isRecipe = foodKind === 'home_recipe';
  const resolvedCover = !failed ? (coverUrl ?? resolveFoodCover(workId, title)) : null;

  return (
    <div
      className={`fd-plate fd-plate--${size}`}
      style={{ background: `linear-gradient(155deg, ${pal.bg0}, ${pal.bg1})` }}
    >
      {resolvedCover ? (
        <img
          src={resolvedCover}
          alt={`${title} 美食图`}
          className="fd-plate-photo"
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : null}
      <div className={`fd-plate-overlay${resolvedCover ? ' fd-plate-overlay--photo' : ''}`}>
        <div className="fd-plate-top">
          <span className="fd-plate-pill">{isRecipe ? '私房食谱' : cuisine || '风味记录'}</span>
          {cityOrPlace ? <span className="fd-plate-city">{cityOrPlace}</span> : null}
        </div>
        {!resolvedCover ? (
          <div className="fd-plate-bottom">
            <strong>{title}</strong>
            {cuisine ? <span>{cuisine}</span> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
