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
  createStudioWork,
  listStudioWorks,
  setStudioWorkTrashed,
  type StudioWorkEntry,
} from '@lifemuseum/application';
import {
  ART_MEDIUMS,
  ART_STYLES,
  PHOTOGRAPHY_STYLES,
  PHOTOGRAPHY_THEMES,
  type StudioHallCode,
} from '@lifemuseum/domain';
import { hallPalette } from '../src/museum/hall-theme';
import { useMuseum } from '../src/museum/museum-provider';
import { getMobileStore } from '../src/museum/store-singleton';
import { createMobileHallsPorts } from '../src/museum/halls-ports';

const palette = hallPalette;

export default function StudioScreen() {
  const { status, museum, profile } = useMuseum();
  const [works, setWorks] = useState<readonly StudioWorkEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly StudioWorkEntry[]>([]);
  const [hallCode, setHallCode] = useState<StudioHallCode>('photography');
  const [title, setTitle] = useState('');
  const [gear, setGear] = useState('');
  const [story, setStory] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createMobileHallsPorts(await getMobileStore());
    const [active, removed] = await Promise.all([
      listStudioWorks(ports, museum.id),
      listStudioWorks(ports, museum.id, { trashed: true }),
    ]);
    setWorks(active);
    setTrashed(removed);
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (status !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取光影画廊失败');
      setLoading(false);
    });
  }, [status, museum, refresh]);

  async function saveWork() {
    if (!museum || busy || !title.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await createStudioWork(ports, {
        museumId: museum.id,
        hallCode,
        title,
        story: story.trim() || null,
        theme: hallCode === 'photography' ? PHOTOGRAPHY_THEMES[0]! : ART_MEDIUMS[0]!,
        style: hallCode === 'photography' ? PHOTOGRAPHY_STYLES[0]! : ART_STYLES[0]!,
        gearOrMedium: gear.trim() || null,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setTitle('');
      setGear('');
      setStory('');
      setNotice('已装裱并上架至光影画廊');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  async function toggleTrash(workId: string, toTrash: boolean) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await setStudioWorkTrashed(ports, { museumId: museum.id, workId, trashed: toTrash });
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.container}>
        <Link href="/" style={styles.back}>← 返回展馆</Link>
        <Text style={styles.kicker}>09 艺术 · 10 摄影</Text>
        <Text style={styles.title}>光影暗房与画廊</Text>

        {status !== 'ready' || !museum ? (
          <Text style={styles.note}>请先在首页创建博物馆。</Text>
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.row}>
                {(['photography', 'art'] as const).map((code) => (
                  <Pressable key={code} onPress={() => setHallCode(code)} style={[styles.pill, hallCode === code ? styles.pillActive : null]}>
                    <Text style={styles.pillText}>{code === 'photography' ? '10 摄影作品' : '09 艺术创作'}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput value={title} onChangeText={setTitle} placeholder="作品标题 *" placeholderTextColor={palette.color.muted} style={styles.input} />
              <TextInput value={gear} onChangeText={setGear} placeholder="相机镜头 / 绘画媒介（选填）" placeholderTextColor={palette.color.muted} style={styles.input} />
              <TextInput value={story} onChangeText={setStory} placeholder="创作或快门背后的故事（选填）" placeholderTextColor={palette.color.muted} multiline style={styles.input} />
              <Pressable style={[styles.primary, (!title.trim() || busy) ? styles.disabled : null]} disabled={!title.trim() || busy} onPress={() => void saveWork()}>
                <Text style={styles.primaryText}>{busy ? '装裱中…' : '+ 装裱新作品'}</Text>
              </Pressable>
            </View>

            {notice ? <Text style={styles.ok}>{notice}</Text> : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}

            {loading ? (
              <ActivityIndicator style={styles.spinner} color={palette.color.action} />
            ) : works.length === 0 ? (
              <Text style={styles.note}>画廊静候你的第一幅摄影或艺术作品。</Text>
            ) : (
              works.map((w) => (
                <View key={w.id} style={styles.item}>
                  <Text style={styles.meta}>
                    {w.hallCode === 'photography' ? '10 摄影' : '09 艺术'} · {w.metadata.theme}
                    {w.metadata.gearOrMedium ? ` · ${w.metadata.gearOrMedium}` : ''}
                  </Text>
                  <Text style={styles.itemTitle}>{w.title}</Text>
                  {w.story ? <Text style={styles.body}>{w.story}</Text> : null}
                  <Pressable onPress={() => void toggleTrash(w.id, true)} disabled={busy}>
                    <Text style={styles.danger}>移入垃圾箱</Text>
                  </Pressable>
                </View>
              ))
            )}

            {trashed.length > 0 ? (
              <View style={styles.trashBox}>
                <Text style={styles.meta}>垃圾箱 ({trashed.length})</Text>
                {trashed.map((w) => (
                  <View key={w.id} style={styles.trashRow}>
                    <Text style={styles.body}>{w.title}</Text>
                    <Pressable onPress={() => void toggleTrash(w.id, false)} disabled={busy}>
                      <Text style={styles.link}>恢复</Text>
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
  container: { paddingHorizontal: 20, paddingTop: 56, paddingBottom: 48, gap: 14 },
  back: { color: palette.color.muted, fontSize: 13 },
  kicker: { color: palette.color.cinema, fontSize: 11, letterSpacing: 2.2 },
  title: { color: palette.color.text, fontSize: 28, fontWeight: '600' },
  note: { color: palette.color.muted, fontSize: 14 },
  spinner: { marginTop: 20, alignSelf: 'flex-start' },
  card: { padding: 16, borderWidth: 1, borderColor: palette.color.border, borderRadius: 8, backgroundColor: palette.color.surface, gap: 10 },
  row: { flexDirection: 'row', gap: 8 },
  pill: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: palette.color.border, borderRadius: 99 },
  pillActive: { borderColor: palette.color.action, backgroundColor: palette.color.cinema },
  pillText: { color: palette.color.text, fontSize: 13 },
  input: { minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderColor: palette.color.border, borderRadius: 4, color: palette.color.text, fontSize: 15 },
  primary: { minHeight: 44, borderRadius: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.color.action },
  primaryText: { color: palette.color['action-text'], fontSize: 14, fontWeight: '600' },
  disabled: { opacity: 0.45 },
  ok: { color: palette.color.ok, fontSize: 13 },
  error: { color: palette.color.danger, fontSize: 13 },
  item: { padding: 14, borderWidth: 1, borderColor: palette.color.border, borderRadius: 8, gap: 6 },
  meta: { color: palette.color.muted, fontSize: 12 },
  itemTitle: { color: palette.color.text, fontSize: 18, fontWeight: '600' },
  body: { color: palette.color.muted, fontSize: 14, lineHeight: 21 },
  danger: { color: palette.color.danger, fontSize: 12, marginTop: 4 },
  link: { color: palette.color.action, fontSize: 13 },
  trashBox: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderColor: palette.color.border, gap: 8 },
  trashRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
