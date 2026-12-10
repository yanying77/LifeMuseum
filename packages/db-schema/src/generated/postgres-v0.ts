// Generated from migrations/postgres/0001_schema_v0.pg.sql. Verify equality in tests.
export const postgresV0Sql = String.raw`-- LifeMuseum Schema V0
-- Dialect: PostgreSQL (PGlite on Web, server later)
-- Semantically equivalent to migrations/sqlite/0001_schema_v0.sql.
-- Transaction control is owned by the migration runner, not by this file.

CREATE TABLE schema_migration (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  checksum_sha256 TEXT NOT NULL,
  applied_at BIGINT NOT NULL
);

CREATE TABLE local_profile (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL CHECK (length(btrim(display_name)) BETWEEN 1 AND 80),
  timezone_id TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'zh-CN',
  row_version INTEGER NOT NULL DEFAULT 1 CHECK (row_version > 0),
  origin_device_id TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  deleted_at BIGINT
);

-- cover_media_asset_id is added after media_asset exists: the two tables
-- reference each other, and PostgreSQL requires the target table to exist.
CREATE TABLE museum (
  id TEXT PRIMARY KEY,
  local_profile_id TEXT NOT NULL REFERENCES local_profile(id) ON DELETE RESTRICT,
  name TEXT NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 100),
  description TEXT,
  cover_media_asset_id TEXT,
  lifecycle_state TEXT NOT NULL DEFAULT 'active'
    CHECK (lifecycle_state IN ('active', 'archived', 'trashed')),
  visibility TEXT NOT NULL DEFAULT 'private'
    CHECK (visibility IN ('private', 'link_only', 'discoverable')),
  extension_json TEXT NOT NULL DEFAULT '{}',
  row_version INTEGER NOT NULL DEFAULT 1 CHECK (row_version > 0),
  origin_device_id TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  deleted_at BIGINT
);

CREATE TABLE media_asset (
  id TEXT PRIMARY KEY,
  museum_id TEXT NOT NULL REFERENCES museum(id) ON DELETE RESTRICT,
  asset_kind TEXT NOT NULL CHECK (asset_kind IN ('image', 'video', 'audio', 'document')),
  mime_type TEXT NOT NULL,
  byte_size BIGINT NOT NULL CHECK (byte_size >= 0),
  content_hash_sha256 TEXT NOT NULL CHECK (length(content_hash_sha256) = 64),
  local_relative_path TEXT NOT NULL UNIQUE,
  original_filename TEXT,
  width_px INTEGER CHECK (width_px IS NULL OR width_px > 0),
  height_px INTEGER CHECK (height_px IS NULL OR height_px > 0),
  duration_ms BIGINT CHECK (duration_ms IS NULL OR duration_ms >= 0),
  metadata_sanitized INTEGER NOT NULL DEFAULT 1 CHECK (metadata_sanitized IN (0, 1)),
  lifecycle_state TEXT NOT NULL DEFAULT 'active'
    CHECK (lifecycle_state IN ('importing', 'active', 'orphaned', 'missing', 'trashed')),
  source_asset_id TEXT REFERENCES media_asset(id) ON DELETE SET NULL,
  extension_json TEXT NOT NULL DEFAULT '{}',
  row_version INTEGER NOT NULL DEFAULT 1 CHECK (row_version > 0),
  origin_device_id TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  deleted_at BIGINT,
  UNIQUE (museum_id, content_hash_sha256, byte_size, mime_type)
);

ALTER TABLE museum
  ADD CONSTRAINT fk_museum_cover_media
  FOREIGN KEY (cover_media_asset_id) REFERENCES media_asset(id) ON DELETE SET NULL;

CREATE TABLE hall (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE CHECK (length(code) BETWEEN 2 AND 64),
  module_code TEXT NOT NULL,
  title_key TEXT NOT NULL,
  icon_key TEXT NOT NULL,
  accent_token TEXT NOT NULL,
  hall_schema_version INTEGER NOT NULL DEFAULT 1 CHECK (hall_schema_version > 0),
  registry_state TEXT NOT NULL DEFAULT 'active'
    CHECK (registry_state IN ('active', 'experimental', 'deprecated')),
  capability_json TEXT NOT NULL DEFAULT '[]',
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE museum_hall (
  museum_id TEXT NOT NULL REFERENCES museum(id) ON DELETE CASCADE,
  hall_id TEXT NOT NULL REFERENCES hall(id) ON DELETE RESTRICT,
  is_enabled INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_pinned INTEGER NOT NULL DEFAULT 0 CHECK (is_pinned IN (0, 1)),
  entrance_state TEXT NOT NULL DEFAULT 'visible'
    CHECK (entrance_state IN ('visible', 'hidden', 'coming_soon')),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (museum_id, hall_id)
);

CREATE TABLE memory (
  id TEXT PRIMARY KEY,
  museum_id TEXT NOT NULL REFERENCES museum(id) ON DELETE RESTRICT,
  hall_code TEXT,
  title TEXT CHECK (title IS NULL OR length(title) <= 200),
  summary TEXT,
  occurred_at_start BIGINT,
  occurred_at_end BIGINT,
  timezone_id TEXT,
  precision TEXT NOT NULL DEFAULT 'exact'
    CHECK (precision IN ('exact', 'day', 'month', 'year', 'unknown')),
  visibility TEXT NOT NULL DEFAULT 'private'
    CHECK (visibility IN ('private', 'link_only', 'discoverable')),
  lifecycle_state TEXT NOT NULL DEFAULT 'active'
    CHECK (lifecycle_state IN ('active', 'archived', 'trashed')),
  extension_json TEXT NOT NULL DEFAULT '{}',
  row_version INTEGER NOT NULL DEFAULT 1 CHECK (row_version > 0),
  origin_device_id TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  deleted_at BIGINT,
  CHECK (occurred_at_end IS NULL OR occurred_at_start IS NULL OR occurred_at_end >= occurred_at_start)
);

CREATE TABLE memory_block (
  id TEXT PRIMARY KEY,
  memory_id TEXT NOT NULL REFERENCES memory(id) ON DELETE CASCADE,
  block_type TEXT NOT NULL CHECK (block_type IN ('text', 'quote', 'heading', 'divider')),
  text_content TEXT,
  sort_order INTEGER NOT NULL,
  extension_json TEXT NOT NULL DEFAULT '{}',
  row_version INTEGER NOT NULL DEFAULT 1 CHECK (row_version > 0),
  origin_device_id TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  deleted_at BIGINT,
  UNIQUE (memory_id, sort_order)
);

CREATE TABLE media_binding (
  id TEXT PRIMARY KEY,
  museum_id TEXT NOT NULL REFERENCES museum(id) ON DELETE RESTRICT,
  media_asset_id TEXT NOT NULL REFERENCES media_asset(id) ON DELETE RESTRICT,
  entity_type TEXT NOT NULL CHECK (length(entity_type) BETWEEN 2 AND 64),
  entity_id TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'attachment'
    CHECK (role IN ('cover', 'attachment', 'evidence', 'background', 'avatar')),
  caption TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  lifecycle_state TEXT NOT NULL DEFAULT 'active'
    CHECK (lifecycle_state IN ('active', 'trashed')),
  row_version INTEGER NOT NULL DEFAULT 1 CHECK (row_version > 0),
  origin_device_id TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  deleted_at BIGINT,
  UNIQUE (media_asset_id, entity_type, entity_id, role, sort_order)
);

CREATE TABLE activity (
  id TEXT PRIMARY KEY,
  hall_code TEXT NOT NULL,
  category_code TEXT NOT NULL,
  name TEXT NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  icon_key TEXT,
  source_type TEXT NOT NULL DEFAULT 'system'
    CHECK (source_type IN ('system', 'user')),
  owner_profile_id TEXT REFERENCES local_profile(id) ON DELETE RESTRICT,
  extension_json TEXT NOT NULL DEFAULT '{}',
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  deleted_at BIGINT
);

CREATE TABLE user_activity_relation (
  id TEXT PRIMARY KEY,
  museum_id TEXT NOT NULL REFERENCES museum(id) ON DELETE RESTRICT,
  activity_id TEXT NOT NULL REFERENCES activity(id) ON DELETE RESTRICT,
  relation_state TEXT NOT NULL
    CHECK (relation_state IN ('interested', 'active', 'paused', 'past')),
  started_on TEXT,
  ended_on TEXT,
  note TEXT,
  extension_json TEXT NOT NULL DEFAULT '{}',
  row_version INTEGER NOT NULL DEFAULT 1 CHECK (row_version > 0),
  origin_device_id TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  deleted_at BIGINT,
  UNIQUE (museum_id, activity_id)
);

CREATE TABLE activity_record (
  id TEXT PRIMARY KEY,
  user_activity_relation_id TEXT NOT NULL REFERENCES user_activity_relation(id) ON DELETE RESTRICT,
  memory_id TEXT REFERENCES memory(id) ON DELETE SET NULL,
  occurred_at BIGINT NOT NULL,
  timezone_id TEXT NOT NULL,
  note TEXT,
  metrics_json TEXT NOT NULL DEFAULT '{}',
  row_version INTEGER NOT NULL DEFAULT 1 CHECK (row_version > 0),
  origin_device_id TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  deleted_at BIGINT
);

CREATE TABLE geo_unit (
  id TEXT PRIMARY KEY,
  parent_id TEXT REFERENCES geo_unit(id) ON DELETE RESTRICT,
  level TEXT NOT NULL CHECK (level IN ('world', 'country', 'province', 'state', 'prefecture', 'city', 'district', 'place')),
  name TEXT NOT NULL,
  name_normalized TEXT NOT NULL,
  country_code TEXT,
  provider_namespace TEXT,
  provider_external_id TEXT,
  geometry_ref TEXT,
  data_version TEXT,
  extension_json TEXT NOT NULL DEFAULT '{}',
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  UNIQUE (provider_namespace, provider_external_id)
);

CREATE TABLE user_geo_relation (
  id TEXT PRIMARY KEY,
  museum_id TEXT NOT NULL REFERENCES museum(id) ON DELETE RESTRICT,
  geo_unit_id TEXT NOT NULL REFERENCES geo_unit(id) ON DELETE RESTRICT,
  relation_state TEXT NOT NULL
    CHECK (relation_state IN ('visited', 'lived', 'planned_next', 'want_to_go', 'not_interested')),
  first_date TEXT,
  last_date TEXT,
  visit_count INTEGER NOT NULL DEFAULT 0 CHECK (visit_count >= 0),
  note TEXT,
  extension_json TEXT NOT NULL DEFAULT '{}',
  row_version INTEGER NOT NULL DEFAULT 1 CHECK (row_version > 0),
  origin_device_id TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  deleted_at BIGINT,
  UNIQUE (museum_id, geo_unit_id, relation_state)
);

CREATE TABLE catalog_work (
  id TEXT PRIMARY KEY,
  work_type TEXT NOT NULL
    CHECK (work_type IN ('movie', 'series', 'anime', 'variety', 'documentary', 'short_drama')),
  title TEXT NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 300),
  original_title TEXT,
  release_year INTEGER CHECK (release_year IS NULL OR release_year BETWEEN 1800 AND 3000),
  provider_namespace TEXT,
  provider_external_id TEXT,
  cover_media_asset_id TEXT REFERENCES media_asset(id) ON DELETE SET NULL,
  source_type TEXT NOT NULL DEFAULT 'fixture'
    CHECK (source_type IN ('fixture', 'licensed_provider', 'user')),
  owner_profile_id TEXT REFERENCES local_profile(id) ON DELETE RESTRICT,
  extension_json TEXT NOT NULL DEFAULT '{}',
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  deleted_at BIGINT,
  UNIQUE (provider_namespace, provider_external_id)
);

CREATE TABLE user_work_relation (
  id TEXT PRIMARY KEY,
  museum_id TEXT NOT NULL REFERENCES museum(id) ON DELETE RESTRICT,
  catalog_work_id TEXT NOT NULL REFERENCES catalog_work(id) ON DELETE RESTRICT,
  relation_state TEXT NOT NULL
    CHECK (relation_state IN ('watched', 'watching', 'want_to_watch', 'paused', 'dropped')),
  personal_rating INTEGER CHECK (personal_rating IS NULL OR personal_rating BETWEEN 1 AND 10),
  personal_note TEXT,
  first_date TEXT,
  last_date TEXT,
  visibility TEXT NOT NULL DEFAULT 'private'
    CHECK (visibility IN ('private', 'link_only', 'discoverable')),
  extension_json TEXT NOT NULL DEFAULT '{}',
  row_version INTEGER NOT NULL DEFAULT 1 CHECK (row_version > 0),
  origin_device_id TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  deleted_at BIGINT,
  UNIQUE (museum_id, catalog_work_id)
);

CREATE TABLE viewing_event (
  id TEXT PRIMARY KEY,
  user_work_relation_id TEXT NOT NULL REFERENCES user_work_relation(id) ON DELETE RESTRICT,
  memory_id TEXT REFERENCES memory(id) ON DELETE SET NULL,
  watched_at BIGINT NOT NULL,
  timezone_id TEXT NOT NULL,
  progress_kind TEXT NOT NULL DEFAULT 'complete'
    CHECK (progress_kind IN ('complete', 'partial', 'episode', 'rewatch')),
  progress_value TEXT,
  venue TEXT,
  companion_note TEXT,
  review_text TEXT,
  spoiler_level TEXT NOT NULL DEFAULT 'none'
    CHECK (spoiler_level IN ('none', 'contains_spoilers')),
  row_version INTEGER NOT NULL DEFAULT 1 CHECK (row_version > 0),
  origin_device_id TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  deleted_at BIGINT
);

CREATE TABLE backup_operation (
  id TEXT PRIMARY KEY,
  operation_type TEXT NOT NULL CHECK (operation_type IN ('export', 'restore', 'verify')),
  format_version INTEGER NOT NULL CHECK (format_version > 0),
  schema_version INTEGER NOT NULL CHECK (schema_version > 0),
  status TEXT NOT NULL CHECK (status IN ('started', 'succeeded', 'failed', 'cancelled')),
  record_count INTEGER,
  media_count INTEGER,
  media_bytes BIGINT,
  container_hash_sha256 TEXT,
  error_code TEXT,
  started_at BIGINT NOT NULL,
  completed_at BIGINT
);

CREATE INDEX idx_museum_profile ON museum(local_profile_id, deleted_at);
CREATE INDEX idx_museum_hall_order ON museum_hall(museum_id, is_enabled, sort_order);
CREATE INDEX idx_memory_timeline ON memory(museum_id, deleted_at, occurred_at_start DESC, created_at DESC);
CREATE INDEX idx_memory_hall ON memory(museum_id, hall_code, deleted_at);
CREATE INDEX idx_memory_block_order ON memory_block(memory_id, deleted_at, sort_order);
CREATE INDEX idx_media_hash ON media_asset(museum_id, content_hash_sha256, byte_size);
CREATE INDEX idx_media_state ON media_asset(museum_id, lifecycle_state, deleted_at);
CREATE INDEX idx_binding_entity ON media_binding(entity_type, entity_id, deleted_at, sort_order);
CREATE INDEX idx_binding_asset ON media_binding(media_asset_id, deleted_at);
CREATE INDEX idx_activity_hall_category ON activity(hall_code, category_code, deleted_at, name);
CREATE INDEX idx_activity_record_time ON activity_record(user_activity_relation_id, deleted_at, occurred_at DESC);
CREATE INDEX idx_geo_parent ON geo_unit(parent_id, level, name_normalized);
CREATE INDEX idx_geo_relation_museum ON user_geo_relation(museum_id, relation_state, deleted_at);
CREATE INDEX idx_catalog_search ON catalog_work(work_type, title, release_year, deleted_at);
CREATE INDEX idx_work_relation_museum ON user_work_relation(museum_id, relation_state, deleted_at, updated_at DESC);
CREATE INDEX idx_viewing_event_time ON viewing_event(user_work_relation_id, deleted_at, watched_at DESC);

INSERT INTO schema_migration(version, name, checksum_sha256, applied_at)
VALUES (1, 'schema_v0', '__COMPUTED_BY_MIGRATION_RUNNER__', CAST(EXTRACT(EPOCH FROM now()) * 1000 AS BIGINT));`;
