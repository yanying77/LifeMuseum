import type {
  CatalogResult,
  CatalogWorkRepository,
  MediaBindingRepository,
  MediaRole,
  MemoryRepository,
  UserWorkRelationRepository,
  ViewingEventRepository,
} from '@lifemuseum/contracts';
import type {
  CatalogWork,
  Memory,
  UserWorkRelation,
  ViewingEvent,
  WorkType,
  WorkRelationState,
  ProgressKind,
  SpoilerLevel,
} from '@lifemuseum/domain';
import type { RepositoryContext } from './repository-context';

interface CatalogWorkRow {
  id: string;
  work_type: string;
  title: string;
  original_title: string | null;
  release_year: number | string | null;
  provider_namespace: string | null;
  provider_external_id: string | null;
  source_type: string;
  owner_profile_id: string | null;
}

interface RelationRow {
  id: string;
  museum_id: string;
  catalog_work_id: string;
  relation_state: string;
  personal_rating: number | string | null;
  personal_note: string | null;
  first_date: string | null;
  last_date: string | null;
  visibility: string;
}

interface MemoryRow {
  id: string;
  museum_id: string;
  hall_code: string | null;
  title: string | null;
  summary: string | null;
  occurred_at_start: number | string | null;
  occurred_at_end: number | string | null;
  timezone_id: string | null;
  precision: string;
  visibility: string;
  extension_json: string | null;
}

interface ViewingRow {
  id: string;
  user_work_relation_id: string;
  memory_id: string | null;
  watched_at: number | string;
  timezone_id: string;
  progress_kind: string;
  progress_value: string | null;
  venue: string | null;
  companion_note: string | null;
  review_text: string | null;
  spoiler_level: string;
}

function numeric(value: number | string | null): number | null {
  if (value === null) return null;
  const converted = Number(value);
  return Number.isFinite(converted) ? converted : null;
}

function toWork(row: CatalogWorkRow): CatalogWork {
  return {
    id: row.id,
    workType: row.work_type as WorkType,
    title: row.title,
    originalTitle: row.original_title,
    releaseYear: numeric(row.release_year),
    providerNamespace: row.provider_namespace,
    providerExternalId: row.provider_external_id,
    sourceType: row.source_type as CatalogWork['sourceType'],
    ownerProfileId: row.owner_profile_id,
  };
}

function toRelation(row: RelationRow): UserWorkRelation {
  return {
    id: row.id,
    museumId: row.museum_id,
    catalogWorkId: row.catalog_work_id,
    relationState: row.relation_state as WorkRelationState,
    personalRating: numeric(row.personal_rating),
    personalNote: row.personal_note,
    firstDate: row.first_date,
    lastDate: row.last_date,
    visibility: row.visibility as UserWorkRelation['visibility'],
  };
}

function parseExtensionJson(raw: string | null): Record<string, unknown> | null {
  if (!raw || raw === '{}') return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const entries = Object.keys(parsed as Record<string, unknown>);
      return entries.length > 0 ? (parsed as Record<string, unknown>) : null;
    }
    return null;
  } catch {
    return null;
  }
}

function toMemory(row: MemoryRow): Memory {
  const extension = parseExtensionJson(row.extension_json);
  const base: Memory = {
    id: row.id,
    museumId: row.museum_id,
    hallCode: row.hall_code ?? 'life',
    title: row.title,
    summary: row.summary,
    occurredAtStart: numeric(row.occurred_at_start),
    occurredAtEnd: numeric(row.occurred_at_end),
    timezoneId: row.timezone_id,
    precision: row.precision as Memory['precision'],
    visibility: row.visibility as Memory['visibility'],
  };
  return extension ? { ...base, extension } : base;
}

function toViewing(row: ViewingRow): ViewingEvent {
  return {
    id: row.id,
    relationId: row.user_work_relation_id,
    memoryId: row.memory_id,
    watchedAt: Number(row.watched_at),
    timezoneId: row.timezone_id,
    progressKind: row.progress_kind as ProgressKind,
    progressValue: row.progress_value,
    venue: row.venue,
    companionNote: row.companion_note,
    reviewText: row.review_text,
    spoilerLevel: row.spoiler_level as SpoilerLevel,
  };
}

