import type {
  GeoUnitRepository,
  LifeLightRepositories,
  LocalStore,
  MediaAssetPort,
  MediaBindingRepository,
  MediaFilePort,
  MediaRole,
  MemoryRepository,
  MuseumRepository,
  TravelRecordRepository,
  UserWorkRelationRepository,
  ViewingEventRepository,
} from '@lifemuseum/contracts';
import {
  createMuseum,
  isObjectHallCode,
  isStudioHallCode,
  normalizeEventMetadata,
  normalizeExperienceMetadata,
  normalizeFoodMetadata,
  normalizeGameMetadata,
  normalizeLifeMetadata,
  normalizeMusicMetadata,
  normalizeNovelMetadata,
  normalizeObjectMetadata,
  normalizePetMetadata,
  normalizeSocialMetadata,
  normalizeStudioMetadata,
  normalizeWishMetadata,
  normalizeWorkMetadata,
  type ActivityRecordKind,
  type EventRecordMetadata,
  type ExperienceRecordMetadata,
  type FoodRecordMetadata,
  type GameRecordMetadata,
  type LifeRecordMetadata,
  type Memory,
  type Museum,
  type MusicRecordMetadata,
  type NovelRecordMetadata,
  type ObjectRecordMetadata,
  type PetRecordMetadata,
  type ProgressKind,
  type SocialRecordMetadata,
  type SpoilerLevel,
  type StudioWorkMetadata,
  type WishRecordMetadata,
  type WorkRecordMetadata,
} from '@lifemuseum/domain';
import { getHall } from '@lifemuseum/hall-registry';
import { importMedia } from './media';

export interface RenameMuseumPorts {
  readonly store: LocalStore;
  readonly museums: MuseumRepository;
}

/** Updates a museum's display name in place without touching its stable ID or visibility. */
export async function renameMuseum(
  ports: RenameMuseumPorts,
  input: { readonly museumId: string; readonly name: string },
): Promise<Museum> {
  const existing = await ports.museums.findById(input.museumId);
  if (!existing) throw new Error('Museum not found');
  const validated = createMuseum({ id: existing.id, profileId: existing.profileId, name: input.name });
  const updated: Museum = { ...existing, name: validated.name };
  await ports.store.transaction(async (tx) => {
    await ports.museums.save(updated, tx);
  });
  return updated;
}

export interface QuickMemoryPorts {
  readonly store: LocalStore;
  readonly memories: MemoryRepository;
  readonly mediaAssets: MediaAssetPort;
  readonly mediaBindings: MediaBindingRepository;
  newId(): string;
  now(): number;
}

export interface RecordQuickMemoryInput {
  readonly museumId: string;
  /** Defaults to 'life' ("先留下此刻，再按需关联展厅"). */
  readonly hallCode?: string;
  readonly title?: string | null;
  readonly summary?: string | null;
  readonly occurredAt?: number;
  readonly timezoneId: string;
  readonly precision?: Memory['precision'];
}

export async function recordQuickMemory(
  ports: QuickMemoryPorts,
  input: RecordQuickMemoryInput,
): Promise<Memory> {
  const hallCode = (input.hallCode ?? 'life').trim();
  if (!getHall(hallCode)) {
    throw new RangeError(`Unknown hall code: ${hallCode}`);
  }
  const title = input.title?.trim() || null;
  const summary = input.summary?.trim() || null;
  if (!title && !summary) {
    throw new RangeError('请填写标题或文字内容');
  }
  if (title && title.length > 200) {
    throw new RangeError('标题最多 200 个字');
  }
  if (summary && summary.length > 20_000) {
    throw new RangeError('文字内容最多 20000 个字');
  }
  const occurredAt = input.occurredAt ?? ports.now();
  if (!Number.isSafeInteger(occurredAt) || occurredAt <= 0) {
    throw new RangeError('请选择有效的记录时间');
  }
  const timezoneId = input.timezoneId.trim() || 'Asia/Shanghai';

  const memory: Memory = {
    id: ports.newId(),
    museumId: input.museumId,
    hallCode,
    title,
    summary,
    occurredAtStart: occurredAt,
    occurredAtEnd: null,
    timezoneId,
    precision: input.precision ?? 'exact',
    visibility: 'private',
  };
  await ports.store.transaction(async (tx) => {
    await ports.memories.save(memory, tx);
  });
  return memory;
}

