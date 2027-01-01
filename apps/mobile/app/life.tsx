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
  listLifeEntries,
  saveLifeEntry,
  setLifeEntryTrashed,
  type LifeEntry,
} from '@lifemuseum/application';
import {
  LIFE_ATMOSPHERE_LABELS,
  LIFE_FACETS,
  LIFE_FACET_LABELS,
  type LifeFacet,
} from '@lifemuseum/domain';
import { useMuseum } from '../src/museum/museum-provider';
import { hallPalette } from '../src/museum/hall-theme';
import { getMobileStore } from '../src/museum/store-singleton';
import { createMobileHallsPorts } from '../src/museum/halls-ports';

const palette = hallPalette;

export default function MobileLifeScreen() {
  const { museum, profile } = useMuseum();
  const [entries, setEntries] = useState<readonly LifeEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState('');
  const [facet, setFacet] = useState<LifeFacet>('life_moment');
  const [space, setSpace] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createMobileHallsPorts(await getMobileStore());
    setEntries(await listLifeEntries(ports, museum.id));
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (!museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取日常手帐失败');
      setLoading(false);
    });
  }, [museum, refresh]);

  async function handleSave() {
    if (!museum || !title.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await saveLifeEntry(ports, {
        museumId: museum.id,
        title: title.trim(),
        facet,
        spaceOrPlace: space.trim() || null,
        body: body.trim() || null,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setTitle('');
      setSpace('');
      setBody('');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '定格生活切片失败');
    } finally {
      setSaving(false);
    }
  }

  async function handleTrash(id: string) {
    if (!museum || saving) return;
    setSaving(true);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await setLifeEntryTrashed(ports, { museumId: museum.id, entryId: id, trashed: true });
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.container}>
        <Link href="/" style={styles.back}>← 返回展厅</Link>
        <Text style={styles.kicker}>20 · 日常栖居馆</Text>
        <Text style={styles.title}>日常、习惯与生活空间</Text>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>定格一张日常拍立得</Text>
          <View style={styles.pills}>
            {LIFE_FACETS.map((f) => (
              <Pressable
                key={f.code}
                style={[styles.pill, facet === f.code ? styles.pillActive : null]}
                onPress={() => setFacet(f.code)}
              >
                <Text style={styles.pillText}>{f.label}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="标题（例如：朝南书桌的午后阳光 / 下班路上的晚霞）"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <TextInput
            value={space}
            onChangeText={setSpace}
            placeholder="空间或角落（可选）"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <TextInput
            value={body}
            onChangeText={setBody}
            placeholder="写下此刻的光线与心情…"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <Pressable
            disabled={saving || !title.trim()}
            onPress={() => { void handleSave(); }}
            style={[styles.primary, (saving || !title.trim()) ? styles.disabled : null]}
          >
            <Text style={styles.primaryText}>{saving ? '显影中…' : '+ 装入拍立得墙'}</Text>
          </Pressable>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>

        {loading ? (
          <ActivityIndicator color={palette.color.action} style={{ marginTop: 24 }} />
        ) : entries.length === 0 ? (
          <Text style={styles.empty}>拍立得墙目前为空，普通却有温度的日常最值得留存。</Text>
        ) : (
          entries.map((item) => (
            <View key={item.id} style={styles.polaroid}>
              <Text style={styles.itemKicker}>
                {LIFE_FACET_LABELS[item.metadata.facet]} · {LIFE_ATMOSPHERE_LABELS[item.metadata.atmosphere]}
              </Text>
              <Text style={styles.itemTitle}>{item.title}</Text>
              {item.metadata.spaceOrPlace ? <Text style={styles.itemSub}>{item.metadata.spaceOrPlace}</Text> : null}
              {item.body ? <Text style={styles.itemBody}>{item.body}</Text> : null}
              <Pressable onPress={() => { void handleTrash(item.id); }} style={styles.trashBtn}>
                <Text style={styles.trashText}>移入回收站</Text>
              </Pressable>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.color.canvas },
  container: { paddingHorizontal: 20, paddingTop: 52, paddingBottom: 48, gap: 14 },
  back: { color: palette.color.action, fontSize: 13 },
  kicker: { color: palette.color.cinema, fontSize: 11, letterSpacing: 2 },
  title: { color: palette.color.text, fontSize: 28, fontWeight: '500' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: palette.color.border },
  pillActive: { borderColor: palette.color.action, backgroundColor: palette.color.surface },
  pillText: { color: palette.color.text, fontSize: 12 },
  card: { padding: 16, borderRadius: 6, borderWidth: 1, borderColor: palette.color.border, backgroundColor: palette.color.surface, gap: 10 },
  sectionTitle: { color: palette.color.text, fontSize: 16, fontWeight: '500' },
  input: { minHeight: 44, paddingHorizontal: 12, borderRadius: 4, borderWidth: 1, borderColor: palette.color.border, color: palette.color.text, fontSize: 15 },
  primary: { minHeight: 44, borderRadius: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.color.action },
  primaryText: { color: palette.color['action-text'], fontWeight: '600' },
  disabled: { opacity: 0.5 },
  error: { color: palette.color.danger, fontSize: 13 },
  empty: { color: palette.color.muted, fontSize: 14, marginTop: 12 },
  polaroid: { padding: 16, borderRadius: 8, borderWidth: 1, borderColor: palette.color.cinema, backgroundColor: palette.color.surface, gap: 6 },
  itemKicker: { color: palette.color.cinema, fontSize: 11 },
  itemTitle: { color: palette.color.text, fontSize: 18, fontWeight: '500' },
  itemSub: { color: palette.color.muted, fontSize: 12 },
  itemBody: { color: palette.color.text, fontSize: 14, lineHeight: 22, opacity: 0.85 },
  trashBtn: { alignSelf: 'flex-start', paddingVertical: 4 },
  trashText: { color: palette.color.muted, fontSize: 12 },
});