const CATALOG_COLUMNS = `id, work_type, title, original_title, release_year, provider_namespace, provider_external_id, source_type, owner_profile_id`;
const RELATION_COLUMNS = `id, museum_id, catalog_work_id, relation_state, personal_rating, personal_note, first_date, last_date, visibility`;
const MEMORY_COLUMNS = `id, museum_id, hall_code, title, summary, occurred_at_start, occurred_at_end, timezone_id, precision, visibility, extension_json`;
const VIEWING_COLUMNS = `id, user_work_relation_id, memory_id, watched_at, timezone_id, progress_kind, progress_value, venue, companion_note, review_text, spoiler_level`;

export function createCatalogWorkRepository(context: RepositoryContext): CatalogWorkRepository {
  return {
    async upsertFixture(item: CatalogResult) {
      const timestamp = context.now();
      await context.db.run(
        `INSERT INTO catalog_work (id, work_type, title, original_title, release_year, provider_namespace, provider_external_id, source_type, created_at, updated_at)
         VALUES (?, ?, ?, NULL, ?, ?, ?, 'fixture', ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title,
           work_type = excluded.work_type,
           release_year = excluded.release_year,
           updated_at = excluded.updated_at,
           deleted_at = NULL`,
        [item.id, item.workType, item.title, item.releaseYear, item.providerNamespace, item.providerExternalId, timestamp, timestamp],
      );
      return item.id;
    },
    async createUser(input) {
      const timestamp = context.now();
      await context.db.run(
        `INSERT INTO catalog_work (id, work_type, title, original_title, release_year, source_type, owner_profile_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'user', ?, ?, ?)`,
        [input.id, input.workType, input.title, input.originalTitle ?? null, input.releaseYear ?? null, input.ownerProfileId, timestamp, timestamp],
      );
      return input.id;
    },
    async findById(id) {
      const row = await context.db.first<CatalogWorkRow>(
        `SELECT ${CATALOG_COLUMNS} FROM catalog_work WHERE id = ? AND deleted_at IS NULL`, [id],
      );
      return row ? toWork(row) : null;
    },
    async searchLocal(query, limit = 12) {
      const needle = query.trim().toLocaleLowerCase();
      if (!needle) return [];
      const rows = await context.db.all<CatalogWorkRow>(
        `SELECT ${CATALOG_COLUMNS} FROM catalog_work
         WHERE deleted_at IS NULL AND lower(title) LIKE lower(?)
         ORDER BY title ASC, release_year ASC LIMIT ?`,
        [`%${needle}%`, limit],
      );
      return rows.map(toWork);
    },
    async listMine(museumId) {
      const rows = await context.db.all<CatalogWorkRow>(
        `SELECT c.${CATALOG_COLUMNS.split(', ').join(', c.')}
         FROM catalog_work c
         JOIN user_work_relation r ON r.catalog_work_id = c.id
         WHERE r.museum_id = ? AND r.deleted_at IS NULL AND c.deleted_at IS NULL
         ORDER BY r.updated_at DESC`,
        [museumId],
      );
      return rows.map(toWork);
    },
    async listCreated(ownerProfileId) {
      const rows = await context.db.all<CatalogWorkRow>(
        `SELECT ${CATALOG_COLUMNS} FROM catalog_work
         WHERE owner_profile_id = ? AND deleted_at IS NULL
         ORDER BY created_at DESC`,
        [ownerProfileId],
      );
      return rows.map(toWork);
    },
  };
}

