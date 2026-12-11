import type { TravelRecordPorts } from '@lifemuseum/application';
import { createMobileId, type MobileStoreHandle } from '../storage/museum-store';

export function createMobileTravelPorts(handle: MobileStoreHandle): TravelRecordPorts {
  const repositories = handle.repositories;
  return {
    store: handle.store,
    units: repositories.geo.units,
    relations: repositories.geo.relations,
    records: repositories.travelRecords,
    memories: repositories.cinema.memories,
    mediaAssets: repositories.mediaAssets,
    mediaBindings: repositories.cinema.mediaBindings,
    newId: createMobileId,
  };
}
