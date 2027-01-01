import type { QuickMemoryPorts, UnifiedTimelinePorts } from '@lifemuseum/application';
import { createWebId, type WebStoreHandle } from '../storage/pglite-store';

export function createWebMemoryPorts(handle: WebStoreHandle): QuickMemoryPorts & UnifiedTimelinePorts {
  const repositories = handle.repositories;
  return {
    store: handle.store,
    memories: repositories.cinema.memories,
    viewingEvents: repositories.cinema.viewingEvents,
    relations: repositories.cinema.relations,
    travelRecords: repositories.travelRecords,
    units: repositories.geo.units,
    lifelight: repositories.lifelight,
    mediaAssets: repositories.mediaAssets,
    mediaBindings: repositories.cinema.mediaBindings,
    newId: createWebId,
    now: () => Date.now(),
  };
}
