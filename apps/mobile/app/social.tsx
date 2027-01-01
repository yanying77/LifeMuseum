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
  listSocialEntries,
  saveSocialEntry,
  setSocialEntryTrashed,
  type SocialEntry,
} from '@lifemuseum/application';
import {
  SOCIAL_CIRCLES,
  SOCIAL_CIRCLE_LABELS,
  type SocialCircle,
} from '@lifemuseum/domain';
import { useMuseum } from '../src/museum/museum-provider';
import { hallPalette } from '../src/museum/hall-theme';
import { getMobileStore } from '../src/museum/store-singleton';
import { createMobileHallsPorts } from '../src/museum/halls-ports';

const palette = hallPalette;

export default function MobileSocialScreen() {
  const { museum, profile } = useMuseum();
  const [entries, setEntries] = useState<readonly SocialEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [circle, setCircle] = useState<SocialCircle>('close_friend');
  const [bond, setBond] = useState('');
  const [gratitude, setGratitude] = useState('');
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createMobileHallsPorts(await getMobileStore());
    setEntries(await listSocialEntries(ports, museum.id));
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (!museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取人物志失败');
      setLoading(false);
    });
  }, [museum, refresh]);

  async function handleSave() {
    if (!museum || !name.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await saveSocialEntry(ports, {
        museumId: museum.id,
        name: name.trim(),
        circle,
        relationLabel: SOCIAL_CIRCLE_LABELS[circle],
        cityOrBond: bond.trim() || null,
        gratitudeNote: gratitude.trim() || null,
        starredBond: true,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setName('');
      setBond('');
      setGratitude('');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存同行人物失败');
    } finally {
      setSaving(false);
    }
  }

  async function handleTrash(id: string) {
    if (!museum || saving) return;
    setSaving(true);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await setSocialEntryTrashed(ports, { museumId: museum.id, entryId: id, trashed: true });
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
        <Text style={styles.kicker}>19 · 同行者人物志 · 仅本机私密</Text>
        <Text style={styles.title}>重要的人与共同经历</Text>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>点亮同行星轨席卡</Text>
          <View style={styles.pills}>
            {SOCIAL_CIRCLES.map((c) => (
              <Pressable
                key={c.code}
                style={[styles.pill, circle === c.code ? styles.pillActive : null]}
                onPress={() => setCircle(c.code)}
              >
                <Text style={styles.pillText}>{c.label}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="称呼或姓名（例如：阿川 / 外婆 / 林老师）"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <TextInput
            value={bond}
            onChangeText={setBond}
            placeholder="共同纽带（例如：大学室友 / 徒步旅伴）"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <TextInput
            value={gratitude}
            onChangeText={setGratitude}
            placeholder="想留存的一句感谢或印记…"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <Pressable
            disabled={saving || !name.trim()}
            onPress={() => { void handleSave(); }}
            style={[styles.primary, (saving || !name.trim()) ? styles.disabled : null]}
          >
            <Text style={styles.primaryText}>{saving ? '保存中…' : '+ 请入私密人物星轨'}</Text>
          </Pressable>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>

        {loading ? (
          <ActivityIndicator color={palette.color.action} style={{ marginTop: 24 }} />
        ) : entries.length === 0 ? (
          <Text style={styles.empty}>这里没有陌生人社交信息流，只珍藏陪伴你走过人生的重要之人。</Text>
        ) : (
          entries.map((item) => (
            <View key={item.id} style={styles.item}>
              <Text style={styles.itemKicker}>
                {SOCIAL_CIRCLE_LABELS[item.metadata.circle]} · {item.metadata.relationLabel}
              </Text>
              <Text style={styles.itemTitle}>{item.name}</Text>
              {item.metadata.cityOrBond ? <Text style={styles.itemSub}>{item.metadata.cityOrBond}</Text> : null}
              {item.metadata.gratitudeNote ? (
                <Text style={styles.itemBody}>“{item.metadata.gratitudeNote}”</Text>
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
  item: { padding: 16, borderRadius: 8, borderWidth: 1, borderColor: palette.color.border, backgroundColor: palette.color.surface, gap: 6 },
  itemKicker: { color: palette.color.cinema, fontSize: 11 },
  itemTitle: { color: palette.color.text, fontSize: 18, fontWeight: '500' },
  itemSub: { color: palette.color.muted, fontSize: 12 },
  itemBody: { color: palette.color.text, fontSize: 14, lineHeight: 22, opacity: 0.85 },
  trashBtn: { alignSelf: 'flex-start', paddingVertical: 4 },
  trashText: { color: palette.color.muted, fontSize: 12 },
});
