import type {
  LocalStore,
  MediaAssetPort,
  MediaBindingRepository,
  MediaFilePort,
  MediaRole,
  MemoryRepository,
} from '@lifemuseum/contracts';
import {
  normalizeSocialMetadata,
  type Memory,
  type SocialCircle,
  type SocialRecordMetadata,
  type SocialSharedMemory,
} from '@lifemuseum/domain';
import { importMedia } from './media';

export interface SocialPorts {
  readonly store: LocalStore;
  readonly memories: MemoryRepository;
  readonly mediaAssets: MediaAssetPort;
  readonly mediaBindings: MediaBindingRepository;
  newId(): string;
  now(): number;
}

export interface SocialEntry {
  readonly id: string;
  readonly museumId: string;
  readonly name: string;
  readonly story: string | null;
  readonly recordedAt: number;
  readonly metadata: SocialRecordMetadata;
  readonly media: readonly { assetId: string; role: MediaRole; caption: string | null }[];
}

export interface SaveSocialEntryInput {
  readonly museumId: string;
  readonly entryId?: string;
  readonly catalogId?: string | null;
  readonly name: string;
  readonly story?: string | null;
  readonly circle?: SocialCircle;
  readonly relationLabel?: string;
  readonly metEraOrYear?: string | null;
  readonly metStory?: string | null;
  readonly cityOrBond?: string | null;
  readonly gratitudeNote?: string | null;
  readonly starredBond?: boolean;
  readonly sharedMemories?: readonly SocialSharedMemory[];
  readonly timezoneId: string;
}

async function hydrateSocial(
  ports: Pick<SocialPorts, 'mediaBindings'>,
  memory: Memory,
): Promise<SocialEntry> {
  const bindings = await ports.mediaBindings.listForEntity('memory', memory.id);
  return {
    id: memory.id,
    museumId: memory.museumId,
    name: memory.title ?? '同行者',
    story: memory.summary,
    recordedAt: memory.occurredAtStart ?? 0,
    metadata: normalizeSocialMetadata(memory.extension),
    media: bindings.map((b) => ({ assetId: b.assetId, role: b.role, caption: b.caption })),
  };
}

export async function listSocialEntries(
  ports: Pick<SocialPorts, 'memories' | 'mediaBindings'>,
  museumId: string,
  options?: { readonly trashed?: boolean },
): Promise<readonly SocialEntry[]> {
  const rows = await ports.memories.listForMuseum(museumId, {
    hallCode: 'social',
    trashed: options?.trashed ?? false,
  });
  const matching = rows.filter((m) => m.extension?.kind === 'social_entry');
  const hydrated = await Promise.all(matching.map((m) => hydrateSocial(ports, m)));
  return hydrated.sort((a, b) => Number(b.metadata.starredBond) - Number(a.metadata.starredBond) || b.recordedAt - a.recordedAt);
}

export async function saveSocialEntry(
  ports: SocialPorts,
  input: SaveSocialEntryInput,
): Promise<SocialEntry> {
  const name = input.name.trim();
  if (!name || name.length > 80) {
    throw new RangeError('称呼或姓名需在 1 至 80 字以内');
  }
  const story = input.story?.trim() ? input.story.trim().slice(0, 12_000) : null;

  let existing: Memory | null = null;
  if (input.entryId) {
    const found = await ports.memories.findById(input.entryId, true);
    if (found && found.museumId === input.museumId && found.hallCode === 'social') {
      existing = found;
    }
  } else if (input.catalogId) {
    const all = await ports.memories.listForMuseum(input.museumId, { hallCode: 'social', trashed: false });
    existing = all.find(
      (m) => m.extension?.kind === 'social_entry' && m.extension.catalogId === input.catalogId,
    ) ?? null;
  }

  const prev = existing ? normalizeSocialMetadata(existing.extension) : null;
  const metadata = normalizeSocialMetadata({
    circle: input.circle ?? prev?.circle,
    relationLabel: input.relationLabel ?? prev?.relationLabel,
    metEraOrYear: input.metEraOrYear !== undefined ? input.metEraOrYear : prev?.metEraOrYear,
    metStory: input.metStory !== undefined ? input.metStory : prev?.metStory,
    cityOrBond: input.cityOrBond !== undefined ? input.cityOrBond : prev?.cityOrBond,
    gratitudeNote: input.gratitudeNote !== undefined ? input.gratitudeNote : prev?.gratitudeNote,
    starredBond: input.starredBond !== undefined ? input.starredBond : (prev?.starredBond ?? false),
    catalogId: input.catalogId !== undefined ? input.catalogId : prev?.catalogId,
    sharedMemories: input.sharedMemories ?? prev?.sharedMemories ?? [],
  });

  const memory: Memory = {
    id: existing?.id ?? ports.newId(),
    museumId: input.museumId,
    hallCode: 'social',
    title: name,
    summary: story !== null ? story : (existing?.summary ?? null),
    occurredAtStart: existing?.occurredAtStart ?? ports.now(),
    occurredAtEnd: null,
    timezoneId: input.timezoneId.trim() || existing?.timezoneId || 'Asia/Shanghai',
    precision: 'exact',
    visibility: 'private',
    extension: { ...metadata },
  };

  await ports.store.transaction(async (tx) => {
    await ports.memories.save(memory, tx);
  });
  return hydrateSocial(ports, memory);
}

