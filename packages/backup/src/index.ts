export { createBackupService, type BackupService } from './service';
export { BackupError, type BackupErrorCode, type BackupPorts, type BackupStorePort, type BackupMediaPort, type BackupSummary, type BackupProgress, type BackupLimits, type BackupManifest, type BackupMediaEntry, type DatabaseSnapshot, type DatabaseTable } from './types';
export { CONTAINER_VERSION, DEFAULT_KDF, DEFAULT_LIMITS, encodeArchive, decodeArchive, kdfDescription } from './archive';
export { BACKUP_TABLES, BACKUP_DELETE_ORDER } from './tables';
