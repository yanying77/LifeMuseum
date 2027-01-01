export const LIFELIGHT_HALL_CODES = ['sports', 'talent', 'learning'] as const;
export type LifeLightHallCode = (typeof LIFELIGHT_HALL_CODES)[number];

export const ACTIVITY_RELATION_STATES = ['interested', 'active', 'paused', 'past'] as const;
export type ActivityRelationState = (typeof ACTIVITY_RELATION_STATES)[number];

export const ACTIVITY_RECORD_KINDS = [
  'practice',
  'first_time',
  'milestone',
  'course',
  'performance',
  'project',
  'note',
] as const;
export type ActivityRecordKind = (typeof ACTIVITY_RECORD_KINDS)[number];

export interface ActivityCategory {
  readonly code: string;
  readonly hallCode: LifeLightHallCode;
  readonly title: string;
}

export interface ActivityMetrics {
  readonly kind?: ActivityRecordKind;
  readonly title?: string | null;
  readonly durationMinutes?: number | null;
  readonly location?: string | null;
}

export interface Activity {
  readonly id: string;
  readonly hallCode: LifeLightHallCode;
  readonly categoryCode: string;
  readonly name: string;
  readonly iconKey: string | null;
  readonly sourceType: 'system' | 'user';
  readonly ownerProfileId: string | null;
}

export interface UserActivityRelation {
  readonly id: string;
  readonly museumId: string;
  readonly activityId: string;
  readonly relationState: ActivityRelationState;
  readonly startedOn: string | null;
  readonly endedOn: string | null;
  readonly note: string | null;
}

export interface ActivityRecord {
  readonly id: string;
  readonly relationId: string;
  readonly memoryId: string | null;
  readonly occurredAt: number;
  readonly timezoneId: string;
  readonly note: string | null;
  readonly metrics: ActivityMetrics;
}

export type LifeLightLevel = 'unlit' | 'spark' | 'glow' | 'radiant';

/**
 * Dual-axis illumination computed strictly from real participation records and
 * the user's stated relationship. Never exposes XP, levels, streaks, or ranks.
 */
export interface LifeLightMetrics {
  /** 0..1 logarithmic accumulation from real records; never resets to 0 on pause. */
  readonly historicalPresence: number;
  /** 0..1 current resonance from recency and relation state. */
  readonly currentVitality: number;
  readonly recordCount: number;
  readonly lastOccurredAt: number | null;
  readonly level: LifeLightLevel;
}

export const LIFELIGHT_CATEGORIES: readonly ActivityCategory[] = [
  // 07 运动 (LifeMuseum 22-Hall V1.1 §4.7)
  { code: 'sports.ball', hallCode: 'sports', title: '球类运动' },
  { code: 'sports.running', hallCode: 'sports', title: '跑步与田径' },
  { code: 'sports.fitness', hallCode: 'sports', title: '健身与力量' },
  { code: 'sports.outdoor', hallCode: 'sports', title: '户外运动' },
  { code: 'sports.water', hallCode: 'sports', title: '水上运动' },
  { code: 'sports.snow', hallCode: 'sports', title: '冰雪运动' },
  { code: 'sports.martial', hallCode: 'sports', title: '武术与搏击' },
  { code: 'sports.mindbody', hallCode: 'sports', title: '身心运动' },
  // 08 才艺 (LifeMuseum 22-Hall V1.1 §4.8)
  { code: 'talent.instrument', hallCode: 'talent', title: '乐器' },
  { code: 'talent.vocal', hallCode: 'talent', title: '声乐' },
  { code: 'talent.dance', hallCode: 'talent', title: '舞蹈' },
  { code: 'talent.stage', hallCode: 'talent', title: '舞台表演' },
  { code: 'talent.expression', hallCode: 'talent', title: '语言与表达' },
  { code: 'talent.craft', hallCode: 'talent', title: '手作与实用技能' },
  // 15 学习 (LifeMuseum 22-Hall V1.1 §4.15)
  { code: 'learning.subject', hallCode: 'learning', title: '学科' },
  { code: 'learning.language', hallCode: 'learning', title: '语言' },
  { code: 'learning.course', hallCode: 'learning', title: '课程与训练' },
  { code: 'learning.exam', hallCode: 'learning', title: '考试与证书' },
  { code: 'learning.project', hallCode: 'learning', title: '项目与研究' },
];

