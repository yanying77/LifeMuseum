/**
 * HallRegistry V1 — the frozen list of 22 first-level halls.
 *
 * Adding a hall later means appending here and bumping `HALL_REGISTRY_VERSION`;
 * no core table changes are required because `hall` rows are seeded from this
 * registry and `memory.hall_code` / `activity.hall_code` are free-form codes.
 */
export const HALL_REGISTRY_VERSION = 1;

export type HallCode =
  | 'self' | 'cinema' | 'novel' | 'music' | 'gaming' | 'travel'
  | 'sports' | 'talent' | 'art' | 'photography' | 'food' | 'fashion'
  | 'collection' | 'technology' | 'learning' | 'work' | 'events'
  | 'pets' | 'social' | 'life' | 'experience' | 'wishes';

/** Which engine a hall is rendered by. Determines the record model, not the theme. */
export type HallModule =
  | 'identity'
  | 'content_museum'
  | 'geo'
  | 'lifelight'
  | 'entity_period'
  | 'taste'
  | 'timeline'
  | 'social'
  | 'aspiration';

export type HallAvailability = 'available' | 'planned';

export interface HallDefinition {
  readonly code: HallCode;
  readonly title: string;
  /** One sentence shown on the entrance card. Never a slogan, never a promise of features. */
  readonly summary: string;
  readonly iconKey: string;
  readonly accentToken: string;
  readonly module: HallModule;
  readonly availability: HallAvailability;
  readonly capabilities: readonly string[];
  readonly sortOrder: number;
}

export const HALL_REGISTRY: readonly HallDefinition[] = [
  { code: 'self', title: '我', summary: '基础信息、性格与当下状态。', iconKey: 'user-round', accentToken: 'color.hall.self.accent', module: 'identity', availability: 'available', capabilities: ['profile', 'mbti', 'zodiac'], sortOrder: 1 },
  { code: 'cinema', title: '影视', summary: '每一部看过的作品，都有属于你的观看时刻。', iconKey: 'clapperboard', accentToken: 'color.hall.cinema.accent', module: 'content_museum', availability: 'available', capabilities: ['catalog', 'relation', 'viewing_event', 'review', 'media'], sortOrder: 2 },
  { code: 'novel', title: '小说', summary: '读过的书，与读它时的心境。', iconKey: 'book-open', accentToken: 'color.hall.novel.accent', module: 'content_museum', availability: 'available', capabilities: ['catalog', 'relation', 'reading_event', 'excerpt', 'media'], sortOrder: 3 },
  { code: 'music', title: '音乐', summary: '反复播放的那些歌，和它们陪你的日子。', iconKey: 'music', accentToken: 'color.hall.music.accent', module: 'content_museum', availability: 'available', capabilities: ['catalog', 'relation', 'listening_event', 'media'], sortOrder: 4 },
  { code: 'gaming', title: '游戏', summary: '玩过的游戏、主机与桌游，都算数。', iconKey: 'gamepad-2', accentToken: 'color.hall.gaming.accent', module: 'content_museum', availability: 'available', capabilities: ['catalog', 'relation', 'play_event', 'custom_entry', 'media'], sortOrder: 5 },
  { code: 'travel', title: '旅游', summary: '去过的地方，和还没去的下一站。', iconKey: 'earth', accentToken: 'color.hall.travel.accent', module: 'geo', availability: 'available', capabilities: ['geo_relation', 'place_memory', 'media', 'next_stop'], sortOrder: 6 },
  { code: 'sports', title: '运动', summary: '每一次出汗，都让这项运动更亮一点。', iconKey: 'activity', accentToken: 'color.hall.sports.accent', module: 'lifelight', availability: 'available', capabilities: ['activity_relation', 'activity_record', 'media'], sortOrder: 7 },
  { code: 'talent', title: '才艺', summary: '乐器、舞蹈与手上的功夫。', iconKey: 'sparkles', accentToken: 'color.hall.talent.accent', module: 'lifelight', availability: 'available', capabilities: ['activity_relation', 'activity_record', 'media'], sortOrder: 8 },
  { code: 'art', title: '艺术', summary: '看过的展、喜欢的作品与自己的创作。', iconKey: 'palette', accentToken: 'color.hall.art.accent', module: 'taste', availability: 'available', capabilities: ['taste_item', 'creation', 'media'], sortOrder: 9 },
  { code: 'photography', title: '摄影', summary: '你按下的每一次快门。', iconKey: 'camera', accentToken: 'color.hall.photography.accent', module: 'taste', availability: 'available', capabilities: ['photo_memory', 'media', 'gear'], sortOrder: 10 },
  { code: 'food', title: '美食', summary: '吃过的味道，和陪你吃饭的人。', iconKey: 'utensils', accentToken: 'color.hall.food.accent', module: 'taste', availability: 'available', capabilities: ['taste_item', 'place_memory', 'media'], sortOrder: 11 },
  { code: 'fashion', title: '穿搭', summary: '某个阶段你喜欢的自己。', iconKey: 'shirt', accentToken: 'color.hall.fashion.accent', module: 'taste', availability: 'available', capabilities: ['outfit_memory', 'media'], sortOrder: 12 },
  { code: 'collection', title: '收藏', summary: '舍不得丢的那些东西。', iconKey: 'archive', accentToken: 'color.hall.collection.accent', module: 'taste', availability: 'available', capabilities: ['possession', 'media'], sortOrder: 13 },
  { code: 'technology', title: '科技', summary: '用过的设备，和它们改变的习惯。', iconKey: 'cpu', accentToken: 'color.hall.technology.accent', module: 'taste', availability: 'available', capabilities: ['possession', 'media'], sortOrder: 14 },
  { code: 'learning', title: '学习', summary: '学会一件事的过程，值得留下。', iconKey: 'graduation-cap', accentToken: 'color.hall.learning.accent', module: 'lifelight', availability: 'available', capabilities: ['activity_relation', 'activity_record', 'media'], sortOrder: 15 },
  { code: 'work', title: '工作', summary: '做过的事、正在做的事与想去的地方。', iconKey: 'briefcase-business', accentToken: 'color.hall.work.accent', module: 'entity_period', availability: 'available', capabilities: ['entity', 'period', 'event', 'media'], sortOrder: 16 },
  { code: 'events', title: '活动', summary: '去过的现场、参加过的聚会。', iconKey: 'calendar-days', accentToken: 'color.hall.events.accent', module: 'entity_period', availability: 'available', capabilities: ['entity', 'period', 'event', 'media'], sortOrder: 17 },
  { code: 'pets', title: '宠物', summary: '陪过你的小生命。', iconKey: 'paw-print', accentToken: 'color.hall.pets.accent', module: 'entity_period', availability: 'available', capabilities: ['entity', 'period', 'event', 'media'], sortOrder: 18 },
  { code: 'social', title: '社交', summary: '重要的人，和你们一起做过的事。', iconKey: 'users-round', accentToken: 'color.hall.social.accent', module: 'social', availability: 'available', capabilities: ['person', 'shared_memory'], sortOrder: 19 },
  { code: 'life', title: '生活', summary: '没有分类的日常，也值得放进来。', iconKey: 'house', accentToken: 'color.hall.life.accent', module: 'timeline', availability: 'available', capabilities: ['memory', 'media'], sortOrder: 20 },
  { code: 'experience', title: '经历', summary: '改变过你的那些时刻。', iconKey: 'route', accentToken: 'color.hall.experience.accent', module: 'timeline', availability: 'available', capabilities: ['memory', 'media'], sortOrder: 21 },
  { code: 'wishes', title: '愿望', summary: '还没发生，但你想让它发生的事。', iconKey: 'star', accentToken: 'color.hall.wishes.accent', module: 'aspiration', availability: 'available', capabilities: ['wish', 'next_stop', 'media'], sortOrder: 22 },
];

