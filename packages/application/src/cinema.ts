import type {
  CatalogResult,
  CatalogWorkRepository,
  MediaAssetPort,
  MediaBindingRepository,
  MediaFilePort,
  MediaRole,
  MemoryRepository,
  UserWorkRelationRepository,
  ViewingEventRepository,
  LocalStore,
} from '@lifemuseum/contracts';
import {
  createCinemaMemory,
  createUserWork,
  createViewingEvent,
  createWorkRelation,
  type CatalogWork,
  type ProgressKind,
  type SpoilerLevel,
  type UserWorkRelation,
  type ViewingEvent,
  type WorkRelationState,
  type WorkType,
} from '@lifemuseum/domain';
import { importMedia } from './media';

export interface CinemaPorts {
  readonly store: LocalStore;
  readonly catalogWorks: CatalogWorkRepository;
  readonly relations: UserWorkRelationRepository;
  readonly memories: MemoryRepository;
  readonly viewingEvents: ViewingEventRepository;
  readonly mediaBindings: MediaBindingRepository;
  readonly mediaAssets: MediaAssetPort;
  newId(): string;
  now(): number;
}

export async function persistCatalogResult(
  ports: CinemaPorts,
  item: CatalogResult,
): Promise<string> {
  return ports.store.transaction(async (tx) => ports.catalogWorks.upsertFixture(item, tx));
}

export async function createUserCinemaWork(
  ports: CinemaPorts,
  input: {
    title: string;
    workType: WorkType;
    ownerProfileId: string;
    originalTitle?: string | null;
    releaseYear?: number | null;
  },
): Promise<CatalogWork> {
  const id = ports.newId();
  const work = createUserWork({
    id,
    title: input.title,
    workType: input.workType,
    ownerProfileId: input.ownerProfileId,
    originalTitle: input.originalTitle ?? null,
    releaseYear: input.releaseYear ?? null,
  });
  await ports.store.transaction(async (tx) => {
    await ports.catalogWorks.createUser({
      id: work.id,
      title: work.title,
      workType: work.workType,
      ownerProfileId: input.ownerProfileId,
      originalTitle: work.originalTitle,
      releaseYear: work.releaseYear,
    }, tx);
  });
  return work;
}

/** Idempotent: pressing the same relation button twice never creates a second row. */
export async function setWorkRelation(
  ports: CinemaPorts,
  input: { museumId: string; catalogWorkId: string; state: WorkRelationState },
): Promise<UserWorkRelation> {
  return ports.store.transaction(async (tx) => {
    const existing = await ports.relations.findByWork(input.museumId, input.catalogWorkId);
    if (existing) {
      const updated = { ...existing, relationState: input.state };
      await ports.relations.save(updated, tx);
      return updated;
    }
    const relation = createWorkRelation({
      id: ports.newId(),
      museumId: input.museumId,
      catalogWorkId: input.catalogWorkId,
      relationState: input.state,
    });
    await ports.relations.save(relation, tx);
    return relation;
  });
}

/** Saves an explicit personal rating (1–10) or clears it without changing relation state. */
export async function setWorkRating(
  ports: CinemaPorts,
  input: { museumId: string; catalogWorkId: string; rating: number | null },
): Promise<UserWorkRelation> {
  if (input.rating !== null && (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 10)) {
    throw new RangeError('Personal rating must be an integer between 1 and 10');
  }
  return ports.store.transaction(async (tx) => {
    const existing = await ports.relations.findByWork(input.museumId, input.catalogWorkId);
    if (!existing) {
      throw new Error('Select a viewing state before setting a personal rating');
    }
    const updated: UserWorkRelation = { ...existing, personalRating: input.rating };
    await ports.relations.save(updated, tx);
    return updated;
  });
}

function dayStamp(timestamp: number, timezoneId: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezoneId,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toISOString().slice(0, 10);
  }
}