export interface ActivityPreset {
  readonly id: string;
  readonly hallCode: LifeLightHallCode;
  readonly categoryCode: string;
  readonly name: string;
  readonly iconKey: string;
}

function preset(
  hallCode: LifeLightHallCode,
  categoryCode: string,
  slug: string,
  name: string,
  iconKey: string,
): ActivityPreset {
  return { id: `act:${hallCode}:${slug}`, hallCode, categoryCode, name, iconKey };
}

export const LIFELIGHT_CATALOG: readonly ActivityPreset[] = [
  // 07 运动
  preset('sports', 'sports.running', 'running', '跑步', 'footprints'),
  preset('sports', 'sports.running', 'marathon', '马拉松', 'route'),
  preset('sports', 'sports.running', 'trail-running', '越野跑', 'mountain'),
  preset('sports', 'sports.ball', 'basketball', '篮球', 'circle'),
  preset('sports', 'sports.ball', 'badminton', '羽毛球', 'feather'),
  preset('sports', 'sports.ball', 'football', '足球', 'circle'),
  preset('sports', 'sports.ball', 'table-tennis', '乒乓球', 'circle'),
  preset('sports', 'sports.ball', 'tennis', '网球', 'circle'),
  preset('sports', 'sports.ball', 'volleyball', '排球', 'circle'),
  preset('sports', 'sports.ball', 'billiards', '台球', 'circle'),
  preset('sports', 'sports.fitness', 'strength', '力量训练', 'dumbbell'),
  preset('sports', 'sports.fitness', 'core', '核心训练', 'activity'),
  preset('sports', 'sports.fitness', 'stretching', '拉伸', 'activity'),
  preset('sports', 'sports.outdoor', 'hiking', '徒步', 'compass'),
  preset('sports', 'sports.outdoor', 'cycling', '骑行', 'bike'),
  preset('sports', 'sports.outdoor', 'climbing', '攀岩', 'mountain'),
  preset('sports', 'sports.outdoor', 'camping', '露营', 'tent'),
  preset('sports', 'sports.outdoor', 'skateboard', '滑板', 'wind'),
  preset('sports', 'sports.water', 'swimming', '游泳', 'waves'),
  preset('sports', 'sports.water', 'surfing', '冲浪', 'waves'),
  preset('sports', 'sports.water', 'paddleboard', '桨板', 'waves'),
  preset('sports', 'sports.snow', 'skiing', '滑雪', 'snowflake'),
  preset('sports', 'sports.snow', 'snowboard', '单板滑雪', 'snowflake'),
  preset('sports', 'sports.snow', 'skating', '滑冰', 'snowflake'),
  preset('sports', 'sports.martial', 'boxing', '拳击', 'shield'),
  preset('sports', 'sports.martial', 'taekwondo', '跆拳道', 'shield'),
  preset('sports', 'sports.mindbody', 'yoga', '瑜伽', 'sun'),
  preset('sports', 'sports.mindbody', 'pilates', '普拉提', 'sun'),
  preset('sports', 'sports.mindbody', 'taichi', '太极', 'sun'),

  // 08 才艺
  preset('talent', 'talent.instrument', 'piano', '钢琴', 'music'),
  preset('talent', 'talent.instrument', 'guitar', '吉他', 'music'),
  preset('talent', 'talent.instrument', 'violin', '小提琴', 'music'),
  preset('talent', 'talent.instrument', 'guzheng', '古筝', 'music'),
  preset('talent', 'talent.instrument', 'ukulele', '尤克里里', 'music'),
  preset('talent', 'talent.instrument', 'drums', '架子鼓', 'music'),
  preset('talent', 'talent.instrument', 'harmonica', '口琴', 'music'),
  preset('talent', 'talent.vocal', 'pop-vocal', '流行演唱', 'mic'),
  preset('talent', 'talent.vocal', 'choir', '合唱', 'mic'),
  preset('talent', 'talent.vocal', 'belcanto', '美声', 'mic'),
  preset('talent', 'talent.dance', 'hiphop', '街舞', 'sparkles'),
  preset('talent', 'talent.dance', 'jazz', '爵士舞', 'sparkles'),
  preset('talent', 'talent.dance', 'contemporary', '现代舞', 'sparkles'),
  preset('talent', 'talent.dance', 'classical-dance', '古典舞', 'sparkles'),
  preset('talent', 'talent.stage', 'theater', '戏剧', 'theater'),
  preset('talent', 'talent.stage', 'standup', '脱口秀', 'mic'),
  preset('talent', 'talent.stage', 'voice-acting', '配音', 'mic'),
  preset('talent', 'talent.expression', 'speech', '演讲', 'message'),
  preset('talent', 'talent.expression', 'writing', '写作', 'pen'),
  preset('talent', 'talent.expression', 'debate', '辩论', 'message'),
  preset('talent', 'talent.craft', 'baking', '烘焙', 'flame'),
  preset('talent', 'talent.craft', 'pottery', '陶艺', 'shapes'),
  preset('talent', 'talent.craft', 'floristry', '花艺', 'flower'),
  preset('talent', 'talent.craft', 'woodworking', '木工', 'hammer'),
  preset('talent', 'talent.craft', 'gardening', '园艺', 'sprout'),

  // 15 学习
  preset('learning', 'learning.subject', 'cs', '计算机', 'cpu'),
  preset('learning', 'learning.subject', 'math', '数学', 'sigma'),
  preset('learning', 'learning.subject', 'physics', '物理', 'atom'),
  preset('learning', 'learning.subject', 'history', '历史', 'book'),
  preset('learning', 'learning.subject', 'philosophy', '哲学', 'book'),
  preset('learning', 'learning.subject', 'psychology', '心理学', 'brain'),
  preset('learning', 'learning.subject', 'economics', '经济学', 'scale'),
  preset('learning', 'learning.subject', 'design-theory', '设计理论', 'palette'),
  preset('learning', 'learning.language', 'english', '英语', 'languages'),
  preset('learning', 'learning.language', 'japanese', '日语', 'languages'),
  preset('learning', 'learning.language', 'korean', '韩语', 'languages'),
  preset('learning', 'learning.language', 'french', '法语', 'languages'),
  preset('learning', 'learning.language', 'german', '德语', 'languages'),
  preset('learning', 'learning.course', 'self-study', '自学计划', 'graduation-cap'),
  preset('learning', 'learning.course', 'online-course', '在线课程', 'graduation-cap'),
  preset('learning', 'learning.course', 'topic-reading', '专题阅读', 'book'),
  preset('learning', 'learning.exam', 'language-exam', '语言考试', 'file-check'),
  preset('learning', 'learning.exam', 'pro-exam', '职业考试', 'file-check'),
  preset('learning', 'learning.project', 'personal-project', '个人项目', 'folder'),
  preset('learning', 'learning.project', 'research', '研究课题', 'microscope'),
  preset('learning', 'learning.project', 'portfolio', '作品集', 'layers'),
];