export async function importMemoryMedia<Source>(
  ports: QuickMemoryPorts,
  input: {
    readonly museumId: string;
    readonly memoryId: string;
    readonly source: Source;
    readonly files: MediaFilePort<Source>;
    readonly role?: MediaRole;
    readonly caption?: string;
  },
): Promise<{ assetId: string; reused: boolean }> {
  const memory = await ports.memories.findById(input.memoryId);
  if (!memory || memory.museumId !== input.museumId) {
    throw new Error('记录不存在或已移入垃圾箱');
  }
  const { asset, reused } = await importMedia(
    input.museumId,
    input.source,
    input.files,
    ports.mediaAssets,
  );
  await ports.store.transaction(async (tx) => {
    const current = await ports.memories.findById(input.memoryId);
    if (!current || current.museumId !== input.museumId) {
      throw new Error('记录已移入垃圾箱，媒体未绑定');
    }
    const bindings = await ports.mediaBindings.listForEntity('memory', input.memoryId);
    if (bindings.some((binding) => binding.assetId === asset.id)) return;
    await ports.mediaBindings.attach({
      id: ports.newId(),
      museumId: input.museumId,
      assetId: asset.id,
      entityType: 'memory',
      entityId: input.memoryId,
      role: input.role ?? 'attachment',
      sortOrder: bindings.length,
      caption: input.caption,
    }, tx);
  });
  return { assetId: asset.id, reused };
}

export async function setMemoryTrashed(
  ports: Pick<QuickMemoryPorts, 'store' | 'memories'>,
  input: { readonly museumId: string; readonly memoryId: string; readonly trashed: boolean },
): Promise<void> {
  await ports.store.transaction(async (tx) => {
    const existing = await ports.memories.findById(input.memoryId, true);
    if (!existing || existing.museumId !== input.museumId) {
      throw new Error('记录不存在或不属于当前博物馆');
    }
    await ports.memories.setTrashed(existing.id, input.trashed, tx);
  });
}

export interface UnifiedTimelinePorts {
  readonly memories: MemoryRepository;
  readonly viewingEvents: ViewingEventRepository;
  readonly relations: UserWorkRelationRepository;
  readonly travelRecords: TravelRecordRepository;
  readonly units: GeoUnitRepository;
  readonly mediaBindings: MediaBindingRepository;
  readonly lifelight?: LifeLightRepositories;
}

export interface UnifiedTimelineEntry {
  readonly id: string;
  readonly memoryId: string;
  readonly hallCode: string;
  readonly source:
    | 'memory'
    | 'cinema'
    | 'travel'
    | 'lifelight'
    | 'studio'
    | 'novel'
    | 'music'
    | 'gaming'
    | 'food'
    | 'objects'
    | 'events'
    | 'wishes'
    | 'work'
    | 'pets'
    | 'social'
    | 'life'
    | 'experience';
  readonly sourceId: string;
  readonly title: string;
  readonly summary: string | null;
  readonly occurredAt: number;
  readonly dateLabel: string | null;
  readonly workId?: string;
  readonly activityId?: string;
  readonly activityKind?: ActivityRecordKind;
  readonly durationMinutes?: number | null;
  readonly venue?: string | null;
  readonly progressKind?: ProgressKind;
  readonly spoilerLevel?: SpoilerLevel;
  readonly placeNames?: readonly string[];
  readonly studioMeta?: StudioWorkMetadata;
  readonly novelMeta?: NovelRecordMetadata;
  readonly musicMeta?: MusicRecordMetadata;
  readonly gameMeta?: GameRecordMetadata;
  readonly foodMeta?: FoodRecordMetadata;
  readonly objectMeta?: ObjectRecordMetadata;
  readonly eventMeta?: EventRecordMetadata;
  readonly wishMeta?: WishRecordMetadata;
  readonly workMeta?: WorkRecordMetadata;
  readonly petMeta?: PetRecordMetadata;
  readonly socialMeta?: SocialRecordMetadata;
  readonly lifeMeta?: LifeRecordMetadata;
  readonly experienceMeta?: ExperienceRecordMetadata;
  readonly media: readonly { assetId: string; role: MediaRole; caption: string | null }[];
}

/**
 * Projects all museum memories (Cinema viewings, Travel events, LifeLight activity
 * records, and standalone Quick Memories) into one reverse-chronological timeline
 * without duplicating data.
 */