export const HALL_CODES: readonly HallCode[] = HALL_REGISTRY.map((hall) => hall.code);

const byCode = new Map<string, HallDefinition>(HALL_REGISTRY.map((hall) => [hall.code, hall]));

export function getHall(code: string): HallDefinition | undefined {
  return byCode.get(code);
}

export function getHallOrThrow(code: string): HallDefinition {
  const hall = byCode.get(code);
  if (!hall) throw new Error(`Unknown hall code: ${code}`);
  return hall;
}

/**
 * Structural rules the registry must always satisfy. Called by tests and by the
 * seed step before anything is written to the database.
 */
export function validateHallRegistry(halls: readonly HallDefinition[] = HALL_REGISTRY): string[] {
  const issues: string[] = [];
  const seen = new Set<string>();
  const orders = new Set<number>();
  for (const hall of halls) {
    if (seen.has(hall.code)) issues.push(`Duplicate hall code: ${hall.code}`);
    seen.add(hall.code);
    if (orders.has(hall.sortOrder)) issues.push(`Duplicate sortOrder: ${hall.sortOrder}`);
    orders.add(hall.sortOrder);
    for (const field of ['title', 'summary', 'iconKey', 'accentToken'] as const) {
      if (!hall[field].trim()) issues.push(`Empty ${field} for hall: ${hall.code}`);
    }
    if (hall.capabilities.length === 0) issues.push(`Hall has no capabilities: ${hall.code}`);
  }
  const sorted = [...halls].map((hall) => hall.sortOrder).sort((a, b) => a - b);
  for (let index = 0; index < sorted.length; index += 1) {
    if (sorted[index] !== index + 1) {
      issues.push(`sortOrder must be contiguous from 1; found ${sorted.join(',')}`);
      break;
    }
  }
  return issues;
}

const DEFAULT_ENTRANCE_PRIORITY: readonly HallCode[] = ['cinema', 'travel', 'sports'];

/** Halls that may appear as an entrance card before the museum has any content (max 3). */
export function defaultEntranceCodes(): readonly HallCode[] {
  const available = new Set(
    HALL_REGISTRY.filter((hall) => hall.availability === 'available').map((hall) => hall.code),
  );
  const picked: HallCode[] = [];
  for (const code of DEFAULT_ENTRANCE_PRIORITY) {
    if (available.has(code)) picked.push(code);
  }
  for (const hall of HALL_REGISTRY) {
    if (picked.length >= 3) break;
    if (available.has(hall.code) && !picked.includes(hall.code)) picked.push(hall.code);
  }
  return picked.slice(0, 3);
}
