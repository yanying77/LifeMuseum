import type { MediaAssetPort, MediaAssetRecord, MediaFilePort, StagedMedia } from '@lifemuseum/contracts';

function validateStagedMedia(staged: StagedMedia): void {
  if (!/^[0-9a-f]{64}$/.test(staged.sha256)) throw new Error('Invalid media SHA-256');
  if (!Number.isSafeInteger(staged.byteSize) || staged.byteSize < 0) throw new Error('Invalid media byte size');
  if (!staged.mimeType.trim() || !staged.token.trim()) throw new Error('Incomplete staged media');
  if (!['image', 'video', 'audio', 'document'].includes(staged.kind)) throw new Error('Invalid media kind');
}

async function compensate<Source>(
  files: MediaFilePort<Source>,
  assets: MediaAssetPort,
  staged: StagedMedia,
  created: MediaAssetRecord,
  original: unknown,
): Promise<never> {
  const failures: unknown[] = [original];
  for (const cleanup of [
    () => files.removeCommitted(created.localRelativePath),
    () => files.discard(staged),
    () => assets.abandon(created.id),
  ]) {
    try { await cleanup(); } catch (error) { failures.push(error); }
  }
  if (failures.length > 1) throw new AggregateError(failures, 'Media import failed; repair scan required');
  throw original;
}

/** Returns an existing asset for identical bytes, avoiding a second permanent file. */
export async function importMedia<Source>(
  museumId: string,
  source: Source,
  files: MediaFilePort<Source>,
  assets: MediaAssetPort,
): Promise<{ asset: MediaAssetRecord; reused: boolean }> {
  if (!museumId.trim()) throw new Error('Museum ID is required');
  const staged = await files.stage(source);
  try {
    validateStagedMedia(staged);
  } catch (error) {
    await files.discard(staged);
    throw error;
  }

  let reservation: Awaited<ReturnType<MediaAssetPort['reserve']>>;
  try {
    reservation = await assets.reserve({
      museumId, kind: staged.kind, mimeType: staged.mimeType,
      byteSize: staged.byteSize, sha256: staged.sha256,
    });
  } catch (error) {
    await files.discard(staged);
    throw error;
  }
  if (reservation.kind === 'existing') {
    await files.discard(staged);
    return { asset: reservation.asset, reused: true };
  }
  try {
    await files.commit(staged, reservation.asset.localRelativePath);
    await assets.activate(reservation.asset.id);
    return { asset: { ...reservation.asset, lifecycleState: 'active' }, reused: false };
  } catch (error) {
    return compensate(files, assets, staged, reservation.asset, error);
  }
}
