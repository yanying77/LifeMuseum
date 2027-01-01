import type { LifeLightPorts } from '@lifemuseum/application';
import { createWebId, type WebStoreHandle } from '../storage/pglite-store';

export function createWebLifeLightPorts(handle: WebStoreHandle): LifeLightPorts {
  const repositories = handle.repositories;
  return {
    store: handle.store,
    activities: repositories.lifelight.activities,
    relations: repositories.lifelight.relations,
    records: repositories.lifelight.records,
    memories: repositories.cinema.memories,
    mediaAssets: repositories.mediaAssets,
    mediaBindings: repositories.cinema.mediaBindings,
    newId: createWebId,
    now: () => Date.now(),
  };
}
