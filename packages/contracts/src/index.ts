import type {
  GeoLevel,
  GeoRelationState,
  GeoUnit,
  LocalProfile,
  Museum,
  UserGeoRelation,
} from '@lifemuseum/domain';

export interface IntegrityReport {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

export interface TransactionContext {
  readonly id: string;
}

export interface LocalStore {
  migrate(): Promise<void>;
  transaction<T>(run: (tx: TransactionContext) => Promise<T>): Promise<T>;
  integrityCheck(): Promise<IntegrityReport>;
}

export interface LocalProfileRepository {
  findPrimary(): Promise<LocalProfile | null>;
  save(profile: LocalProfile, tx: TransactionContext): Promise<void>;
}

export interface MuseumRepository {
  findById(id: string): Promise<Museum | null>;
  findPrimaryByProfile(profileId: string): Promise<Museum | null>;
  save(museum: Museum, tx: TransactionContext): Promise<void>;
}

export type EntranceState = 'visible' | 'hidden' | 'coming_soon';

/** A hall as this museum shows it on the entrance wall. */
export interface HallEntrance {
  readonly hallCode: string;
  readonly entranceState: EntranceState;
  readonly sortOrder: number;
  readonly isPinned: boolean;
}

export interface HallSeed {
  readonly code: string;
  readonly moduleCode: string;
  readonly titleKey: string;
  readonly iconKey: string;
  readonly accentToken: string;
  readonly capabilities: readonly string[];
}

export interface HallRepository {
  /** Idempotent: re-seeding updates metadata but never duplicates a hall. */
  seed(definitions: readonly HallSeed[]): Promise<void>;
  listForMuseum(museumId: string): Promise<readonly HallEntrance[]>;
  enable(museumId: string, hallCode: string, sortOrder: number): Promise<void>;
}

export interface CatalogQuery {
  readonly query: string;
  readonly offset?: number;
  readonly limit?: number;
  readonly signal?: AbortSignal;
}

export interface CatalogResult {
  /** Stable internal ID, usable as a catalog_work primary key. */
  readonly id: string;
  readonly title: string;
  readonly releaseYear: number | null;
  readonly workType: import('@lifemuseum/domain').WorkType;
  readonly source: 'fixture' | 'licensed_provider' | 'user';
  readonly providerNamespace: string | null;
  readonly providerExternalId: string | null;
}

export interface CatalogPage {
  readonly items: readonly CatalogResult[];
  readonly nextOffset: number | null;
}

export interface CatalogProvider {
  search(input: CatalogQuery): Promise<CatalogPage>;
}

export interface CatalogWorkRepository {
  upsertFixture(item: CatalogResult, tx: TransactionContext): Promise<string>;
  createUser(
    input: {
      id: string;
      title: string;
      workType: import('@lifemuseum/domain').WorkType;
      ownerProfileId: string;
      originalTitle?: string | null;
      releaseYear?: number | null;
    },
    tx: TransactionContext,
  ): Promise<string>;
  findById(id: string): Promise<import('@lifemuseum/domain').CatalogWork | null>;
  searchLocal(query: string, limit?: number): Promise<readonly import('@lifemuseum/domain').CatalogWork[]>;
  listMine(museumId: string): Promise<readonly import('@lifemuseum/domain').CatalogWork[]>;
  /** Works the profile created itself, independent of any relation state. */
  listCreated(ownerProfileId: string): Promise<readonly import('@lifemuseum/domain').CatalogWork[]>;
}

export interface UserWorkRelationRepository {
  findById(id: string): Promise<import('@lifemuseum/domain').UserWorkRelation | null>;
  findByWork(museumId: string, catalogWorkId: string): Promise<import('@lifemuseum/domain').UserWorkRelation | null>;
  save(relation: import('@lifemuseum/domain').UserWorkRelation, tx: TransactionContext): Promise<void>;
  listMuseumWorks(museumId: string): Promise<readonly {
    relation: import('@lifemuseum/domain').UserWorkRelation;
    work: import('@lifemuseum/domain').CatalogWork;
  }[]>;
}

export interface MemoryRepository {
  save(memory: import('@lifemuseum/domain').Memory, tx: TransactionContext): Promise<void>;
  findById(id: string, includeTrashed?: boolean): Promise<import('@lifemuseum/domain').Memory | null>;
  listForMuseum(
    museumId: string,
    options?: { readonly hallCode?: string; readonly trashed?: boolean },
  ): Promise<readonly import('@lifemuseum/domain').Memory[]>;
  setTrashed(id: string, trashed: boolean, tx: TransactionContext): Promise<void>;
}

export interface ViewingEventRepository {
  save(event: import('@lifemuseum/domain').ViewingEvent, tx: TransactionContext): Promise<void>;
  findById(id: string): Promise<import('@lifemuseum/domain').ViewingEvent | null>;
  listByRelation(relationId: string): Promise<readonly import('@lifemuseum/domain').ViewingEvent[]>;
  listByMuseum(museumId: string): Promise<readonly import('@lifemuseum/domain').ViewingEvent[]>;
  trash(id: string, tx: TransactionContext): Promise<void>;
  restore(id: string, tx: TransactionContext): Promise<void>;
  listTrashed(museumId: string): Promise<readonly import('@lifemuseum/domain').ViewingEvent[]>;
}

export interface MediaBindingRepository {
  attach(input: {
    id: string;
    museumId: string;
    assetId: string;
    entityType: string;
    entityId: string;
    role: import('./media').MediaRole;
    sortOrder: number;
    caption?: string;
  }, tx: TransactionContext): Promise<string>;
  listForEntity(entityType: string, entityId: string): Promise<readonly {
    id: string;
    assetId: string;
    role: import('./media').MediaRole;
    sortOrder: number;
    caption: string | null;
  }[]>;
  listByMuseum(museumId: string): Promise<readonly { assetId: string; entityType: string; entityId: string }[]>;
}

export interface GeoUnitRepository {
  upsertFixture(unit: GeoUnit, tx: TransactionContext): Promise<string>;
  findById(id: string): Promise<GeoUnit | null>;
  listAll(): Promise<readonly GeoUnit[]>;
  listChildren(parentId: string): Promise<readonly GeoUnit[]>;
  searchLocal(query: string, limit?: number): Promise<readonly GeoUnit[]>;
}

export interface GeoRelationRepository {
  findById(id: string): Promise<UserGeoRelation | null>;
  findByUnit(
    museumId: string,
    geoUnitId: string,
    state: GeoRelationState,
  ): Promise<UserGeoRelation | null>;
  save(relation: UserGeoRelation, tx: TransactionContext): Promise<void>;
  clear(id: string, tx: TransactionContext): Promise<void>;
  clearPlannedNext(museumId: string, tx: TransactionContext): Promise<void>;
  listForMuseum(museumId: string): Promise<readonly UserGeoRelation[]>;
}

export interface TravelRecordRepository {
  save(event: import('@lifemuseum/domain').TravelEvent, tx: TransactionContext): Promise<void>;
  findById(id: string, includeTrashed?: boolean): Promise<import('@lifemuseum/domain').TravelEvent | null>;
  listForMuseum(museumId: string, trashed?: boolean): Promise<readonly import('@lifemuseum/domain').TravelEvent[]>;
  saveVisit(visit: import('@lifemuseum/domain').PlaceVisit, tx: TransactionContext): Promise<void>;
  listVisits(eventId: string): Promise<readonly import('@lifemuseum/domain').PlaceVisit[]>;
  setTrashed(id: string, trashed: boolean, tx: TransactionContext): Promise<void>;
}

export interface GeoRepositories {
  readonly units: GeoUnitRepository;
  readonly relations: GeoRelationRepository;
}

export interface ActivityRepository {
  upsertSystem(activity: import('@lifemuseum/domain').Activity, tx: TransactionContext): Promise<string>;
  createUser(activity: import('@lifemuseum/domain').Activity, tx: TransactionContext): Promise<string>;
  findById(id: string): Promise<import('@lifemuseum/domain').Activity | null>;
  listAll(hallCode?: import('@lifemuseum/domain').LifeLightHallCode): Promise<readonly import('@lifemuseum/domain').Activity[]>;
}

export interface UserActivityRelationRepository {
  findById(id: string): Promise<import('@lifemuseum/domain').UserActivityRelation | null>;
  findByActivity(museumId: string, activityId: string): Promise<import('@lifemuseum/domain').UserActivityRelation | null>;
  save(relation: import('@lifemuseum/domain').UserActivityRelation, tx: TransactionContext): Promise<void>;
  listForMuseum(museumId: string): Promise<readonly import('@lifemuseum/domain').UserActivityRelation[]>;
}

export interface ActivityRecordRepository {
  save(record: import('@lifemuseum/domain').ActivityRecord, tx: TransactionContext): Promise<void>;
  findById(id: string, includeTrashed?: boolean): Promise<import('@lifemuseum/domain').ActivityRecord | null>;
  listByRelation(relationId: string, trashed?: boolean): Promise<readonly import('@lifemuseum/domain').ActivityRecord[]>;
  listForMuseum(museumId: string, trashed?: boolean): Promise<readonly import('@lifemuseum/domain').ActivityRecord[]>;
  setTrashed(id: string, trashed: boolean, tx: TransactionContext): Promise<void>;
}

export interface LifeLightRepositories {
  readonly activities: ActivityRepository;
  readonly relations: UserActivityRelationRepository;
  readonly records: ActivityRecordRepository;
}

/**
 * World boundaries need provider qualification and map-review approval before
 * release. Until then the adapter explicitly reports `deferred`; no unverified
 * world geometry is drawn.
 */
export interface WorldGlobeAdapter {
  readonly mode: 'world-globe';
  readonly providerId: string;
  readonly availability: 'deferred' | 'available';
  readonly reason: string | null;
}

/** Regional 3D/2D maps use a qualified provider adapter. China mainland first. */
export interface RegionalMapAdapter {
  readonly mode: 'regional-map';
  readonly providerId: string;
  readonly availability: 'available' | 'degraded';
  readonly coordinateSystem: 'GCJ-02';
  readonly reason: string | null;
}

export function createDeferredWorldGlobeAdapter(): WorldGlobeAdapter {
  return {
    mode: 'world-globe',
    providerId: 'deferred',
    availability: 'deferred',
    reason: '世界边界数据需完成合法供应商、审图号与国家版图表达核验后再开放。',
  };
}

export function createTencentRegionalMapAdapter(): RegionalMapAdapter {
  return {
    mode: 'regional-map',
    providerId: 'tencent',
    availability: 'available',
    coordinateSystem: 'GCJ-02',
    reason: '本轮仅用于中国大陆区域的开发验证；海外瓦片属于非默认场景。',
  };
}

export type { GeoLevel, GeoRelationState, GeoUnit, UserGeoRelation };
export type { MediaKind, MediaRole, StagedMedia, MediaAssetRecord, MediaFilePort, MediaAssetPort, MediaBindingPort } from './media';
