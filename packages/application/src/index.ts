import { createMuseum, type Museum } from '@lifemuseum/domain';
import type { LocalStore, MuseumRepository } from '@lifemuseum/contracts';
export { importMedia } from './media';
export {
  type BootstrapInput,
  type BootstrapResult,
  bootstrapLocalMuseum,
  hallSeeds,
} from './onboarding';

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
