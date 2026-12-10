export type BackupErrorCode =
  | 'INVALID_CONTAINER'
  | 'UNAVAILABLE'
  | 'UNSUPPORTED'
  | 'VALIDATION_FAILED'
  | 'STORE_FAILED';

export class BackupError extends Error {
  readonly code: BackupErrorCode;

  constructor(code: BackupErrorCode, message: string) {
    super(message);
    this.name = 'BackupError';
    this.code = code;
  }
}

export interface BackupIntegrityReport {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

export interface BackupStorePort {
  all<T>(sql: string, params?: readonly (string | number | null)[]): Promise<T[]>;
  run(sql: string, params?: readonly (string | number | null)[]): Promise<void>;
  transaction<T>(run: () => Promise<T>): Promise<T>;
  integrityCheck(): Promise<BackupIntegrityReport>;
}

export interface BackupMediaPort {
  read(relativePath: string): Promise<Uint8Array | null>;
  write(relativePath: string, bytes: Uint8Array): Promise<void>;
  remove(relativePath: string): Promise<void>;
}

export interface BackupLimits {
  readonly maxContainerBytes: number;
  readonly maxUnpackedBytes: number;
  readonly maxItems: number;
}

export interface BackupKdfParams {
  readonly id: 'argon2id';
  readonly t: number;
  readonly m: number;
  readonly p: number;
  readonly salt: string;
}

export interface BackupSuite {
  readonly kdf: BackupKdfParams;
  readonly cipher: { readonly id: 'aes-256-gcm'; readonly nonceBytes: 12; readonly tagBytes: 16 };
}

export interface BackupMediaEntry {
  readonly assetId: string;
  readonly relativePath: string;
  readonly mimeType: string;
  readonly byteSize: number;
  readonly sha256: string;
}

export interface BackupManifest {
  readonly format: 'lifemuseum-backup';
  readonly containerVersion: 1;
  readonly schemaVersion: number;
  readonly createdAt: number;
  readonly appVersion: string;
  readonly museum: { readonly id: string; readonly name: string; readonly profileId: string };
  readonly counts: {
    readonly tables: Readonly<Record<string, number>>;
    readonly records: number;
    readonly media: number;
    readonly mediaBytes: number;
  };
  readonly media: readonly BackupMediaEntry[];
  readonly payloadDigest: string;
}

export interface BackupSummary {
  readonly containerVersion: number;
  readonly schemaVersion: number;
  readonly createdAt: number;
  readonly museumName: string;
  readonly records: number;
  readonly media: number;
  readonly mediaBytes: number;
  readonly containerSha256: string;
  readonly tables: Readonly<Record<string, number>>;
}

export interface BackupProgress {
  readonly stage: 'kdf' | 'read' | 'encrypt' | 'decrypt' | 'validate' | 'write' | 'restore';
  readonly ratio: number;
}

export interface BackupPorts {
  readonly store: BackupStorePort;
  readonly media: BackupMediaPort;
  randomBytes(count: number): Uint8Array;
  now(): number;
  newId(): string;
  onProgress?(progress: BackupProgress): void;
  limits?: Partial<BackupLimits>;
  kdf?: Partial<Pick<BackupKdfParams, 't' | 'm' | 'p'>>;
}

export interface DatabaseTable {
  readonly columns: readonly string[];
  readonly rows: readonly (readonly (string | number | null)[])[];
}

export interface DatabaseSnapshot {
  readonly schemaVersion: number;
  readonly tables: Readonly<Record<string, DatabaseTable>>;
}
