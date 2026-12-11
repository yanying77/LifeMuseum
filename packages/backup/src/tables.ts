import { BackupError } from './types';

interface TableDefinition {
  readonly name: string;
  readonly columns: readonly string[];
  readonly primaryKey: string;
}

/**
 * Explicit columns keep logical backups stable even if an adapter's driver
 * changes how it reports metadata. New Schema V0 tables must be added here and
 * covered by the shared backup contract before release.
 */
export const BACKUP_TABLES: readonly TableDefinition[] = [
  { name: 'schema_migration', primaryKey: 'version', columns: ['version', 'name', 'checksum_sha256', 'applied_at'] },
  {
    name: 'local_profile', primaryKey: 'id',
    columns: ['id', 'display_name', 'timezone_id', 'locale', 'row_version', 'origin_device_id', 'created_at', 'updated_at', 'deleted_at'],
  },
  {
    name: 'museum', primaryKey: 'id',
    columns: ['id', 'local_profile_id', 'name', 'description', 'cover_media_asset_id', 'lifecycle_state', 'visibility', 'extension_json', 'row_version', 'origin_device_id', 'created_at', 'updated_at', 'deleted_at'],
  },
  {
    name: 'media_asset', primaryKey: 'id',
    columns: ['id', 'museum_id', 'asset_kind', 'mime_type', 'byte_size', 'content_hash_sha256', 'local_relative_path', 'original_filename', 'width_px', 'height_px', 'duration_ms', 'metadata_sanitized', 'lifecycle_state', 'source_asset_id', 'extension_json', 'row_version', 'origin_device_id', 'created_at', 'updated_at', 'deleted_at'],
  },
  {
    name: 'catalog_work', primaryKey: 'id',
    columns: ['id', 'work_type', 'title', 'original_title', 'release_year', 'provider_namespace', 'provider_external_id', 'cover_media_asset_id', 'source_type', 'owner_profile_id', 'extension_json', 'created_at', 'updated_at', 'deleted_at'],
  },
  {
    name: 'hall', primaryKey: 'id',
    columns: ['id', 'code', 'module_code', 'title_key', 'icon_key', 'accent_token', 'hall_schema_version', 'registry_state', 'capability_json', 'created_at', 'updated_at'],
  },
  {
    name: 'museum_hall', primaryKey: 'museum_id',
    columns: ['museum_id', 'hall_id', 'is_enabled', 'sort_order', 'is_pinned', 'entrance_state', 'created_at', 'updated_at'],
  },
  {
    name: 'memory', primaryKey: 'id',
    columns: ['id', 'museum_id', 'hall_code', 'title', 'summary', 'occurred_at_start', 'occurred_at_end', 'timezone_id', 'precision', 'visibility', 'lifecycle_state', 'extension_json', 'row_version', 'origin_device_id', 'created_at', 'updated_at', 'deleted_at'],
  },
  {
    name: 'memory_block', primaryKey: 'id',
    columns: ['id', 'memory_id', 'block_type', 'text_content', 'sort_order', 'extension_json', 'row_version', 'origin_device_id', 'created_at', 'updated_at', 'deleted_at'],
  },
  {
    name: 'activity', primaryKey: 'id',
    columns: ['id', 'hall_code', 'category_code', 'name', 'icon_key', 'source_type', 'owner_profile_id', 'extension_json', 'created_at', 'updated_at', 'deleted_at'],
  },
  {
    name: 'user_activity_relation', primaryKey: 'id',
    columns: ['id', 'museum_id', 'activity_id', 'relation_state', 'started_on', 'ended_on', 'note', 'extension_json', 'row_version', 'origin_device_id', 'created_at', 'updated_at', 'deleted_at'],
  },
  {
    name: 'activity_record', primaryKey: 'id',
    columns: ['id', 'user_activity_relation_id', 'memory_id', 'occurred_at', 'timezone_id', 'note', 'metrics_json', 'row_version', 'origin_device_id', 'created_at', 'updated_at', 'deleted_at'],
  },
  {
    name: 'geo_unit', primaryKey: 'id',
    columns: ['id', 'parent_id', 'level', 'name', 'name_normalized', 'country_code', 'provider_namespace', 'provider_external_id', 'geometry_ref', 'data_version', 'extension_json', 'created_at', 'updated_at'],
  },
  {
    name: 'user_geo_relation', primaryKey: 'id',
    columns: ['id', 'museum_id', 'geo_unit_id', 'relation_state', 'first_date', 'last_date', 'visit_count', 'note', 'extension_json', 'row_version', 'origin_device_id', 'created_at', 'updated_at', 'deleted_at'],
  },
  {
    name: 'user_work_relation', primaryKey: 'id',
    columns: ['id', 'museum_id', 'catalog_work_id', 'relation_state', 'personal_rating', 'personal_note', 'first_date', 'last_date', 'visibility', 'extension_json', 'row_version', 'origin_device_id', 'created_at', 'updated_at', 'deleted_at'],
  },
  {
    name: 'viewing_event', primaryKey: 'id',
    columns: ['id', 'user_work_relation_id', 'memory_id', 'watched_at', 'timezone_id', 'progress_kind', 'progress_value', 'venue', 'companion_note', 'review_text', 'spoiler_level', 'row_version', 'origin_device_id', 'created_at', 'updated_at', 'deleted_at'],
  },
  {
    name: 'media_binding', primaryKey: 'id',
    columns: ['id', 'museum_id', 'media_asset_id', 'entity_type', 'entity_id', 'role', 'caption', 'sort_order', 'lifecycle_state', 'row_version', 'origin_device_id', 'created_at', 'updated_at', 'deleted_at'],
  },
  {
    name: 'travel_event', primaryKey: 'id',
    columns: ['id', 'museum_id', 'memory_id', 'title', 'started_on', 'ended_on', 'timezone_id', 'note', 'row_version', 'origin_device_id', 'created_at', 'updated_at', 'deleted_at'],
  },
  {
    name: 'place_visit', primaryKey: 'id',
    columns: ['id', 'travel_event_id', 'geo_unit_id', 'memory_id', 'visited_on', 'note', 'sort_order', 'row_version', 'origin_device_id', 'created_at', 'updated_at', 'deleted_at'],
  },
  {
    name: 'backup_operation', primaryKey: 'id',
    columns: ['id', 'operation_type', 'format_version', 'schema_version', 'status', 'record_count', 'media_count', 'media_bytes', 'container_hash_sha256', 'error_code', 'started_at', 'completed_at'],
  },
];

