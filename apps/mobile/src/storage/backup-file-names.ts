/** Pure backup file naming helpers, testable without native modules. */

export function backupFileName(museumName: string, timestamp = Date.now()): string {
  const cleaned = museumName.replace(/[\\/:*?"<>|\r\n]/g, '-').trim().slice(0, 40) || 'museum';
  const date = new Date(timestamp).toISOString().slice(0, 10);
  return `lifemuseum-${cleaned}-${date}.lifemuseum`;
}

export function hasBackupExtension(fileName: string): boolean {
  return /\.lifemuseum$/i.test(fileName.trim());
}
