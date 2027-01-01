/**
 * 21 经历 (experience) — Life Firsts, Pivotal Nodes, Breakthroughs, Turning Points & Era Reviews.
 * Per V1.1 §4.21 & §5.3: Curates landmark life chapters alongside zero-duplication milestone
 * projections from across the museum.
 */

export type ExperienceKind =
  | 'first_time'
  | 'pivotal_node'
  | 'breakthrough'
  | 'turning_point'
  | 'era_review';

export const EXPERIENCE_KINDS: readonly {
  readonly code: ExperienceKind;
  readonly label: string;
  readonly badge: string;
}[] = [
  { code: 'first_time', label: '人生第一次', badge: 'FIRST' },
  { code: 'pivotal_node', label: '重要节点', badge: 'NODE' },
  { code: 'breakthrough', label: '成就与突破', badge: 'PEAK' },
  { code: 'turning_point', label: '挑战与转折', badge: 'TURN' },
  { code: 'era_review', label: '人生阶段回顾', badge: 'ERA' },
] as const;

export const EXPERIENCE_KIND_LABELS: Readonly<Record<ExperienceKind, string>> = {
  first_time: '人生第一次',
  pivotal_node: '重要节点',
  breakthrough: '成就与突破',
  turning_point: '挑战与转折',
  era_review: '人生阶段回顾',
};

export interface ExperienceRecordMetadata {
  readonly kind: 'experience_entry';
  readonly experienceKind: ExperienceKind;
  readonly chapterOrEra: string | null;
  readonly dateOrYearLabel: string | null;
  readonly placeLabel: string | null;
  readonly takeaway: string | null;
  readonly landmark: boolean;
  readonly catalogId: string | null;
}

const VALID_KINDS = new Set<string>(EXPERIENCE_KINDS.map((k) => k.code));

function trimOpt(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
}

export function normalizeExperienceMetadata(raw?: Record<string, unknown> | null): ExperienceRecordMetadata {
  const input = raw ?? {};
  const experienceKind = typeof input.experienceKind === 'string' && VALID_KINDS.has(input.experienceKind)
    ? (input.experienceKind as ExperienceKind)
    : 'pivotal_node';

  return {
    kind: 'experience_entry',
    experienceKind,
    chapterOrEra: trimOpt(input.chapterOrEra, 60),
    dateOrYearLabel: trimOpt(input.dateOrYearLabel, 32),
    placeLabel: trimOpt(input.placeLabel, 60),
    takeaway: trimOpt(input.takeaway, 300),
    landmark: input.landmark === undefined ? true : Boolean(input.landmark),
    catalogId: trimOpt(input.catalogId, 80),
  };
}
