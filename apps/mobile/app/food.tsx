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
  listFoodEntries,
  saveFoodEntry,
  setFoodEntryTrashed,
  type FoodEntry,
} from '@lifemuseum/application';
import { FOOD_RELATION_LABELS, type FoodKind } from '@lifemuseum/domain';
import { hallPalette } from '../src/museum/hall-theme';
import { useMuseum } from '../src/museum/museum-provider';
import { getMobileStore } from '../src/museum/store-singleton';
import { createMobileHallsPorts } from '../src/museum/halls-ports';

const palette = hallPalette;

export default function FoodScreen() {
  const { status, museum, profile } = useMuseum();
  const [items, setItems] = useState<readonly FoodEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly FoodEntry[]>([]);
  const [kind, setKind] = useState<FoodKind>('restaurant');
  const [title, setTitle] = useState('');
  const [city, setCity] = useState('');
  const [companion, setCompanion] = useState('');
  const [note, setNote] = useState('');
  const [steps, setSteps] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createMobileHallsPorts(await getMobileStore());
    const [active, removed] = await Promise.all([
      listFoodEntries(ports, museum.id),
      listFoodEntries(ports, museum.id, { trashed: true }),
    ]);
    setItems(active);
    setTrashed(removed);
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (status !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取风味手帐失败');
      setLoading(false);
    });
  }, [status, museum, refresh]);

  async function saveDish() {
    if (!museum || busy || !title.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await saveFoodEntry(ports, {
        museumId: museum.id,
        title,
        foodKind: kind,
        cityOrPlace: city.trim() || null,
        companion: companion.trim() || null,
        relationState: kind === 'home_recipe' ? 'signature_recipe' : 'tasted',
        note: note.trim() || null,
        recipeSteps: steps.split('\n').map((s) => s.trim()).filter(Boolean),
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setTitle('');
      setCity('');
      setCompanion('');
      setNote('');
      setSteps('');
      setNotice('已写入风味手帐');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  async function toggleTrash(entryId: string, toTrash: boolean) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await setFoodEntryTrashed(ports, { museumId: museum.id, entryId, trashed: toTrash });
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
        <Text style={styles.kicker}>11 · CULINARY JOURNAL</Text>
        <Text style={styles.title}>风味手帐与私房食谱</Text>

        {status !== 'ready' || !museum ? (
          <Text style={styles.note}>请先在首页创建博物馆。</Text>
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.row}>
                {([
                  ['restaurant', '探店'],
                  ['street_food', '烟火小吃'],
                  ['home_recipe', '私房食谱'],
                ] as const).map(([code, label]) => (
                  <Pressable key={code} onPress={() => setKind(code)} style={[styles.pill, kind === code ? styles.pillActive : null]}>
                    <Text style={styles.pillText}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput value={title} onChangeText={setTitle} placeholder="菜品 / 餐厅 / 食谱名 *" placeholderTextColor={palette.color.muted} style={styles.input} />
              <TextInput value={city} onChangeText={setCity} placeholder="城市或地点（如：成都、自家厨房）" placeholderTextColor={palette.color.muted} style={styles.input} />
              <TextInput value={companion} onChangeText={setCompanion} placeholder="陪你吃饭的人（选填）" placeholderTextColor={palette.color.muted} style={styles.input} />
              <TextInput value={note} onChangeText={setNote} placeholder="味蕾手记（选填）" placeholderTextColor={palette.color.muted} multiline style={styles.input} />
              {kind === 'home_recipe' ? (
                <TextInput value={steps} onChangeText={setSteps} placeholder="烹饪步骤（每行一步，选填）" placeholderTextColor={palette.color.muted} multiline style={styles.input} />
              ) : null}
              <Pressable style={[styles.primary, (!title.trim() || busy) ? styles.disabled : null]} disabled={!title.trim() || busy} onPress={() => void saveDish()}>
                <Text style={styles.primaryText}>{busy ? '写入中…' : '+ 收入风味手帐'}</Text>
              </Pressable>
            </View>

            {notice ? <Text style={styles.ok}>{notice}</Text> : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}

            {loading ? (
              <ActivityIndicator style={styles.spinner} color={palette.color.action} />
            ) : items.length === 0 ? (
              <Text style={styles.note}>餐桌暖灯已点亮，静候你的第一道人生风味。</Text>
            ) : (
              items.map((item) => (
                <View key={item.id} style={styles.item}>
                  <Text style={styles.meta}>
                    {FOOD_RELATION_LABELS[item.metadata.relationState]}
                    {item.metadata.cityOrPlace ? ` · ${item.metadata.cityOrPlace}` : ''}
                    {item.metadata.companion ? ` · 同桌：${item.metadata.companion}` : ''}
                  </Text>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  {item.note ? <Text style={styles.body}>{item.note}</Text> : null}
                  {item.metadata.recipeSteps.slice(0, 3).map((s, idx) => (
                    <Text key={idx} style={styles.step}>{idx + 1}. {s}</Text>
                  ))}
                  <Pressable onPress={() => void toggleTrash(item.id, true)} disabled={busy}>
                    <Text style={styles.danger}>移入垃圾箱</Text>
                  </Pressable>
                </View>
              ))
            )}

            {trashed.length > 0 ? (
              <View style={styles.trashBox}>
                <Text style={styles.meta}>风味垃圾箱 ({trashed.length})</Text>
                {trashed.map((f) => (
                  <View key={f.id} style={styles.trashRow}>
                    <Text style={styles.body}>{f.title}</Text>
                    <Pressable onPress={() => void toggleTrash(f.id, false)} disabled={busy}>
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
  pill: { flex: 1, minHeight: 36, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: palette.color.border, borderRadius: 99 },
  pillActive: { borderColor: palette.color.action, backgroundColor: palette.color.cinema },
  pillText: { color: palette.color.text, fontSize: 12 },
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
  step: { color: palette.color.action, fontSize: 13, lineHeight: 20 },
  danger: { color: palette.color.danger, fontSize: 12, marginTop: 4 },
  link: { color: palette.color.action, fontSize: 13 },
  trashBox: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderColor: palette.color.border, gap: 8 },
  trashRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
