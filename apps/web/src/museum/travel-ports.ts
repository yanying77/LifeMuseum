import type { TravelRecordPorts } from '@lifemuseum/application';
import { createWebId, type WebStoreHandle } from '../storage/pglite-store';

export function createWebTravelPorts(handle: WebStoreHandle): TravelRecordPorts {
  const repositories = handle.repositories;
  return {
    store: handle.store,
    units: repositories.geo.units,
    relations: repositories.geo.relations,
    records: repositories.travelRecords,
    memories: repositories.cinema.memories,
    mediaAssets: repositories.mediaAssets,
    mediaBindings: repositories.cinema.mediaBindings,
    newId: createWebId,
  };
}
