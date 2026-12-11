import { createMuseum, type Museum } from '@lifemuseum/domain';
import type { LocalStore, MuseumRepository } from '@lifemuseum/contracts';
export { importMedia } from './media';
export { createApplicationBackupService } from './backup';
export type { BackupPorts, BackupProgress, BackupService, BackupSummary } from './backup';
export {
  type CinemaPorts,
  type CinemaSnapshot,
  type RecordViewingInput,
  type RecordViewingResult,
  type TimelineEntry,
  buildCinemaSnapshot,
  createUserCinemaWork,
  importViewingMedia,
  listCinemaTimeline,
  persistCatalogResult,
  recordViewing,
  restoreViewing,
  setWorkRelation,
  trashViewing,
} from './cinema';
export {
  type BootstrapInput,
  type BootstrapResult,
  bootstrapLocalMuseum,
  hallSeeds,
} from './onboarding';
export {
  type SetGeoRelationInput,
  type TravelPorts,
  type TravelSnapshot,
  type TravelRecordPorts,
  type TravelTimelineEntry,
  type RecordTravelInput,
  recordTravel,
  addTravelVisit,
  setTravelTrashed,
  importTravelMedia,
  listTravelTimeline,
  buildTravelSnapshot,
  clearGeoRelation,
  persistGeoFixtures,
  setGeoRelation,
} from './travel';

export interface CreateLocalMuseumInput {
  id: string;
  profileId: string;
  name: string;
}

export async function createLocalMuseum(
  input: CreateLocalMuseumInput,
  store: LocalStore,
  repository: MuseumRepository,
): Promise<Museum> {
  const museum = createMuseum(input);
  await store.transaction(async (tx) => {
    await repository.save(museum, tx);
  });
  return museum;
}