export interface RecordViewingInput {
  readonly relationId: string;
  readonly museumId: string;
  readonly workTitle: string;
  readonly watchedAt: number;
  readonly timezoneId: string;
  readonly progressKind?: ProgressKind;
  readonly progressValue?: string | null;
  readonly venue?: string | null;
  readonly companionNote?: string | null;
  readonly reviewText?: string | null;
  readonly spoilerLevel?: SpoilerLevel;
}

export interface RecordViewingResult {
  readonly event: ViewingEvent;
  readonly memoryId: string;
}

/** ViewingEvent and its Memory are written in one transaction; no half records. */
export async function recordViewing(
  ports: CinemaPorts,
  input: RecordViewingInput,
): Promise<RecordViewingResult> {
  return ports.store.transaction(async (tx) => {
    const relation = await ports.relations.findById(input.relationId);
    if (!relation || relation.museumId !== input.museumId) {
      throw new Error('Viewing record belongs to an unknown relation in this museum');
    }

    const memoryId = ports.newId();
    const memory = createCinemaMemory({
      id: memoryId,
      museumId: input.museumId,
      watchedAt: input.watchedAt,
      timezoneId: input.timezoneId,
      title: `观看《${input.workTitle}》`,
      summary: input.reviewText?.trim() || null,
    });
    await ports.memories.save(memory, tx);

    const event = createViewingEvent({
      id: ports.newId(),
      relationId: input.relationId,
      watchedAt: input.watchedAt,
      timezoneId: input.timezoneId,
      progressKind: input.progressKind,
      progressValue: input.progressValue,
      venue: input.venue,
      companionNote: input.companionNote,
      reviewText: input.reviewText,
      spoilerLevel: input.spoilerLevel,
    });
    const linked = { ...event, memoryId };
    await ports.viewingEvents.save(linked, tx);

    const stamp = dayStamp(input.watchedAt, input.timezoneId);
    const nextState: WorkRelationState =
      input.progressKind === 'partial' || input.progressKind === 'episode' ? 'watching' : 'watched';
    await ports.relations.save({
      ...relation,
      relationState: nextState,
      firstDate: relation.firstDate && relation.firstDate <= stamp ? relation.firstDate : stamp,
      lastDate: relation.lastDate && relation.lastDate >= stamp ? relation.lastDate : stamp,
    }, tx);

    return { event: linked, memoryId };
  });
}

export async function importViewingMedia<Source>(
  ports: CinemaPorts,
  input: {
    museumId: string;
    eventId: string;
    source: Source;
    files: MediaFilePort<Source>;
    role?: MediaRole;
    caption?: string;
  },
): Promise<{ assetId: string; reused: boolean; bindingId: string }> {
  const { asset, reused } = await importMedia(
    input.museumId,
    input.source,
    input.files,
    ports.mediaAssets,
  );
  const bindingId = ports.newId();
  await ports.store.transaction(async (tx) => {
    const current = await ports.mediaBindings.listForEntity('viewing_event', input.eventId);
    await ports.mediaBindings.attach({
      id: bindingId,
      museumId: input.museumId,
      assetId: asset.id,
      entityType: 'viewing_event',
      entityId: input.eventId,
      role: input.role ?? 'attachment',
      sortOrder: current.length,
      caption: input.caption,
    }, tx);
  });
  return { assetId: asset.id, reused, bindingId };
}

/** Attaches a user-uploaded custom poster image to a work (stored locally & backed up cleanly). */
export async function importWorkCover<Source>(
  ports: CinemaPorts,
  input: {
    museumId: string;
    catalogWorkId: string;
    source: Source;
    files: MediaFilePort<Source>;
  },
): Promise<{ assetId: string; reused: boolean; bindingId: string }> {
  const work = await ports.catalogWorks.findById(input.catalogWorkId);
  if (!work) throw new Error('作品不存在，无法设置封面');
  const { asset, reused } = await importMedia(
    input.museumId,
    input.source,
    input.files,
    ports.mediaAssets,
  );
  const bindingId = ports.newId();
  await ports.store.transaction(async (tx) => {
    const current = await ports.mediaBindings.listForEntity('catalog_work', input.catalogWorkId);
    const existing = current.find((binding) => binding.assetId === asset.id && binding.role === 'cover');
    if (existing) return;
    await ports.mediaBindings.attach({
      id: bindingId,
      museumId: input.museumId,
      assetId: asset.id,
      entityType: 'catalog_work',
      entityId: input.catalogWorkId,
      role: 'cover',
      sortOrder: current.length,
    }, tx);
  });
  return { assetId: asset.id, reused, bindingId };
}

