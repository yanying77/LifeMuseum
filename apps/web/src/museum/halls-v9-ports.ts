import type {
  ExperiencePorts,
  ExperienceProjectionPorts,
  LifePorts,
  PetPorts,
  SocialPorts,
  WorkPorts,
} from '@lifemuseum/application';
import { createWebId, type WebStoreHandle } from '../storage/pglite-store';

export function createWebHallsV9Ports(
  handle: WebStoreHandle,
): WorkPorts & PetPorts & SocialPorts & LifePorts & ExperiencePorts {
  return {
    store: handle.store,
    memories: handle.repositories.cinema.memories,
    mediaAssets: handle.repositories.mediaAssets,
    mediaBindings: handle.repositories.cinema.mediaBindings,
    newId: createWebId,
    now: () => Date.now(),
  };
}

export function createWebExperienceProjectionPorts(
  handle: WebStoreHandle,
): ExperienceProjectionPorts {
  return {
    memories: handle.repositories.cinema.memories,
    mediaBindings: handle.repositories.cinema.mediaBindings,
    lifelight: handle.repositories.lifelight,
  };
}
