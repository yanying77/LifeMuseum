import type {
  GeoRelationRepository,
  GeoUnitRepository,
  GeoRepositories,
} from '@lifemuseum/contracts';
import type { GeoCoordinates, GeoUnit, UserGeoRelation } from '@lifemuseum/domain';
import type { RepositoryContext } from './repository-context';

export type { GeoRepositories };

interface GeoUnitRow {
  id: string;
  parent_id: string | null;
  level: string;
  name: string;
  name_normalized: string;
  country_code: string | null;
  provider_namespace: string | null;
  provider_external_id: string | null;
  extension_json: string;
  data_version: string | null;
}

interface GeoRelationRow {
  id: string;
  museum_id: string;
  geo_unit_id: string;
  relation_state: string;
  first_date: string | null;
  last_date: string | null;
  visit_count: number | string;
  note: string | null;
}

const UNIT_COLUMNS = `id, parent_id, level, name, name_normalized, country_code, provider_namespace, provider_external_id, extension_json, data_version`;
const RELATION_COLUMNS = `id, museum_id, geo_unit_id, relation_state, first_date, last_date, visit_count, note`;

const LEVEL_ORDER = `CASE level
  WHEN 'world' THEN 1 WHEN 'country' THEN 2 WHEN 'province' THEN 3
  WHEN 'state' THEN 4 WHEN 'prefecture' THEN 5 WHEN 'city' THEN 6
  WHEN 'district' THEN 7 WHEN 'place' THEN 8 ELSE 9 END`;

function parseCoordinates(raw: string): GeoCoordinates | null {
  try {
    const parsed = JSON.parse(raw) as { coordinates?: unknown };
    const value = parsed.coordinates as { lat?: unknown; lng?: unknown } | undefined;
    if (!value || !Number.isFinite(value.lat) || !Number.isFinite(value.lng)) return null;
    return { lat: Number(value.lat), lng: Number(value.lng) };
  } catch {
    return null;
  }
}

function serialiseExtension(unit: GeoUnit): string {
  return JSON.stringify({ coordinates: unit.coordinates });
}

function toUnit(row: GeoUnitRow): GeoUnit {
  return {
    id: row.id,
    parentId: row.parent_id,
    level: row.level as GeoUnit['level'],
    name: row.name,
    nameNormalized: row.name_normalized,
    countryCode: row.country_code,
    providerNamespace: row.provider_namespace,
    providerExternalId: row.provider_external_id,
    coordinates: parseCoordinates(row.extension_json),
    dataVersion: row.data_version,
  };
}

function toRelation(row: GeoRelationRow): UserGeoRelation {
  return {
    id: row.id,
    museumId: row.museum_id,
    geoUnitId: row.geo_unit_id,
    relationState: row.relation_state as UserGeoRelation['relationState'],
    firstDate: row.first_date,
    lastDate: row.last_date,
    visitCount: Number(row.visit_count),
    note: row.note,
  };
}

export function createGeoUnitRepository(context: RepositoryContext): GeoUnitRepository {
  return {
    async upsertFixture(unit) {
      const timestamp = context.now();
      await context.db.run(
        `INSERT INTO geo_unit
         (id, parent_id, level, name, name_normalized, country_code, provider_namespace, provider_external_id, extension_json, data_version, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(provider_namespace, provider_external_id) DO UPDATE SET
           parent_id = excluded.parent_id,
           level = excluded.level,
           name = excluded.name,
           name_normalized = excluded.name_normalized,
           country_code = excluded.country_code,
           extension_json = excluded.extension_json,
           data_version = excluded.data_version,
           updated_at = excluded.updated_at`,
        [
          unit.id,
          unit.parentId,
          unit.level,
          unit.name,
          unit.nameNormalized,
          unit.countryCode,
          unit.providerNamespace,
          unit.providerExternalId,
          serialiseExtension(unit),
          unit.dataVersion,
          timestamp,
          timestamp,
        ],
      );
      return unit.id;
    },
    async findById(id) {
      const row = await context.db.first<GeoUnitRow>(`SELECT ${UNIT_COLUMNS} FROM geo_unit WHERE id = ?`, [id]);
      return row ? toUnit(row) : null;
    },
    async listAll() {
      const rows = await context.db.all<GeoUnitRow>(
        `SELECT ${UNIT_COLUMNS} FROM geo_unit ORDER BY ${LEVEL_ORDER}, name_normalized, id`,
      );
      return rows.map(toUnit);
    },
    async listChildren(parentId) {
      const rows = await context.db.all<GeoUnitRow>(
        `SELECT ${UNIT_COLUMNS} FROM geo_unit WHERE parent_id = ? ORDER BY ${LEVEL_ORDER}, name_normalized, id`,
        [parentId],
      );
      return rows.map(toUnit);
    },
    async searchLocal(query, limit = 20) {
      const needle = query.trim().toLocaleLowerCase('zh-CN');
      if (!needle) return [];
      const rows = await context.db.all<GeoUnitRow>(
        `SELECT ${UNIT_COLUMNS} FROM geo_unit
         WHERE name_normalized LIKE ? OR country_code LIKE ?
         ORDER BY ${LEVEL_ORDER}, name_normalized, id
         LIMIT ?`,
        [`%${needle}%`, `%${needle}%`, Math.max(1, Math.min(50, limit))],
      );
      return rows.map(toUnit);
    },
  };
}

