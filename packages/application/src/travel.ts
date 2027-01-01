import type {
  GeoRelationRepository,
  GeoUnitRepository,
  LocalStore,
} from '@lifemuseum/contracts';
import type { MediaAssetPort, MediaBindingRepository, MediaFilePort, MemoryRepository, TravelRecordRepository } from '@lifemuseum/contracts';
import { createGeoUnit, createTravelEvent, createPlaceVisit, type GeoCoordinates, type GeoLevel, type TravelEvent, type PlaceVisit } from '@lifemuseum/domain';
import { importMedia } from './media';
import {
  createUserGeoRelation,
  type GeoRelationState,
  type GeoUnit,
  type UserGeoRelation,
} from '@lifemuseum/domain';

export interface TravelPorts {
  readonly store: LocalStore;
  readonly units: GeoUnitRepository;
  readonly relations: GeoRelationRepository;
  newId(): string;
}

export interface TravelSnapshot {
  readonly units: readonly GeoUnit[];
  readonly relations: readonly UserGeoRelation[];
}

export interface SetGeoRelationInput {
  readonly museumId: string;
  readonly geoUnitId: string;
  readonly state: GeoRelationState;
  readonly firstDate?: string | null;
  readonly lastDate?: string | null;
  readonly visitCount?: number;
  readonly note?: string | null;
}

export async function persistGeoFixtures(
  ports: TravelPorts,
  fixtures: readonly GeoUnit[],
): Promise<number> {
  await ports.store.transaction(async (tx) => {
    for (const unit of fixtures) {
      await ports.units.upsertFixture(unit, tx);
    }
  });
  return fixtures.length;
}

/** Creates a user-defined destination on the globe with real coordinates. */
export async function createCustomGeoUnit(
  ports: TravelPorts,
  input: {
    readonly name: string;
    readonly countryCode?: string | null;
    readonly level?: GeoLevel;
    readonly coordinates: GeoCoordinates;
    readonly parentId?: string | null;
  },
): Promise<GeoUnit> {
  const name = input.name.trim();
  if (!name || name.length > 80) throw new RangeError('地点名称需要 1 到 80 个字符');
  const id = `geo:user:${ports.newId()}`;
  const unit = createGeoUnit({
    id,
    parentId: input.parentId ?? 'geo:world',
    level: input.level ?? 'place',
    name,
    nameNormalized: `${name.toLocaleLowerCase('zh-CN')} ${(input.countryCode ?? '').toLocaleLowerCase()}`.trim(),
    countryCode: input.countryCode?.trim().toUpperCase().slice(0, 8) || null,
    providerNamespace: 'user',
    providerExternalId: id,
    coordinates: input.coordinates,
    dataVersion: 'user-v1',
  });
  await ports.store.transaction(async (tx) => {
    await ports.units.upsertFixture(unit, tx);
  });
  return unit;
}

export async function buildTravelSnapshot(ports: TravelPorts, museumId: string): Promise<TravelSnapshot> {
  const [units, relations] = await Promise.all([
    ports.units.listAll(),
    ports.relations.listForMuseum(museumId),
  ]);
  return { units, relations };
}

export async function setGeoRelation(
  ports: TravelPorts,
  input: SetGeoRelationInput,
): Promise<UserGeoRelation> {
  const unit = await ports.units.findById(input.geoUnitId);
  if (!unit) throw new Error('Geo unit does not exist in the local catalog');
  const existing = await ports.relations.findByUnit(input.museumId, input.geoUnitId, input.state);
  const relation = createUserGeoRelation({
    id: existing?.id ?? ports.newId(),
    museumId: input.museumId,
    geoUnitId: input.geoUnitId,
    relationState: input.state,
    firstDate: input.firstDate === undefined ? existing?.firstDate ?? null : input.firstDate,
    lastDate: input.lastDate === undefined ? existing?.lastDate ?? null : input.lastDate,
    visitCount: input.visitCount ?? existing?.visitCount ?? (input.state === 'visited' ? 1 : 0),
    note: input.note === undefined ? existing?.note ?? null : input.note,
  });

  return ports.store.transaction(async (tx) => {
    if (input.state === 'planned_next') {
      await ports.relations.clearPlannedNext(input.museumId, tx);
    }
    await ports.relations.save(relation, tx);
    return relation;
  });
}

