import type { HallEntrance, HallSeed, LocalProfileRepository, MuseumRepository, HallRepository, LocalStore } from '@lifemuseum/contracts';
import { DEFAULT_MUSEUM_NAME, createLocalProfile, createMuseum, type LocalProfile, type Museum } from '@lifemuseum/domain';
import { HALL_REGISTRY, defaultEntranceCodes } from '@lifemuseum/hall-registry';

export interface BootstrapInput {
  readonly store: LocalStore;
  readonly profiles: LocalProfileRepository;
  readonly museums: MuseumRepository;
  readonly halls: HallRepository;
  readonly newId: () => string;
  readonly timezoneId: string;
  readonly locale: string;
  readonly profileName?: string;
  readonly museumName?: string;
}

export interface BootstrapResult {
  /** False when an existing museum was reopened, so the UI can skip onboarding. */
  readonly created: boolean;
  readonly profile: LocalProfile;
  readonly museum: Museum;
  readonly entrances: readonly HallEntrance[];
}

export function hallSeeds(): readonly HallSeed[] {
  return HALL_REGISTRY.map((hall) => ({
    code: hall.code,
    moduleCode: hall.module,
    titleKey: `hall.${hall.code}.title`,
    iconKey: hall.iconKey,
    accentToken: hall.accentToken,
    capabilities: hall.capabilities,
  }));
}

/**
 * First run: create the local profile and museum, seed the hall registry and
 * open the halls that are actually implemented. Every later run is a no-op that
 * only re-reads state, so this is safe to call on each app start.
 *
 * No network, no account, no email. All of it happens in one transaction.
 */
export async function bootstrapLocalMuseum(input: BootstrapInput): Promise<BootstrapResult> {
  return input.store.transaction(async (tx) => {
    await input.halls.seed(hallSeeds());

    let profile = await input.profiles.findPrimary();
    let created = false;
    if (!profile) {
      profile = createLocalProfile({
        id: input.newId(),
        displayName: input.profileName ?? '我',
        timezoneId: input.timezoneId,
        locale: input.locale,
      });
      await input.profiles.save(profile, tx);
      created = true;
    }

    let museum = await input.museums.findPrimaryByProfile(profile.id);
    if (!museum) {
      museum = createMuseum({
        id: input.newId(),
        profileId: profile.id,
        name: input.museumName ?? DEFAULT_MUSEUM_NAME,
      });
      await input.museums.save(museum, tx);
      created = true;
    }

    const entrances = defaultEntranceCodes();
    for (const [index, code] of entrances.entries()) {
      await input.halls.enable(museum.id, code, index + 1);
    }

    return {
      created,
      profile,
      museum,
      entrances: await input.halls.listForMuseum(museum.id),
    };
  });
}
