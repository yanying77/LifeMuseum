import type {
  LocalStore,
  MediaAssetPort,
  MediaBindingRepository,
  MediaFilePort,
  MediaRole,
  MemoryRepository,
} from '@lifemuseum/contracts';
import {
  normalizeMusicMetadata,
  type Memory,
  type MusicKind,
  type MusicRecordMetadata,
  type MusicRelationState,
  type VinylStyle,
} from '@lifemuseum/domain';
import { importMedia } from './media';

export interface MusicPorts {
  readonly store: LocalStore;
  readonly memories: MemoryRepository;
  readonly mediaAssets: MediaAssetPort;
  readonly mediaBindings: MediaBindingRepository;
  newId(): string;
  now(): number;
}

export interface MusicEntry {
  readonly id: string;
  readonly museumId: string;
  readonly title: string;
  readonly note: string | null;
  readonly occurredAt: number;
  readonly timezoneId: string;
  readonly metadata: MusicRecordMetadata;
  readonly media: readonly {
    readonly bindingId: string;
    readonly assetId: string;
    readonly role: MediaRole;
    readonly caption: string | null;
  }[];
}

export interface SaveMusicEntryInput {
  readonly museumId: string;
  readonly entryId?: string;
  readonly title: string;
  readonly note?: string | null;
  readonly occurredAt?: number;
  readonly timezoneId: string;
  readonly catalogId?: string | null;
  readonly artist?: string;
  readonly albumName?: string | null;
  readonly releaseYear?: number | null;
  readonly musicKind?: MusicKind;
  readonly genre?: string | null;
  readonly relationState?: MusicRelationState;
  readonly playlistName?: string | null;
  readonly rating?: number | null;
  readonly liveVenue?: string | null;
  readonly vinylStyle?: VinylStyle;
  readonly moodTag?: string | null;
}

function toMusicEntry(
  memory: Memory,
  bindings: readonly { id: string; assetId: string; role: MediaRole; caption: string | null }[],
): MusicEntry {
  return {
    id: memory.id,
    museumId: memory.museumId,
    title: memory.title?.trim() || '未命名唱片',
    note: memory.summary,
    occurredAt: memory.occurredAtStart ?? 0,
    timezoneId: memory.timezoneId ?? 'Asia/Shanghai',
    metadata: normalizeMusicMetadata(memory.extension),
    media: bindings.map((b) => ({
      bindingId: b.id,
      assetId: b.assetId,
      role: b.role,
      caption: b.caption,
    })),
  };
}

/** Creates or updates a music record, playlist entry, or live concert memory in hall 'music'. */
export async function saveMusicEntry(
  ports: MusicPorts,
  input: SaveMusicEntryInput,
): Promise<MusicEntry> {
  const title = input.title.trim();
  if (!title || title.length > 200) {
    throw new RangeError('请填写 1 至 200 字的曲目、专辑或演出名称');
  }
  const note = input.note?.trim() || null;
  if (note && note.length > 20_000) {
    throw new RangeError('音乐手记最多 20000 字');
  }

  let existing: Memory | null = null;
  if (input.entryId) {
    existing = await ports.memories.findById(input.entryId);
    if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'music') {
      throw new Error('该音乐记录不存在或已移入垃圾箱');
    }
  } else if (input.catalogId) {
    const all = await ports.memories.listForMuseum(input.museumId, { hallCode: 'music', trashed: false });
    existing = all.find((m) => normalizeMusicMetadata(m.extension).catalogId === input.catalogId) ?? null;
  }

  const prevMeta = existing ? normalizeMusicMetadata(existing.extension) : null;
  const metadata = normalizeMusicMetadata({
    catalogId: input.catalogId !== undefined ? input.catalogId : prevMeta?.catalogId ?? null,
    artist: input.artist !== undefined ? input.artist : prevMeta?.artist ?? '佚名音乐人',
    albumName: input.albumName !== undefined ? input.albumName : prevMeta?.albumName ?? null,
    releaseYear: input.releaseYear !== undefined ? input.releaseYear : prevMeta?.releaseYear ?? null,
    musicKind: input.musicKind ?? prevMeta?.musicKind ?? 'album',
    genre: input.genre !== undefined ? input.genre : prevMeta?.genre ?? null,
    relationState: input.relationState ?? prevMeta?.relationState ?? 'listened',
    playlistName: input.playlistName !== undefined ? input.playlistName : prevMeta?.playlistName ?? null,
    rating: input.rating !== undefined ? input.rating : prevMeta?.rating ?? null,
    liveVenue: input.liveVenue !== undefined ? input.liveVenue : prevMeta?.liveVenue ?? null,
    vinylStyle: input.vinylStyle ?? prevMeta?.vinylStyle ?? 'midnight_gold',
    moodTag: input.moodTag !== undefined ? input.moodTag : prevMeta?.moodTag ?? null,
  });

  const memory: Memory = {
    id: existing?.id ?? ports.newId(),
    museumId: input.museumId,
    hallCode: 'music',
    title,
    summary: note !== null || input.note !== undefined ? note : (existing?.summary ?? null),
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
  return toMusicEntry(memory, bindings);
}

export async function importMusicMedia<Source>(
  ports: MusicPorts,
  input: {
    readonly museumId: string;
    readonly entryId: string;
    readonly source: Source;
    readonly files: MediaFilePort<Source>;
  },
): Promise<{ assetId: string; reused: boolean }> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId) {
    throw new Error('音乐记录不存在或已移入垃圾箱');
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

export async function listMusicEntries(
  ports: Pick<MusicPorts, 'memories' | 'mediaBindings'>,
  museumId: string,
  options?: { readonly trashed?: boolean },
): Promise<readonly MusicEntry[]> {
  const memories = await ports.memories.listForMuseum(museumId, {
    hallCode: 'music',
    trashed: options?.trashed === true,
  });
  const entries = await Promise.all(
    memories.map(async (memory) => {
      const bindings = await ports.mediaBindings.listForEntity('memory', memory.id);
      return toMusicEntry(memory, bindings);
    }),
  );
  return entries.sort((a, b) => b.occurredAt - a.occurredAt);
}

export async function setMusicEntryTrashed(
  ports: Pick<MusicPorts, 'store' | 'memories'>,
  input: { readonly museumId: string; readonly entryId: string; readonly trashed: boolean },
): Promise<void> {
  await ports.store.transaction(async (tx) => {
    const existing = await ports.memories.findById(input.entryId, true);
    if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'music') {
      throw new Error('音乐记录不存在或不属于当前博物馆');
    }
    await ports.memories.setTrashed(existing.id, input.trashed, tx);
  });
}
