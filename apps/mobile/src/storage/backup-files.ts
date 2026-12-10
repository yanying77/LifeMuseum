import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { backupFileName, hasBackupExtension } from './backup-file-names';

const backupDirectory = new Directory(Paths.cache, 'lifemuseum-backups');

function ensureBackupDirectory(): void {
  if (backupDirectory.exists) return;
  backupDirectory.create({ intermediates: true, idempotent: true });
}

/** Write the encrypted container into the app cache and hand it to the OS share sheet. */
export async function writeAndShareBackup(bytes: Uint8Array, museumName: string): Promise<string> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('当前设备不支持系统分享，无法导出备份文件');
  }
  ensureBackupDirectory();
  const file = new File(backupDirectory, backupFileName(museumName));
  file.create({ intermediates: true, overwrite: true });
  file.write(bytes);
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/octet-stream',
    dialogTitle: '保存 LifeMuseum 备份',
    UTI: 'public.data',
  });
  return file.name;
}

/** Pick a .lifemuseum file and copy its bytes into memory for validation. */
export async function pickBackupFile(): Promise<{ bytes: Uint8Array; fileName: string } | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/octet-stream', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) throw new Error('没有选择备份文件');
  if (!hasBackupExtension(asset.name)) throw new Error('请选择 .lifemuseum 备份文件');
  const file = new File(asset.uri);
  return { bytes: await file.bytes(), fileName: asset.name };
}