export function createUserWorkRelationRepository(context: RepositoryContext): UserWorkRelationRepository {
  return {
    async findById(id) {
      const row = await context.db.first<RelationRow>(
        `SELECT ${RELATION_COLUMNS} FROM user_work_relation WHERE id = ? AND deleted_at IS NULL`, [id],
      );
      return row ? toRelation(row) : null;
    },
    async findByWork(museumId, catalogWorkId) {
      const row = await context.db.first<RelationRow>(
        `SELECT ${RELATION_COLUMNS} FROM user_work_relation
         WHERE museum_id = ? AND catalog_work_id = ? AND deleted_at IS NULL`,
        [museumId, catalogWorkId],
      );
      return row ? toRelation(row) : null;
    },
    async save(relation) {
      const timestamp = context.now();
      await context.db.run(
        `INSERT INTO user_work_relation (id, museum_id, catalog_work_id, relation_state, personal_rating, personal_note, first_date, last_date, visibility, row_version, origin_device_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
         ON CONFLICT(museum_id, catalog_work_id) DO UPDATE SET
           relation_state = excluded.relation_state,
           personal_rating = excluded.personal_rating,
           personal_note = excluded.personal_note,
           first_date = excluded.first_date,
           last_date = excluded.last_date,
           visibility = excluded.visibility,
           row_version = user_work_relation.row_version + 1,
           updated_at = excluded.updated_at,
           deleted_at = NULL`,
        [
          relation.id, relation.museumId, relation.catalogWorkId, relation.relationState,
          relation.personalRating, relation.personalNote, relation.firstDate, relation.lastDate,
          relation.visibility, context.deviceId, timestamp, timestamp,
        ],
      );
    },
    async listMuseumWorks(museumId) {
      const relationColumns = RELATION_COLUMNS.split(', ').map((column) => `r.${column} AS relation_${column}`).join(', ');
      const catalogColumns = CATALOG_COLUMNS.split(', ').map((column) => `c.${column} AS work_${column}`).join(', ');
      const rows = await context.db.all<Record<string, unknown>>(
        `SELECT ${relationColumns}, ${catalogColumns}
         FROM user_work_relation r
         JOIN catalog_work c ON c.id = r.catalog_work_id
         WHERE r.museum_id = ? AND r.deleted_at IS NULL AND c.deleted_at IS NULL
         ORDER BY r.updated_at DESC`,
        [museumId],
      );
      return rows.map((row) => {
        const relationRow: RelationRow = {
          id: String(row.relation_id),
          museum_id: String(row.relation_museum_id),
          catalog_work_id: String(row.relation_catalog_work_id),
          relation_state: String(row.relation_relation_state),
          personal_rating: (row.relation_personal_rating as number | string | null) ?? null,
          personal_note: (row.relation_personal_note as string | null) ?? null,
          first_date: (row.relation_first_date as string | null) ?? null,
          last_date: (row.relation_last_date as string | null) ?? null,
          visibility: String(row.relation_visibility),
        };
        const workRow: CatalogWorkRow = {
          id: String(row.work_id),
          work_type: String(row.work_work_type),
          title: String(row.work_title),
          original_title: (row.work_original_title as string | null) ?? null,
          release_year: (row.work_release_year as number | string | null) ?? null,
          provider_namespace: (row.work_provider_namespace as string | null) ?? null,
          provider_external_id: (row.work_provider_external_id as string | null) ?? null,
          source_type: String(row.work_source_type),
          owner_profile_id: (row.work_owner_profile_id as string | null) ?? null,
        };
        return { relation: toRelation(relationRow), work: toWork(workRow) };
      });
    },
  };
}

