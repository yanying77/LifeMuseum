import type { MediaAssetPort, MediaAssetRecord } from '@lifemuseum/contracts';
import type { RepositoryContext } from './repository-context';

interface AssetRow {
  id: string;
  museum_id: string;
  asset_kind: string;
  mime_type: string;
  byte_size: number | string;
  content_hash_sha256: string;
  local_relative_path: string;
  lifecycle_state: string;
}

function toRecord(row: AssetRow): MediaAssetRecord {
  if (row.lifecycle_state !== 'importing' && row.lifecycle_state !== 'active') {
    throw new Error(`Unexpected media lifecycle: ${row.lifecycle_state}`);
  }
  return {
    id: row.id,
    museumId: row.museum_id,
    kind: row.asset_kind as MediaAssetRecord['kind'],
    mimeType: row.mime_type,
    byteSize: Number(row.byte_size),
    sha256: row.content_hash_sha256,
    localRelativePath: row.local_relative_path,
    lifecycleState: row.lifecycle_state,
  };
}

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'application/pdf': 'pdf',
};

export function createMediaAssetPort(context: RepositoryContext): MediaAssetPort {
  const columns = `id, museum_id, asset_kind, mime_type, byte_size, content_hash_sha256, local_relative_path, lifecycle_state`;

  return {
    async reserve(input) {
      const existing = await context.db.first<AssetRow>(
        `SELECT ${columns} FROM media_asset
         WHERE museum_id = ? AND content_hash_sha256 = ? AND byte_size = ? AND mime_type = ?
           AND lifecycle_state = 'active' AND deleted_at IS NULL`,
        [input.museumId, input.sha256, input.byteSize, input.mimeType],
      );
      if (existing) return { kind: 'existing', asset: toRecord(existing) };

      const id = context.newId();
      const extension = EXTENSIONS[input.mimeType.toLowerCase()] ?? 'bin';
      const relativePath = `media/${input.museumId}/${id}.${extension}`;
      const timestamp = context.now();
      await context.db.run(
        `INSERT INTO media_asset (id, museum_id, asset_kind, mime_type, byte_size, content_hash_sha256, local_relative_path, metadata_sanitized, lifecycle_state, row_version, origin_device_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'importing', 1, ?, ?, ?)`,
        [id, input.museumId, input.kind, input.mimeType, input.byteSize, input.sha256, relativePath, context.deviceId, timestamp, timestamp],
      );
      const created = await context.db.first<AssetRow>(`SELECT ${columns} FROM media_asset WHERE id = ?`, [id]);
      if (!created) throw new Error('Reserved media asset disappeared');
      return { kind: 'created', asset: toRecord(created) };
    },
    async activate(assetId) {
      await context.db.run(
        "UPDATE media_asset SET lifecycle_state = 'active', updated_at = ? WHERE id = ?",
        [context.now(), assetId],
      );
    },
    async abandon(assetId) {
      await context.db.run(
        "DELETE FROM media_asset WHERE id = ? AND lifecycle_state = 'importing'",
        [assetId],
      );
    },
  };
}
