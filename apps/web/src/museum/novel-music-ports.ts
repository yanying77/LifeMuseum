import type { MusicPorts, NovelPorts } from '@lifemuseum/application';
import { createWebId, type WebStoreHandle } from '../storage/pglite-store';

export function createWebNovelMusicPorts(handle: WebStoreHandle): NovelPorts & MusicPorts {
  return {
    store: handle.store,
    memories: handle.repositories.cinema.memories,
    mediaAssets: handle.repositories.mediaAssets,
    mediaBindings: handle.repositories.cinema.mediaBindings,
    newId: createWebId,
    now: () => Date.now(),
  };
}