export interface TimelineEntry {
  readonly eventId: string;
  readonly memoryId: string | null;
  readonly watchedAt: number;
  readonly workId: string;
  readonly workTitle: string;
  readonly relationState: WorkRelationState;
  readonly personalRating: number | null;
  readonly progressKind: ProgressKind;
  readonly venue: string | null;
  readonly reviewText: string | null;
  readonly spoilerLevel: SpoilerLevel;
  readonly media: readonly { assetId: string; role: MediaRole; caption: string | null }[];
}

export async function listCinemaTimeline(ports: CinemaPorts, museumId: string): Promise<readonly TimelineEntry[]> {
  const [events, pairs] = await Promise.all([
    ports.viewingEvents.listByMuseum(museumId),
    ports.relations.listMuseumWorks(museumId),
  ]);
  const states = new Map<string, WorkRelationState>(pairs.map((pair) => [pair.work.id, pair.relation.relationState]));

  const entries = await Promise.all(events.map(async (event): Promise<TimelineEntry | null> => {
    const relation = pairs.find((pair) => pair.relation.id === event.relationId);
    if (!relation) return null;
    const bindings = await ports.mediaBindings.listForEntity('viewing_event', event.id);
    return {
      eventId: event.id,
      memoryId: event.memoryId,
      watchedAt: event.watchedAt,
      workId: relation.work.id,
      workTitle: relation.work.title,
      relationState: states.get(relation.work.id) ?? relation.relation.relationState,
      personalRating: relation.relation.personalRating,
      progressKind: event.progressKind,
      venue: event.venue,
      reviewText: event.reviewText,
      spoilerLevel: event.spoilerLevel,
      media: bindings.map((binding) => ({ assetId: binding.assetId, role: binding.role, caption: binding.caption })),
    };
  }));
  return entries.filter((entry): entry is TimelineEntry => entry !== null);
}

export async function trashViewing(ports: CinemaPorts, eventId: string): Promise<void> {
  await ports.store.transaction(async (tx) => ports.viewingEvents.trash(eventId, tx));
}

export async function restoreViewing(ports: CinemaPorts, eventId: string): Promise<void> {
  await ports.store.transaction(async (tx) => ports.viewingEvents.restore(eventId, tx));
}

/** Stable, content-addressed fixture used to prove backup round-trips later. */
export interface CinemaSnapshot {
  readonly works: readonly string[];
  readonly relations: readonly string[];
  readonly events: readonly string[];
  readonly memories: readonly string[];
  readonly bindings: readonly string[];
}

export async function buildCinemaSnapshot(ports: CinemaPorts, museumId: string): Promise<CinemaSnapshot> {
  const [works, pairs, events] = await Promise.all([
    ports.catalogWorks.listMine(museumId),
    ports.relations.listMuseumWorks(museumId),
    ports.viewingEvents.listByMuseum(museumId),
  ]);
  const bindings = await Promise.all(
    events.map((event) => ports.mediaBindings.listForEntity('viewing_event', event.id)),
  );
  const sort = (values: readonly string[]) => [...values].sort();
  return {
    works: sort(works.map((work) => work.id)),
    relations: sort(pairs.map((pair) => pair.relation.id)),
    events: sort(events.map((event) => event.id)),
    memories: sort(events.map((event) => event.memoryId ?? '')),
    bindings: sort(bindings.flat().map((binding) => binding.id)),
  };
}
