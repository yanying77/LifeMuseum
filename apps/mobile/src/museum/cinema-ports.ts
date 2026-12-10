import type { CinemaPorts } from '@lifemuseum/application';
import { createMobileId, type MobileStoreHandle } from '../storage/museum-store';

export function createMobileCinemaPorts(handle: MobileStoreHandle): CinemaPorts {
  const repositories = handle.repositories;
  return {
    store: handle.store,
    catalogWorks: repositories.cinema.catalogWorks,
    relations: repositories.cinema.relations,
    memories: repositories.cinema.memories,
    viewingEvents: repositories.cinema.viewingEvents,
    mediaBindings: repositories.cinema.mediaBindings,
    mediaAssets: repositories.mediaAssets,
    newId: createMobileId,
    now: () => Date.now(),
  };
}