export function isLifeLightHallCode(code: string): code is LifeLightHallCode {
  return (LIFELIGHT_HALL_CODES as readonly string[]).includes(code);
}

export function validateOptionalIsoDate(value: string | null | undefined): string | null {
  const trimmed = value?.trim() || null;
  if (!trimmed) return null;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(trimmed) ||
    !Number.isFinite(Date.parse(`${trimmed}T00:00:00Z`)) ||
    new Date(`${trimmed}T00:00:00Z`).toISOString().slice(0, 10) !== trimmed
  ) {
    throw new RangeError('日期必须是真实的 YYYY-MM-DD 日期');
  }
  return trimmed;
}

export function createActivity(input: Activity): Activity {
  if (!isLifeLightHallCode(input.hallCode)) {
    throw new RangeError(`Unsupported LifeLight hall: ${input.hallCode}`);
  }
  const categoryCode = input.categoryCode.trim();
  if (!categoryCode || categoryCode.length > 80) {
    throw new RangeError('活动分类编码无效');
  }
  const name = input.name.trim();
  if (!name || name.length > 120) {
    throw new RangeError('活动名称需要 1 到 120 个字符');
  }
  if (input.sourceType !== 'system' && input.sourceType !== 'user') {
    throw new RangeError('活动来源类型无效');
  }
  if (input.sourceType === 'user' && !input.ownerProfileId) {
    throw new RangeError('自定义活动必须归属本地档案');
  }
  return {
    id: input.id,
    hallCode: input.hallCode,
    categoryCode,
    name,
    iconKey: input.iconKey?.trim() || null,
    sourceType: input.sourceType,
    ownerProfileId: input.ownerProfileId ?? null,
  };
}