export function createGeoRelationRepository(context: RepositoryContext): GeoRelationRepository {
  return {
    async findById(id) {
      const row = await context.db.first<GeoRelationRow>(
        `SELECT ${RELATION_COLUMNS} FROM user_geo_relation WHERE id = ? AND deleted_at IS NULL`,
        [id],
      );
      return row ? toRelation(row) : null;
    },
    async findByUnit(museumId, geoUnitId, state) {
      const row = await context.db.first<GeoRelationRow>(
        `SELECT ${RELATION_COLUMNS} FROM user_geo_relation
         WHERE museum_id = ? AND geo_unit_id = ? AND relation_state = ? AND deleted_at IS NULL
         ORDER BY updated_at DESC LIMIT 1`,
        [museumId, geoUnitId, state],
      );
      return row ? toRelation(row) : null;
    },
    async save(relation) {
      const timestamp = context.now();
      const existing = await context.db.first<{ id: string; row_version: number | string }>(
        `SELECT id, row_version FROM user_geo_relation
         WHERE museum_id = ? AND geo_unit_id = ? AND relation_state = ? AND deleted_at IS NULL`,
        [relation.museumId, relation.geoUnitId, relation.relationState],
      );
      if (existing) {
        await context.db.run(
          `UPDATE user_geo_relation SET
             first_date = ?, last_date = ?, visit_count = ?, note = ?,
             row_version = row_version + 1, updated_at = ?
           WHERE id = ?`,
          [relation.firstDate, relation.lastDate, relation.visitCount, relation.note, timestamp, existing.id],
        );
        return;
      }
      await context.db.run(
        `INSERT INTO user_geo_relation
         (id, museum_id, geo_unit_id, relation_state, first_date, last_date, visit_count, note,
          row_version, origin_device_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
        [
          relation.id,
          relation.museumId,
          relation.geoUnitId,
          relation.relationState,
          relation.firstDate,
          relation.lastDate,
          relation.visitCount,
          relation.note,
          context.deviceId,
          timestamp,
          timestamp,
        ],
      );
    },
    async clear(id) {
      await context.db.run(
        'UPDATE user_geo_relation SET deleted_at = ?, row_version = row_version + 1, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
        [context.now(), context.now(), id],
      );
    },
    async clearPlannedNext(museumId) {
      const timestamp = context.now();
      await context.db.run(
        `UPDATE user_geo_relation SET deleted_at = ?, row_version = row_version + 1, updated_at = ?
         WHERE museum_id = ? AND relation_state = 'planned_next' AND deleted_at IS NULL`,
        [timestamp, timestamp, museumId],
      );
    },
    async listForMuseum(museumId) {
      const rows = await context.db.all<GeoRelationRow>(
        `SELECT ${RELATION_COLUMNS} FROM user_geo_relation
         WHERE museum_id = ? AND deleted_at IS NULL
         ORDER BY updated_at DESC, id`,
        [museumId],
      );
      return rows.map(toRelation);
    },
  };
}

export function createGeoRepositories(context: RepositoryContext): GeoRepositories {
  return {
    units: createGeoUnitRepository(context),
    relations: createGeoRelationRepository(context),
  };
}
