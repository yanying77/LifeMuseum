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
  listProjectedExperiences,
  saveExperienceEntry,
  setExperienceEntryTrashed,
  type ProjectedExperienceItem,
} from '@lifemuseum/application';
import {
  EXPERIENCE_KINDS,
  EXPERIENCE_KIND_LABELS,
  type ExperienceKind,
} from '@lifemuseum/domain';
import { useMuseum } from '../src/museum/museum-provider';
import { hallPalette } from '../src/museum/hall-theme';
import { getMobileStore } from '../src/museum/store-singleton';
import { createMobileExperienceProjectionPorts, createMobileHallsPorts } from '../src/museum/halls-ports';

const palette = hallPalette;

export default function MobileExperienceScreen() {
  const { museum, profile } = useMuseum();
  const [items, setItems] = useState<readonly ProjectedExperienceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<ExperienceKind>('pivotal_node');
  const [dateLabel, setDateLabel] = useState(String(new Date().getFullYear()));
  const [takeaway, setTakeaway] = useState('');
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const handle = await getMobileStore();
    setItems(await listProjectedExperiences(createMobileExperienceProjectionPorts(handle), museum.id));
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (!museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取人生经历碑文失败');
      setLoading(false);
    });
  }, [museum, refresh]);

  async function handleSave() {
    if (!museum || !title.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await saveExperienceEntry(ports, {
        museumId: museum.id,
        title: title.trim(),
        experienceKind: kind,
        dateOrYearLabel: dateLabel.trim() || String(new Date().getFullYear()),
        takeaway: takeaway.trim() || null,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setTitle('');
      setTakeaway('');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存人生碑文失败');
    } finally {
      setSaving(false);
    }
  }

  async function handleTrash(id: string) {
    if (!museum || saving) return;
    setSaving(true);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await setExperienceEntryTrashed(ports, { museumId: museum.id, entryId: id, trashed: true });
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
        <Text style={styles.kicker}>21 · 人生经历与转折馆</Text>
        <Text style={styles.title}>改变过你的那些时刻</Text>
        <Link href="/timeline" style={styles.bridgeLink}>切换至全馆流光时间线 →</Link>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>镌刻人生节点碑文</Text>
          <View style={styles.pills}>
            {EXPERIENCE_KINDS.map((k) => (
              <Pressable
                key={k.code}
                style={[styles.pill, kind === k.code ? styles.pillActive : null]}
                onPress={() => setKind(k.code)}
              >
                <Text style={styles.pillText}>{k.label}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="标题（例如：第一次独自搬去新城市定居）"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <TextInput
            value={dateLabel}
            onChangeText={setDateLabel}
            placeholder="年份或日期（如：2025）"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <TextInput
            value={takeaway}
            onChangeText={setTakeaway}
            placeholder="多年之后回望，它留给你的最大感悟…"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <Pressable
            disabled={saving || !title.trim()}
            onPress={() => { void handleSave(); }}
            style={[styles.primary, (saving || !title.trim()) ? styles.disabled : null]}
          >
            <Text style={styles.primaryText}>{saving ? '镌刻中…' : '+ 刻入人生碑林'}</Text>
          </Pressable>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>

        {loading ? (
          <ActivityIndicator color={palette.color.action} style={{ marginTop: 24 }} />
        ) : items.length === 0 ? (
          <Text style={styles.empty}>碑林静候第一座坐标。我馆大事记、工作篇章、白金成就与圆梦时刻也会零重复投影于此。</Text>
        ) : (
          items.map((item) => (
            <View key={item.id} style={styles.plaque}>
              <Text style={styles.itemKicker}>
                {item.sourceBadge} · {EXPERIENCE_KIND_LABELS[item.experienceKind]} · {item.dateOrYearLabel}
              </Text>
              <Text style={styles.itemTitle}>{item.title}</Text>
              {item.subtitle ? <Text style={styles.itemSub}>{item.subtitle}</Text> : null}
              {item.takeaway ? <Text style={styles.itemBody}>{item.takeaway}</Text> : null}
              {item.nativeEntryId ? (
                <Pressable onPress={() => { void handleTrash(item.nativeEntryId!); }} style={styles.trashBtn}>
                  <Text style={styles.trashText}>移入回收站</Text>
                </Pressable>
              ) : (
                <Text style={styles.itemSub}>来自原专馆里程碑实时投影（零重复存储）</Text>
              )}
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
  bridgeLink: { color: palette.color.action, fontSize: 13 },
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
  plaque: { padding: 16, borderRadius: 8, borderWidth: 1, borderColor: palette.color.action, backgroundColor: palette.color.surface, gap: 6 },
  itemKicker: { color: palette.color.cinema, fontSize: 11 },
  itemTitle: { color: palette.color.text, fontSize: 18, fontWeight: '500' },
  itemSub: { color: palette.color.muted, fontSize: 12 },
  itemBody: { color: palette.color.text, fontSize: 14, lineHeight: 22, opacity: 0.85 },
  trashBtn: { alignSelf: 'flex-start', paddingVertical: 4 },
  trashText: { color: palette.color.muted, fontSize: 12 },
});
