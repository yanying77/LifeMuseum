import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  listTrashedQuickMemories,
  listUnifiedTimeline,
  recordQuickMemory,
  setMemoryTrashed,
  type UnifiedTimelineEntry,
} from '@lifemuseum/application';
import type { Memory } from '@lifemuseum/domain';
import { getHall } from '@lifemuseum/hall-registry';
import { hallPalette } from '../src/museum/hall-theme';
import { useMuseum } from '../src/museum/museum-provider';
import { getMobileStore } from '../src/museum/store-singleton';
import { createMobileMemoryPorts } from '../src/museum/memory-ports';

const palette = hallPalette;

function formatDate(timestamp: number): string {
  if (!timestamp) return '日期未定';
  try {
    return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toISOString().slice(0, 16);
  }
}

export default function TimelineScreen() {
  const { status, museum, profile } = useMuseum();
  const [entries, setEntries] = useState<readonly UnifiedTimelineEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly Memory[]>([]);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createMobileMemoryPorts(await getMobileStore());
    const [active, removed] = await Promise.all([
      listUnifiedTimeline(ports, museum.id),
      listTrashedQuickMemories(ports, museum.id),
    ]);
    setEntries(active);
    setTrashed(removed);
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (status !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取时间线失败');
      setLoading(false);
    });
  }, [status, museum, refresh]);

  async function saveQuick() {
    if (!museum || busy) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = createMobileMemoryPorts(await getMobileStore());
      await recordQuickMemory(ports, {
        museumId: museum.id,
        hallCode: 'life',
        title,
        summary,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setTitle('');
      setSummary('');
      setMessage('已保存');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  async function moveTrash(memoryId: string, toTrash: boolean) {
    if (!museum || busy) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = createMobileMemoryPorts(await getMobileStore());
      await setMemoryTrashed(ports, { museumId: museum.id, memoryId, trashed: toTrash });
      setMessage(toTrash ? '已移入垃圾箱' : '已恢复');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '操作失败');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.container}>
        <Link href="/" style={styles.back}>← 返回展馆</Link>
        <Text style={styles.kicker}>21</Text>
        <Text style={styles.title}>时间线</Text>

        {status !== 'ready' || !museum ? (
          <Text style={styles.note}>{status === 'loading' ? '正在打开本地记录' : '还没有博物馆。'}</Text>
        ) : (
          <>
            <View style={styles.composer}>
              <Text style={styles.label}>快速记录此刻</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="标题（选填）"
                placeholderTextColor={palette.color.muted}
                maxLength={200}
                style={styles.input}
              />
              <TextInput
                value={summary}
                onChangeText={setSummary}
                placeholder="写下此刻发生的事或片段…"
                placeholderTextColor={palette.color.muted}
                multiline
                numberOfLines={3}
                maxLength={20000}
                style={[styles.input, styles.textarea]}
              />
              <Pressable
                accessibilityRole="button"
                disabled={busy || (!title.trim() && !summary.trim())}
                onPress={() => void saveQuick()}
                style={[styles.primary, (busy || (!title.trim() && !summary.trim())) ? styles.disabled : null]}
              >
                <Text style={styles.primaryText}>{busy ? '正在保存' : '保存记录'}</Text>
              </Pressable>
            </View>

            {message ? <Text style={styles.ok}>{message}</Text> : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}

            {loading ? (
              <ActivityIndicator style={styles.spinner} color={palette.color.action} />
            ) : entries.length === 0 ? (
              <Text style={styles.note}>还没有记录。</Text>
            ) : (
              entries.map((entry) => (
                <View style={styles.item} key={entry.id}>
                  <Text style={styles.meta}>
                    {entry.dateLabel ?? formatDate(entry.occurredAt)} · {getHall(entry.hallCode)?.title ?? entry.hallCode}
                  </Text>
                  <Text style={styles.itemTitle}>{entry.title}</Text>
                  {entry.placeNames && entry.placeNames.length > 0 ? (
                    <Text style={styles.meta}>{entry.placeNames.join(' → ')}</Text>
                  ) : null}
                  {entry.summary ? <Text style={styles.body}>{entry.summary}</Text> : null}
                  {entry.source === 'memory' ? (
                    <Pressable onPress={() => void moveTrash(entry.memoryId, true)} disabled={busy}>
                      <Text style={styles.dangerLink}>移入垃圾箱</Text>
                    </Pressable>
                  ) : null}
                </View>
              ))
            )}

            {trashed.length > 0 ? (
              <View style={styles.trash}>
                <Text style={styles.label}>此刻垃圾箱（{trashed.length}）</Text>
                {trashed.map((memory) => (
                  <View style={styles.trashRow} key={memory.id}>
                    <Text style={styles.note}>{memory.title || memory.summary?.slice(0, 32) || '未命名记录'}</Text>
                    <Pressable onPress={() => void moveTrash(memory.id, false)} disabled={busy}>
                      <Text style={styles.actionLink}>恢复</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.color.canvas },
  container: { paddingHorizontal: 20, paddingTop: 54, paddingBottom: 48 },
  back: { color: palette.color.muted, fontSize: 13, marginBottom: 20 },
  kicker: { color: palette.color.cinema, fontSize: 11, letterSpacing: 2.4 },
  title: { color: palette.color.text, fontSize: 28, fontWeight: '500', marginTop: 8, marginBottom: 20 },
  composer: { paddingVertical: 16, borderTopWidth: 1, borderBottomWidth: 1, borderColor: palette.color.border },
  label: { color: palette.color.muted, fontSize: 12, letterSpacing: 1.4, marginBottom: 10 },
  input: {
    minHeight: 44,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: palette.color.border,
    borderRadius: 2,
    color: palette.color.text,
    fontSize: 14,
  },
  textarea: { minHeight: 84, textAlignVertical: 'top' },
  primary: {
    minHeight: 44,
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.color.action,
  },
  primaryText: { color: palette.color['action-text'], fontSize: 14, fontWeight: '600' },
  disabled: { opacity: 0.45 },
  spinner: { marginTop: 24, alignSelf: 'flex-start' },
  ok: { color: palette.color.ok, fontSize: 13, marginTop: 12 },
  error: { color: palette.color.danger, fontSize: 13, marginTop: 12 },
  note: { color: palette.color.muted, fontSize: 13, marginTop: 16 },
  item: { paddingVertical: 18, borderBottomWidth: 1, borderColor: palette.color.border },
  meta: { color: palette.color.muted, fontSize: 12 },
  itemTitle: { color: palette.color.text, fontSize: 17, fontWeight: '500', marginTop: 6 },
  body: { color: palette.color.text, fontSize: 14, lineHeight: 22, marginTop: 8 },
  dangerLink: { color: palette.color.danger, fontSize: 13, marginTop: 10 },
  actionLink: { color: palette.color.action, fontSize: 13 },
  trash: { marginTop: 24, paddingTop: 16, borderTopWidth: 1, borderColor: palette.color.border },
  trashRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
});
