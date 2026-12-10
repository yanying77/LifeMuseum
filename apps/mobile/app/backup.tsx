import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';
import type { BackupProgress, BackupSummary } from '@lifemuseum/application';
import { nativeTokens } from '@lifemuseum/design-tokens/native';
import { useMuseum } from '../src/museum/museum-provider';
import { createMobileBackupService } from '../src/museum/backup-ports';
import { getMobileStore } from '../src/museum/store-singleton';
import { pickBackupFile, writeAndShareBackup } from '../src/storage/backup-files';

const STAGE_LABELS: Record<BackupProgress['stage'], string> = {
  kdf: '正在派生备份密钥',
  read: '正在读取本地记录',
  encrypt: '正在加密并写入备份',
  decrypt: '正在解密备份',
  validate: '正在校验备份完整性',
  write: '正在写入媒体文件',
  restore: '正在恢复数据库',
};

type Palette = (typeof nativeTokens)[keyof typeof nativeTokens];
type BusyState = 'export' | 'inspect' | 'restore' | null;

interface PendingBackup {
  readonly bytes: Uint8Array;
  readonly fileName: string;
  readonly summary: BackupSummary;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function displayCreated(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toISOString();
  }
}

export default function BackupScreen() {
  const palette = nativeTokens[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const { status: museumStatus, museum, refresh } = useMuseum();

  const [exportPassphrase, setExportPassphrase] = useState('');
  const [exportConfirmation, setExportConfirmation] = useState('');
  const [restorePassphrase, setRestorePassphrase] = useState('');
  const [busy, setBusy] = useState<BusyState>(null);
  const [progress, setProgress] = useState<BackupProgress | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exported, setExported] = useState<BackupSummary | null>(null);
  const [pending, setPending] = useState<PendingBackup | null>(null);
  const [restored, setRestored] = useState<BackupSummary | null>(null);

  const onProgress = useCallback((value: BackupProgress) => setProgress(value), []);
  const service = useCallback(
    async () => createMobileBackupService(await getMobileStore(), onProgress),
    [onProgress],
  );

  const handleExport = useCallback(async () => {
    if (!museum) return;
    setError(null);
    setMessage(null);
    if (exportPassphrase.length < 8 || exportPassphrase.length > 1024) {
      setError('备份口令需要 8 到 1024 个字符。');
      return;
    }
    if (exportPassphrase !== exportConfirmation) {
      setError('两次输入的备份口令不一致。');
      return;
    }
    setBusy('export');
    try {
      const result = await (await service()).exportBackup(exportPassphrase);
      const fileName = await writeAndShareBackup(result.bytes, museum.name);
      setExported(result.summary);
      setMessage(`备份已生成：${fileName}。请把它保存到不依赖这台设备的地方。`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '备份生成失败');
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }, [museum, exportPassphrase, exportConfirmation, service]);

  const handlePick = useCallback(async () => {
    setPending(null);
    setRestored(null);
    setMessage(null);
    setError(null);
    if (restorePassphrase.length < 8 || restorePassphrase.length > 1024) {
      setError('请先输入备份口令，长度需要 8 到 1024 个字符。');
      return;
    }
    setBusy('inspect');
    try {
      const picked = await pickBackupFile();
      if (!picked) {
        setMessage('已取消选择备份文件。');
        return;
      }
      const summary = await (await service()).inspectBackup(picked.bytes, restorePassphrase);
      setPending({ bytes: picked.bytes, fileName: picked.fileName, summary });
      setMessage('备份校验通过。请核对下面的摘要，再确认替换当前数据。');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '备份无法解密或已损坏');
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }, [restorePassphrase, service]);

  const handleRestore = useCallback(async () => {
    if (!pending) return;
    setBusy('restore');
    setError(null);
    setMessage(null);
    try {
      const summary = await (await service()).restoreBackup(pending.bytes, restorePassphrase);
      await refresh();
      setRestored(summary);
      setPending(null);
      setMessage('恢复完成，页面数据已重新从本地数据库读取。');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '恢复失败');
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }, [pending, restorePassphrase, service, refresh]);

  if (museumStatus !== 'ready') {
    return (
      <View style={[styles.centered, { backgroundColor: palette.color.canvas }]}>
        <StatusBar style="auto" />
        <Text style={[styles.body, { color: palette.color.muted }]}>请先回到首页建立本地博物馆。</Text>
        <Link href="/" style={[styles.link, { color: palette.color.action }]}>← 回到人生博物馆</Link>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: palette.color.canvas }]}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={styles.container}>
        <Link href="/" style={[styles.back, { color: palette.color.action }]}>← 回到人生博物馆</Link>
        <Text style={[styles.kicker, { color: palette.color.action }]}>LOCAL FIRST · BACKUP</Text>
        <Text accessibilityRole="header" style={[styles.title, { color: palette.color.text }]}>备份与恢复</Text>
        <Text style={[styles.body, { color: palette.color.muted }]}>
          备份包使用你设置的口令和 Argon2id + AES-256-GCM 加密。口令不会被保存，也没有找回后门；忘记口令意味着备份无法恢复。
        </Text>

        <Section title="导出加密备份" palette={palette}>
          <Text style={[styles.hint, { color: palette.color.muted }]}>
            导出会把当前数据库快照和已激活的媒体文件写入一个 `.lifemuseum` 文件，并在写完后重新校验哈希。
          </Text>
          <Text style={[styles.fieldLabel, { color: palette.color.muted }]}>备份口令</Text>
          <TextInput
            value={exportPassphrase}
            onChangeText={setExportPassphrase}
            secureTextEntry
            maxLength={1024}
            autoCorrect={false}
            autoComplete="new-password"
            accessibilityLabel="备份口令"
            style={[styles.input, { color: palette.color.text, backgroundColor: palette.color.canvas, borderColor: palette.color.border }]}
          />
          <Text style={[styles.fieldLabel, { color: palette.color.muted }]}>再输入一次口令</Text>
          <TextInput
            value={exportConfirmation}
            onChangeText={setExportConfirmation}
            secureTextEntry
            maxLength={1024}
            autoCorrect={false}
            autoComplete="new-password"
            accessibilityLabel="确认备份口令"
            style={[styles.input, { color: palette.color.text, backgroundColor: palette.color.canvas, borderColor: palette.color.border }]}
          />
          <Text style={[styles.hint, { color: palette.color.muted }]}>至少 8 个字符。不要使用数据库密钥，也不要把口令写进备份文件名。</Text>
          <PrimaryButton label="生成并分享 .lifemuseum 备份" disabled={busy !== null} palette={palette} onPress={() => void handleExport()} />
          {exported && <SummaryCard summary={exported} palette={palette} title="备份摘要" />}
        </Section>

        <Section title="从备份恢复" palette={palette}>
          <Text style={[styles.warning, { color: palette.color.cinema }]}>
            恢复会替换当前设备上的全部博物馆数据。校验失败时不会写入任何数据；请先导出当前库作为保险。
          </Text>
          <Text style={[styles.fieldLabel, { color: palette.color.muted }]}>备份口令</Text>
          <TextInput
            value={restorePassphrase}
            onChangeText={setRestorePassphrase}
            secureTextEntry
            maxLength={1024}
            autoCorrect={false}
            autoComplete="current-password"
            accessibilityLabel="恢复备份口令"
            style={[styles.input, { color: palette.color.text, backgroundColor: palette.color.canvas, borderColor: palette.color.border }]}
          />
          <PrimaryButton label="选择备份文件并检查" disabled={busy !== null} palette={palette} onPress={() => void handlePick()} />
          {pending && (
            <View style={[styles.pendingCard, { backgroundColor: palette.color.canvas, borderColor: palette.color.border }]}>
              <SummaryCard summary={pending.summary} palette={palette} title={`待恢复：${pending.fileName}`} />
              <PrimaryButton label="确认恢复并替换当前数据" danger disabled={busy !== null} palette={palette} onPress={() => void handleRestore()} />
            </View>
          )}
          {restored && <SummaryCard summary={restored} palette={palette} title={`恢复完成：${restored.museumName}`} />}
        </Section>

        {busy && progress && (
          <View style={styles.progressRow}>
            <ActivityIndicator color={palette.color.action} />
            <Text style={[styles.hint, { color: palette.color.action }]}>
              {STAGE_LABELS[progress.stage]} {Math.round(progress.ratio * 100)}%
            </Text>
          </View>
        )}
        {message && <Text style={[styles.success, { color: palette.color.action }]}>{message}</Text>}
        {error && <Text accessibilityRole="alert" style={[styles.error, { color: palette.color.cinema }]}>{error}</Text>}

        <Text style={[styles.note, { color: palette.color.muted }]}>
          数据库本身由 SQLCipher 加密，但备份文件是一份独立的可携带快照。请把它保存在系统分享目标或云盘中，并避免在公共设备上输入口令。
        </Text>
      </ScrollView>
    </View>
  );
}

