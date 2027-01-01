import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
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
  createUserActivity,
  listLifeLightBoard,
  listTrashedActivityRecords,
  recordActivity,
  seedLifeLightCatalog,
  setActivityRecordTrashed,
  setActivityRelation,
  type LifeLightBoardItem,
  type TrashedActivityRecordEntry,
} from '@lifemuseum/application';
import {
  LIFELIGHT_CATEGORIES,
  type ActivityRelationState,
  type LifeLightHallCode,
} from '@lifemuseum/domain';
import { useMuseum } from '../src/museum/museum-provider';
import { getMobileStore } from '../src/museum/store-singleton';
import { createMobileLifeLightPorts } from '../src/museum/lifelight-ports';
import { hallPalette } from '../src/museum/hall-theme';

const palette = hallPalette;

const HALL_TABS: readonly { id: 'all' | LifeLightHallCode; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'sports', label: '运动' },
  { id: 'talent', label: '才艺' },
  { id: 'learning', label: '学习' },
];

const HALL_TITLES: Record<LifeLightHallCode, string> = {
  sports: '运动',
  talent: '才艺',
  learning: '学习',
};

const STATES: readonly { value: ActivityRelationState; label: string }[] = [
  { value: 'interested', label: '感兴趣' },
  { value: 'active', label: '进行中' },
  { value: 'paused', label: '暂停' },
  { value: 'past', label: '过往' },
];

const STATE_LABELS: Record<ActivityRelationState, string> = {
  interested: '感兴趣',
  active: '进行中',
  paused: '暂停',
  past: '过往',
};

