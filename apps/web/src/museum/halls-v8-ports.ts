import type {
  EventPorts,
  ObjectPorts,
  WishPorts,
  WishProjectionPorts,
} from '@lifemuseum/application';
import { createWebId, type WebStoreHandle } from '../storage/pglite-store';

export function createWebHallsV8Ports(
  handle: WebStoreHandle,
): ObjectPorts & EventPorts & WishPorts {
  return {
    store: handle.store,
    memories: handle.repositories.cinema.memories,
    mediaAssets: handle.repositories.mediaAssets,
    mediaBindings: handle.repositories.cinema.mediaBindings,
    newId: createWebId,
    now: () => Date.now(),
  };
}

export function createWebWishProjectionPorts(handle: WebStoreHandle): WishProjectionPorts {
  return {
    memories: handle.repositories.cinema.memories,
    workRelations: handle.repositories.cinema.relations,
    geoRelations: handle.repositories.geo.relations,
    geoUnits: handle.repositories.geo.units,
    lifelight: handle.repositories.lifelight,
  };
}
