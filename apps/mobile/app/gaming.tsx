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
  addGameMilestone,
  listGameEntries,
  saveGameEntry,
  setGameEntryTrashed,
  type GameEntry,
} from '@lifemuseum/application';
import { GAME_PLATFORMS, GAME_RELATION_LABELS, type GamePlatform } from '@lifemuseum/domain';
import { hallPalette } from '../src/museum/hall-theme';
import { useMuseum } from '../src/museum/museum-provider';
import { getMobileStore } from '../src/museum/store-singleton';
import { createMobileHallsPorts } from '../src/museum/halls-ports';

const palette = hallPalette;

export default function GamingScreen() {
  const { status, museum, profile } = useMuseum();
  const [games, setGames] = useState<readonly GameEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly GameEntry[]>([]);
  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState<GamePlatform>('pc');
  const [hours, setHours] = useState('');
  const [platinum, setPlatinum] = useState(false);
  const [review, setReview] = useState('');
  const [msGameId, setMsGameId] = useState<string | null>(null);
  const [msTitle, setMsTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createMobileHallsPorts(await getMobileStore());
    const [active, removed] = await Promise.all([
      listGameEntries(ports, museum.id),
      listGameEntries(ports, museum.id, { trashed: true }),
    ]);
    setGames(active);
    setTrashed(removed);
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (status !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取游戏收藏室失败');
      setLoading(false);
    });
  }, [status, museum, refresh]);

  async function saveGame() {
    if (!museum || busy || !title.trim()) return;
    const h = hours.trim() ? Number(hours) : null;
    setBusy(true);
    setError(null);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await saveGameEntry(ports, {
        museumId: museum.id,
        title,
        platform,
        relationState: platinum ? 'platinum' : 'completed',
        platinum,
        playtimeHours: h !== null && Number.isFinite(h) ? h : null,
        review: review.trim() || null,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setTitle('');
      setHours('');
      setPlatinum(false);
      setReview('');
      setNotice('已将卡带插入游戏收藏架');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  async function submitMilestone(entryId: string) {
    if (!museum || busy || !msTitle.trim()) return;
    setBusy(true);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await addGameMilestone(ports, { museumId: museum.id, entryId, title: msTitle });
      setMsTitle('');
      setMsGameId(null);
      setNotice('已点亮一枚成就里程碑');
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function toggleTrash(entryId: string, toTrash: boolean) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await setGameEntryTrashed(ports, { museumId: museum.id, entryId, trashed: toTrash });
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
        <Text style={styles.kicker}>05 · ARCADE VAULT</Text>
        <Text style={styles.title}>街机与卡带收藏室</Text>

        {status !== 'ready' || !museum ? (
          <Text style={styles.note}>请先在首页创建博物馆。</Text>
        ) : (
          <>
            <View style={styles.card}>
              <TextInput value={title} onChangeText={setTitle} placeholder="游戏名称 *（如：旷野之息、黑神话）" placeholderTextColor={palette.color.muted} style={styles.input} />
              <View style={styles.rowWrap}>
                {GAME_PLATFORMS.slice(0, 6).map((p) => (
                  <Pressable key={p.code} onPress={() => setPlatform(p.code)} style={[styles.pill, platform === p.code ? styles.pillActive : null]}>
                    <Text style={styles.pillText}>{p.short}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput value={hours} onChangeText={setHours} keyboardType="decimal-pad" placeholder="游玩时长（小时，选填）" placeholderTextColor={palette.color.muted} style={styles.input} />
              <Pressable onPress={() => setPlatinum((v) => !v)} style={[styles.pill, platinum ? styles.pillActive : null]}>
                <Text style={styles.pillText}>{platinum ? '✦ 已达成全成就白金' : '点击标记为全成就白金'}</Text>
              </Pressable>
              <TextInput value={review} onChangeText={setReview} placeholder="冒险手记（选填）" placeholderTextColor={palette.color.muted} multiline style={styles.input} />
              <Pressable style={[styles.primary, (!title.trim() || busy) ? styles.disabled : null]} disabled={!title.trim() || busy} onPress={() => void saveGame()}>
                <Text style={styles.primaryText}>{busy ? '入库中…' : '+ 收录游戏卡带'}</Text>
              </Pressable>
            </View>

            {notice ? <Text style={styles.ok}>{notice}</Text> : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}

            {loading ? (
              <ActivityIndicator style={styles.spinner} color={palette.color.action} />
            ) : games.length === 0 ? (
              <Text style={styles.note}>卡带槽已通电，静候你的第一盘珍藏游戏。</Text>
            ) : (
              games.map((g) => (
                <View key={g.id} style={styles.item}>
                  <Text style={styles.meta}>
                    {GAME_PLATFORMS.find((p) => p.code === g.metadata.platform)?.label} · {GAME_RELATION_LABELS[g.metadata.relationState]}
                    {g.metadata.playtimeHours !== null ? ` · ${g.metadata.playtimeHours}h` : ''}
                    {g.metadata.platinum ? ' · ✦ 白金' : ''}
                  </Text>
                  <Text style={styles.itemTitle}>《{g.title}》</Text>
                  {g.review ? <Text style={styles.body}>{g.review}</Text> : null}
                  {g.metadata.milestones.slice(0, 2).map((m) => (
                    <Text key={m.id} style={styles.milestone}>◆ {m.title}</Text>
                  ))}
                  {msGameId === g.id ? (
                    <View style={styles.msBox}>
                      <TextInput value={msTitle} onChangeText={setMsTitle} placeholder="输入成就里程碑…" placeholderTextColor={palette.color.muted} style={styles.input} />
                      <Pressable style={styles.primary} disabled={busy || !msTitle.trim()} onPress={() => void submitMilestone(g.id)}>
                        <Text style={styles.primaryText}>点亮里程碑</Text>
                      </Pressable>
                    </View>
                  ) : null}
                  <View style={styles.actions}>
                    <Pressable onPress={() => setMsGameId(msGameId === g.id ? null : g.id)}>
                      <Text style={styles.link}>{msGameId === g.id ? '取消' : '+ 成就里程碑'}</Text>
                    </Pressable>
                    <Pressable onPress={() => void toggleTrash(g.id, true)} disabled={busy}>
                      <Text style={styles.danger}>移入垃圾箱</Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}

            {trashed.length > 0 ? (
              <View style={styles.trashBox}>
                <Text style={styles.meta}>游戏室垃圾箱 ({trashed.length})</Text>
                {trashed.map((g) => (
                  <View key={g.id} style={styles.trashRow}>
                    <Text style={styles.body}>《{g.title}》</Text>
                    <Pressable onPress={() => void toggleTrash(g.id, false)} disabled={busy}>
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
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { paddingHorizontal: 12, minHeight: 34, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: palette.color.border, borderRadius: 99 },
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
  milestone: { color: palette.color.action, fontSize: 13 },
  msBox: { gap: 8, marginTop: 6 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  link: { color: palette.color.action, fontSize: 13 },
  danger: { color: palette.color.danger, fontSize: 12 },
  trashBox: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderColor: palette.color.border, gap: 8 },
  trashRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
