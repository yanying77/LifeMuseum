import type { TravelPorts } from '@lifemuseum/application';
import { createWebId, type WebStoreHandle } from '../storage/pglite-store';

export function createWebTravelPorts(handle: WebStoreHandle): TravelPorts {
  const repositories = handle.repositories;
  return {
    store: handle.store,
    units: repositories.geo.units,
    relations: repositories.geo.relations,
    newId: createWebId,
  };
}