export async function addSocialSharedMemory(
  ports: SocialPorts,
  input: {
    readonly museumId: string;
    readonly entryId: string;
    readonly dateLabel: string;
    readonly title: string;
    readonly hallHint?: string | null;
    readonly note?: string | null;
  },
): Promise<SocialEntry> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'social') {
    throw new Error('人物档案不存在或已移入回收站');
  }
  const title = input.title.trim();
  if (!title || title.length > 120) throw new RangeError('共同经历标题需在 1 至 120 字以内');
  const prev = normalizeSocialMetadata(existing.extension);
  const shared: SocialSharedMemory = {
    id: ports.newId(),
    dateLabel: input.dateLabel.trim().slice(0, 32) || new Date(ports.now()).toISOString().slice(0, 10),
    title,
    hallHint: input.hallHint?.trim().slice(0, 32) || null,
    note: input.note?.trim().slice(0, 300) || null,
  };
  const nextMeta = normalizeSocialMetadata({
    ...prev,
    sharedMemories: [shared, ...prev.sharedMemories],
  });
  const updated: Memory = { ...existing, extension: { ...nextMeta } };
  await ports.store.transaction(async (tx) => {
    await ports.memories.save(updated, tx);
  });
  return hydrateSocial(ports, updated);
}

export async function removeSocialSharedMemory(
  ports: SocialPorts,
  input: { readonly museumId: string; readonly entryId: string; readonly sharedId: string },
): Promise<SocialEntry> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'social') {
    throw new Error('人物档案不存在或已移入回收站');
  }
  const prev = normalizeSocialMetadata(existing.extension);
  const nextMeta = normalizeSocialMetadata({
    ...prev,
    sharedMemories: prev.sharedMemories.filter((s) => s.id !== input.sharedId),
  });
  const updated: Memory = { ...existing, extension: { ...nextMeta } };
  await ports.store.transaction(async (tx) => {
    await ports.memories.save(updated, tx);
  });
  return hydrateSocial(ports, updated);
}

export async function importSocialMedia<Source>(
  ports: SocialPorts,
  input: {
    readonly museumId: string;
    readonly entryId: string;
    readonly source: Source;
    readonly files: MediaFilePort<Source>;
    readonly caption?: string;
  },
): Promise<{ assetId: string; reused: boolean }> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'social') {
    throw new Error('人物档案不存在或已移入回收站');
  }
  const { asset, reused } = await importMedia(input.museumId, input.source, input.files, ports.mediaAssets);
  await ports.store.transaction(async (tx) => {
    const bindings = await ports.mediaBindings.listForEntity('memory', existing.id);
    if (bindings.some((b) => b.assetId === asset.id)) return;
    await ports.mediaBindings.attach({
      id: ports.newId(),
      museumId: input.museumId,
      assetId: asset.id,
      entityType: 'memory',
      entityId: existing.id,
      role: 'attachment',
      sortOrder: bindings.length,
      caption: input.caption,
    }, tx);
  });
  return { assetId: asset.id, reused };
}

export async function setSocialEntryTrashed(
  ports: Pick<SocialPorts, 'store' | 'memories'>,
  input: { readonly museumId: string; readonly entryId: string; readonly trashed: boolean },
): Promise<void> {
  await ports.store.transaction(async (tx) => {
    const existing = await ports.memories.findById(input.entryId, true);
    if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'social') {
      throw new Error('人物档案不存在或不属于当前博物馆');
    }
    await ports.memories.setTrashed(existing.id, input.trashed, tx);
  });
}
