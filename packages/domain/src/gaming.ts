/**
 * 05 Gaming Hall ("街机与卡带收藏室") domain model.
 * Persisted cleanly inside `memory.extension_json` with hallCode = 'gaming'
 * so zero database migration is required and `.lifemuseum` encrypted backups stay 100% intact.
 */

export type GamePlatform =
  | 'pc'
  | 'switch'
  | 'playstation'
  | 'xbox'
  | 'handheld'
  | 'mobile'
  | 'boardgame'
  | 'vr';

export const GAME_PLATFORMS: readonly { code: GamePlatform; label: string; short: string }[] = [
  { code: 'pc', label: 'PC / Steam', short: 'PC' },
  { code: 'switch', label: 'Nintendo Switch', short: 'NSW' },
  { code: 'playstation', label: 'PlayStation', short: 'PS5' },
  { code: 'xbox', label: 'Xbox', short: 'XBOX' },
  { code: 'handheld', label: '复古掌机', short: 'RETRO' },
  { code: 'mobile', label: '移动端', short: 'MOB' },
  { code: 'boardgame', label: '桌游 / 跑团', short: 'BOARD' },
  { code: 'vr', label: 'VR 沉浸', short: 'VR' },
];

export type GameRelationState = 'completed' | 'playing' | 'platinum' | 'wishlist' | 'shelved';

export const GAME_RELATION_LABELS: Record<GameRelationState, string> = {
  completed: '已通关',
  playing: '正在游玩',
  platinum: '全成就白金',
  wishlist: '愿望单',
  shelved: '暂搁',
};

export type CartridgeStyle =
  | 'cyber_cyan'
  | 'famicom_gold'
  | 'crimson_blade'
  | 'emerald_hyrule'
  | 'cobalt_odyssey'
  | 'obsidian_souls';

export interface GameMilestone {
  readonly id: string;
  readonly title: string;
  readonly achievedOn: string | null;
  readonly note: string | null;
  readonly createdAt: number;
}

export interface GameRecordMetadata {
  readonly kind: 'game_entry';
  readonly catalogId: string | null;
  readonly studio: string | null;
  readonly releaseYear: number | null;
  readonly platform: GamePlatform;
  readonly genre: string | null;
  readonly relationState: GameRelationState;
  readonly playtimeHours: number | null;
  readonly platinum: boolean;
  readonly rating: number | null;
  readonly cartridgeStyle: CartridgeStyle;
  readonly milestones: readonly GameMilestone[];
}

const VALID_PLATFORMS = new Set<string>(GAME_PLATFORMS.map((p) => p.code));
const VALID_RELATIONS = new Set<string>(Object.keys(GAME_RELATION_LABELS));
const VALID_STYLES = new Set<string>([
  'cyber_cyan',
  'famicom_gold',
  'crimson_blade',
  'emerald_hyrule',
  'cobalt_odyssey',
  'obsidian_souls',
]);

function trimOpt(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
}

function normalizeMilestones(raw: unknown): readonly GameMilestone[] {
  if (!Array.isArray(raw)) return [];
  const out: GameMilestone[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const id = trimOpt(rec.id, 80);
    const title = trimOpt(rec.title, 160);
    if (!id || !title) continue;
    out.push({
      id,
      title,
      achievedOn: trimOpt(rec.achievedOn, 40),
      note: trimOpt(rec.note, 500),
      createdAt: typeof rec.createdAt === 'number' && Number.isFinite(rec.createdAt) ? rec.createdAt : 0,
    });
  }
  return out;
}

export function normalizeGameMetadata(raw?: Record<string, unknown> | null): GameRecordMetadata {
  const rec = raw ?? {};
  const platform =
    typeof rec.platform === 'string' && VALID_PLATFORMS.has(rec.platform)
      ? (rec.platform as GamePlatform)
      : 'pc';
  const relationState =
    typeof rec.relationState === 'string' && VALID_RELATIONS.has(rec.relationState)
      ? (rec.relationState as GameRelationState)
      : 'completed';
  const cartridgeStyle =
    typeof rec.cartridgeStyle === 'string' && VALID_STYLES.has(rec.cartridgeStyle)
      ? (rec.cartridgeStyle as CartridgeStyle)
      : 'cyber_cyan';
  const ratingRaw = typeof rec.rating === 'number' && Number.isInteger(rec.rating) && rec.rating >= 1 && rec.rating <= 10
    ? rec.rating
    : null;
  const yearRaw = typeof rec.releaseYear === 'number' && Number.isInteger(rec.releaseYear) && rec.releaseYear >= 1950 && rec.releaseYear <= 2100
    ? rec.releaseYear
    : null;
  const hoursRaw =
    typeof rec.playtimeHours === 'number' && Number.isFinite(rec.playtimeHours) && rec.playtimeHours >= 0 && rec.playtimeHours <= 50_000
      ? Math.round(rec.playtimeHours * 10) / 10
      : null;

  return {
    kind: 'game_entry',
    catalogId: trimOpt(rec.catalogId, 120),
    studio: trimOpt(rec.studio, 120),
    releaseYear: yearRaw,
    platform,
    genre: trimOpt(rec.genre, 80),
    relationState,
    playtimeHours: hoursRaw,
    platinum: rec.platinum === true || relationState === 'platinum',
    rating: ratingRaw,
    cartridgeStyle,
    milestones: normalizeMilestones(rec.milestones),
  };
}
