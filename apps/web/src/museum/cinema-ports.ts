import type { CinemaPorts } from '@lifemuseum/application';
import { createWebId } from '../storage/pglite-store';
import type { WebStoreHandle } from '../storage/pglite-store';

export function createWebCinemaPorts(handle: WebStoreHandle): CinemaPorts {
  const repositories = handle.repositories;
  return {
    store: handle.store,
    catalogWorks: repositories.cinema.catalogWorks,
    relations: repositories.cinema.relations,
    memories: repositories.cinema.memories,
    viewingEvents: repositories.cinema.viewingEvents,
    mediaBindings: repositories.cinema.mediaBindings,
    mediaAssets: repositories.mediaAssets,
    newId: createWebId,
    now: () => Date.now(),
  };
}
