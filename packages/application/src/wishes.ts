import type {
  GeoRelationRepository,
  GeoUnitRepository,
  LifeLightRepositories,
  LocalStore,
  MemoryRepository,
  UserWorkRelationRepository,
} from '@lifemuseum/contracts';
import {
  NOVEL_CATEGORIES,
  normalizeGameMetadata,
  normalizeMusicMetadata,
  normalizeNovelMetadata,
  normalizeWishMetadata,
  type Activity,
  type GeoUnit,
  type Memory,
  type UserActivityRelation,
  type UserGeoRelation,
  type WishDimension,
  type WishPriority,
  type WishRecordMetadata,
  type WishStatus,
} from '@lifemuseum/domain';

export interface WishPorts {
  readonly store: LocalStore;
  readonly memories: MemoryRepository;
  newId(): string;
  now(): number;
}

export interface WishProjectionPorts {
  readonly memories: MemoryRepository;
  readonly workRelations?: UserWorkRelationRepository;
  readonly geoRelations?: GeoRelationRepository;
  readonly geoUnits?: GeoUnitRepository;
  readonly lifelight?: LifeLightRepositories;
}

export interface WishEntry {
  readonly id: string;
  readonly museumId: string;
  readonly title: string;
  readonly note: string | null;
  readonly createdAt: number;
  readonly metadata: WishRecordMetadata;
}

export interface ProjectedWishItem {
  readonly id: string;
  readonly sourceKind: 'native' | 'travel' | 'cinema' | 'novel' | 'music' | 'gaming' | 'lifelight';
  readonly sourceHallCode: string;
  readonly sourceRoute: string;
  readonly sourceBadge: string;
  readonly dimension: WishDimension;
  readonly title: string;
  readonly subtitle: string | null;
  readonly note: string | null;
  readonly status: WishStatus;
  readonly priority: WishPriority;
  readonly targetYear: number | null;
  readonly createdAt: number;
  readonly fulfilledAt: number | null;
  readonly fulfillmentNote: string | null;
  readonly nativeEntryId: string | null;
}

export interface SaveWishEntryInput {
  readonly museumId: string;
  readonly entryId?: string;
  readonly catalogId?: string | null;
  readonly title: string;
  readonly note?: string | null;
  readonly dimension?: WishDimension;
  readonly status?: WishStatus;
  readonly priority?: WishPriority;
  readonly targetYear?: number | null;
  readonly linkedHallCode?: string | null;
  readonly whyItMatters?: string | null;
  readonly fulfillmentNote?: string | null;
  readonly timezoneId: string;
}

function hydrateWish(memory: Memory): WishEntry {
  return {
    id: memory.id,
    museumId: memory.museumId,
    title: memory.title ?? '人生星愿',
    note: memory.summary,
    createdAt: memory.occurredAtStart ?? 0,
    metadata: normalizeWishMetadata(memory.extension),
  };
}