export function createActivityRelation(input: UserActivityRelation): UserActivityRelation {
  if (!(ACTIVITY_RELATION_STATES as readonly string[]).includes(input.relationState)) {
    throw new RangeError(`Unsupported relation state: ${input.relationState}`);
  }
  const startedOn = validateOptionalIsoDate(input.startedOn);
  const endedOn = validateOptionalIsoDate(input.endedOn);
  if (startedOn && endedOn && endedOn < startedOn) {
    throw new RangeError('结束日期不能早于开始日期');
  }
  const note = input.note?.trim() || null;
  if (note && note.length > 4000) {
    throw new RangeError('关系备注最多 4000 个字符');
  }
  return {
    id: input.id,
    museumId: input.museumId,
    activityId: input.activityId,
    relationState: input.relationState,
    startedOn,
    endedOn,
    note,
  };
}

export function normalizeActivityMetrics(input?: ActivityMetrics | null): ActivityMetrics {
  if (!input) return {};
  const result: {
    kind?: ActivityRecordKind;
    title?: string | null;
    durationMinutes?: number | null;
    location?: string | null;
  } = {};
  if (input.kind) {
    if (!(ACTIVITY_RECORD_KINDS as readonly string[]).includes(input.kind)) {
      throw new RangeError('参与类型无效');
    }
    result.kind = input.kind;
  }
  const title = input.title?.trim() || null;
  if (title) {
    if (title.length > 120) throw new RangeError('记录标题最多 120 个字符');
    result.title = title;
  }
  if (input.durationMinutes !== undefined && input.durationMinutes !== null) {
    if (!Number.isInteger(input.durationMinutes) || input.durationMinutes < 1 || input.durationMinutes > 1440) {
      throw new RangeError('时长需要在 1 到 1440 分钟之间');
    }
    result.durationMinutes = input.durationMinutes;
  }
  const location = input.location?.trim() || null;
  if (location) {
    if (location.length > 120) throw new RangeError('地点最多 120 个字符');
    result.location = location;
  }
  return result;
}

export function parseActivityMetrics(json: string | null | undefined): ActivityMetrics {
  if (!json) return {};
  try {
    const parsed = JSON.parse(json) as Record<string, unknown>;
    const metrics: {
      kind?: ActivityRecordKind;
      title?: string | null;
      durationMinutes?: number | null;
      location?: string | null;
    } = {};
    if (typeof parsed.kind === 'string' && (ACTIVITY_RECORD_KINDS as readonly string[]).includes(parsed.kind)) {
      metrics.kind = parsed.kind as ActivityRecordKind;
    }
    if (typeof parsed.title === 'string' && parsed.title.trim()) metrics.title = parsed.title.trim();
    if (typeof parsed.durationMinutes === 'number' && Number.isFinite(parsed.durationMinutes)) {
      metrics.durationMinutes = Math.round(parsed.durationMinutes);
    }
    if (typeof parsed.location === 'string' && parsed.location.trim()) metrics.location = parsed.location.trim();
    return metrics;
  } catch {
    return {};
  }
}

