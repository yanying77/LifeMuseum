/**
 * 20 生活 (life) — Habitat Spaces, Daily Rituals, Lifestyle, Favorite Corners & Everyday Moments.
 * Per V1.1 §4.20: Carries clear everyday life semantics rather than acting as a generic dump.
 */

export type LifeFacet =
  | 'living_space'
  | 'daily_ritual'
  | 'lifestyle'
  | 'favorite_corner'
  | 'life_moment';

export const LIFE_FACETS: readonly { readonly code: LifeFacet; readonly label: string }[] = [
  { code: 'living_space', label: '居住空间' },
  { code: 'daily_ritual', label: '日常习惯' },
  { code: 'lifestyle', label: '生活方式' },
  { code: 'favorite_corner', label: '常去角落' },
  { code: 'life_moment', label: '生活瞬间' },
] as const;

export const LIFE_FACET_LABELS: Readonly<Record<LifeFacet, string>> = {
  living_space: '居住空间',
  daily_ritual: '日常习惯',
  lifestyle: '生活方式',
  favorite_corner: '常去角落',
  life_moment: '生活瞬间',
};

export type LifeAtmosphere = 'sunlit_afternoon' | 'rainy_lamp' | 'morning_breeze' | 'autumn_gold' | 'quiet_midnight';

export const LIFE_ATMOSPHERE_LABELS: Readonly<Record<LifeAtmosphere, string>> = {
  sunlit_afternoon: '晴朗午后',
  rainy_lamp: '雨夜台灯',
  morning_breeze: '清晨微风',
  autumn_gold: '秋日暖阳',
  quiet_midnight: '静谧深夜',
};

export interface LifeRecordMetadata {
  readonly kind: 'life_entry';
  readonly facet: LifeFacet;
  readonly spaceOrPlace: string | null;
  readonly atmosphere: LifeAtmosphere;
  readonly seasonOrTime: string | null;
  readonly ritualFrequency: string | null;
  readonly cherished: boolean;
  readonly catalogId: string | null;
}

const VALID_FACETS = new Set<string>(LIFE_FACETS.map((f) => f.code));
const VALID_ATMOS = new Set<string>([
  'sunlit_afternoon', 'rainy_lamp', 'morning_breeze', 'autumn_gold', 'quiet_midnight',
]);

function trimOpt(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
}

export function normalizeLifeMetadata(raw?: Record<string, unknown> | null): LifeRecordMetadata {
  const input = raw ?? {};
  const facet = typeof input.facet === 'string' && VALID_FACETS.has(input.facet)
    ? (input.facet as LifeFacet)
    : 'life_moment';
  const atmosphere = typeof input.atmosphere === 'string' && VALID_ATMOS.has(input.atmosphere)
    ? (input.atmosphere as LifeAtmosphere)
    : 'sunlit_afternoon';

  return {
    kind: 'life_entry',
    facet,
    spaceOrPlace: trimOpt(input.spaceOrPlace, 80),
    atmosphere,
    seasonOrTime: trimOpt(input.seasonOrTime, 40),
    ritualFrequency: trimOpt(input.ritualFrequency, 40),
    cherished: Boolean(input.cherished),
    catalogId: trimOpt(input.catalogId, 80),
  };
}