function Section({ title, palette, children }: { title: string; palette: Palette; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: palette.color.text }]}>{title}</Text>
      <View style={[styles.sectionBody, { backgroundColor: palette.color.surface, borderColor: palette.color.border }]}>{children}</View>
    </View>
  );
}

function PrimaryButton({ label, palette, disabled, danger = false, onPress }: {
  label: string;
  palette: Palette;
  disabled: boolean;
  danger?: boolean;
  onPress(): void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.primary,
        { backgroundColor: danger ? palette.color.cinema : palette.color.action, opacity: disabled ? 0.6 : 1 },
      ]}
    >
      <Text style={[styles.primaryText, { color: palette.color['action-text'] }]}>{label}</Text>
    </Pressable>
  );
}

function SummaryCard({ title, summary, palette }: { title: string; summary: BackupSummary; palette: Palette }) {
  return (
    <View style={[styles.summaryCard, { borderColor: palette.color.border }]}>
      <Text style={[styles.summaryTitle, { color: palette.color.text }]}>{title}</Text>
      <Text style={[styles.hint, { color: palette.color.muted }]}>博物馆：{summary.museumName}</Text>
      <Text style={[styles.hint, { color: palette.color.muted }]}>创建时间：{displayCreated(summary.createdAt)}</Text>
      <Text style={[styles.hint, { color: palette.color.muted }]}>
        记录：{summary.records} 条 · 媒体：{summary.media} 个 · {formatBytes(summary.mediaBytes)}
      </Text>
      <Text style={[styles.hash, { color: palette.color.muted }]}>SHA-256：{summary.containerSha256}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: nativeTokens.light.space.page },
  container: {
    flexGrow: 1,
    paddingHorizontal: nativeTokens.light.space.page,
    paddingTop: nativeTokens.light.space.page * 2,
    paddingBottom: nativeTokens.light.space.page * 4,
  },
  back: { fontSize: nativeTokens.light.type.small, minHeight: 44, marginBottom: nativeTokens.light.space.gap },
  kicker: { fontSize: nativeTokens.light.type.kicker, letterSpacing: 2, fontWeight: '600' },
  title: { fontSize: nativeTokens.light.type.display, letterSpacing: -1.2, marginTop: nativeTokens.light.space.gap / 2, fontWeight: '500' },
  body: { fontSize: nativeTokens.light.type.body, lineHeight: nativeTokens.light.type.body * 1.8, marginTop: nativeTokens.light.space.gap },
  hint: { fontSize: nativeTokens.light.type.note, lineHeight: nativeTokens.light.type.note * 1.7 },
  warning: { fontSize: nativeTokens.light.type.small, lineHeight: nativeTokens.light.type.small * 1.7 },
  note: { fontSize: nativeTokens.light.type.note, lineHeight: nativeTokens.light.type.note * 1.9, marginTop: nativeTokens.light.space.page },
  success: { fontSize: nativeTokens.light.type.small, marginTop: nativeTokens.light.space.gap },
  error: { fontSize: nativeTokens.light.type.small, marginTop: nativeTokens.light.space.gap },
  link: { fontSize: nativeTokens.light.type.small, marginTop: nativeTokens.light.space.gap },
  section: { marginTop: nativeTokens.light.space.page * 1.5 },
  sectionTitle: { fontSize: nativeTokens.light.type.card * 0.72, fontWeight: '600', marginBottom: nativeTokens.light.space.gap / 2 },
  sectionBody: { borderWidth: 1, borderRadius: nativeTokens.light.radius.surface, padding: nativeTokens.light.space.card },
  fieldLabel: { fontSize: nativeTokens.light.type.note, letterSpacing: 1, marginTop: nativeTokens.light.space.gap, marginBottom: nativeTokens.light.space.gap / 2 },
  input: {
    minHeight: 52,
    paddingHorizontal: nativeTokens.light.space.gap,
    borderRadius: 14,
    borderWidth: 1,
    fontSize: nativeTokens.light.type.body,
  },
  primary: {
    minHeight: 52,
    marginTop: nativeTokens.light.space.gap,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: nativeTokens.light.space.gap,
  },
  primaryText: { fontSize: nativeTokens.light.type.body, fontWeight: '600', textAlign: 'center' },
  summaryCard: { borderWidth: 1, borderRadius: 14, padding: nativeTokens.light.space.gap, marginTop: nativeTokens.light.space.gap, gap: 4 },
  summaryTitle: { fontSize: nativeTokens.light.type.body, fontWeight: '600' },
  hash: { fontSize: nativeTokens.light.type.note, lineHeight: nativeTokens.light.type.note * 1.6 },
  pendingCard: { borderWidth: 1, borderRadius: 14, padding: nativeTokens.light.space.gap / 2, marginTop: nativeTokens.light.space.gap },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: nativeTokens.light.space.gap / 2, marginTop: nativeTokens.light.space.page },
});
