import type { FoodPorts, GamingPorts, SelfPorts } from '@lifemuseum/application';
import { createWebId, type WebStoreHandle } from '../storage/pglite-store';

export function createWebHallsV7Ports(handle: WebStoreHandle): GamingPorts & FoodPorts & SelfPorts {
  return {
    store: handle.store,
    memories: handle.repositories.cinema.memories,
    mediaAssets: handle.repositories.mediaAssets,
    mediaBindings: handle.repositories.cinema.mediaBindings,
    newId: createWebId,
    now: () => Date.now(),
  };
}
