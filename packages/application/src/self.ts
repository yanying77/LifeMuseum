import type { LocalStore, MemoryRepository } from '@lifemuseum/contracts';
import {
  normalizeSelfIdentityMetadata,
  type Memory,
  type SelfEraMilestone,
  type SelfIdentityMetadata,
} from '@lifemuseum/domain';

export interface SelfPorts {
  readonly store: LocalStore;
  readonly memories: MemoryRepository;
  newId(): string;
  now(): number;
}

export interface SelfIdentityRecord {
  readonly id: string | null;
  readonly museumId: string;
  readonly updatedAt: number | null;
  readonly metadata: SelfIdentityMetadata;
}

export interface SaveSelfIdentityInput {
  readonly museumId: string;
  readonly timezoneId: string;
  readonly motto?: string | null;
  readonly currentChapter?: string | null;
  readonly mbti?: string | null;
  readonly zodiac?: string | null;
  readonly homeCity?: string | null;
  readonly lifeKeywords?: readonly string[];
  readonly eraMilestones?: readonly SelfEraMilestone[];
}

async function findSelfMemory(
  memories: MemoryRepository,
  museumId: string,
): Promise<Memory | null> {
  const rows = await memories.listForMuseum(museumId, { hallCode: 'self', trashed: false });
  return rows.find((m) => m.extension?.kind === 'self_identity') ?? null;
}

/** Reads the curator's personal identity dossier (returns clean defaults if never edited). */
export async function getSelfIdentity(
  ports: Pick<SelfPorts, 'memories'>,
  museumId: string,
): Promise<SelfIdentityRecord> {
  const existing = await findSelfMemory(ports.memories, museumId);
  return {
    id: existing?.id ?? null,
    museumId,
    updatedAt: existing?.occurredAtStart ?? null,
    metadata: normalizeSelfIdentityMetadata(existing?.extension),
  };
}

/** Upserts the curator's personal identity dossier in hall 'self' without touching schema. */
export async function saveSelfIdentity(
  ports: SelfPorts,
  input: SaveSelfIdentityInput,
): Promise<SelfIdentityRecord> {
  const existing = await findSelfMemory(ports.memories, input.museumId);
  const prev = normalizeSelfIdentityMetadata(existing?.extension);
  const metadata = normalizeSelfIdentityMetadata({
    motto: input.motto !== undefined ? input.motto : prev.motto,
    currentChapter: input.currentChapter !== undefined ? input.currentChapter : prev.currentChapter,
    mbti: input.mbti !== undefined ? input.mbti : prev.mbti,
    zodiac: input.zodiac !== undefined ? input.zodiac : prev.zodiac,
    homeCity: input.homeCity !== undefined ? input.homeCity : prev.homeCity,
    lifeKeywords: input.lifeKeywords !== undefined ? input.lifeKeywords : prev.lifeKeywords,
    eraMilestones: input.eraMilestones !== undefined ? input.eraMilestones : prev.eraMilestones,
  });

  const now = ports.now();
  const memory: Memory = {
    id: existing?.id ?? ports.newId(),
    museumId: input.museumId,
    hallCode: 'self',
    title: metadata.currentChapter ?? '馆长个人档案',
    summary: metadata.motto,
    occurredAtStart: now,
    occurredAtEnd: null,
    timezoneId: input.timezoneId.trim() || 'Asia/Shanghai',
    precision: 'exact',
    visibility: 'private',
    extension: { ...metadata },
  };

  await ports.store.transaction(async (tx) => {
    await ports.memories.save(memory, tx);
  });

  return {
    id: memory.id,
    museumId: input.museumId,
    updatedAt: now,
    metadata,
  };
}

/** Appends a landmark life era milestone to the curator's personal identity profile. */
export async function addSelfEraMilestone(
  ports: SelfPorts,
  input: {
    readonly museumId: string;
    readonly timezoneId: string;
    readonly year: number;
    readonly title: string;
    readonly detail?: string | null;
  },
): Promise<SelfIdentityRecord> {
  const title = input.title.trim();
  if (!title || title.length > 140) {
    throw new RangeError('大事记标题需在 1 至 140 字以内');
  }
  if (!Number.isInteger(input.year) || input.year < 1900 || input.year > 2150) {
    throw new RangeError('请填写 1900 至 2150 之间的有效年份');
  }
  const current = await getSelfIdentity(ports, input.museumId);
  const next: SelfEraMilestone = {
    id: ports.newId(),
    year: input.year,
    title,
    detail: input.detail?.trim().slice(0, 400) || null,
    createdAt: ports.now(),
  };
  return saveSelfIdentity(ports, {
    museumId: input.museumId,
    timezoneId: input.timezoneId,
    eraMilestones: [next, ...current.metadata.eraMilestones],
  });
}

export async function removeSelfEraMilestone(
  ports: SelfPorts,
  input: { readonly museumId: string; readonly timezoneId: string; readonly milestoneId: string },
): Promise<SelfIdentityRecord> {
  const current = await getSelfIdentity(ports, input.museumId);
  return saveSelfIdentity(ports, {
    museumId: input.museumId,
    timezoneId: input.timezoneId,
    eraMilestones: current.metadata.eraMilestones.filter((m) => m.id !== input.milestoneId),
  });
}
