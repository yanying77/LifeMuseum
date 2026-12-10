import type { TravelPorts } from '@lifemuseum/application';
import { createMobileId, type MobileStoreHandle } from '../storage/museum-store';

export function createMobileTravelPorts(handle: MobileStoreHandle): TravelPorts {
  const repositories = handle.repositories;
  return {
    store: handle.store,
    units: repositories.geo.units,
    relations: repositories.geo.relations,
    newId: createMobileId,
  };
}
