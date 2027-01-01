import type {
  GeoRepositories,
  EntranceState,
  HallEntrance,
  HallRepository,
  HallSeed,
  LifeLightRepositories,
  LocalProfileRepository,
  MediaAssetPort,
  MuseumRepository,
} from '@lifemuseum/contracts';
import type { Museum, Visibility } from '@lifemuseum/domain';
import type { SqlLocalStore } from './store';
import type { RepositoryContext } from './repository-context';
import { type CinemaRepositories, createCinemaRepositories } from './cinema';
import { createGeoRepositories } from './geo';
import { createLifeLightRepositories } from './lifelight';
import { createTravelRecordRepository } from './travel';
import type { TravelRecordRepository } from '@lifemuseum/contracts';
import { createMediaAssetPort } from './media-assets';

export type { RepositoryContext } from './repository-context';

interface ProfileRow {
  id: string;
  display_name: string;
  timezone_id: string;
  locale: string;
}

interface MuseumRow {
  id: string;
  local_profile_id: string;
  name: string;
  visibility: string;
}

interface EntranceRow {
  hall_code: string;
  entrance_state: string;
  sort_order: number | string;
  is_pinned: number | string;
}

function toMuseum(row: MuseumRow): Museum {
  return {
    id: row.id,
    profileId: row.local_profile_id,
    name: row.name,
    visibility: row.visibility as Visibility,
  };
}

export function createLocalProfileRepository(context: RepositoryContext): LocalProfileRepository {
  return {
    async findPrimary() {
      const row = await context.db.first<ProfileRow>(
        'SELECT id, display_name, timezone_id, locale FROM local_profile WHERE deleted_at IS NULL ORDER BY created_at ASC LIMIT 1',
      );
      if (!row) return null;
      return { id: row.id, displayName: row.display_name, timezoneId: row.timezone_id, locale: row.locale };
    },
    async save(profile) {
      const timestamp = context.now();
      await context.db.run(
        `INSERT INTO local_profile (id, display_name, timezone_id, locale, row_version, origin_device_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           display_name = excluded.display_name,
           timezone_id = excluded.timezone_id,
           locale = excluded.locale,
           row_version = local_profile.row_version + 1,
           updated_at = excluded.updated_at`,
        [profile.id, profile.displayName, profile.timezoneId, profile.locale, context.deviceId, timestamp, timestamp],
      );
    },
  };
}

export function createMuseumRepository(context: RepositoryContext): MuseumRepository {
  return {
    async findById(id) {
      const row = await context.db.first<MuseumRow>(
        'SELECT id, local_profile_id, name, visibility FROM museum WHERE id = ? AND deleted_at IS NULL',
        [id],
      );
      return row ? toMuseum(row) : null;
    },
    async findPrimaryByProfile(profileId) {
      const row = await context.db.first<MuseumRow>(
        `SELECT id, local_profile_id, name, visibility FROM museum
         WHERE local_profile_id = ? AND deleted_at IS NULL ORDER BY created_at ASC LIMIT 1`,
        [profileId],
      );
      return row ? toMuseum(row) : null;
    },
    async save(museum) {
      const timestamp = context.now();
      await context.db.run(
        `INSERT INTO museum (id, local_profile_id, name, visibility, row_version, origin_device_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           visibility = excluded.visibility,
           row_version = museum.row_version + 1,
           updated_at = excluded.updated_at,
           deleted_at = NULL`,
        [museum.id, museum.profileId, museum.name, museum.visibility, context.deviceId, timestamp, timestamp],
      );
    },
  };
}

export function createHallRepository(context: RepositoryContext): HallRepository {
  return {
    async seed(definitions: readonly HallSeed[]) {
      const timestamp = context.now();
      for (const definition of definitions) {
        await context.db.run(
          `INSERT INTO hall (id, code, module_code, title_key, icon_key, accent_token, hall_schema_version, registry_state, capability_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 1, 'active', ?, ?, ?)
           ON CONFLICT(code) DO UPDATE SET
             module_code = excluded.module_code,
             title_key = excluded.title_key,
             icon_key = excluded.icon_key,
             accent_token = excluded.accent_token,
             capability_json = excluded.capability_json,
             updated_at = excluded.updated_at`,
          [
            `hall:${definition.code}`,
            definition.code,
            definition.moduleCode,
            definition.titleKey,
            definition.iconKey,
            definition.accentToken,
            JSON.stringify(definition.capabilities),
            timestamp,
            timestamp,
          ],
        );
      }
    },
    async listForMuseum(museumId) {
      const rows = await context.db.all<EntranceRow>(
        `SELECT h.code AS hall_code, mh.entrance_state, mh.sort_order, mh.is_pinned
         FROM museum_hall mh
         JOIN hall h ON h.id = mh.hall_id
         WHERE mh.museum_id = ? AND mh.is_enabled = 1
         ORDER BY mh.sort_order ASC, h.code ASC`,
        [museumId],
      );
      return rows.map<HallEntrance>((row) => ({
        hallCode: row.hall_code,
        entranceState: row.entrance_state as EntranceState,
        sortOrder: Number(row.sort_order),
        isPinned: Number(row.is_pinned) === 1,
      }));
    },
    async enable(museumId, hallCode, sortOrder) {
      const hall = await context.db.first<{ id: string }>('SELECT id FROM hall WHERE code = ?', [hallCode]);
      if (!hall) throw new Error(`Cannot enable unknown hall: ${hallCode}`);
      const timestamp = context.now();
      await context.db.run(
        `INSERT INTO museum_hall (museum_id, hall_id, is_enabled, sort_order, is_pinned, entrance_state, created_at, updated_at)
         VALUES (?, ?, 1, ?, 0, 'visible', ?, ?)
         ON CONFLICT(museum_id, hall_id) DO UPDATE SET
           is_enabled = 1,
           sort_order = excluded.sort_order,
           entrance_state = 'visible',
           updated_at = excluded.updated_at`,
        [museumId, hall.id, sortOrder, timestamp, timestamp],
      );
    },
  };
}

export interface Repositories {
  readonly profiles: LocalProfileRepository;
  readonly museums: MuseumRepository;
  readonly halls: HallRepository;
  readonly cinema: CinemaRepositories;
  readonly geo: GeoRepositories;
  readonly lifelight: LifeLightRepositories;
  readonly travelRecords: TravelRecordRepository;
  readonly mediaAssets: MediaAssetPort;
}

export function createRepositories(store: SqlLocalStore): Repositories {
  const context: RepositoryContext = {
    db: store,
    deviceId: store.deviceId,
    now: () => store.now(),
    newId: store.newId,
  };
  return {
    profiles: createLocalProfileRepository(context),
    museums: createMuseumRepository(context),
    halls: createHallRepository(context),
    cinema: createCinemaRepositories(context),
    geo: createGeoRepositories(context),
    lifelight: createLifeLightRepositories(context),
    travelRecords: createTravelRecordRepository(context),
    mediaAssets: createMediaAssetPort(context),
  };
}
