// Generated from migrations/postgres/0002_travel.pg.sql. Verify equality in tests.
export const postgresTravelSql = String.raw`CREATE TABLE travel_event (
  id TEXT PRIMARY KEY,
  museum_id TEXT NOT NULL REFERENCES museum(id) ON DELETE RESTRICT,
  memory_id TEXT NOT NULL UNIQUE REFERENCES memory(id) ON DELETE RESTRICT,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 200),
  started_on TEXT NOT NULL,
  ended_on TEXT NOT NULL,
  timezone_id TEXT NOT NULL,
  note TEXT,
  row_version INTEGER NOT NULL DEFAULT 1,
  origin_device_id TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  deleted_at BIGINT,
  CHECK (ended_on >= started_on)
);

CREATE TABLE place_visit (
  id TEXT PRIMARY KEY,
  travel_event_id TEXT NOT NULL REFERENCES travel_event(id) ON DELETE RESTRICT,
  geo_unit_id TEXT NOT NULL REFERENCES geo_unit(id) ON DELETE RESTRICT,
  memory_id TEXT NOT NULL UNIQUE REFERENCES memory(id) ON DELETE RESTRICT,
  visited_on TEXT NOT NULL,
  note TEXT,
  sort_order INTEGER NOT NULL CHECK (sort_order >= 0),
  row_version INTEGER NOT NULL DEFAULT 1,
  origin_device_id TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  deleted_at BIGINT,
  UNIQUE (travel_event_id, sort_order)
);

CREATE INDEX idx_travel_museum_time ON travel_event(museum_id, deleted_at, started_on DESC);
CREATE INDEX idx_visit_travel ON place_visit(travel_event_id, sort_order);

INSERT INTO schema_migration(version, name, checksum_sha256, applied_at)
VALUES (2, 'travel_records', '__COMPUTED_BY_MIGRATION_RUNNER__', (EXTRACT(EPOCH FROM CURRENT_TIMESTAMP) * 1000)::BIGINT);`;