export async function listWishEntries(
  ports: Pick<WishPorts, 'memories'>,
  museumId: string,
  options?: { readonly trashed?: boolean },
): Promise<readonly WishEntry[]> {
  const rows = await ports.memories.listForMuseum(museumId, {
    hallCode: 'wishes',
    trashed: options?.trashed ?? false,
  });
  return rows
    .filter((m) => m.extension?.kind === 'wish_entry')
    .map(hydrateWish)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveWishEntry(
  ports: WishPorts,
  input: SaveWishEntryInput,
): Promise<WishEntry> {
  const title = input.title.trim();
  if (!title || title.length > 160) {
    throw new RangeError('愿望标题需在 1 至 160 字以内');
  }
  const note = input.note?.trim() ? input.note.trim().slice(0, 6_000) : null;

  let existing: Memory | null = null;
  if (input.entryId) {
    const found = await ports.memories.findById(input.entryId, true);
    if (found && found.museumId === input.museumId && found.hallCode === 'wishes') {
      existing = found;
    }
  } else if (input.catalogId) {
    const all = await ports.memories.listForMuseum(input.museumId, { hallCode: 'wishes', trashed: false });
    existing = all.find(
      (m) => m.extension?.kind === 'wish_entry' && m.extension.catalogId === input.catalogId,
    ) ?? null;
  }

  const now = ports.now();
  const prev = existing ? normalizeWishMetadata(existing.extension) : null;
  const nextStatus = input.status ?? prev?.status ?? 'dreaming';
  const fulfilledAt = nextStatus === 'fulfilled'
    ? (prev?.fulfilledAt ?? now)
    : null;

  const metadata = normalizeWishMetadata({
    dimension: input.dimension ?? prev?.dimension ?? 'experience',
    status: nextStatus,
    priority: input.priority ?? prev?.priority ?? 'someday',
    targetYear: input.targetYear !== undefined ? input.targetYear : prev?.targetYear,
    linkedHallCode: input.linkedHallCode !== undefined ? input.linkedHallCode : prev?.linkedHallCode,
    whyItMatters: input.whyItMatters !== undefined ? input.whyItMatters : prev?.whyItMatters,
    fulfilledAt,
    fulfillmentNote: input.fulfillmentNote !== undefined ? input.fulfillmentNote : prev?.fulfillmentNote,
    catalogId: input.catalogId !== undefined ? input.catalogId : prev?.catalogId,
  });

  const memory: Memory = {
    id: existing?.id ?? ports.newId(),
    museumId: input.museumId,
    hallCode: 'wishes',
    title,
    summary: note !== null ? note : (existing?.summary ?? null),
    occurredAtStart: existing?.occurredAtStart ?? now,
    occurredAtEnd: fulfilledAt,
    timezoneId: input.timezoneId.trim() || existing?.timezoneId || 'Asia/Shanghai',
    precision: 'exact',
    visibility: 'private',
    extension: { ...metadata },
  };

  await ports.store.transaction(async (tx) => {
    await ports.memories.save(memory, tx);
  });
  return hydrateWish(memory);
}

/**
 * Celebrates and archives a native wish as fulfilled while preserving the
 * original wish timestamp, title, and "whyItMatters" intention history.
 */
export async function fulfillWishEntry(
  ports: WishPorts,
  input: {
    readonly museumId: string;
    readonly entryId: string;
    readonly fulfillmentNote?: string | null;
    readonly fulfilled?: boolean;
  },
): Promise<WishEntry> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'wishes') {
    throw new Error('愿望不存在或已移入回收站');
  }
  const prev = normalizeWishMetadata(existing.extension);
  const done = input.fulfilled ?? true;
  const now = ports.now();
  const nextMeta = normalizeWishMetadata({
    ...prev,
    status: done ? 'fulfilled' : 'dreaming',
    fulfilledAt: done ? (prev.fulfilledAt ?? now) : null,
    fulfillmentNote: done
      ? (input.fulfillmentNote !== undefined ? input.fulfillmentNote : prev.fulfillmentNote)
      : prev.fulfillmentNote,
  });
  const updated: Memory = {
    ...existing,
    occurredAtEnd: nextMeta.fulfilledAt,
    extension: { ...nextMeta },
  };
  await ports.store.transaction(async (tx) => {
    await ports.memories.save(updated, tx);
  });
  return hydrateWish(updated);
}

export async function setWishEntryTrashed(
  ports: Pick<WishPorts, 'store' | 'memories'>,
  input: { readonly museumId: string; readonly entryId: string; readonly trashed: boolean },
): Promise<void> {
  await ports.store.transaction(async (tx) => {
    const existing = await ports.memories.findById(input.entryId, true);
    if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'wishes') {
      throw new Error('愿望不存在或不属于当前博物馆');
    }
    await ports.memories.setTrashed(existing.id, input.trashed, tx);
  });
}

/**
 * Cross-Hall Intent Projection (V1.1 §4.22 & §8.9):
 * Aggregates real unfulfilled desires from Travel, Cinema, Novel, Music, Gaming & LifeLight
 * alongside native Wishes entries with ZERO database duplication.
 */
