/**
 * 11 Food Hall ("风味手帐与私房食谱") domain model.
 * Persisted cleanly inside `memory.extension_json` with hallCode = 'food'.
 */

export type FoodKind = 'restaurant' | 'street_food' | 'home_recipe' | 'cafe_dessert' | 'drink';

export const FOOD_KINDS: readonly { code: FoodKind; label: string }[] = [
  { code: 'restaurant', label: '探店餐厅' },
  { code: 'street_food', label: '街头烟火' },
  { code: 'home_recipe', label: '私房食谱' },
  { code: 'cafe_dessert', label: '咖啡甜点' },
  { code: 'drink', label: '微醺茶饮' },
];

export type FoodRelationState = 'favorite' | 'tasted' | 'signature_recipe' | 'want_to_try';

export const FOOD_RELATION_LABELS: Record<FoodRelationState, string> = {
  favorite: '人生必吃',
  tasted: '尝过难忘',
  signature_recipe: '拿手私房菜',
  want_to_try: '种草想吃',
};

export type CulinaryPalette =
  | 'saffron_bistro'
  | 'chili_sichuan'
  | 'matcha_kyoto'
  | 'espresso_roast'
  | 'berry_patisserie'
  | 'porcelain_canton';

export const FLAVOR_PRESETS = ['鲜香', '麻辣', '清甜', '烟火', '醇厚', '酸爽', '微苦', '治愈'] as const;

export interface FoodRecordMetadata {
  readonly kind: 'food_entry';
  readonly catalogId: string | null;
  readonly foodKind: FoodKind;
  readonly cuisine: string | null;
  readonly cityOrPlace: string | null;
  readonly companion: string | null;
  readonly flavorTags: readonly string[];
  readonly relationState: FoodRelationState;
  readonly rating: number | null;
  readonly palette: CulinaryPalette;
  readonly ingredients: readonly string[];
  readonly recipeSteps: readonly string[];
}

const VALID_KINDS = new Set<string>(FOOD_KINDS.map((k) => k.code));
const VALID_RELATIONS = new Set<string>(Object.keys(FOOD_RELATION_LABELS));
const VALID_PALETTES = new Set<string>([
  'saffron_bistro',
  'chili_sichuan',
  'matcha_kyoto',
  'espresso_roast',
  'berry_patisserie',
  'porcelain_canton',
]);

function trimOpt(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
}

function normalizeStringList(raw: unknown, maxItems: number, maxLen: number): readonly string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    const cleaned = trimOpt(item, maxLen);
    if (cleaned && !out.includes(cleaned)) {
      out.push(cleaned);
      if (out.length >= maxItems) break;
    }
  }
  return out;
}

export function normalizeFoodMetadata(raw?: Record<string, unknown> | null): FoodRecordMetadata {
  const rec = raw ?? {};
  const foodKind =
    typeof rec.foodKind === 'string' && VALID_KINDS.has(rec.foodKind)
      ? (rec.foodKind as FoodKind)
      : 'restaurant';
  const relationState =
    typeof rec.relationState === 'string' && VALID_RELATIONS.has(rec.relationState)
      ? (rec.relationState as FoodRelationState)
      : 'tasted';
  const palette =
    typeof rec.palette === 'string' && VALID_PALETTES.has(rec.palette)
      ? (rec.palette as CulinaryPalette)
      : 'saffron_bistro';
  const ratingRaw = typeof rec.rating === 'number' && Number.isInteger(rec.rating) && rec.rating >= 1 && rec.rating <= 10
    ? rec.rating
    : null;

  return {
    kind: 'food_entry',
    catalogId: trimOpt(rec.catalogId, 120),
    foodKind,
    cuisine: trimOpt(rec.cuisine, 60),
    cityOrPlace: trimOpt(rec.cityOrPlace, 120),
    companion: trimOpt(rec.companion, 80),
    flavorTags: normalizeStringList(rec.flavorTags, 8, 24),
    relationState,
    rating: ratingRaw,
    palette,
    ingredients: normalizeStringList(rec.ingredients, 30, 100),
    recipeSteps: normalizeStringList(rec.recipeSteps, 24, 400),
  };
}
