import type {
  EventPorts,
  ExperiencePorts,
  ExperienceProjectionPorts,
  FoodPorts,
  GamingPorts,
  LifePorts,
  MusicPorts,
  NovelPorts,
  ObjectPorts,
  PetPorts,
  SelfPorts,
  SocialPorts,
  StudioPorts,
  WishPorts,
  WishProjectionPorts,
  WorkPorts,
} from '@lifemuseum/application';
import { createMobileId, type MobileStoreHandle } from '../storage/museum-store';

export function createMobileHallsPorts(
  handle: MobileStoreHandle,
): StudioPorts
  & NovelPorts
  & MusicPorts
  & GamingPorts
  & FoodPorts
  & SelfPorts
  & ObjectPorts
  & WorkPorts
  & EventPorts
  & PetPorts
  & SocialPorts
  & LifePorts
  & ExperiencePorts
  & WishPorts {
  const repositories = handle.repositories;
  return {
    store: handle.store,
    memories: repositories.cinema.memories,
    mediaAssets: repositories.mediaAssets,
    mediaBindings: repositories.cinema.mediaBindings,
    newId: createMobileId,
    now: () => Date.now(),
  };
}

export function createMobileWishProjectionPorts(handle: MobileStoreHandle): WishProjectionPorts {
  const repositories = handle.repositories;
  return {
    memories: repositories.cinema.memories,
    workRelations: repositories.cinema.relations,
    geoRelations: repositories.geo.relations,
    geoUnits: repositories.geo.units,
    lifelight: repositories.lifelight,
  };
}

export function createMobileExperienceProjectionPorts(handle: MobileStoreHandle): ExperienceProjectionPorts {
  const repositories = handle.repositories;
  return {
    memories: repositories.cinema.memories,
    mediaBindings: repositories.cinema.mediaBindings,
    lifelight: repositories.lifelight,
  };
}
