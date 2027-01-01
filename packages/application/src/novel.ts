import type {
  LocalStore,
  MediaAssetPort,
  MediaBindingRepository,
  MediaFilePort,
  MediaRole,
  MemoryRepository,
} from '@lifemuseum/contracts';
import {
  normalizeNovelMetadata,
  type BookSpinePalette,
  type Memory,
  type NovelCategory,
  type NovelExcerpt,
  type NovelRecordMetadata,
  type NovelRelationState,
} from '@lifemuseum/domain';
import { importMedia } from './media';

export interface NovelPorts {
  readonly store: LocalStore;
  readonly memories: MemoryRepository;
  readonly mediaAssets: MediaAssetPort;
  readonly mediaBindings: MediaBindingRepository;
  newId(): string;
  now(): number;
}

export interface NovelEntry {
  readonly id: string;
  readonly museumId: string;
  readonly title: string;
  readonly review: string | null;
  readonly occurredAt: number;
  readonly timezoneId: string;
  readonly metadata: NovelRecordMetadata;
  readonly media: readonly {
    readonly bindingId: string;
    readonly assetId: string;
    readonly role: MediaRole;
    readonly caption: string | null;
  }[];
}

export interface SaveNovelEntryInput {
  readonly museumId: string;
  readonly entryId?: string;
  readonly title: string;
  readonly review?: string | null;
  readonly occurredAt?: number;
  readonly timezoneId: string;
  readonly catalogId?: string | null;
  readonly author?: string | null;
  readonly category?: NovelCategory;
  readonly relationState?: NovelRelationState;
  readonly rating?: number | null;
  readonly readCount?: number;
  readonly favorite?: boolean;
  readonly spinePalette?: BookSpinePalette;
  readonly readingScene?: string | null;
  readonly excerpts?: readonly NovelExcerpt[];
}

function toNovelEntry(
  memory: Memory,
  bindings: readonly { id: string; assetId: string; role: MediaRole; caption: string | null }[],
): NovelEntry {
  return {
    id: memory.id,
    museumId: memory.museumId,
    title: memory.title?.trim() || '未命名藏书',
    review: memory.summary,
    occurredAt: memory.occurredAtStart ?? 0,
    timezoneId: memory.timezoneId ?? 'Asia/Shanghai',
    metadata: normalizeNovelMetadata(memory.extension),
    media: bindings.map((b) => ({
      bindingId: b.id,
      assetId: b.assetId,
      role: b.role,
      caption: b.caption,
    })),
  };
}

/** Creates or updates a personal novel record & reading notes in hall 'novel'. */
export async function saveNovelEntry(
  ports: NovelPorts,
  input: SaveNovelEntryInput,
): Promise<NovelEntry> {
  const title = input.title.trim();
  if (!title || title.length > 200) {
    throw new RangeError('请填写 1 至 200 字的小说书名');
  }
  const review = input.review?.trim() || null;
  if (review && review.length > 20_000) {
    throw new RangeError('书评内容最多 20000 字');
  }

  let existing: Memory | null = null;
  if (input.entryId) {
    existing = await ports.memories.findById(input.entryId);
    if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'novel') {
      throw new Error('该藏书记录不存在或已移入垃圾箱');
    }
  } else if (input.catalogId) {
    // Upsert by catalogId so quick-marking the same book from the catalog stays idempotent!
    const all = await ports.memories.listForMuseum(input.museumId, { hallCode: 'novel', trashed: false });
    existing = all.find((m) => normalizeNovelMetadata(m.extension).catalogId === input.catalogId) ?? null;
  }

  const prevMeta = existing ? normalizeNovelMetadata(existing.extension) : null;
  const metadata = normalizeNovelMetadata({
    catalogId: input.catalogId !== undefined ? input.catalogId : prevMeta?.catalogId ?? null,
    author: input.author !== undefined ? input.author : prevMeta?.author ?? null,
    category: input.category ?? prevMeta?.category ?? 'published',
    relationState: input.relationState ?? prevMeta?.relationState ?? 'read',
    rating: input.rating !== undefined ? input.rating : prevMeta?.rating ?? null,
    readCount: input.readCount !== undefined ? input.readCount : prevMeta?.readCount,
    favorite: input.favorite !== undefined ? input.favorite : prevMeta?.favorite ?? false,
    spinePalette: input.spinePalette ?? prevMeta?.spinePalette ?? 'burgundy',
    readingScene: input.readingScene !== undefined ? input.readingScene : prevMeta?.readingScene ?? null,
    excerpts: input.excerpts !== undefined ? input.excerpts : prevMeta?.excerpts ?? [],
  });

  const memory: Memory = {
    id: existing?.id ?? ports.newId(),
    museumId: input.museumId,
    hallCode: 'novel',
    title,
    summary: review !== null || input.review !== undefined ? review : (existing?.summary ?? null),
    occurredAtStart: input.occurredAt ?? existing?.occurredAtStart ?? ports.now(),
    occurredAtEnd: null,
    timezoneId: input.timezoneId.trim() || existing?.timezoneId || 'Asia/Shanghai',
    precision: 'exact',
    visibility: 'private',
    extension: { ...metadata },
  };

  await ports.store.transaction(async (tx) => {
    await ports.memories.save(memory, tx);
  });

  const bindings = await ports.mediaBindings.listForEntity('memory', memory.id);
  return toNovelEntry(memory, bindings);
}