export async function listProjectedWishes(
  ports: WishProjectionPorts,
  museumId: string,
): Promise<readonly ProjectedWishItem[]> {
  const [
    nativeWishes,
    novelRows,
    musicRows,
    gamingRows,
    workPairs,
    geoRelations,
    geoUnits,
    activities,
    activityRelations,
  ] = await Promise.all([
    listWishEntries(ports, museumId),
    ports.memories.listForMuseum(museumId, { hallCode: 'novel', trashed: false }),
    ports.memories.listForMuseum(museumId, { hallCode: 'music', trashed: false }),
    ports.memories.listForMuseum(museumId, { hallCode: 'gaming', trashed: false }),
    ports.workRelations ? ports.workRelations.listMuseumWorks(museumId) : Promise.resolve([]),
    ports.geoRelations ? ports.geoRelations.listForMuseum(museumId) : Promise.resolve([] as readonly UserGeoRelation[]),
    ports.geoUnits ? ports.geoUnits.listAll() : Promise.resolve([] as readonly GeoUnit[]),
    ports.lifelight ? ports.lifelight.activities.listAll() : Promise.resolve([] as readonly Activity[]),
    ports.lifelight ? ports.lifelight.relations.listForMuseum(museumId) : Promise.resolve([] as readonly UserActivityRelation[]),
  ]);

  const items: ProjectedWishItem[] = [];

  // 1. Native Wishes (stand-alone aspirations + "想拥有" + "人生体验")
  for (const w of nativeWishes) {
    items.push({
      id: `native:${w.id}`,
      sourceKind: 'native',
      sourceHallCode: w.metadata.linkedHallCode ?? 'wishes',
      sourceRoute: '/wishes',
      sourceBadge: '22 愿望',
      dimension: w.metadata.dimension,
      title: w.title,
      subtitle: w.metadata.whyItMatters,
      note: w.note,
      status: w.metadata.status,
      priority: w.metadata.priority,
      targetYear: w.metadata.targetYear,
      createdAt: w.createdAt,
      fulfilledAt: w.metadata.fulfilledAt,
      fulfillmentNote: w.metadata.fulfillmentNote,
      nativeEntryId: w.id,
    });
  }

  // 2. Travel ("want_to_go" & "planned_next")
  const unitById = new Map(geoUnits.map((u) => [u.id, u]));
  for (const rel of geoRelations) {
    if (rel.relationState !== 'want_to_go' && rel.relationState !== 'planned_next') continue;
    const unit = unitById.get(rel.geoUnitId);
    if (!unit) continue;
    items.push({
      id: `travel:${rel.id}`,
      sourceKind: 'travel',
      sourceHallCode: 'travel',
      sourceRoute: '/travel',
      sourceBadge: rel.relationState === 'planned_next' ? '06 下一站' : '06 想去',
      dimension: 'travel',
      title: unit.name,
      subtitle: rel.relationState === 'planned_next' ? '已设为旅途主下一站' : '来自 3D 世界护照愿望单',
      note: rel.note,
      status: rel.relationState === 'planned_next' ? 'in_motion' : 'dreaming',
      priority: rel.relationState === 'planned_next' ? 'north_star' : 'someday',
      targetYear: null,
      createdAt: rel.firstDate ? Date.parse(rel.firstDate) || 0 : 0,
      fulfilledAt: null,
      fulfillmentNote: null,
      nativeEntryId: null,
    });
  }

  // 3. Cinema ("want_to_watch")
  for (const pair of workPairs) {
    if (pair.relation.relationState !== 'want_to_watch') continue;
    items.push({
      id: `cinema:${pair.relation.id}`,
      sourceKind: 'cinema',
      sourceHallCode: 'cinema',
      sourceRoute: '/cinema',
      sourceBadge: '02 想看',
      dimension: 'media',
      title: `《${pair.work.title}》`,
      subtitle: [pair.work.releaseYear ? `${pair.work.releaseYear}` : null, pair.work.originalTitle].filter(Boolean).join(' · ') || '来自影视博物馆想看片单',
      note: pair.relation.personalNote,
      status: 'dreaming',
      priority: 'someday',
      targetYear: null,
      createdAt: 0,
      fulfilledAt: null,
      fulfillmentNote: null,
      nativeEntryId: null,
    });
  }

  // 4. Novel ("want_to_read")
  for (const row of novelRows) {
    if (row.extension?.kind !== 'novel_entry') continue;
    const meta = normalizeNovelMetadata(row.extension);
    if (meta.relationState !== 'want_to_read') continue;
    const catLabel = NOVEL_CATEGORIES.find((c) => c.code === meta.category)?.label ?? null;
    items.push({
      id: `novel:${row.id}`,
      sourceKind: 'novel',
      sourceHallCode: 'novel',
      sourceRoute: '/novel',
      sourceBadge: '03 想读',
      dimension: 'media',
      title: `《${row.title ?? '未命名小说'}》`,
      subtitle: [meta.author, catLabel].filter(Boolean).join(' · ') || '来自深夜书房想读书单',
      note: row.summary,
      status: 'dreaming',
      priority: meta.favorite ? 'north_star' : 'someday',
      targetYear: null,
      createdAt: row.occurredAtStart ?? 0,
      fulfilledAt: null,
      fulfillmentNote: null,
      nativeEntryId: null,
    });
  }

  // 5. Music ("want_to_listen")
  for (const row of musicRows) {
    if (row.extension?.kind !== 'music_entry') continue;
    const meta = normalizeMusicMetadata(row.extension);
    if (meta.relationState !== 'want_to_listen') continue;
    items.push({
      id: `music:${row.id}`,
      sourceKind: 'music',
      sourceHallCode: 'music',
      sourceRoute: '/music',
      sourceBadge: '04 想听',
      dimension: 'media',
      title: `《${row.title ?? '未命名曲目'}》`,
      subtitle: [meta.artist, meta.genre].filter(Boolean).join(' · ') || '来自黑胶唱片室待听清单',
      note: row.summary,
      status: 'dreaming',
      priority: 'someday',
      targetYear: null,
      createdAt: row.occurredAtStart ?? 0,
      fulfilledAt: null,
      fulfillmentNote: null,
      nativeEntryId: null,
    });
  }

  // 6. Gaming ("wishlist")
  for (const row of gamingRows) {
    if (row.extension?.kind !== 'game_entry') continue;
    const meta = normalizeGameMetadata(row.extension);
    if (meta.relationState !== 'wishlist') continue;
    items.push({
      id: `gaming:${row.id}`,
      sourceKind: 'gaming',
      sourceHallCode: 'gaming',
      sourceRoute: '/gaming',
      sourceBadge: '05 想玩',
      dimension: 'gaming',
      title: row.title ?? '未命名游戏',
      subtitle: [meta.studio, meta.genre].filter(Boolean).join(' · ') || '来自街机卡带室想玩清单',
      note: row.summary,
      status: 'dreaming',
      priority: 'someday',
      targetYear: null,
      createdAt: row.occurredAtStart ?? 0,
      fulfilledAt: null,
      fulfillmentNote: null,
      nativeEntryId: null,
    });
  }

  // 7. LifeLight ("interested" across Sports / Talent / Learning)
  const actById = new Map(activities.map((a) => [a.id, a]));
  for (const rel of activityRelations) {
    if (rel.relationState !== 'interested') continue;
    const act = actById.get(rel.activityId);
    if (!act) continue;
    const badge = act.hallCode === 'sports' ? '07 想练运动' : act.hallCode === 'talent' ? '08 想学才艺' : '15 想学知识';
    items.push({
      id: `lifelight:${rel.id}`,
      sourceKind: 'lifelight',
      sourceHallCode: act.hallCode,
      sourceRoute: '/lifelight',
      sourceBadge: badge,
      dimension: 'skill',
      title: act.name,
      subtitle: '来自生命之光兴趣星点',
      note: rel.note,
      status: 'dreaming',
      priority: 'someday',
      targetYear: null,
      createdAt: 0,
      fulfilledAt: null,
      fulfillmentNote: null,
      nativeEntryId: null,
    });
  }

  const priorityRank: Record<WishPriority, number> = { north_star: 0, this_year: 1, someday: 2 };
  const statusRank: Record<WishStatus, number> = { in_motion: 0, dreaming: 1, fulfilled: 2 };
  return items.sort((a, b) => {
    const s = statusRank[a.status] - statusRank[b.status];
    if (s !== 0) return s;
    const p = priorityRank[a.priority] - priorityRank[b.priority];
    if (p !== 0) return p;
    return b.createdAt - a.createdAt;
  });
}