/** Leaf-first: no delete violates a RESTRICT foreign key. */
export const BACKUP_DELETE_ORDER: readonly string[] = [
  'place_visit',
  'travel_event',
  'viewing_event',
  'activity_record',
  'media_binding',
  'user_work_relation',
  'user_activity_relation',
  'user_geo_relation',
  'museum_hall',
  'memory_block',
  'memory',
  'catalog_work',
  'media_asset',
  'activity',
  'geo_unit',
  'museum',
  'hall',
  'local_profile',
  'backup_operation',
  'schema_migration',
];

/** Self/circular references are restored in a second pass inside one transaction. */
export const BACKUP_DEFERRED_COLUMNS: readonly {
  readonly table: string;
  readonly column: string;
  readonly primaryKey: string;
}[] = [
  { table: 'museum', column: 'cover_media_asset_id', primaryKey: 'id' },
  { table: 'media_asset', column: 'source_asset_id', primaryKey: 'id' },
  { table: 'geo_unit', column: 'parent_id', primaryKey: 'id' },
  { table: 'catalog_work', column: 'cover_media_asset_id', primaryKey: 'id' },
];

export function tableDefinition(name: string): TableDefinition {
  const definition = BACKUP_TABLES.find((table) => table.name === name);
  if (!definition) throw new BackupError('VALIDATION_FAILED', `Unknown backup table: ${name}`);
  return definition;
}

export function normaliseSqlValue(value: unknown): string | number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    if (typeof value === 'number' && !Number.isFinite(value)) {
      throw new BackupError('VALIDATION_FAILED', 'A database value is not finite');
    }
    return typeof value === 'boolean' ? (value ? 1 : 0) : value;
  }
  if (typeof value === 'bigint') {
    const number = Number(value);
    if (!Number.isSafeInteger(number)) throw new BackupError('VALIDATION_FAILED', 'A database integer is out of range');
    return number;
  }
  throw new BackupError('VALIDATION_FAILED', 'A database value has an unsupported type');
}

export function safeRelativePath(value: string): string {
  if (!value || value.startsWith('/') || value.includes('\\') || value.includes('\0')) {
    throw new BackupError('VALIDATION_FAILED', 'Unsafe media relative path in backup');
  }
  const parts = value.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..' || !/^[A-Za-z0-9._-]+$/.test(part))) {
    throw new BackupError('VALIDATION_FAILED', 'Unsafe media relative path in backup');
  }
  return value;
}