export async function listUnifiedTimeline(
  ports: UnifiedTimelinePorts,
  museumId: string,
  options?: { readonly hallCode?: string },
): Promise<readonly UnifiedTimelineEntry[]> {
  const [memories, viewings, workPairs, trips, units, activities, activityRelations, activityRecords] = await Promise.all([
    ports.memories.listForMuseum(museumId, { hallCode: options?.hallCode, trashed: false }),
    ports.viewingEvents.listByMuseum(museumId),
    ports.relations.listMuseumWorks(museumId),
    ports.travelRecords.listForMuseum(museumId, false),
    ports.units.listAll(),
    ports.lifelight ? ports.lifelight.activities.listAll() : Promise.resolve([]),
    ports.lifelight ? ports.lifelight.relations.listForMuseum(museumId) : Promise.resolve([]),
    ports.lifelight ? ports.lifelight.records.listForMuseum(museumId, false) : Promise.resolve([]),
  ]);

  const viewingByMemory = new Map(
    viewings.filter((event) => event.memoryId).map((event) => [event.memoryId!, event]),
  );
  const workByRelation = new Map(workPairs.map((pair) => [pair.relation.id, pair]));
  const tripByMemory = new Map(trips.map((trip) => [trip.memoryId, trip]));
  const unitName = new Map(units.map((unit) => [unit.id, unit.name]));
  const activityById = new Map(activities.map((activity) => [activity.id, activity]));
  const activityRelationById = new Map(activityRelations.map((relation) => [relation.id, relation]));
  const activityRecordByMemory = new Map(
    activityRecords.filter((record) => record.memoryId).map((record) => [record.memoryId!, record]),
  );

  const visitLists = await Promise.all(trips.map(async (trip) => ({
    tripId: trip.id,
    visits: await ports.travelRecords.listVisits(trip.id),
  })));
  const visitsByTrip = new Map(visitLists.map((item) => [item.tripId, item.visits]));
  const visitMemoryIds = new Set(visitLists.flatMap((item) => item.visits.map((visit) => visit.memoryId)));

  const entries: UnifiedTimelineEntry[] = [];
  for (const memory of memories) {
    // Child place_visit memories roll up into their parent travel_event card.
    if (visitMemoryIds.has(memory.id)) continue;

    const viewing = viewingByMemory.get(memory.id);
    if (viewing) {
      const pair = workByRelation.get(viewing.relationId);
      const bindings = await ports.mediaBindings.listForEntity('viewing_event', viewing.id);
      entries.push({
        id: `cinema:${viewing.id}`,
        memoryId: memory.id,
        hallCode: 'cinema',
        source: 'cinema',
        sourceId: viewing.id,
        title: pair?.work.title ?? memory.title ?? '影视观看',
        summary: viewing.reviewText,
        occurredAt: viewing.watchedAt,
        dateLabel: null,
        workId: pair?.work.id,
        venue: viewing.venue,
        progressKind: viewing.progressKind,
        spoilerLevel: viewing.spoilerLevel,
        media: bindings.map((binding) => ({ assetId: binding.assetId, role: binding.role, caption: binding.caption })),
      });
      continue;
    }

    const trip = tripByMemory.get(memory.id);
    if (trip) {
      const visits = visitsByTrip.get(trip.id) ?? [];
      const bindings = await ports.mediaBindings.listForEntity('travel_event', trip.id);
      const placeNames = [...new Set(visits.map((visit) => unitName.get(visit.geoUnitId) ?? visit.geoUnitId))];
      entries.push({
        id: `travel:${trip.id}`,
        memoryId: memory.id,
        hallCode: 'travel',
        source: 'travel',
        sourceId: trip.id,
        title: trip.title,
        summary: trip.note,
        occurredAt: memory.occurredAtStart ?? Date.parse(`${trip.startedOn}T00:00:00Z`),
        dateLabel: `${trip.startedOn} — ${trip.endedOn}`,
        placeNames,
        media: bindings.map((binding) => ({ assetId: binding.assetId, role: binding.role, caption: binding.caption })),
      });
      continue;
    }

    const activityRecord = activityRecordByMemory.get(memory.id);
    if (activityRecord) {
      const relation = activityRelationById.get(activityRecord.relationId);
      const activity = relation ? activityById.get(relation.activityId) : undefined;
      const bindings = await ports.mediaBindings.listForEntity('activity_record', activityRecord.id);
      const title = activityRecord.metrics.title
        ? `${activity?.name ?? memory.title ?? '活动记录'} · ${activityRecord.metrics.title}`
        : (activity?.name ?? memory.title ?? '活动记录');
      entries.push({
        id: `lifelight:${activityRecord.id}`,
        memoryId: memory.id,
        hallCode: activity?.hallCode ?? memory.hallCode,
        source: 'lifelight',
        sourceId: activityRecord.id,
        title,
        summary: activityRecord.note,
        occurredAt: activityRecord.occurredAt,
        dateLabel: null,
        activityId: activity?.id,
        activityKind: activityRecord.metrics.kind,
        durationMinutes: activityRecord.metrics.durationMinutes ?? null,
        venue: activityRecord.metrics.location ?? null,
        media: bindings.map((binding) => ({ assetId: binding.assetId, role: binding.role, caption: binding.caption })),
      });
      continue;
    }

    if (memory.hallCode === 'self' && memory.extension?.kind === 'self_identity') {
      continue;
    }

    const bindings = await ports.mediaBindings.listForEntity('memory', memory.id);
    if (isStudioHallCode(memory.hallCode) && memory.extension?.kind === 'studio_work') {
      const studioMeta = normalizeStudioMetadata(memory.hallCode, memory.extension);
      entries.push({
        id: `studio:${memory.id}`,
        memoryId: memory.id,
        hallCode: memory.hallCode,
        source: 'studio',
        sourceId: memory.id,
        title: memory.title ?? (memory.hallCode === 'photography' ? '摄影作品' : '艺术创作'),
        summary: memory.summary,
        occurredAt: memory.occurredAtStart ?? 0,
        dateLabel: null,
        venue: studioMeta.locationLabel,
        studioMeta,
        media: bindings.map((binding) => ({ assetId: binding.assetId, role: binding.role, caption: binding.caption })),
      });
      continue;
    }

    if (memory.hallCode === 'novel' && memory.extension?.kind === 'novel_entry') {
      const novelMeta = normalizeNovelMetadata(memory.extension);
      entries.push({
        id: `novel:${memory.id}`,
        memoryId: memory.id,
        hallCode: 'novel',
        source: 'novel',
        sourceId: memory.id,
        title: memory.title ?? '小说阅读',
        summary: memory.summary ?? novelMeta.excerpts[0]?.quote ?? null,
        occurredAt: memory.occurredAtStart ?? 0,
        dateLabel: null,
        venue: novelMeta.readingScene,
        novelMeta,
        media: bindings.map((binding) => ({ assetId: binding.assetId, role: binding.role, caption: binding.caption })),
      });
      continue;
    }

    if (memory.hallCode === 'music' && memory.extension?.kind === 'music_entry') {
      const musicMeta = normalizeMusicMetadata(memory.extension);
      entries.push({
        id: `music:${memory.id}`,
        memoryId: memory.id,
        hallCode: 'music',
        source: 'music',
        sourceId: memory.id,
        title: memory.title ?? '音乐聆听',
        summary: memory.summary,
        occurredAt: memory.occurredAtStart ?? 0,
        dateLabel: null,
        venue: musicMeta.liveVenue,
        musicMeta,
        media: bindings.map((binding) => ({ assetId: binding.assetId, role: binding.role, caption: binding.caption })),
      });
      continue;
    }

    if (memory.hallCode === 'gaming' && memory.extension?.kind === 'game_entry') {
      const gameMeta = normalizeGameMetadata(memory.extension);
      entries.push({
        id: `gaming:${memory.id}`,
        memoryId: memory.id,
        hallCode: 'gaming',
        source: 'gaming',
        sourceId: memory.id,
        title: memory.title ?? '游戏卡带',
        summary: memory.summary,
        occurredAt: memory.occurredAtStart ?? 0,
        dateLabel: null,
        venue: gameMeta.studio,
        gameMeta,
        media: bindings.map((binding) => ({ assetId: binding.assetId, role: binding.role, caption: binding.caption })),
      });
      continue;
    }

    if (memory.hallCode === 'food' && memory.extension?.kind === 'food_entry') {
      const foodMeta = normalizeFoodMetadata(memory.extension);
      entries.push({
        id: `food:${memory.id}`,
        memoryId: memory.id,
        hallCode: 'food',
        source: 'food',
        sourceId: memory.id,
        title: memory.title ?? '风味手记',
        summary: memory.summary,
        occurredAt: memory.occurredAtStart ?? 0,
        dateLabel: null,
        venue: foodMeta.cityOrPlace,
        foodMeta,
        media: bindings.map((binding) => ({ assetId: binding.assetId, role: binding.role, caption: binding.caption })),
      });
      continue;
    }

    if (isObjectHallCode(memory.hallCode) && memory.extension?.kind === 'object_entry') {
      const objectMeta = normalizeObjectMetadata(memory.hallCode, memory.extension);
      entries.push({
        id: `objects:${memory.id}`,
        memoryId: memory.id,
        hallCode: memory.hallCode,
        source: 'objects',
        sourceId: memory.id,
        title: memory.title ?? '器物藏品',
        summary: memory.summary,
        occurredAt: memory.occurredAtStart ?? 0,
        dateLabel: objectMeta.acquiredYear ? `${objectMeta.acquiredYear}` : null,
        venue: objectMeta.brandOrMaker,
        objectMeta,
        media: bindings.map((binding) => ({ assetId: binding.assetId, role: binding.role, caption: binding.caption })),
      });
      continue;
    }

    if (memory.hallCode === 'events' && memory.extension?.kind === 'event_entry') {
      const eventMeta = normalizeEventMetadata(memory.extension);
      entries.push({
        id: `events:${memory.id}`,
        memoryId: memory.id,
        hallCode: 'events',
        source: 'events',
        sourceId: memory.id,
        title: memory.title ?? '现场活动',
        summary: memory.summary ?? eventMeta.highlightMoment,
        occurredAt: memory.occurredAtStart ?? 0,
        dateLabel: eventMeta.dateLabel,
        venue: [eventMeta.city, eventMeta.venue].filter(Boolean).join(' · ') || null,
        eventMeta,
        media: bindings.map((binding) => ({ assetId: binding.assetId, role: binding.role, caption: binding.caption })),
      });
      continue;
    }

    if (memory.hallCode === 'wishes' && memory.extension?.kind === 'wish_entry') {
      const wishMeta = normalizeWishMetadata(memory.extension);
      entries.push({
        id: `wishes:${memory.id}`,
        memoryId: memory.id,
        hallCode: 'wishes',
        source: 'wishes',
        sourceId: memory.id,
        title: memory.title ?? '人生星愿',
        summary: wishMeta.fulfillmentNote ?? memory.summary ?? wishMeta.whyItMatters,
        occurredAt: wishMeta.fulfilledAt ?? memory.occurredAtStart ?? 0,
        dateLabel: wishMeta.targetYear ? `${wishMeta.targetYear} 心愿` : null,
        wishMeta,
        media: bindings.map((binding) => ({ assetId: binding.assetId, role: binding.role, caption: binding.caption })),
      });
      continue;
    }

    if (memory.hallCode === 'work' && memory.extension?.kind === 'work_entry') {
      const workMeta = normalizeWorkMetadata(memory.extension);
      entries.push({
        id: `work:${memory.id}`,
        memoryId: memory.id,
        hallCode: 'work',
        source: 'work',
        sourceId: memory.id,
        title: memory.title ?? workMeta.roleTitle,
        summary: memory.summary ?? workMeta.highlightAchievement,
        occurredAt: memory.occurredAtStart ?? 0,
        dateLabel: [workMeta.periodStart, workMeta.current ? '至今' : workMeta.periodEnd].filter(Boolean).join(' — ') || null,
        venue: [workMeta.organization, workMeta.cityOrMode].filter(Boolean).join(' · ') || null,
        workMeta,
        media: bindings.map((binding) => ({ assetId: binding.assetId, role: binding.role, caption: binding.caption })),
      });
      continue;
    }

    if (memory.hallCode === 'pets' && memory.extension?.kind === 'pet_entry') {
      const petMeta = normalizePetMetadata(memory.extension);
      entries.push({
        id: `pets:${memory.id}`,
        memoryId: memory.id,
        hallCode: 'pets',
        source: 'pets',
        sourceId: memory.id,
        title: memory.title ?? '小生命伙伴',
        summary: memory.summary ?? petMeta.favoriteThing,
        occurredAt: memory.occurredAtStart ?? 0,
        dateLabel: petMeta.metDate ? `相遇于 ${petMeta.metDate}` : null,
        petMeta,
        media: bindings.map((binding) => ({ assetId: binding.assetId, role: binding.role, caption: binding.caption })),
      });
      continue;
    }

    if (memory.hallCode === 'social' && memory.extension?.kind === 'social_entry') {
      const socialMeta = normalizeSocialMetadata(memory.extension);
      entries.push({
        id: `social:${memory.id}`,
        memoryId: memory.id,
        hallCode: 'social',
        source: 'social',
        sourceId: memory.id,
        title: memory.title ?? '重要的人',
        summary: memory.summary ?? socialMeta.gratitudeNote ?? socialMeta.metStory,
        occurredAt: memory.occurredAtStart ?? 0,
        dateLabel: socialMeta.metEraOrYear,
        venue: socialMeta.cityOrBond,
        socialMeta,
        media: bindings.map((binding) => ({ assetId: binding.assetId, role: binding.role, caption: binding.caption })),
      });
      continue;
    }

    if (memory.hallCode === 'life' && memory.extension?.kind === 'life_entry') {
      const lifeMeta = normalizeLifeMetadata(memory.extension);
      entries.push({
        id: `life:${memory.id}`,
        memoryId: memory.id,
        hallCode: 'life',
        source: 'life',
        sourceId: memory.id,
        title: memory.title ?? '日常栖居',
        summary: memory.summary,
        occurredAt: memory.occurredAtStart ?? 0,
        dateLabel: lifeMeta.seasonOrTime,
        venue: lifeMeta.spaceOrPlace,
        lifeMeta,
        media: bindings.map((binding) => ({ assetId: binding.assetId, role: binding.role, caption: binding.caption })),
      });
      continue;
    }

    if (memory.hallCode === 'experience' && memory.extension?.kind === 'experience_entry') {
      const experienceMeta = normalizeExperienceMetadata(memory.extension);
      entries.push({
        id: `experience:${memory.id}`,
        memoryId: memory.id,
        hallCode: 'experience',
        source: 'experience',
        sourceId: memory.id,
        title: memory.title ?? '人生节点',
        summary: memory.summary ?? experienceMeta.takeaway,
        occurredAt: memory.occurredAtStart ?? 0,
        dateLabel: experienceMeta.dateOrYearLabel,
        venue: experienceMeta.placeLabel,
        experienceMeta,
        media: bindings.map((binding) => ({ assetId: binding.assetId, role: binding.role, caption: binding.caption })),
      });
      continue;
    }

    entries.push({
      id: `memory:${memory.id}`,
      memoryId: memory.id,
      hallCode: memory.hallCode,
      source: 'memory',
      sourceId: memory.id,
      title: memory.title ?? (getHall(memory.hallCode)?.title ? `${getHall(memory.hallCode)!.title}记录` : '此刻记录'),
      summary: memory.summary,
      occurredAt: memory.occurredAtStart ?? 0,
      dateLabel: null,
      media: bindings.map((binding) => ({ assetId: binding.assetId, role: binding.role, caption: binding.caption })),
    });
  }

  return entries.sort((a, b) => b.occurredAt - a.occurredAt);
}

/** Lists trashed standalone quick memories (cinema, travel and lifelight manage their own trash). */
export async function listTrashedQuickMemories(
  ports: Pick<UnifiedTimelinePorts, 'memories' | 'viewingEvents' | 'travelRecords' | 'lifelight'>,
  museumId: string,
): Promise<readonly Memory[]> {
  const [trashedMemories, trashedViewings, trashedTrips, trashedActivityRecords] = await Promise.all([
    ports.memories.listForMuseum(museumId, { trashed: true }),
    ports.viewingEvents.listTrashed(museumId),
    ports.travelRecords.listForMuseum(museumId, true),
    ports.lifelight ? ports.lifelight.records.listForMuseum(museumId, true) : Promise.resolve([]),
  ]);
  const owned = new Set<string>();
  for (const event of trashedViewings) if (event.memoryId) owned.add(event.memoryId);
  for (const record of trashedActivityRecords) if (record.memoryId) owned.add(record.memoryId);
  for (const trip of trashedTrips) {
    owned.add(trip.memoryId);
    const visits = await ports.travelRecords.listVisits(trip.id);
    for (const visit of visits) owned.add(visit.memoryId);
  }
  return trashedMemories.filter((memory) => !owned.has(memory.id));
}
