import type {
  LocalStore,
  MediaAssetPort,
  MediaBindingRepository,
  MediaFilePort,
  MediaRole,
  MemoryRepository,
} from '@lifemuseum/contracts';
import {
  normalizeGameMetadata,
  type CartridgeStyle,
  type GameMilestone,
  type GamePlatform,
  type GameRecordMetadata,
  type GameRelationState,
  type Memory,
} from '@lifemuseum/domain';
import { importMedia } from './media';

export interface GamingPorts {
  readonly store: LocalStore;
  readonly memories: MemoryRepository;
  readonly mediaAssets: MediaAssetPort;
  readonly mediaBindings: MediaBindingRepository;
  newId(): string;
  now(): number;
}

export interface GameEntry {
  readonly id: string;
  readonly museumId: string;
  readonly title: string;
  readonly review: string | null;
  readonly occurredAt: number;
  readonly timezoneId: string;
  readonly metadata: GameRecordMetadata;
  readonly media: readonly {
    readonly bindingId: string;
    readonly assetId: string;
    readonly role: MediaRole;
    readonly caption: string | null;
  }[];
}

export interface SaveGameEntryInput {
  readonly museumId: string;
  readonly entryId?: string;
  readonly title: string;
  readonly review?: string | null;
  readonly occurredAt?: number;
  readonly timezoneId: string;
  readonly catalogId?: string | null;
  readonly studio?: string | null;
  readonly releaseYear?: number | null;
  readonly platform?: GamePlatform;
  readonly genre?: string | null;
  readonly relationState?: GameRelationState;
  readonly playtimeHours?: number | null;
  readonly platinum?: boolean;
  readonly rating?: number | null;
  readonly cartridgeStyle?: CartridgeStyle;
  readonly milestones?: readonly GameMilestone[];
}

function toGameEntry(
  memory: Memory,
  bindings: readonly { id: string; assetId: string; role: MediaRole; caption: string | null }[],
): GameEntry {
  return {
    id: memory.id,
    museumId: memory.museumId,
    title: memory.title?.trim() || '未命名游戏卡带',
    review: memory.summary,
    occurredAt: memory.occurredAtStart ?? 0,
    timezoneId: memory.timezoneId ?? 'Asia/Shanghai',
    metadata: normalizeGameMetadata(memory.extension),
    media: bindings.map((b) => ({
      bindingId: b.id,
      assetId: b.assetId,
      role: b.role,
      caption: b.caption,
    })),
  };
}

/** Creates or updates a personal game cartridge record in hall 'gaming'. */
export async function saveGameEntry(
  ports: GamingPorts,
  input: SaveGameEntryInput,
): Promise<GameEntry> {
  const title = input.title.trim();
  if (!title || title.length > 200) {
    throw new RangeError('请填写 1 至 200 字的游戏名称');
  }
  const review = input.review?.trim() || null;
  if (review && review.length > 20_000) {
    throw new RangeError('游玩感悟最多 20000 字');
  }

  let existing: Memory | null = null;
  if (input.entryId) {
    existing = await ports.memories.findById(input.entryId);
    if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'gaming') {
      throw new Error('该游戏档案不存在或已移入垃圾箱');
    }
  } else if (input.catalogId) {
    const all = await ports.memories.listForMuseum(input.museumId, { hallCode: 'gaming', trashed: false });
    existing = all.find((m) => normalizeGameMetadata(m.extension).catalogId === input.catalogId) ?? null;
  }

  const prev = existing ? normalizeGameMetadata(existing.extension) : null;
  const relationState = input.relationState ?? prev?.relationState ?? 'completed';
  const metadata = normalizeGameMetadata({
    catalogId: input.catalogId !== undefined ? input.catalogId : prev?.catalogId ?? null,
    studio: input.studio !== undefined ? input.studio : prev?.studio ?? null,
    releaseYear: input.releaseYear !== undefined ? input.releaseYear : prev?.releaseYear ?? null,
    platform: input.platform ?? prev?.platform ?? 'pc',
    genre: input.genre !== undefined ? input.genre : prev?.genre ?? null,
    relationState,
    playtimeHours: input.playtimeHours !== undefined ? input.playtimeHours : prev?.playtimeHours ?? null,
    platinum: input.platinum !== undefined ? input.platinum : (relationState === 'platinum' ? true : prev?.platinum ?? false),
    rating: input.rating !== undefined ? input.rating : prev?.rating ?? null,
    cartridgeStyle: input.cartridgeStyle ?? prev?.cartridgeStyle ?? 'cyber_cyan',
    milestones: input.milestones !== undefined ? input.milestones : prev?.milestones ?? [],
  });

  const memory: Memory = {
    id: existing?.id ?? ports.newId(),
    museumId: input.museumId,
    hallCode: 'gaming',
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
  return toGameEntry(memory, bindings);
}

