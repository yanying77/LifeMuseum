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
  listObjectEntries,
  saveObjectEntry,
  setObjectEntryTrashed,
  type ObjectEntry,
} from '@lifemuseum/application';
import {
  ACQUISITION_LABELS,
  OBJECT_HALL_TITLES,
  OBJECT_STATUS_LABELS,
  defaultCategoryForObjectHall,
  type ObjectHallCode,
} from '@lifemuseum/domain';
import { useMuseum } from '../src/museum/museum-provider';
import { hallPalette } from '../src/museum/hall-theme';
import { getMobileStore } from '../src/museum/store-singleton';
import { createMobileHallsPorts } from '../src/museum/halls-ports';

const palette = hallPalette;

export default function MobileObjectsScreen() {
  const { museum, profile } = useMuseum();
  const [wing, setWing] = useState<'all' | ObjectHallCode>('all');
  const [entries, setEntries] = useState<readonly ObjectEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState('');
  const [hallCode, setHallCode] = useState<ObjectHallCode>('collection');
  const [brand, setBrand] = useState('');
  const [story, setStory] = useState('');
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createMobileHallsPorts(await getMobileStore());
    const list = await listObjectEntries(ports, museum.id);
    setEntries(list);
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (!museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取器物失败');
      setLoading(false);
    });
  }, [museum, refresh]);

  const visible = wing === 'all' ? entries : entries.filter((e) => e.hallCode === wing);

  async function handleSave() {
    if (!museum || !title.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await saveObjectEntry(ports, {
        museumId: museum.id,
        hallCode,
        title: title.trim(),
        category: defaultCategoryForObjectHall(hallCode),
        brandOrMaker: brand.trim() || null,
        story: story.trim() || null,
        acquiredYear: new Date().getFullYear(),
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setTitle('');
      setBrand('');
      setStory('');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存器物失败');
    } finally {
      setSaving(false);
    }
  }

  async function handleTrash(id: string) {
    if (!museum || saving) return;
    setSaving(true);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await setObjectEntryTrashed(ports, { museumId: museum.id, entryId: id, trashed: true });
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
        <Text style={styles.kicker}>12 · 13 · 14 · 器物美学馆</Text>
        <Text style={styles.title}>穿搭 · 收藏 · 科技</Text>

        <View style={styles.pills}>
          {(['all', 'fashion', 'collection', 'technology'] as const).map((code) => (
            <Pressable
              key={code}
              style={[styles.pill, wing === code ? styles.pillActive : null]}
              onPress={() => setWing(code)}
            >
              <Text style={styles.pillText}>
                {code === 'all' ? `全部 (${entries.length})` : OBJECT_HALL_TITLES[code]}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>收入一件新器物</Text>
          <View style={styles.pills}>
            {(['fashion', 'collection', 'technology'] as const).map((code) => (
              <Pressable
                key={code}
                style={[styles.pill, hallCode === code ? styles.pillActive : null]}
                onPress={() => setHallCode(code)}
              >
                <Text style={styles.pillText}>{OBJECT_HALL_TITLES[code]}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="器物名称（例如：黑胶唱机 / 羊绒风衣 / 机械键盘）"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <TextInput
            value={brand}
            onChangeText={setBrand}
            placeholder="品牌或制作者（可选）"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <TextInput
            value={story}
            onChangeText={setStory}
            placeholder="它与你的故事…"
            placeholderTextColor={palette.color.muted}
            multiline
            style={[styles.input, styles.multiline]}
          />
          <Pressable
            disabled={saving || !title.trim()}
            onPress={() => { void handleSave(); }}
            style={[styles.primary, (saving || !title.trim()) ? styles.disabled : null]}
          >
            <Text style={styles.primaryText}>{saving ? '保存中…' : '+ 收入陈列柜'}</Text>
          </Pressable>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>

        {loading ? (
          <ActivityIndicator color={palette.color.action} style={{ marginTop: 24 }} />
        ) : visible.length === 0 ? (
          <Text style={styles.empty}>当前展翼还没有器物档案。</Text>
        ) : (
          visible.map((item) => (
            <View key={item.id} style={styles.item}>
              <Text style={styles.itemKicker}>
                {OBJECT_HALL_TITLES[item.hallCode]} · {item.metadata.category} · {OBJECT_STATUS_LABELS[item.metadata.status]}
              </Text>
              <Text style={styles.itemTitle}>{item.title}</Text>
              <Text style={styles.itemSub}>
                {[item.metadata.brandOrMaker, ACQUISITION_LABELS[item.metadata.acquisitionSource], item.metadata.acquiredYear ? String(item.metadata.acquiredYear) : null]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              {item.story ? <Text style={styles.itemBody}>{item.story}</Text> : null}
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
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: palette.color.border },
  pillActive: { borderColor: palette.color.action, backgroundColor: palette.color.surface },
  pillText: { color: palette.color.text, fontSize: 12 },
  card: { padding: 16, borderRadius: 6, borderWidth: 1, borderColor: palette.color.border, backgroundColor: palette.color.surface, gap: 10 },
  sectionTitle: { color: palette.color.text, fontSize: 16, fontWeight: '500' },
  input: { minHeight: 44, paddingHorizontal: 12, borderRadius: 4, borderWidth: 1, borderColor: palette.color.border, color: palette.color.text, fontSize: 15 },
  multiline: { minHeight: 72, paddingTop: 10, textAlignVertical: 'top' },
  primary: { minHeight: 44, borderRadius: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.color.action },
  primaryText: { color: palette.color['action-text'], fontWeight: '600' },
  disabled: { opacity: 0.5 },
  error: { color: palette.color.danger, fontSize: 13 },
  empty: { color: palette.color.muted, fontSize: 14, marginTop: 12 },
  item: { padding: 16, borderRadius: 6, borderWidth: 1, borderColor: palette.color.border, backgroundColor: palette.color.surface, gap: 6 },
  itemKicker: { color: palette.color.cinema, fontSize: 11 },
  itemTitle: { color: palette.color.text, fontSize: 18, fontWeight: '500' },
  itemSub: { color: palette.color.muted, fontSize: 12 },
  itemBody: { color: palette.color.text, fontSize: 14, lineHeight: 22, opacity: 0.85 },
  trashBtn: { alignSelf: 'flex-start', paddingVertical: 4 },
  trashText: { color: palette.color.muted, fontSize: 12 },
});
