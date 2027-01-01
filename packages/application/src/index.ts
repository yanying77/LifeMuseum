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
  importWorkCover,
  listCinemaTimeline,
  persistCatalogResult,
  recordViewing,
  restoreViewing,
  setWorkRating,
  setWorkRelation,
  trashViewing,
} from './cinema';
export {
  type ActivityRecordEntry,
  type CreateUserActivityInput,
  type LifeLightBoardItem,
  type LifeLightPorts,
  type RecordActivityInput,
  type SetActivityRelationInput,
  type TrashedActivityRecordEntry,
  createUserActivity,
  importActivityMedia,
  listLifeLightBoard,
  listTrashedActivityRecords,
  recordActivity,
  seedLifeLightCatalog,
  setActivityRecordTrashed,
  setActivityRelation,
} from './lifelight';
export {
  type QuickMemoryPorts,
  type RecordQuickMemoryInput,
  type RenameMuseumPorts,
  type UnifiedTimelineEntry,
  type UnifiedTimelinePorts,
  importMemoryMedia,
  listTrashedQuickMemories,
  listUnifiedTimeline,
  recordQuickMemory,
  renameMuseum,
  setMemoryTrashed,
} from './memory';
export {
  type BootstrapInput,
  type BootstrapResult,
  bootstrapLocalMuseum,
  hallSeeds,
} from './onboarding';
export {
  type EventEntry,
  type EventPorts,
  type SaveEventEntryInput,
  importEventMedia,
  listEventEntries,
  saveEventEntry,
  setEventEntryTrashed,
} from './events';
export {
  type ExperienceEntry,
  type ExperiencePorts,
  type ExperienceProjectionPorts,
  type ProjectedExperienceItem,
  type SaveExperienceEntryInput,
  importExperienceMedia,
  listExperienceEntries,
  listProjectedExperiences,
  saveExperienceEntry,
  setExperienceEntryTrashed,
} from './experience';
export {
  type FoodEntry,
  type FoodPorts,
  type SaveFoodEntryInput,
  importFoodMedia,
  listFoodEntries,
  saveFoodEntry,
  setFoodEntryTrashed,
} from './food';
export {
  type LifeEntry,
  type LifePorts,
  type SaveLifeEntryInput,
  importLifeMedia,
  listLifeEntries,
  saveLifeEntry,
  setLifeEntryTrashed,
} from './life';
export {
  type PetEntry,
  type PetPorts,
  type SavePetEntryInput,
  addPetMoment,
  importPetMedia,
  listPetEntries,
  removePetMoment,
  savePetEntry,
  setPetEntryTrashed,
} from './pets';
export {
  type SaveSocialEntryInput,
  type SocialEntry,
  type SocialPorts,
  addSocialSharedMemory,
  importSocialMedia,
  listSocialEntries,
  removeSocialSharedMemory,
  saveSocialEntry,
  setSocialEntryTrashed,
} from './social';
export {
  type SaveWorkEntryInput,
  type WorkEntry,
  type WorkPorts,
  addWorkProject,
  importWorkMedia,
  listWorkEntries,
  removeWorkProject,
  saveWorkEntry,
  setWorkEntryTrashed,
} from './work';
export {
  type ObjectEntry,
  type ObjectPorts,
  type SaveObjectEntryInput,
  addObjectProvenanceStep,
  importObjectMedia,
  listObjectEntries,
  removeObjectProvenanceStep,
  saveObjectEntry,
  setObjectEntryTrashed,
} from './objects';
export {
  type ProjectedWishItem,
  type SaveWishEntryInput,
  type WishEntry,
  type WishPorts,
  type WishProjectionPorts,
  fulfillWishEntry,
  listProjectedWishes,
  listWishEntries,
  saveWishEntry,
  setWishEntryTrashed,
} from './wishes';
export {
  type GameEntry,
  type GamingPorts,
  type SaveGameEntryInput,
  addGameMilestone,
  importGameMedia,
  listGameEntries,
  removeGameMilestone,
  saveGameEntry,
  setGameEntryTrashed,
} from './gaming';
export {
  type MusicEntry,
  type MusicPorts,
  type SaveMusicEntryInput,
  importMusicMedia,
  listMusicEntries,
  saveMusicEntry,
  setMusicEntryTrashed,
} from './music';
export {
  type NovelEntry,
  type NovelPorts,
  type SaveNovelEntryInput,
  addNovelExcerpt,
  importNovelMedia,
  listNovelEntries,
  removeNovelExcerpt,
  saveNovelEntry,
  setNovelEntryTrashed,
} from './novel';
export {
  type SaveSelfIdentityInput,
  type SelfIdentityRecord,
  type SelfPorts,
  addSelfEraMilestone,
  getSelfIdentity,
  removeSelfEraMilestone,
  saveSelfIdentity,
} from './self';
export {
  type CreateStudioWorkInput,
  type StudioPorts,
  type StudioWorkEntry,
  type UpdateStudioWorkInput,
  createStudioWork,
  importStudioWorkMedia,
  listStudioWorks,
  setStudioWorkTrashed,
  updateStudioWork,
} from './studio';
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
  importPlaceMedia,
  createCustomGeoUnit,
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