export async function clearGeoRelation(
  ports: TravelPorts,
  input: { museumId: string; relationId: string },
): Promise<void> {
  const relation = await ports.relations.findById(input.relationId);
  if (!relation || relation.museumId !== input.museumId) {
    throw new Error('Geo relation does not belong to this museum');
  }
  await ports.store.transaction(async (tx) => {
    await ports.relations.clear(input.relationId, tx);
  });
}

export interface TravelRecordPorts extends TravelPorts {
  readonly records: TravelRecordRepository;
  readonly memories: MemoryRepository;
  readonly mediaAssets: MediaAssetPort;
  readonly mediaBindings: MediaBindingRepository;
}

export interface RecordTravelInput {
  readonly museumId: string;
  readonly title: string;
  readonly startedOn: string;
  readonly endedOn: string;
  readonly timezoneId: string;
  readonly note?: string | null;
  readonly visits: readonly { geoUnitId: string; visitedOn: string; note?: string | null }[];
}

async function writeVisit(ports: TravelRecordPorts, event: TravelEvent,
  input: { geoUnitId: string; visitedOn: string; note?: string | null }, sortOrder: number,
  tx: import('@lifemuseum/contracts').TransactionContext): Promise<PlaceVisit> {
  const unit = await ports.units.findById(input.geoUnitId);
  if (!unit || unit.level === 'world') throw new Error('请选择本地目录中的有效到访地点');
  const visit = createPlaceVisit({ id: ports.newId(), memoryId: ports.newId(), travelEventId: event.id,
    geoUnitId: input.geoUnitId, visitedOn: input.visitedOn, note: input.note ?? null, sortOrder }, event);
  await ports.memories.save({ id: visit.memoryId, museumId: event.museumId, hallCode: 'travel',
    title: `${event.title} · ${unit.name}`, summary: visit.note, occurredAtStart: Date.parse(`${visit.visitedOn}T00:00:00Z`),
    occurredAtEnd: null, timezoneId: event.timezoneId, precision: 'day', visibility: 'private' }, tx);
  await ports.records.saveVisit(visit, tx);
  return visit;
}

/** Travel, visits and all timeline memories commit together or not at all. */
export async function recordTravel(ports: TravelRecordPorts, input: RecordTravelInput): Promise<TravelEvent> {
  if (!input.visits.length || input.visits.length > 100) throw new Error('一次旅行需要 1 到 100 个到访地点');
  const event = createTravelEvent({ id: ports.newId(), museumId: input.museumId, memoryId: ports.newId(),
    title: input.title, startedOn: input.startedOn, endedOn: input.endedOn, timezoneId: input.timezoneId, note: input.note ?? null });
  return ports.store.transaction(async (tx) => {
    await ports.memories.save({ id: event.memoryId, museumId: event.museumId, hallCode: 'travel', title: event.title,
      summary: event.note, occurredAtStart: Date.parse(`${event.startedOn}T00:00:00Z`),
      occurredAtEnd: Date.parse(`${event.endedOn}T00:00:00Z`), timezoneId: event.timezoneId, precision: 'day', visibility: 'private' }, tx);
    await ports.records.save(event, tx);
    for (const [index, visit] of input.visits.entries()) await writeVisit(ports, event, visit, index, tx);
    return event;
  });
}

export async function addTravelVisit(ports: TravelRecordPorts, input: {
  museumId: string; eventId: string; geoUnitId: string; visitedOn: string; note?: string | null;
}): Promise<PlaceVisit> {
  return ports.store.transaction(async (tx) => {
    const event = await ports.records.findById(input.eventId);
    if (!event || event.museumId !== input.museumId) throw new Error('旅行不存在或不属于当前博物馆');
    const visits = await ports.records.listVisits(event.id);
    if (visits.length >= 100) throw new Error('一次旅行最多 100 个到访地点');
    return writeVisit(ports, event, input, visits.length, tx);
  });
}

