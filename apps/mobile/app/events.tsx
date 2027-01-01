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
  listEventEntries,
  saveEventEntry,
  setEventEntryTrashed,
  type EventEntry,
} from '@lifemuseum/application';
import {
  EVENT_CATEGORIES,
  EVENT_CATEGORY_LABELS,
  type EventCategory,
} from '@lifemuseum/domain';
import { useMuseum } from '../src/museum/museum-provider';
import { hallPalette } from '../src/museum/hall-theme';
import { getMobileStore } from '../src/museum/store-singleton';
import { createMobileHallsPorts } from '../src/museum/halls-ports';

const palette = hallPalette;

export default function MobileEventsScreen() {
  const { museum, profile } = useMuseum();
  const [entries, setEntries] = useState<readonly EventEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<EventCategory>('music_live');
  const [city, setCity] = useState('');
  const [venue, setVenue] = useState('');
  const [moment, setMoment] = useState('');
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createMobileHallsPorts(await getMobileStore());
    setEntries(await listEventEntries(ports, museum.id));
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (!museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取票根失败');
      setLoading(false);
    });
  }, [museum, refresh]);

  async function handleSave() {
    if (!museum || !title.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await saveEventEntry(ports, {
        museumId: museum.id,
        title: title.trim(),
        category,
        city: city.trim() || null,
        venue: venue.trim() || null,
        highlightMoment: moment.trim() || null,
        dateLabel: new Date().toISOString().slice(0, 10),
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setTitle('');
      setCity('');
      setVenue('');
      setMoment('');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '签发票根失败');
    } finally {
      setSaving(false);
    }
  }

  async function handleTrash(id: string) {
    if (!museum || saving) return;
    setSaving(true);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await setEventEntryTrashed(ports, { museumId: museum.id, entryId: id, trashed: true });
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
        <Text style={styles.kicker}>17 · 现场票根馆</Text>
        <Text style={styles.title}>去过的现场与聚会</Text>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>签发新现场票根</Text>
          <View style={styles.pills}>
            {EVENT_CATEGORIES.slice(0, 5).map((cat) => (
              <Pressable
                key={cat.code}
                style={[styles.pill, category === cat.code ? styles.pillActive : null]}
                onPress={() => setCategory(cat.code)}
              >
                <Text style={styles.pillText}>{cat.label}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="活动名称（例如：美术展 / 演唱会 / 马拉松）"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <TextInput
            value={city}
            onChangeText={setCity}
            placeholder="城市（可选）"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <TextInput
            value={venue}
            onChangeText={setVenue}
            placeholder="场馆或现场地点（可选）"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <TextInput
            value={moment}
            onChangeText={setMoment}
            placeholder="最难忘的一个瞬间…"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <Pressable
            disabled={saving || !title.trim()}
            onPress={() => { void handleSave(); }}
            style={[styles.primary, (saving || !title.trim()) ? styles.disabled : null]}
          >
            <Text style={styles.primaryText}>{saving ? '签发中…' : '+ 签发并收入票根册'}</Text>
          </Pressable>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>

        {loading ? (
          <ActivityIndicator color={palette.color.action} style={{ marginTop: 24 }} />
        ) : entries.length === 0 ? (
          <Text style={styles.empty}>票根册目前为空，签下你的第一张入场券吧。</Text>
        ) : (
          entries.map((item) => (
            <View key={item.id} style={styles.ticket}>
              <Text style={styles.itemKicker}>
                {EVENT_CATEGORY_LABELS[item.metadata.category]} · {item.metadata.ticketSerial ?? 'ADMIT ONE'}
              </Text>
              <Text style={styles.itemTitle}>{item.title}</Text>
              <Text style={styles.itemSub}>
                {[item.metadata.dateLabel, item.metadata.city, item.metadata.venue].filter(Boolean).join(' · ')}
              </Text>
              {item.metadata.highlightMoment ? (
                <Text style={styles.itemBody}>“{item.metadata.highlightMoment}”</Text>
              ) : null}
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
  ticket: { padding: 16, borderRadius: 8, borderWidth: 1, borderStyle: 'dashed', borderColor: palette.color.cinema, backgroundColor: palette.color.surface, gap: 6 },
  itemKicker: { color: palette.color.cinema, fontSize: 11 },
  itemTitle: { color: palette.color.text, fontSize: 18, fontWeight: '500' },
  itemSub: { color: palette.color.muted, fontSize: 12 },
  itemBody: { color: palette.color.text, fontSize: 14, lineHeight: 22, opacity: 0.85 },
  trashBtn: { alignSelf: 'flex-start', paddingVertical: 4 },
  trashText: { color: palette.color.muted, fontSize: 12 },
});
