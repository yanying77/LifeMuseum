/**
 * 12 穿搭 (fashion) · 13 收藏 (collection) · 14 科技 (technology)
 * Shared Possession & Lifestyle Object metadata stored inside memory.extension_json.
 * Zero core DB schema changes; strictly preserves local-first privacy (no mandatory price/wealth scoring).
 */

export type ObjectHallCode = 'fashion' | 'collection' | 'technology';

export function isObjectHallCode(code: string): code is ObjectHallCode {
  return code === 'fashion' || code === 'collection' || code === 'technology';
}

export const OBJECT_HALL_TITLES: Readonly<Record<ObjectHallCode, string>> = {
  fashion: '穿搭',
  collection: '收藏',
  technology: '科技',
};

export const FASHION_CATEGORIES = [
  '服装',
  '鞋履',
  '包袋配饰',
  '美妆香氛',
  '穿搭造型',
  '个人风格',
] as const;

export const COLLECTION_CATEGORIES = [
  '书籍唱片',
  '影视周边',
  '手办模型',
  '相机胶片',
  '艺术纪念品',
  '家族物件',
  '自然风物',
] as const;

export const TECH_CATEGORIES = [
  '主力设备',
  '软件与工具',
  '编程与 AI',
  'DIY 与桌搭',
  '音频影像',
  '网络与存储',
] as const;

export type ObjectPossessionStatus = 'keeping' | 'daily_driver' | 'archived' | 'gifted' | 'retired';

export const OBJECT_STATUS_LABELS: Readonly<Record<ObjectPossessionStatus, string>> = {
  keeping: '珍藏中',
  daily_driver: '常用主力',
  archived: '封存纪念',
  gifted: '已转赠',
  retired: '已退役',
};

export type AcquisitionSource =
  | 'purchased'
  | 'gifted'
  | 'inherited'
  | 'travel_souvenir'
  | 'crafted'
  | 'exchanged';

export const ACQUISITION_LABELS: Readonly<Record<AcquisitionSource, string>> = {
  purchased: '自购入手',
  gifted: '亲友赠予',
  inherited: '家族传承',
  travel_souvenir: '旅途带回',
  crafted: '亲手制作',
  exchanged: '同好交换',
};

export type SpecimenPalette =
  | 'obsidian'
  | 'amber'
  | 'emerald'
  | 'cobalt'
  | 'crimson'
  | 'porcelain'
  | 'titanium'
  | 'sandstone';

export interface ObjectProvenanceStep {
  readonly id: string;
  readonly dateLabel: string;
  readonly eventLabel: string;
  readonly note: string | null;
}

export interface ObjectRecordMetadata {
  readonly kind: 'object_entry';
  readonly hallCode: ObjectHallCode;
  readonly category: string;
  readonly brandOrMaker: string | null;
  readonly modelOrSpec: string | null;
  readonly styleOrEra: string | null;
  readonly collectionSet: string | null;
  readonly acquiredYear: number | null;
  readonly acquisitionSource: AcquisitionSource;
  readonly status: ObjectPossessionStatus;
  readonly signaturePiece: boolean;
  readonly palette: SpecimenPalette;
  readonly catalogId: string | null;
  readonly provenance: readonly ObjectProvenanceStep[];
}

const VALID_STATUSES = new Set<string>(['keeping', 'daily_driver', 'archived', 'gifted', 'retired']);
const VALID_SOURCES = new Set<string>(['purchased', 'gifted', 'inherited', 'travel_souvenir', 'crafted', 'exchanged']);
const VALID_PALETTES = new Set<string>([
  'obsidian', 'amber', 'emerald', 'cobalt', 'crimson', 'porcelain', 'titanium', 'sandstone',
]);

function trimOpt(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.trim();
  return cleaned ? cleaned.slice(0, max) : null;
}

export function defaultCategoryForObjectHall(hallCode: ObjectHallCode): string {
  if (hallCode === 'fashion') return FASHION_CATEGORIES[0];
  if (hallCode === 'collection') return COLLECTION_CATEGORIES[0];
  return TECH_CATEGORIES[0];
}

export function normalizeObjectMetadata(
  hallCode: ObjectHallCode,
  raw?: Record<string, unknown> | null,
): ObjectRecordMetadata {
  const input = raw ?? {};
  const status = typeof input.status === 'string' && VALID_STATUSES.has(input.status)
    ? (input.status as ObjectPossessionStatus)
    : hallCode === 'technology'
      ? 'daily_driver'
      : 'keeping';
  const acquisitionSource = typeof input.acquisitionSource === 'string' && VALID_SOURCES.has(input.acquisitionSource)
    ? (input.acquisitionSource as AcquisitionSource)
    : 'purchased';
  const palette = typeof input.palette === 'string' && VALID_PALETTES.has(input.palette)
    ? (input.palette as SpecimenPalette)
    : hallCode === 'fashion'
      ? 'porcelain'
      : hallCode === 'collection'
        ? 'amber'
        : 'titanium';

  const yearRaw = typeof input.acquiredYear === 'number' ? input.acquiredYear : Number(input.acquiredYear);
  const acquiredYear = Number.isInteger(yearRaw) && yearRaw >= 1900 && yearRaw <= 2150 ? yearRaw : null;

  const provenance: ObjectProvenanceStep[] = [];
  if (Array.isArray(input.provenance)) {
    for (const item of input.provenance.slice(0, 40)) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const id = trimOpt(rec.id, 64);
      const eventLabel = trimOpt(rec.eventLabel, 80);
      if (!id || !eventLabel) continue;
      provenance.push({
        id,
        dateLabel: trimOpt(rec.dateLabel, 32) ?? '',
        eventLabel,
        note: trimOpt(rec.note, 240),
      });
    }
  }

  return {
    kind: 'object_entry',
    hallCode,
    category: trimOpt(input.category, 40) ?? defaultCategoryForObjectHall(hallCode),
    brandOrMaker: trimOpt(input.brandOrMaker, 80),
    modelOrSpec: trimOpt(input.modelOrSpec, 100),
    styleOrEra: trimOpt(input.styleOrEra, 60),
    collectionSet: trimOpt(input.collectionSet, 80),
    acquiredYear,
    acquisitionSource,
    status,
    signaturePiece: Boolean(input.signaturePiece),
    palette,
    catalogId: trimOpt(input.catalogId, 80),
    provenance,
  };
}