export function serializeActivityMetrics(metrics: ActivityMetrics): string {
  return JSON.stringify(normalizeActivityMetrics(metrics));
}

export function createActivityRecord(input: ActivityRecord): ActivityRecord {
  if (!Number.isSafeInteger(input.occurredAt) || input.occurredAt <= 0) {
    throw new RangeError('请选择有效的参与时间');
  }
  try {
    new Intl.DateTimeFormat('en', { timeZone: input.timezoneId });
  } catch {
    throw new RangeError('时区无效');
  }
  const note = input.note?.trim() || null;
  if (note && note.length > 20_000) {
    throw new RangeError('记录内容最多 20000 个字符');
  }
  const metrics = normalizeActivityMetrics(input.metrics);
  return {
    id: input.id,
    relationId: input.relationId,
    memoryId: input.memoryId ?? null,
    occurredAt: input.occurredAt,
    timezoneId: input.timezoneId,
    note,
    metrics,
  };
}

const MS_PER_DAY = 86_400_000;

function round3(value: number): number {
  return Math.round(Math.max(0, Math.min(1, value)) * 1000) / 1000;
}

/**
 * Computes the LifeLight dual-axis illumination from real participation records.
 * - `historicalPresence` grows smoothly with participation and never resets to 0 on pause.
 * - `currentVitality` gently dims with elapsed time or paused/past state without punishing breaks.
 */
export function computeLifeLight(
  relation: Pick<UserActivityRelation, 'relationState'> | null,
  records: readonly Pick<ActivityRecord, 'occurredAt'>[],
  now: number,
): LifeLightMetrics {
  const recordCount = records.length;
  const lastOccurredAt = recordCount > 0
    ? records.reduce((max, record) => Math.max(max, record.occurredAt), records[0]!.occurredAt)
    : null;

  const historicalPresence = recordCount === 0
    ? 0
    : round3(1 - Math.exp(-recordCount / 6));

  let currentVitality = 0;
  if (relation) {
    if (recordCount === 0) {
      if (relation.relationState === 'active') currentVitality = 0.34;
      else if (relation.relationState === 'interested') currentVitality = 0.24;
      else if (relation.relationState === 'paused') currentVitality = 0.14;
      else currentVitality = 0.1;
    } else {
      const daysSince = lastOccurredAt === null ? 0 : Math.max(0, (now - lastOccurredAt) / MS_PER_DAY);
      const recency = Math.exp(-daysSince / 45);
      if (relation.relationState === 'active') {
        currentVitality = round3(Math.max(0.28, recency));
      } else if (relation.relationState === 'paused') {
        currentVitality = round3(Math.min(0.32, Math.max(0.14, recency * 0.45)));
      } else if (relation.relationState === 'past') {
        currentVitality = round3(Math.min(0.22, Math.max(0.1, recency * 0.3)));
      } else {
        currentVitality = round3(Math.max(0.24, Math.min(0.45, recency * 0.5)));
      }
    }
  } else if (recordCount > 0) {
    const daysSince = lastOccurredAt === null ? 0 : Math.max(0, (now - lastOccurredAt) / MS_PER_DAY);
    currentVitality = round3(Math.max(0.16, Math.exp(-daysSince / 45)));
  }

  let level: LifeLightLevel = 'unlit';
  if (recordCount >= 4 && currentVitality >= 0.45) level = 'radiant';
  else if (recordCount >= 1) level = 'glow';
  else if (relation) level = 'spark';

  return {
    historicalPresence,
    currentVitality,
    recordCount,
    lastOccurredAt,
    level,
  };
}
