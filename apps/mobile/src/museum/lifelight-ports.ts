import type { LifeLightPorts } from '@lifemuseum/application';
import { createMobileId, type MobileStoreHandle } from '../storage/museum-store';

export function createMobileLifeLightPorts(handle: MobileStoreHandle): LifeLightPorts {
  const repositories = handle.repositories;
  return {
    store: handle.store,
    activities: repositories.lifelight.activities,
    relations: repositories.lifelight.relations,
    records: repositories.lifelight.records,
    memories: repositories.cinema.memories,
    mediaAssets: repositories.mediaAssets,
    mediaBindings: repositories.cinema.mediaBindings,
    newId: createMobileId,
    now: () => Date.now(),
  };
}