export function createMemoryRepository(context: RepositoryContext): MemoryRepository {
  return {
    async save(memory) {
      const timestamp = context.now();
      const extensionJson = memory.extension && Object.keys(memory.extension).length > 0
        ? JSON.stringify(memory.extension)
        : '{}';
      await context.db.run(
        `INSERT INTO memory (id, museum_id, hall_code, title, summary, occurred_at_start, occurred_at_end, timezone_id, precision, visibility, extension_json, row_version, origin_device_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           hall_code = excluded.hall_code,
           title = excluded.title,
           summary = excluded.summary,
           occurred_at_start = excluded.occurred_at_start,
           occurred_at_end = excluded.occurred_at_end,
           timezone_id = excluded.timezone_id,
           precision = excluded.precision,
           visibility = excluded.visibility,
           extension_json = excluded.extension_json,
           lifecycle_state = 'active',
           row_version = memory.row_version + 1,
           updated_at = excluded.updated_at,
           deleted_at = NULL`,
        [
          memory.id, memory.museumId, memory.hallCode, memory.title, memory.summary,
          memory.occurredAtStart, memory.occurredAtEnd, memory.timezoneId, memory.precision,
          memory.visibility, extensionJson, context.deviceId, timestamp, timestamp,
        ],
      );
    },
    async findById(id, includeTrashed = false) {
      const row = await context.db.first<MemoryRow>(
        `SELECT ${MEMORY_COLUMNS} FROM memory WHERE id = ?${includeTrashed ? '' : ' AND deleted_at IS NULL'}`,
        [id],
      );
      return row ? toMemory(row) : null;
    },
    async listForMuseum(museumId, options) {
      const trashed = options?.trashed === true;
      const where = [`museum_id = ?`, `deleted_at IS ${trashed ? 'NOT ' : ''}NULL`];
      const params: (string | number)[] = [museumId];
      if (options?.hallCode) {
        where.push('hall_code = ?');
        params.push(options.hallCode);
      }
      const rows = await context.db.all<MemoryRow>(
        `SELECT ${MEMORY_COLUMNS} FROM memory
         WHERE ${where.join(' AND ')}
         ORDER BY COALESCE(occurred_at_start, created_at) DESC, created_at DESC, id DESC`,
        params,
      );
      return rows.map(toMemory);
    },
    async setTrashed(id, trashed) {
      const now = context.now();
      await context.db.run(
        `UPDATE memory SET deleted_at = ?, lifecycle_state = ?, updated_at = ?, row_version = row_version + 1 WHERE id = ?`,
        [trashed ? now : null, trashed ? 'trashed' : 'active', now, id],
      );
    },
  };
}

export function createViewingEventRepository(context: RepositoryContext): ViewingEventRepository {
  const selectByMuseum = (where: string) =>
    `SELECT v.${VIEWING_COLUMNS.split(', ').join(', v.')}
     FROM viewing_event v
     JOIN user_work_relation r ON r.id = v.user_work_relation_id
     WHERE r.museum_id = ? AND v.${where}
     ORDER BY v.watched_at DESC`;

  return {
    async save(event) {
      const timestamp = context.now();
      await context.db.run(
        `INSERT INTO viewing_event (id, user_work_relation_id, memory_id, watched_at, timezone_id, progress_kind, progress_value, venue, companion_note, review_text, spoiler_level, row_version, origin_device_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           memory_id = excluded.memory_id,
           watched_at = excluded.watched_at,
           timezone_id = excluded.timezone_id,
           progress_kind = excluded.progress_kind,
           progress_value = excluded.progress_value,
           venue = excluded.venue,
           companion_note = excluded.companion_note,
           review_text = excluded.review_text,
           spoiler_level = excluded.spoiler_level,
           row_version = viewing_event.row_version + 1,
           updated_at = excluded.updated_at,
           deleted_at = NULL`,
        [
          event.id, event.relationId, event.memoryId, event.watchedAt, event.timezoneId,
          event.progressKind, event.progressValue, event.venue, event.companionNote,
          event.reviewText, event.spoilerLevel, context.deviceId, timestamp, timestamp,
        ],
      );
    },
    async findById(id) {
      const row = await context.db.first<ViewingRow>(
        `SELECT ${VIEWING_COLUMNS} FROM viewing_event WHERE id = ? AND deleted_at IS NULL`, [id],
      );
      return row ? toViewing(row) : null;
    },
    async listByRelation(relationId) {
      const rows = await context.db.all<ViewingRow>(
        `SELECT ${VIEWING_COLUMNS} FROM viewing_event
         WHERE user_work_relation_id = ? AND deleted_at IS NULL ORDER BY watched_at DESC`,
        [relationId],
      );
      return rows.map(toViewing);
    },
    async listByMuseum(museumId) {
      const rows = await context.db.all<ViewingRow>(selectByMuseum('deleted_at IS NULL'), [museumId]);
      return rows.map(toViewing);
    },
    async trash(id) {
      const now = context.now();
      await context.db.run(
        'UPDATE viewing_event SET deleted_at = ?, updated_at = ?, row_version = row_version + 1 WHERE id = ?',
        [now, now, id],
      );
      await context.db.run(
        `UPDATE memory SET deleted_at = ?, lifecycle_state = 'trashed', updated_at = ?, row_version = row_version + 1
         WHERE id = (SELECT memory_id FROM viewing_event WHERE id = ?)`,
        [now, now, id],
      );
    },
    async restore(id) {
      const now = context.now();
      await context.db.run(
        'UPDATE viewing_event SET deleted_at = NULL, updated_at = ?, row_version = row_version + 1 WHERE id = ?',
        [now, id],
      );
      await context.db.run(
        `UPDATE memory SET deleted_at = NULL, lifecycle_state = 'active', updated_at = ?, row_version = row_version + 1
         WHERE id = (SELECT memory_id FROM viewing_event WHERE id = ?)`,
        [now, id],
      );
    },
    async listTrashed(museumId) {
      const rows = await context.db.all<ViewingRow>(selectByMuseum('deleted_at IS NOT NULL'), [museumId]);
      return rows.map(toViewing);
    },
  };
}