/** Appends a literary quote excerpt to an existing novel record. */
export async function addNovelExcerpt(
  ports: NovelPorts,
  input: {
    readonly museumId: string;
    readonly entryId: string;
    readonly quote: string;
    readonly pageOrChapter?: string | null;
    readonly note?: string | null;
  },
): Promise<NovelEntry> {
  const quote = input.quote.trim();
  if (!quote || quote.length > 1000) {
    throw new RangeError('摘录金句需在 1 至 1000 字以内');
  }
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'novel') {
    throw new Error('藏书记录不存在或已移入垃圾箱');
  }
  const meta = normalizeNovelMetadata(existing.extension);
  const nextExcerpt: NovelExcerpt = {
    id: ports.newId(),
    quote,
    pageOrChapter: input.pageOrChapter?.trim().slice(0, 60) || null,
    note: input.note?.trim().slice(0, 500) || null,
    createdAt: ports.now(),
  };
  const updatedMeta: NovelRecordMetadata = {
    ...meta,
    excerpts: [nextExcerpt, ...meta.excerpts],
  };
  const updated: Memory = {
    ...existing,
    extension: { ...updatedMeta },
  };
  await ports.store.transaction(async (tx) => {
    await ports.memories.save(updated, tx);
  });
  const bindings = await ports.mediaBindings.listForEntity('memory', updated.id);
  return toNovelEntry(updated, bindings);
}

export async function removeNovelExcerpt(
  ports: NovelPorts,
  input: { readonly museumId: string; readonly entryId: string; readonly excerptId: string },
): Promise<NovelEntry> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'novel') {
    throw new Error('藏书记录不存在或已移入垃圾箱');
  }
  const meta = normalizeNovelMetadata(existing.extension);
  const updatedMeta: NovelRecordMetadata = {
    ...meta,
    excerpts: meta.excerpts.filter((item) => item.id !== input.excerptId),
  };
  const updated: Memory = { ...existing, extension: { ...updatedMeta } };
  await ports.store.transaction(async (tx) => {
    await ports.memories.save(updated, tx);
  });
  const bindings = await ports.mediaBindings.listForEntity('memory', updated.id);
  return toNovelEntry(updated, bindings);
}

export async function importNovelMedia<Source>(
  ports: NovelPorts,
  input: {
    readonly museumId: string;
    readonly entryId: string;
    readonly source: Source;
    readonly files: MediaFilePort<Source>;
  },
): Promise<{ assetId: string; reused: boolean }> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId) {
    throw new Error('藏书记录不存在或已移入垃圾箱');
  }
  const { asset, reused } = await importMedia(input.museumId, input.source, input.files, ports.mediaAssets);
  await ports.store.transaction(async (tx) => {
    const bindings = await ports.mediaBindings.listForEntity('memory', input.entryId);
    if (bindings.some((b) => b.assetId === asset.id)) return;
    await ports.mediaBindings.attach({
      id: ports.newId(),
      museumId: input.museumId,
      assetId: asset.id,
      entityType: 'memory',
      entityId: input.entryId,
      role: 'attachment',
      sortOrder: bindings.length,
    }, tx);
  });
  return { assetId: asset.id, reused };
}

export async function listNovelEntries(
  ports: Pick<NovelPorts, 'memories' | 'mediaBindings'>,
  museumId: string,
  options?: { readonly trashed?: boolean },
): Promise<readonly NovelEntry[]> {
  const memories = await ports.memories.listForMuseum(museumId, {
    hallCode: 'novel',
    trashed: options?.trashed === true,
  });
  const entries = await Promise.all(
    memories.map(async (memory) => {
      const bindings = await ports.mediaBindings.listForEntity('memory', memory.id);
      return toNovelEntry(memory, bindings);
    }),
  );
  return entries.sort((a, b) => b.occurredAt - a.occurredAt);
}

export async function setNovelEntryTrashed(
  ports: Pick<NovelPorts, 'store' | 'memories'>,
  input: { readonly museumId: string; readonly entryId: string; readonly trashed: boolean },
): Promise<void> {
  await ports.store.transaction(async (tx) => {
    const existing = await ports.memories.findById(input.entryId, true);
    if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'novel') {
      throw new Error('藏书记录不存在或不属于当前博物馆');
    }
    await ports.memories.setTrashed(existing.id, input.trashed, tx);
  });
}