/** Appends a completion or achievement milestone to an existing game entry. */
export async function addGameMilestone(
  ports: GamingPorts,
  input: {
    readonly museumId: string;
    readonly entryId: string;
    readonly title: string;
    readonly achievedOn?: string | null;
    readonly note?: string | null;
  },
): Promise<GameEntry> {
  const title = input.title.trim();
  if (!title || title.length > 160) {
    throw new RangeError('里程碑名称需在 1 至 160 字以内');
  }
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'gaming') {
    throw new Error('游戏档案不存在或已移入垃圾箱');
  }
  const meta = normalizeGameMetadata(existing.extension);
  const milestone: GameMilestone = {
    id: ports.newId(),
    title,
    achievedOn: input.achievedOn?.trim().slice(0, 40) || null,
    note: input.note?.trim().slice(0, 500) || null,
    createdAt: ports.now(),
  };
  const updated: Memory = {
    ...existing,
    extension: { ...meta, milestones: [milestone, ...meta.milestones] },
  };
  await ports.store.transaction(async (tx) => {
    await ports.memories.save(updated, tx);
  });
  const bindings = await ports.mediaBindings.listForEntity('memory', updated.id);
  return toGameEntry(updated, bindings);
}

export async function removeGameMilestone(
  ports: GamingPorts,
  input: { readonly museumId: string; readonly entryId: string; readonly milestoneId: string },
): Promise<GameEntry> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'gaming') {
    throw new Error('游戏档案不存在或已移入垃圾箱');
  }
  const meta = normalizeGameMetadata(existing.extension);
  const updated: Memory = {
    ...existing,
    extension: { ...meta, milestones: meta.milestones.filter((m) => m.id !== input.milestoneId) },
  };
  await ports.store.transaction(async (tx) => {
    await ports.memories.save(updated, tx);
  });
  const bindings = await ports.mediaBindings.listForEntity('memory', updated.id);
  return toGameEntry(updated, bindings);
}

export async function importGameMedia<Source>(
  ports: GamingPorts,
  input: {
    readonly museumId: string;
    readonly entryId: string;
    readonly source: Source;
    readonly files: MediaFilePort<Source>;
    readonly role?: MediaRole;
  },
): Promise<{ assetId: string; reused: boolean }> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'gaming') {
    throw new Error('游戏档案不存在或已移入垃圾箱');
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
      role: input.role ?? 'attachment',
      sortOrder: bindings.length,
    }, tx);
  });
  return { assetId: asset.id, reused };
}

export async function listGameEntries(
  ports: Pick<GamingPorts, 'memories' | 'mediaBindings'>,
  museumId: string,
  options?: { readonly trashed?: boolean },
): Promise<readonly GameEntry[]> {
  const rows = await ports.memories.listForMuseum(museumId, {
    hallCode: 'gaming',
    trashed: options?.trashed === true,
  });
  const filtered = rows.filter((m) => m.extension?.kind === 'game_entry');
  const entries = await Promise.all(
    filtered.map(async (memory) => {
      const bindings = await ports.mediaBindings.listForEntity('memory', memory.id);
      return toGameEntry(memory, bindings);
    }),
  );
  return entries.sort((a, b) => b.occurredAt - a.occurredAt);
}

export async function setGameEntryTrashed(
  ports: Pick<GamingPorts, 'store' | 'memories'>,
  input: { readonly museumId: string; readonly entryId: string; readonly trashed: boolean },
): Promise<void> {
  await ports.store.transaction(async (tx) => {
    const existing = await ports.memories.findById(input.entryId, true);
    if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'gaming') {
      throw new Error('游戏档案不存在');
    }
    await ports.memories.setTrashed(existing.id, input.trashed, tx);
  });
}
