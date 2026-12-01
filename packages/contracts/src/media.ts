export type MediaKind = 'image' | 'video' | 'audio' | 'document';
export type MediaRole = 'cover' | 'attachment' | 'evidence' | 'background' | 'avatar';

export interface StagedMedia {
  readonly token: string;
  readonly kind: MediaKind;
  readonly mimeType: string;
  readonly byteSize: number;
  readonly sha256: string;
}

export interface MediaAssetRecord extends Omit<StagedMedia, 'token'> {
  readonly id: string;
  readonly museumId: string;
  readonly localRelativePath: string;
  readonly lifecycleState: 'importing' | 'active';
}

export interface MediaFilePort<Source> {
  /** Hash bytes while copying to a temporary file. No database row is created here. */
  stage(source: Source): Promise<StagedMedia>;
  /** Atomically move a staged file to a path reserved exclusively for this asset. */
  commit(staged: StagedMedia, relativePath: string): Promise<void>;
  /** Both cleanup operations must be idempotent; a failed move may leave either path. */
  discard(staged: StagedMedia): Promise<void>;
  removeCommitted(relativePath: string): Promise<void>;
}

export interface MediaAssetPort {
  /** Enforce the schema's exact-hash uniqueness; only return an existing ACTIVE asset. */
  reserve(input: Omit<StagedMedia, 'token'> & { museumId: string }): Promise<
    | { kind: 'existing'; asset: MediaAssetRecord }
    | { kind: 'created'; asset: MediaAssetRecord }
  >;
  activate(assetId: string): Promise<void>;
  abandon(assetId: string): Promise<void>;
}

export interface MediaBindingPort {
  attach(input: {
    museumId: string;
    assetId: string;
    entityType: string;
    entityId: string;
    role: MediaRole;
    sortOrder: number;
    caption?: string;
  }): Promise<string>;
}
