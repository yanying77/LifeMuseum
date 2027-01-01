import type {
  ActivityRecordRepository,
  ActivityRepository,
  LifeLightRepositories,
  UserActivityRelationRepository,
} from '@lifemuseum/contracts';
import {
  parseActivityMetrics,
  serializeActivityMetrics,
  type Activity,
  type ActivityRecord,
  type ActivityRelationState,
  type LifeLightHallCode,
  type UserActivityRelation,
} from '@lifemuseum/domain';
import type { RepositoryContext } from './repository-context';

interface ActivityRow {
  id: string;
  hall_code: string;
  category_code: string;
  name: string;
  icon_key: string | null;
  source_type: string;
  owner_profile_id: string | null;
}

interface ActivityRelationRow {
  id: string;
  museum_id: string;
  activity_id: string;
  relation_state: string;
  started_on: string | null;
  ended_on: string | null;
  note: string | null;
}

interface ActivityRecordRow {
  id: string;
  user_activity_relation_id: string;
  memory_id: string | null;
  occurred_at: number | string;
  timezone_id: string;
  note: string | null;
  metrics_json: string;
}

const ACTIVITY_COLUMNS = 'id, hall_code, category_code, name, icon_key, source_type, owner_profile_id';
const RELATION_COLUMNS = 'id, museum_id, activity_id, relation_state, started_on, ended_on, note';
const RECORD_COLUMNS = 'id, user_activity_relation_id, memory_id, occurred_at, timezone_id, note, metrics_json';

function toActivity(row: ActivityRow): Activity {
  return {
    id: row.id,
    hallCode: row.hall_code as LifeLightHallCode,
    categoryCode: row.category_code,
    name: row.name,
    iconKey: row.icon_key,
    sourceType: row.source_type as Activity['sourceType'],
    ownerProfileId: row.owner_profile_id,
  };
}

function toRelation(row: ActivityRelationRow): UserActivityRelation {
  return {
    id: row.id,
    museumId: row.museum_id,
    activityId: row.activity_id,
    relationState: row.relation_state as ActivityRelationState,
    startedOn: row.started_on,
    endedOn: row.ended_on,
    note: row.note,
  };
}

function toRecord(row: ActivityRecordRow): ActivityRecord {
  return {
    id: row.id,
    relationId: row.user_activity_relation_id,
    memoryId: row.memory_id,
    occurredAt: Number(row.occurred_at),
    timezoneId: row.timezone_id,
    note: row.note,
    metrics: parseActivityMetrics(row.metrics_json),
  };
}

export function createActivityRepository(context: RepositoryContext): ActivityRepository {
  return {
    async upsertSystem(activity) {
      const timestamp = context.now();
      await context.db.run(
        `INSERT INTO activity (${ACTIVITY_COLUMNS}, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'system', NULL, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           hall_code = excluded.hall_code,
           category_code = excluded.category_code,
           name = excluded.name,
           icon_key = excluded.icon_key,
           updated_at = excluded.updated_at,
           deleted_at = NULL`,
        [activity.id, activity.hallCode, activity.categoryCode, activity.name, activity.iconKey, timestamp, timestamp],
      );
      return activity.id;
    },
    async createUser(activity) {
      const timestamp = context.now();
      await context.db.run(
        `INSERT INTO activity (${ACTIVITY_COLUMNS}, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'user', ?, ?, ?)`,
        [
          activity.id,
          activity.hallCode,
          activity.categoryCode,
          activity.name,
          activity.iconKey,
          activity.ownerProfileId,
          timestamp,
          timestamp,
        ],
      );
      return activity.id;
    },
    async findById(id) {
      const row = await context.db.first<ActivityRow>(
        `SELECT ${ACTIVITY_COLUMNS} FROM activity WHERE id = ? AND deleted_at IS NULL`,
        [id],
      );
      return row ? toActivity(row) : null;
    },
    async listAll(hallCode) {
      const rows = hallCode
        ? await context.db.all<ActivityRow>(
            `SELECT ${ACTIVITY_COLUMNS} FROM activity
             WHERE deleted_at IS NULL AND hall_code = ?
             ORDER BY source_type ASC, category_code ASC, name ASC`,
            [hallCode],
          )
        : await context.db.all<ActivityRow>(
            `SELECT ${ACTIVITY_COLUMNS} FROM activity
             WHERE deleted_at IS NULL
             ORDER BY hall_code ASC, source_type ASC, category_code ASC, name ASC`,
          );
      return rows.map(toActivity);
    },
  };
}