interface BindingRow {
  id: string;
  media_asset_id: string;
  role: string;
  sort_order: number | string;
  caption: string | null;
}

export function createMediaBindingRepository(context: RepositoryContext): MediaBindingRepository {
  return {
    async attach(input) {
      const timestamp = context.now();
      await context.db.run(
        `INSERT INTO media_binding (id, museum_id, media_asset_id, entity_type, entity_id, role, caption, sort_order, row_version, origin_device_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           caption = excluded.caption,
           role = excluded.role,
           sort_order = excluded.sort_order,
           updated_at = excluded.updated_at,
           deleted_at = NULL`,
        [
          input.id, input.museumId, input.assetId, input.entityType, input.entityId,
          input.role, input.caption ?? null, input.sortOrder, context.deviceId, timestamp, timestamp,
        ],
      );
      return input.id;
    },
    async listForEntity(entityType, entityId) {
      const rows = await context.db.all<BindingRow>(
        `SELECT id, media_asset_id, role, sort_order, caption FROM media_binding
         WHERE entity_type = ? AND entity_id = ? AND deleted_at IS NULL ORDER BY sort_order ASC`,
        [entityType, entityId],
      );
      return rows.map((row) => ({
        id: row.id,
        assetId: row.media_asset_id,
        role: row.role as MediaRole,
        sortOrder: Number(row.sort_order),
        caption: row.caption,
      }));
    },
    async listByMuseum(museumId) {
      const rows = await context.db.all<{ media_asset_id: string; entity_type: string; entity_id: string }>(
        `SELECT media_asset_id, entity_type, entity_id FROM media_binding
         WHERE museum_id = ? AND deleted_at IS NULL`, [museumId],
      );
      return rows.map((row) => ({
        assetId: row.media_asset_id,
        entityType: row.entity_type,
        entityId: row.entity_id,
      }));
    },
  };
}

export interface CinemaRepositories {
  readonly catalogWorks: CatalogWorkRepository;
  readonly relations: UserWorkRelationRepository;
  readonly memories: MemoryRepository;
  readonly viewingEvents: ViewingEventRepository;
  readonly mediaBindings: MediaBindingRepository;
}

export function createCinemaRepositories(context: RepositoryContext): CinemaRepositories {
  return {
    catalogWorks: createCatalogWorkRepository(context),
    relations: createUserWorkRelationRepository(context),
    memories: createMemoryRepository(context),
    viewingEvents: createViewingEventRepository(context),
    mediaBindings: createMediaBindingRepository(context),
  };
}
