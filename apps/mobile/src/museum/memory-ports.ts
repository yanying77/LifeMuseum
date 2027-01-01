import type { QuickMemoryPorts, UnifiedTimelinePorts } from '@lifemuseum/application';
import { createMobileId, type MobileStoreHandle } from '../storage/museum-store';

export function createMobileMemoryPorts(handle: MobileStoreHandle): QuickMemoryPorts & UnifiedTimelinePorts {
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
    newId: createMobileId,
    now: () => Date.now(),
  };
}
