import type { Museum } from '@lifemuseum/domain';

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

export interface MuseumRepository {
  findById(id: string): Promise<Museum | null>;
  save(museum: Museum, tx: TransactionContext): Promise<void>;
}

export interface CatalogProvider {
  search(query: string): Promise<readonly { id: string; title: string }[]>;
}

export type { MediaKind, MediaRole, StagedMedia, MediaAssetRecord, MediaFilePort, MediaAssetPort, MediaBindingPort } from './media';