export default function LifeLightScreen() {
  const { status, museum, profile } = useMuseum();
  const [board, setBoard] = useState<readonly LifeLightBoardItem[]>([]);
  const [trashed, setTrashed] = useState<readonly TrashedActivityRecordEntry[]>([]);
  const [hallTab, setHallTab] = useState<'all' | LifeLightHallCode>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [title, setTitle] = useState('');
  const [customName, setCustomName] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createMobileLifeLightPorts(await getMobileStore());
    await seedLifeLightCatalog(ports);
    const [items, removed] = await Promise.all([
      listLifeLightBoard(ports, museum.id),
      listTrashedActivityRecords(ports, museum.id),
    ]);
    setBoard(items);
    setTrashed(removed);
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (status !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取失败');
      setLoading(false);
    });
  }, [status, museum, refresh]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return board.filter((item) => {
      if (hallTab !== 'all' && item.activity.hallCode !== hallTab) return false;
      if (!needle) return true;
      return item.activity.name.toLocaleLowerCase().includes(needle);
    });
  }, [board, hallTab, query]);

  const selected = useMemo(
    () => board.find((item) => item.activity.id === selectedId) ?? null,
    [board, selectedId],
  );

  async function updateRelation(activityId: string, state: ActivityRelationState) {
    if (!museum) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = createMobileLifeLightPorts(await getMobileStore());
      await setActivityRelation(ports, { museumId: museum.id, activityId, state });
      setMessage(`已更新为「${STATE_LABELS[state]}」`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '更新状态失败');
    } finally {
      setBusy(false);
    }
  }

  async function submitParticipation() {
    if (!museum || !selected) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = createMobileLifeLightPorts(await getMobileStore());
      await recordActivity(ports, {
        museumId: museum.id,
        activityId: selected.activity.id,
        occurredAt: Date.now(),
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
        note: note.trim() || null,
        metrics: { kind: 'practice', title: title.trim() || null },
      });
      setTitle('');
      setNote('');
      setMessage(`已记录「${selected.activity.name}」的参与`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  async function submitCustom() {
    if (!museum || !profile || !customName.trim()) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const targetHall: LifeLightHallCode = hallTab === 'all' ? 'sports' : hallTab;
      const categoryCode = LIFELIGHT_CATEGORIES.find((c) => c.hallCode === targetHall)?.code ?? 'sports.running';
      const ports = createMobileLifeLightPorts(await getMobileStore());
      const created = await createUserActivity(ports, {
        museumId: museum.id,
        ownerProfileId: profile.id,
        hallCode: targetHall,
        categoryCode,
        name: customName.trim(),
        initialState: 'active',
      });
      setCustomName('');
      setSelectedId(created.activity.id);
      setMessage(`已添加「${created.activity.name}」`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '添加失败');
    } finally {
      setBusy(false);
    }
  }

  async function toggleTrash(recordId: string, toTrash: boolean) {
    if (!museum) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = createMobileLifeLightPorts(await getMobileStore());
      await setActivityRecordTrashed(ports, { museumId: museum.id, recordId, trashed: toTrash });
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
        <View style={styles.topRow}>
          <Link href="/" style={styles.back}>← 返回</Link>
          <Text style={styles.kicker}>07 · 08 · 15</Text>
        </View>
        <Text style={styles.title}>生命之光</Text>
        <Text style={styles.lead}>运动、才艺与学习。每一次真实参与，都会留下一束光。</Text>

        {message ? <Text style={styles.ok}>{message}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.tabRow}>
          {HALL_TABS.map((tab) => (
            <Pressable
              key={tab.id}
              onPress={() => setHallTab(tab.id)}
              style={[styles.tab, hallTab === tab.id ? styles.tabActive : null]}
            >
              <Text style={[styles.tabText, hallTab === tab.id ? styles.tabTextActive : null]}>
                {tab.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="搜索活动项目"
          placeholderTextColor={palette.color.muted}
          style={styles.input}
        />

        <View style={styles.customRow}>
          <TextInput
            value={customName}
            onChangeText={setCustomName}
            placeholder="自定义活动名称"
            placeholderTextColor={palette.color.muted}
            style={[styles.input, styles.customInput]}
          />
          <Pressable
            disabled={busy || !customName.trim()}
            onPress={() => { void submitCustom(); }}
            style={[styles.secondaryBtn, (busy || !customName.trim()) ? styles.disabled : null]}
          >
            <Text style={styles.secondaryBtnText}>添加</Text>
          </Pressable>
        </View>

        {selected ? (
          <View style={styles.detailBox}>
            <View style={styles.topRow}>
              <Text style={styles.detailTitle}>{selected.activity.name}</Text>
              <Pressable onPress={() => setSelectedId(null)}>
                <Text style={styles.back}>关闭</Text>
              </Pressable>
            </View>
            <Text style={styles.meta}>
              {HALL_TITLES[selected.activity.hallCode]} · 已记录 {selected.light.recordCount} 次
            </Text>

            <View style={styles.barBlock}>
              <Text style={styles.barLabel}>历史沉淀</Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFillPresence, { width: `${Math.round(selected.light.historicalPresence * 100)}%` }]} />
              </View>
              <Text style={styles.barLabel}>当下活力</Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFillVitality, { width: `${Math.round(selected.light.currentVitality * 100)}%` }]} />
              </View>
            </View>

            <View style={styles.chipRow}>
              {STATES.map((item) => {
                const active = selected.relation?.relationState === item.value;
                return (
                  <Pressable
                    key={item.value}
                    disabled={busy}
                    onPress={() => { void updateRelation(selected.activity.id, item.value); }}
                    style={[styles.chip, active ? styles.chipActive : null]}
                  >
                    <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>{item.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="小标题（可选）"
              placeholderTextColor={palette.color.muted}
              style={styles.input}
            />
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="写下这一次的真实经历或感受"
              placeholderTextColor={palette.color.muted}
              multiline
              style={[styles.input, styles.textarea]}
            />
            <Pressable
              disabled={busy}
              onPress={() => { void submitParticipation(); }}
              style={[styles.primary, busy ? styles.disabled : null]}
            >
              <Text style={styles.primaryText}>{busy ? '保存中' : '记录一次参与'}</Text>
            </Pressable>

            {selected.records.map((entry) => (
              <View key={entry.record.id} style={styles.recordRow}>
                <Text style={styles.recordDate}>
                  {new Date(entry.record.occurredAt).toISOString().slice(0, 10)}
                  {entry.record.metrics.title ? ` · ${entry.record.metrics.title}` : ''}
                </Text>
                {entry.record.note ? <Text style={styles.recordNote}>{entry.record.note}</Text> : null}
                <Pressable disabled={busy} onPress={() => { void toggleTrash(entry.record.id, true); }}>
                  <Text style={styles.dangerLink}>移入垃圾箱</Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator style={styles.spinner} color={palette.color.action} />
        ) : (
          <View style={styles.list}>
            {filtered.map((item) => (
              <Pressable
                key={item.activity.id}
                onPress={() => setSelectedId(item.activity.id)}
                style={[styles.card, selectedId === item.activity.id ? styles.cardActive : null]}
              >
                <View style={styles.topRow}>
                  <Text style={styles.cardTitle}>{item.activity.name}</Text>
                  <Text style={styles.meta}>
                    {HALL_TITLES[item.activity.hallCode]}
                    {item.light.recordCount > 0 ? ` · ${item.light.recordCount} 次` : ''}
                  </Text>
                </View>
                <Text style={styles.meta}>
                  {item.relation ? STATE_LABELS[item.relation.relationState] : '未点亮'}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        {trashed.length > 0 ? (
          <View style={styles.trashSection}>
            <Text style={styles.kicker}>参与记录垃圾箱（{trashed.length}）</Text>
            {trashed.map((item) => (
              <View key={item.record.id} style={styles.trashRow}>
                <Text style={styles.meta}>
                  {item.activity.name} · {new Date(item.record.occurredAt).toISOString().slice(0, 10)}
                </Text>
                <Pressable disabled={busy} onPress={() => { void toggleTrash(item.record.id, false); }}>
                  <Text style={styles.restoreLink}>恢复</Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.color.canvas },
  container: { paddingHorizontal: 20, paddingTop: 56, paddingBottom: 48 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { color: palette.color.muted, fontSize: 13 },
  kicker: { color: palette.color.cinema, fontSize: 11, letterSpacing: 2 },
  title: { color: palette.color.text, fontSize: 28, fontWeight: '500', marginTop: 12 },
  lead: { color: palette.color.muted, fontSize: 13, lineHeight: 22, marginTop: 8 },
  ok: { color: palette.color.ok, fontSize: 13, marginTop: 12 },
  error: { color: palette.color.danger, fontSize: 13, marginTop: 12 },
  tabRow: { flexDirection: 'row', gap: 8, marginTop: 20 },
  tab: { paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: palette.color.border, borderRadius: 2 },
  tabActive: { borderColor: palette.color.action, backgroundColor: 'rgba(189, 151, 93, 0.16)' },
  tabText: { color: palette.color.muted, fontSize: 13 },
  tabTextActive: { color: palette.color.text },
  input: {
    minHeight: 44,
    marginTop: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: palette.color.border,
    borderRadius: 2,
    color: palette.color.text,
    fontSize: 14,
  },
  textarea: { minHeight: 84, paddingTop: 10, textAlignVertical: 'top' },
  customRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  customInput: { flex: 1 },
  secondaryBtn: {
    minHeight: 44,
    marginTop: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: palette.color.border,
    borderRadius: 2,
    justifyContent: 'center',
  },
  secondaryBtnText: { color: palette.color.text, fontSize: 13 },
  detailBox: {
    marginTop: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: palette.color.border,
    backgroundColor: palette.color.surface,
    borderRadius: 3,
  },
  detailTitle: { color: palette.color.text, fontSize: 20, fontWeight: '500' },
  meta: { color: palette.color.muted, fontSize: 12, marginTop: 4 },
  barBlock: { marginTop: 12, gap: 6 },
  barLabel: { color: palette.color.muted, fontSize: 11 },
  barTrack: { height: 4, backgroundColor: 'rgba(242,239,229,0.1)', borderRadius: 1, overflow: 'hidden' },
  barFillPresence: { height: '100%', backgroundColor: palette.color.cinema },
  barFillVitality: { height: '100%', backgroundColor: palette.color.tealBright },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: palette.color.border, borderRadius: 2 },
  chipActive: { borderColor: palette.color.action, backgroundColor: 'rgba(189, 151, 93, 0.2)' },
  chipText: { color: palette.color.muted, fontSize: 12 },
  chipTextActive: { color: palette.color.text },
  primary: {
    minHeight: 46,
    marginTop: 14,
    borderRadius: 2,
    backgroundColor: palette.color.action,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: palette.color['action-text'], fontSize: 14, fontWeight: '600' },
  disabled: { opacity: 0.45 },
  recordRow: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: palette.color.border },
  recordDate: { color: palette.color.text, fontSize: 13 },
  recordNote: { color: palette.color.muted, fontSize: 13, lineHeight: 20, marginTop: 4 },
  dangerLink: { color: palette.color.danger, fontSize: 12, marginTop: 8 },
  list: { marginTop: 18, gap: 8 },
  card: { padding: 14, borderWidth: 1, borderColor: palette.color.border, borderRadius: 2 },
  cardActive: { borderColor: palette.color.action, backgroundColor: 'rgba(189, 151, 93, 0.1)' },
  cardTitle: { color: palette.color.text, fontSize: 16, fontWeight: '500' },
  spinner: { marginTop: 24 },
  trashSection: { marginTop: 28, paddingTop: 16, borderTopWidth: 1, borderTopColor: palette.color.border },
  trashRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  restoreLink: { color: palette.color.action, fontSize: 13 },
});
