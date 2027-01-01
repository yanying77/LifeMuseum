import { BUILTIN_COVER_MANIFEST } from './cover-manifest';
import { CINEMA_LIBRARY } from './cinema-library';
import { MUSIC_LIBRARY } from './music-library';
import { NOVEL_LIBRARY } from './novel-library';
import { GAMING_LIBRARY } from './gaming-library';
import { FOOD_LIBRARY } from './food-library';
import { LIFELIGHT_CATALOG } from '@lifemuseum/domain';
import { WORLD_ATLAS_UNITS } from './world-atlas';

function norm(text?: string | null): string {
  return (text ?? '')
    .trim()
    .toLocaleLowerCase('zh-CN')
    .replace(/[《》「」『』【】()（）·\s:：,，.。!！?？'’"“”-]+/g, '');
}

const CINEMA_BY_TITLE = new Map<string, string>();
for (const item of CINEMA_LIBRARY) {
  const url = BUILTIN_COVER_MANIFEST[item.id];
  if (url) {
    CINEMA_BY_TITLE.set(norm(item.title), url);
    if (item.originalTitle) CINEMA_BY_TITLE.set(norm(item.originalTitle), url);
  }
}

const MUSIC_BY_TITLE = new Map<string, string>();
for (const item of MUSIC_LIBRARY) {
  const url = BUILTIN_COVER_MANIFEST[item.id];
  if (url) {
    MUSIC_BY_TITLE.set(norm(item.title), url);
    MUSIC_BY_TITLE.set(norm(`${item.artist}${item.title}`), url);
    if (item.albumName) MUSIC_BY_TITLE.set(norm(item.albumName), url);
  }
}

const NOVEL_BY_TITLE = new Map<string, string>();
for (const item of NOVEL_LIBRARY) {
  const url = BUILTIN_COVER_MANIFEST[item.id];
  if (url) {
    NOVEL_BY_TITLE.set(norm(item.title), url);
  }
}

const GAME_BY_TITLE = new Map<string, string>();
for (const item of GAMING_LIBRARY) {
  const url = BUILTIN_COVER_MANIFEST[item.id];
  if (url) {
    GAME_BY_TITLE.set(norm(item.title), url);
  }
}

const FOOD_BY_TITLE = new Map<string, string>();
for (const item of FOOD_LIBRARY) {
  const url = BUILTIN_COVER_MANIFEST[item.id];
  if (url) {
    FOOD_BY_TITLE.set(norm(item.title), url);
  }
}

const LIFELIGHT_BY_NAME = new Map<string, string>();
const LIFELIGHT_BY_CATEGORY = new Map<string, string>();
for (const item of LIFELIGHT_CATALOG) {
  const url = BUILTIN_COVER_MANIFEST[item.id];
  if (url) {
    LIFELIGHT_BY_NAME.set(norm(item.name), url);
    if (!LIFELIGHT_BY_CATEGORY.has(item.categoryCode)) {
      LIFELIGHT_BY_CATEGORY.set(item.categoryCode, url);
    }
  }
}

const TRAVEL_CITY_BY_NAME = new Map<string, string>();
for (const unit of WORLD_ATLAS_UNITS) {
  const url = BUILTIN_COVER_MANIFEST[unit.id];
  if (url) {
    TRAVEL_CITY_BY_NAME.set(norm(unit.name), url);
    TRAVEL_CITY_BY_NAME.set(norm(unit.name.replace(/市区$/, '').replace(/市$/, '')), url);
  }
}

export const EDITORIAL_HERO_COVERS = {
  self: '/covers/editorial/self-hero.jpg',
  sports: '/covers/editorial/lifelight-sports.jpg',
  talent: '/covers/editorial/lifelight-talent.jpg',
  learning: '/covers/editorial/lifelight-learning.jpg',
  music: '/covers/editorial/music-hero.jpg',
  novel: '/covers/editorial/novel-hero.jpg',
  food: '/covers/editorial/food-hero.jpg',
} as const;

export function resolveCinemaCover(id?: string | null, title?: string | null, originalTitle?: string | null): string | null {
  if (id && BUILTIN_COVER_MANIFEST[id]) return BUILTIN_COVER_MANIFEST[id]!;
  if (title) {
    const hit = CINEMA_BY_TITLE.get(norm(title));
    if (hit) return hit;
  }
  if (originalTitle) {
    const hit = CINEMA_BY_TITLE.get(norm(originalTitle));
    if (hit) return hit;
  }
  return null;
}

export function resolveMusicCover(id?: string | null, title?: string | null, artist?: string | null): string | null {
  if (id && BUILTIN_COVER_MANIFEST[id]) return BUILTIN_COVER_MANIFEST[id]!;
  if (artist && title) {
    const hit = MUSIC_BY_TITLE.get(norm(`${artist}${title}`));
    if (hit) return hit;
  }
  if (title) {
    const hit = MUSIC_BY_TITLE.get(norm(title));
    if (hit) return hit;
  }
  return null;
}

export function resolveNovelCover(id?: string | null, title?: string | null): string | null {
  if (id && BUILTIN_COVER_MANIFEST[id]) return BUILTIN_COVER_MANIFEST[id]!;
  if (title) {
    const hit = NOVEL_BY_TITLE.get(norm(title));
    if (hit) return hit;
  }
  return null;
}

export function resolveGameCover(id?: string | null, title?: string | null): string | null {
  if (id && BUILTIN_COVER_MANIFEST[id]) return BUILTIN_COVER_MANIFEST[id]!;
  if (title) {
    const hit = GAME_BY_TITLE.get(norm(title));
    if (hit) return hit;
  }
  return null;
}

export function resolveFoodCover(id?: string | null, title?: string | null): string | null {
  if (id && BUILTIN_COVER_MANIFEST[id]) return BUILTIN_COVER_MANIFEST[id]!;
  if (title) {
    const hit = FOOD_BY_TITLE.get(norm(title));
    if (hit) return hit;
  }
  return null;
}

export function resolveLifeLightCover(
  id?: string | null,
  name?: string | null,
  categoryCode?: string | null,
  hallCode?: 'sports' | 'talent' | 'learning',
): string {
  if (id && BUILTIN_COVER_MANIFEST[id]) return BUILTIN_COVER_MANIFEST[id]!;
  if (name) {
    const hit = LIFELIGHT_BY_NAME.get(norm(name));
    if (hit) return hit;
  }
  if (categoryCode) {
    const catHit = LIFELIGHT_BY_CATEGORY.get(categoryCode);
    if (catHit) return catHit;
  }
  if (hallCode === 'talent') return EDITORIAL_HERO_COVERS.talent;
  if (hallCode === 'learning') return EDITORIAL_HERO_COVERS.learning;
  return EDITORIAL_HERO_COVERS.sports;
}

export function resolveTravelCountryCover(countryCode?: string | null): string | null {
  if (!countryCode) return null;
  const code = countryCode.toUpperCase();
  if (code === 'WORLD') return BUILTIN_COVER_MANIFEST['country:CN'] ?? null;
  return BUILTIN_COVER_MANIFEST[`country:${code}`] ?? null;
}

export function resolveTravelCityCover(placeId?: string | null, cityName?: string | null): string | null {
  if (placeId && BUILTIN_COVER_MANIFEST[placeId]) return BUILTIN_COVER_MANIFEST[placeId]!;
  if (cityName) {
    const hit = TRAVEL_CITY_BY_NAME.get(norm(cityName));
    if (hit) return hit;
  }
  return null;
}
