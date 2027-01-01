/**
 * 22 愿望 (wishes) — Personal Intentions, Bucket List & Cross-Hall Wish Projection.
 * Per V1.1 §4.22 & §8.9, cross-hall wishes (travel want_to_go/next_stop, cinema/novel/music/gaming want,
 * lifelight interested) are projected directly without duplicating source rows, while standalone
 * wishes ("想拥有" / "想做的人生体验" / custom aspirations) live in hall 'wishes' and preserve their
 * original wish history upon realization.
 */

export type WishDimension =
  | 'travel'
  | 'media'
  | 'gaming'
  | 'skill'
  | 'possess'
  | 'experience';

export const WISH_DIMENSIONS: readonly {
  readonly code: WishDimension;
  readonly label: string;
  readonly subtitle: string;
}[] = [
  { code: 'travel', label: '想去的地方', subtitle: '06 旅游愿望与下一站' },
  { code: 'media', label: '想看 · 想读 · 想听', subtitle: '02 影视 · 03 小说 · 04 音乐' },
  { code: 'gaming', label: '想玩的游戏', subtitle: '05 街机与卡带收藏室' },
  { code: 'skill', label: '想学与想练', subtitle: '07 运动 · 08 才艺 · 15 学习' },
  { code: 'possess', label: '想拥有之物', subtitle: '器物 · 藏品 · 心仪装备' },
  { code: 'experience', label: '想做的人生体验', subtitle: '远行 · 创作 · 纪念与挑战' },
] as const;

export const WISH_DIMENSION_LABELS: Readonly<Record<WishDimension, string>> = {
  travel: '想去',
  media: '想看·读·听',
  gaming: '想玩',
  skill: '想学·练',
  possess: '想拥有',
  experience: '人生体验',
};

export type WishStatus = 'dreaming' | 'in_motion' | 'fulfilled';

export const WISH_STATUS_LABELS: Readonly<Record<WishStatus, string>> = {
  dreaming: '星愿待启',
  in_motion: '正在奔赴',
  fulfilled: '已点亮实现',
};

export type WishPriority = 'north_star' | 'this_year' | 'someday';

export const WISH_PRIORITY_LABELS: Readonly<Record<WishPriority, string>> = {
  north_star: '北极星心愿',
  this_year: '今年想实现',
  someday: '人生迟早要去',
};

export interface WishRecordMetadata {
  readonly kind: 'wish_entry';
  readonly dimension: WishDimension;
  readonly status: WishStatus;
  readonly priority: WishPriority;
  readonly targetYear: number | null;
  readonly linkedHallCode: string | null;
  readonly whyItMatters: string | null;
  readonly fulfilledAt: number | null;
  readonly fulfillmentNote: string | null;
  readonly catalogId: string | null;
}

const VALID_DIMENSIONS = new Set<string>(['travel', 'media', 'gaming', 'skill', 'possess', 'experience']);
const VALID_STATUSES = new Set<string>(['dreaming', 'in_motion', 'fulfilled']);
const VALID_PRIORITIES = new Set<string>(['north_star', 'this_year', 'someday']);

function trimOpt(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.trim();
  return cleaned ? cleaned.slice(0, max) : null;
}

export function normalizeWishMetadata(raw?: Record<string, unknown> | null): WishRecordMetadata {
  const input = raw ?? {};
  const dimension = typeof input.dimension === 'string' && VALID_DIMENSIONS.has(input.dimension)
    ? (input.dimension as WishDimension)
    : 'experience';
  const status = typeof input.status === 'string' && VALID_STATUSES.has(input.status)
    ? (input.status as WishStatus)
    : 'dreaming';
  const priority = typeof input.priority === 'string' && VALID_PRIORITIES.has(input.priority)
    ? (input.priority as WishPriority)
    : 'someday';
  const yr = typeof input.targetYear === 'number' ? input.targetYear : Number(input.targetYear);
  const targetYear = Number.isInteger(yr) && yr >= 1900 && yr <= 2150 ? yr : null;
  const fulfilledRaw = typeof input.fulfilledAt === 'number' ? input.fulfilledAt : null;
  const fulfilledAt = fulfilledRaw && Number.isSafeInteger(fulfilledRaw) && fulfilledRaw > 0 ? fulfilledRaw : null;

  return {
    kind: 'wish_entry',
    dimension,
    status,
    priority,
    targetYear,
    linkedHallCode: trimOpt(input.linkedHallCode, 32),
    whyItMatters: trimOpt(input.whyItMatters, 300),
    fulfilledAt: status === 'fulfilled' ? fulfilledAt : null,
    fulfillmentNote: trimOpt(input.fulfillmentNote, 500),
    catalogId: trimOpt(input.catalogId, 80),
  };
}
