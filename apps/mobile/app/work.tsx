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
  listWorkEntries,
  saveWorkEntry,
  setWorkEntryTrashed,
  type WorkEntry,
} from '@lifemuseum/application';
import {
  WORK_INDUSTRIES,
  WORK_STAGES,
  WORK_STAGE_LABELS,
  type WorkStage,
} from '@lifemuseum/domain';
import { useMuseum } from '../src/museum/museum-provider';
import { hallPalette } from '../src/museum/hall-theme';
import { getMobileStore } from '../src/museum/store-singleton';
import { createMobileHallsPorts } from '../src/museum/halls-ports';

const palette = hallPalette;

export default function MobileWorkScreen() {
  const { museum, profile } = useMuseum();
  const [entries, setEntries] = useState<readonly WorkEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState('');
  const [organization, setOrganization] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [stage, setStage] = useState<WorkStage>('full_time');
  const [highlight, setHighlight] = useState('');
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createMobileHallsPorts(await getMobileStore());
    setEntries(await listWorkEntries(ports, museum.id));
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (!museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取职业档案失败');
      setLoading(false);
    });
  }, [museum, refresh]);

  async function handleSave() {
    if (!museum || !title.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await saveWorkEntry(ports, {
        museumId: museum.id,
        title: title.trim(),
        organization: organization.trim() || null,
        roleTitle: roleTitle.trim() || title.trim(),
        industry: WORK_INDUSTRIES[0],
        stage,
        periodStart: String(new Date().getFullYear()),
        current: stage !== 'completed',
        highlightAchievement: highlight.trim() || null,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setTitle('');
      setOrganization('');
      setRoleTitle('');
      setHighlight('');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存职业篇章失败');
    } finally {
      setSaving(false);
    }
  }

  async function handleTrash(id: string) {
    if (!museum || saving) return;
    setSaving(true);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await setWorkEntryTrashed(ports, { museumId: museum.id, entryId: id, trashed: true });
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
        <Text style={styles.kicker}>16 · 职业编年馆</Text>
        <Text style={styles.title}>做过的事与造物履迹</Text>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>镌刻新职业篇章</Text>
          <View style={styles.pills}>
            {WORK_STAGES.slice(0, 5).map((st) => (
              <Pressable
                key={st.code}
                style={[styles.pill, stage === st.code ? styles.pillActive : null]}
                onPress={() => setStage(st.code)}
              >
                <Text style={styles.pillText}>{st.label}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="篇章标题（例如：星海工作室 · 独立游戏开发）"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <TextInput
            value={organization}
            onChangeText={setOrganization}
            placeholder="组织 / 工作室（可选）"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <TextInput
            value={roleTitle}
            onChangeText={setRoleTitle}
            placeholder="职位或角色（可选）"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <TextInput
            value={highlight}
            onChangeText={setHighlight}
            placeholder="最具代表性的一项成果或成长…"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <Pressable
            disabled={saving || !title.trim()}
            onPress={() => { void handleSave(); }}
            style={[styles.primary, (saving || !title.trim()) ? styles.disabled : null]}
          >
            <Text style={styles.primaryText}>{saving ? '镌刻中…' : '+ 镌刻并入档工牌'}</Text>
          </Pressable>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>

        {loading ? (
          <ActivityIndicator color={palette.color.action} style={{ marginTop: 24 }} />
        ) : entries.length === 0 ? (
          <Text style={styles.empty}>工牌架目前为空，记录你的第一段职业或造物篇章吧。</Text>
        ) : (
          entries.map((item) => (
            <View key={item.id} style={styles.badgeCard}>
              <Text style={styles.itemKicker}>
                {WORK_STAGE_LABELS[item.metadata.stage]}
                {item.metadata.current ? ' · 在任篇章' : ''}
              </Text>
              <Text style={styles.itemTitle}>{item.title}</Text>
              <Text style={styles.itemSub}>
                {[item.metadata.organization, item.metadata.roleTitle, item.metadata.industry]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              {item.metadata.highlightAchievement ? (
                <Text style={styles.itemBody}>{item.metadata.highlightAchievement}</Text>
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
  badgeCard: { padding: 16, borderRadius: 8, borderWidth: 1, borderColor: palette.color.cinema, backgroundColor: palette.color.surface, gap: 6 },
  itemKicker: { color: palette.color.cinema, fontSize: 11 },
  itemTitle: { color: palette.color.text, fontSize: 18, fontWeight: '500' },
  itemSub: { color: palette.color.muted, fontSize: 12 },
  itemBody: { color: palette.color.text, fontSize: 14, lineHeight: 22, opacity: 0.85 },
  trashBtn: { alignSelf: 'flex-start', paddingVertical: 4 },
  trashText: { color: palette.color.muted, fontSize: 12 },
});