export function createUserActivityRelationRepository(
  context: RepositoryContext,
): UserActivityRelationRepository {
  return {
    async findById(id) {
      const row = await context.db.first<ActivityRelationRow>(
        `SELECT ${RELATION_COLUMNS} FROM user_activity_relation WHERE id = ? AND deleted_at IS NULL`,
        [id],
      );
      return row ? toRelation(row) : null;
    },
    async findByActivity(museumId, activityId) {
      const row = await context.db.first<ActivityRelationRow>(
        `SELECT ${RELATION_COLUMNS} FROM user_activity_relation
         WHERE museum_id = ? AND activity_id = ? AND deleted_at IS NULL`,
        [museumId, activityId],
      );
      return row ? toRelation(row) : null;
    },
    async save(relation) {
      const timestamp = context.now();
      await context.db.run(
        `INSERT INTO user_activity_relation (${RELATION_COLUMNS}, row_version, origin_device_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
         ON CONFLICT(museum_id, activity_id) DO UPDATE SET
           relation_state = excluded.relation_state,
           started_on = excluded.started_on,
           ended_on = excluded.ended_on,
           note = excluded.note,
           row_version = user_activity_relation.row_version + 1,
           updated_at = excluded.updated_at,
           deleted_at = NULL`,
        [
          relation.id,
          relation.museumId,
          relation.activityId,
          relation.relationState,
          relation.startedOn,
          relation.endedOn,
          relation.note,
          context.deviceId,
          timestamp,
          timestamp,
        ],
      );
    },
    async listForMuseum(museumId) {
      const rows = await context.db.all<ActivityRelationRow>(
        `SELECT ${RELATION_COLUMNS} FROM user_activity_relation
         WHERE museum_id = ? AND deleted_at IS NULL
         ORDER BY updated_at DESC`,
        [museumId],
      );
      return rows.map(toRelation);
    },
  };
}

export function createActivityRecordRepository(context: RepositoryContext): ActivityRecordRepository {
  const selectByMuseum = (trashed: boolean) =>
    `SELECT r.${RECORD_COLUMNS.split(', ').join(', r.')}
     FROM activity_record r
     JOIN user_activity_relation uar ON uar.id = r.user_activity_relation_id
     WHERE uar.museum_id = ? AND uar.deleted_at IS NULL AND r.deleted_at IS ${trashed ? 'NOT ' : ''}NULL
     ORDER BY r.occurred_at DESC, r.created_at DESC, r.id DESC`;

  return {
    async save(record) {
      const timestamp = context.now();
      const metricsJson = serializeActivityMetrics(record.metrics);
      await context.db.run(
        `INSERT INTO activity_record (${RECORD_COLUMNS}, row_version, origin_device_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           memory_id = excluded.memory_id,
           occurred_at = excluded.occurred_at,
           timezone_id = excluded.timezone_id,
           note = excluded.note,
           metrics_json = excluded.metrics_json,
           row_version = activity_record.row_version + 1,
           updated_at = excluded.updated_at,
           deleted_at = NULL`,
        [
          record.id,
          record.relationId,
          record.memoryId,
          record.occurredAt,
          record.timezoneId,
          record.note,
          metricsJson,
          context.deviceId,
          timestamp,
          timestamp,
        ],
      );
    },
    async findById(id, includeTrashed = false) {
      const row = await context.db.first<ActivityRecordRow>(
        `SELECT ${RECORD_COLUMNS} FROM activity_record WHERE id = ?${includeTrashed ? '' : ' AND deleted_at IS NULL'}`,
        [id],
      );
      return row ? toRecord(row) : null;
    },
    async listByRelation(relationId, trashed = false) {
      const rows = await context.db.all<ActivityRecordRow>(
        `SELECT ${RECORD_COLUMNS} FROM activity_record
         WHERE user_activity_relation_id = ? AND deleted_at IS ${trashed ? 'NOT ' : ''}NULL
         ORDER BY occurred_at DESC, created_at DESC, id DESC`,
        [relationId],
      );
      return rows.map(toRecord);
    },
    async listForMuseum(museumId, trashed = false) {
      const rows = await context.db.all<ActivityRecordRow>(selectByMuseum(trashed), [museumId]);
      return rows.map(toRecord);
    },
    async setTrashed(id, trashed) {
      const now = context.now();
      const deleted = trashed ? now : null;
      await context.db.run(
        'UPDATE activity_record SET deleted_at = ?, updated_at = ?, row_version = row_version + 1 WHERE id = ?',
        [deleted, now, id],
      );
      await context.db.run(
        `UPDATE memory SET deleted_at = ?, lifecycle_state = ?, updated_at = ?, row_version = row_version + 1
         WHERE id = (SELECT memory_id FROM activity_record WHERE id = ?)`,
        [deleted, trashed ? 'trashed' : 'active', now, id],
      );
    },
  };
}

export function createLifeLightRepositories(context: RepositoryContext): LifeLightRepositories {
  return {
    activities: createActivityRepository(context),
    relations: createUserActivityRelationRepository(context),
    records: createActivityRecordRepository(context),
  };
}
