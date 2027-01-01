/**
 * 19 社交 (social) — Private Local-First Important People, Companions & Shared Memories.
 * Per V1.1 §4.19 & §8.3: Strictly preserves local private relationship archives & shared
 * experiences; never exposes online stranger DMs, feeds, rankings, or visitor logs.
 */

export type SocialCircle =
  | 'family'
  | 'close_friend'
  | 'school_work'
  | 'companion'
  | 'community';

export const SOCIAL_CIRCLES: readonly {
  readonly code: SocialCircle;
  readonly label: string;
  readonly orbitRing: number;
}[] = [
  { code: 'family', label: '家人至亲', orbitRing: 1 },
  { code: 'close_friend', label: '挚友知己', orbitRing: 2 },
  { code: 'school_work', label: '师友与同僚', orbitRing: 3 },
  { code: 'companion', label: '同行伙伴', orbitRing: 4 },
  { code: 'community', label: '温暖社群', orbitRing: 5 },
] as const;

export const SOCIAL_CIRCLE_LABELS: Readonly<Record<SocialCircle, string>> = {
  family: '家人至亲',
  close_friend: '挚友知己',
  school_work: '师友与同僚',
  companion: '同行伙伴',
  community: '温暖社群',
};

export interface SocialSharedMemory {
  readonly id: string;
  readonly dateLabel: string;
  readonly title: string;
  readonly hallHint: string | null;
  readonly note: string | null;
}

export interface SocialRecordMetadata {
  readonly kind: 'social_entry';
  readonly circle: SocialCircle;
  readonly relationLabel: string;
  readonly metEraOrYear: string | null;
  readonly metStory: string | null;
  readonly cityOrBond: string | null;
  readonly gratitudeNote: string | null;
  readonly starredBond: boolean;
  readonly catalogId: string | null;
  readonly sharedMemories: readonly SocialSharedMemory[];
}

const VALID_CIRCLES = new Set<string>(SOCIAL_CIRCLES.map((c) => c.code));

function trimOpt(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
}

export function normalizeSocialMetadata(raw?: Record<string, unknown> | null): SocialRecordMetadata {
  const input = raw ?? {};
  const circle = typeof input.circle === 'string' && VALID_CIRCLES.has(input.circle)
    ? (input.circle as SocialCircle)
    : 'close_friend';

  const sharedMemories: SocialSharedMemory[] = [];
  if (Array.isArray(input.sharedMemories)) {
    for (const item of input.sharedMemories.slice(0, 60)) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const id = trimOpt(rec.id, 64);
      const title = trimOpt(rec.title, 120);
      if (!id || !title) continue;
      sharedMemories.push({
        id,
        dateLabel: trimOpt(rec.dateLabel, 32) ?? '',
        title,
        hallHint: trimOpt(rec.hallHint, 32),
        note: trimOpt(rec.note, 300),
      });
    }
  }

  return {
    kind: 'social_entry',
    circle,
    relationLabel: trimOpt(input.relationLabel, 40) ?? SOCIAL_CIRCLE_LABELS[circle],
    metEraOrYear: trimOpt(input.metEraOrYear, 40),
    metStory: trimOpt(input.metStory, 240),
    cityOrBond: trimOpt(input.cityOrBond, 60),
    gratitudeNote: trimOpt(input.gratitudeNote, 300),
    starredBond: Boolean(input.starredBond),
    catalogId: trimOpt(input.catalogId, 80),
    sharedMemories,
  };
}