export async function setTravelTrashed(ports: TravelRecordPorts, input: {
  museumId: string; eventId: string; trashed: boolean;
}): Promise<void> {
  await ports.store.transaction(async (tx) => {
    const event = await ports.records.findById(input.eventId, true);
    if (!event || event.museumId !== input.museumId) throw new Error('旅行不存在或不属于当前博物馆');
    await ports.records.setTrashed(event.id, input.trashed, tx);
  });
}

export async function importTravelMedia<Source>(ports: TravelRecordPorts, input: {
  museumId: string; eventId: string; source: Source; files: MediaFilePort<Source>;
}): Promise<{ assetId: string; reused: boolean; attached: boolean }> {
  const event = await ports.records.findById(input.eventId);
  if (!event || event.museumId !== input.museumId) throw new Error('无法给不存在或已移除的旅行添加媒体');
  const { asset, reused } = await importMedia(input.museumId, input.source, input.files, ports.mediaAssets);
  let attached = false;
  await ports.store.transaction(async (tx) => {
    const current = await ports.records.findById(input.eventId);
    if (!current || current.museumId !== input.museumId) throw new Error('旅行已移入垃圾箱，媒体未绑定');
    const bindings = await ports.mediaBindings.listForEntity('travel_event', input.eventId);
    if (bindings.some((binding) => binding.assetId === asset.id)) return;
    await ports.mediaBindings.attach({ id: ports.newId(), museumId: input.museumId, assetId: asset.id,
      entityType: 'travel_event', entityId: input.eventId, role: 'attachment', sortOrder: bindings.length }, tx);
    attached = true;
  });
  return { assetId: asset.id, reused, attached };
}

/** Attaches a photo directly to a place so it projects from the 3D Globe immediately. */
export async function importPlaceMedia<Source>(ports: TravelRecordPorts, input: {
  museumId: string; geoUnitId: string; source: Source; files: MediaFilePort<Source>; caption?: string;
}): Promise<{ assetId: string; reused: boolean; attached: boolean }> {
  const unit = await ports.units.findById(input.geoUnitId);
  if (!unit) throw new Error('地点不存在');
  const { asset, reused } = await importMedia(input.museumId, input.source, input.files, ports.mediaAssets);
  let attached = false;
  await ports.store.transaction(async (tx) => {
    const bindings = await ports.mediaBindings.listForEntity('geo_unit', input.geoUnitId);
    if (bindings.some((binding) => binding.assetId === asset.id)) return;
    await ports.mediaBindings.attach({
      id: ports.newId(),
      museumId: input.museumId,
      assetId: asset.id,
      entityType: 'geo_unit',
      entityId: input.geoUnitId,
      role: 'attachment',
      sortOrder: bindings.length,
      caption: input.caption,
    }, tx);
    attached = true;
  });
  return { assetId: asset.id, reused, attached };
}

export interface TravelTimelineEntry {
  readonly event: TravelEvent;
  readonly visits: readonly (PlaceVisit & { placeName: string })[];
  readonly media: readonly { assetId: string; caption: string | null }[];
}

export async function listTravelTimeline(ports: TravelRecordPorts, museumId: string, trashed = false): Promise<readonly TravelTimelineEntry[]> {
  const events = await ports.records.listForMuseum(museumId, trashed);
  return Promise.all(events.map(async (event) => {
    const visits = await ports.records.listVisits(event.id);
    return { event, visits: await Promise.all(visits.map(async (visit) => ({ ...visit,
      placeName: (await ports.units.findById(visit.geoUnitId))?.name ?? visit.geoUnitId }))),
    media: (await ports.mediaBindings.listForEntity('travel_event', event.id)).map((binding) => ({ assetId: binding.assetId, caption: binding.caption })) };
  }));
}
