import type { LocalProfile, Museum } from '@lifemuseum/domain';

export interface IntegrityReport {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

export interface TransactionContext {
  readonly id: string;
}

export interface LocalStore {
  migrate(): Promise<void>;
  transaction<T>(run: (tx: TransactionContext) => Promise<T>): Promise<T>;
  integrityCheck(): Promise<IntegrityReport>;
}

export interface LocalProfileRepository {
  findPrimary(): Promise<LocalProfile | null>;
  save(profile: LocalProfile, tx: TransactionContext): Promise<void>;
}

export interface MuseumRepository {
  findById(id: string): Promise<Museum | null>;
  findPrimaryByProfile(profileId: string): Promise<Museum | null>;
  save(museum: Museum, tx: TransactionContext): Promise<void>;
}

export type EntranceState = 'visible' | 'hidden' | 'coming_soon';

/** A hall as this museum shows it on the entrance wall. */
export interface HallEntrance {
  readonly hallCode: string;
  readonly entranceState: EntranceState;
  readonly sortOrder: number;
  readonly isPinned: boolean;
}

export interface HallSeed {
  readonly code: string;
  readonly moduleCode: string;
  readonly titleKey: string;
  readonly iconKey: string;
  readonly accentToken: string;
  readonly capabilities: readonly string[];
}

export interface HallRepository {
  /** Idempotent: re-seeding updates metadata but never duplicates a hall. */
  seed(definitions: readonly HallSeed[]): Promise<void>;
  listForMuseum(museumId: string): Promise<readonly HallEntrance[]>;
  enable(museumId: string, hallCode: string, sortOrder: number): Promise<void>;
}

export interface CatalogProvider {
  search(query: string): Promise<readonly { id: string; title: string }[]>;
}

export type { MediaKind, MediaRole, StagedMedia, MediaAssetRecord, MediaFilePort, MediaAssetPort, MediaBindingPort } from './media';
