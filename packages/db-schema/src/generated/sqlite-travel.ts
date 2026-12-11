// Generated from migrations/sqlite/0002_travel.sql. Verify equality in tests.
export const sqliteTravelSql = String.raw`BEGIN IMMEDIATE;

CREATE TABLE travel_event (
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
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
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
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  UNIQUE (travel_event_id, sort_order)
);

CREATE INDEX idx_travel_museum_time ON travel_event(museum_id, deleted_at, started_on DESC);
CREATE INDEX idx_visit_travel ON place_visit(travel_event_id, sort_order);

INSERT INTO schema_migration(version, name, checksum_sha256, applied_at)
VALUES (2, 'travel_records', '__COMPUTED_BY_MIGRATION_RUNNER__', CAST(strftime('%s', 'now') AS INTEGER) * 1000);
PRAGMA user_version = 2;
COMMIT;`;
