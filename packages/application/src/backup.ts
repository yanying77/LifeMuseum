import { createBackupService, type BackupPorts, type BackupService } from '@lifemuseum/backup';

/**
 * Backup is a local use case, not a cloud feature. The UI supplies platform
 * storage and randomness; the service itself has no network or filesystem
 * assumptions beyond the injected ports.
 */
export function createApplicationBackupService(ports: BackupPorts): BackupService {
  return createBackupService(ports);
}

export type { BackupPorts, BackupProgress, BackupService, BackupSummary } from '@lifemuseum/backup';
