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
  listMusicEntries,
  saveMusicEntry,
  setMusicEntryTrashed,
  type MusicEntry,
} from '@lifemuseum/application';
import { MUSIC_RELATION_LABELS, type MusicKind } from '@lifemuseum/domain';
import { hallPalette } from '../src/museum/hall-theme';
import { useMuseum } from '../src/museum/museum-provider';
import { getMobileStore } from '../src/museum/store-singleton';
import { createMobileHallsPorts } from '../src/museum/halls-ports';

const palette = hallPalette;

export default function MusicScreen() {
  const { status, museum, profile } = useMuseum();
  const [records, setRecords] = useState<readonly MusicEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly MusicEntry[]>([]);
  const [kind, setKind] = useState<MusicKind>('album');
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [playlist, setPlaylist] = useState('');
  const [venue, setVenue] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createMobileHallsPorts(await getMobileStore());
    const [active, removed] = await Promise.all([
      listMusicEntries(ports, museum.id),
      listMusicEntries(ports, museum.id, { trashed: true }),
    ]);
    setRecords(active);
    setTrashed(removed);
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (status !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取唱片室失败');
      setLoading(false);
    });
  }, [status, museum, refresh]);

  async function saveRecord() {
    if (!museum || busy || !title.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await saveMusicEntry(ports, {
        museumId: museum.id,
        title,
        artist: artist.trim() || '佚名音乐人',
        musicKind: kind,
        playlistName: playlist.trim() || null,
        liveVenue: kind === 'live' ? (venue.trim() || null) : null,
        note: note.trim() || null,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setTitle('');
      setArtist('');
      setVenue('');
      setNote('');
      setNotice('已压制收入午夜黑胶唱片室');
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
      await setMusicEntryTrashed(ports, { museumId: museum.id, entryId, trashed: toTrash });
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
        <Text style={styles.kicker}>04 · MIDNIGHT VINYL</Text>
        <Text style={styles.title}>午夜黑胶唱片室</Text>

        {status !== 'ready' || !museum ? (
          <Text style={styles.note}>请先在首页创建博物馆。</Text>
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.row}>
                {([
                  ['album', '专辑'],
                  ['song', '单曲'],
                  ['live', '现场票根'],
                ] as const).map(([code, label]) => (
                  <Pressable key={code} onPress={() => setKind(code)} style={[styles.pill, kind === code ? styles.pillActive : null]}>
                    <Text style={styles.pillText}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput value={title} onChangeText={setTitle} placeholder={kind === 'live' ? '演出名称 *' : '歌曲或专辑名 *'} placeholderTextColor={palette.color.muted} style={styles.input} />
              <TextInput value={artist} onChangeText={setArtist} placeholder="歌手 / 乐队（选填）" placeholderTextColor={palette.color.muted} style={styles.input} />
              <TextInput value={playlist} onChangeText={setPlaylist} placeholder="人生歌单（如：深夜书房伴读）" placeholderTextColor={palette.color.muted} style={styles.input} />
              {kind === 'live' ? (
                <TextInput value={venue} onChangeText={setVenue} placeholder="演出场馆与城市（选填）" placeholderTextColor={palette.color.muted} style={styles.input} />
              ) : null}
              <TextInput value={note} onChangeText={setNote} placeholder="这首歌陪你走过的记忆（选填）" placeholderTextColor={palette.color.muted} multiline style={styles.input} />
              <Pressable style={[styles.primary, (!title.trim() || busy) ? styles.disabled : null]} disabled={!title.trim() || busy} onPress={() => void saveRecord()}>
                <Text style={styles.primaryText}>{busy ? '入库中…' : '+ 放上黑胶架'}</Text>
              </Pressable>
            </View>

            {notice ? <Text style={styles.ok}>{notice}</Text> : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}

            {loading ? (
              <ActivityIndicator style={styles.spinner} color={palette.color.action} />
            ) : records.length === 0 ? (
              <Text style={styles.note}>唱盘静候你的第一张黑胶或现场票根。</Text>
            ) : (
              records.map((rec) => (
                <View key={rec.id} style={styles.item}>
                  <Text style={styles.meta}>
                    {rec.metadata.artist} · {MUSIC_RELATION_LABELS[rec.metadata.relationState]}
                    {rec.metadata.playlistName ? ` · 歌单「${rec.metadata.playlistName}」` : ''}
                    {rec.metadata.liveVenue ? ` · ${rec.metadata.liveVenue}` : ''}
                  </Text>
                  <Text style={styles.itemTitle}>《{rec.title}》</Text>
                  {rec.note ? <Text style={styles.body}>{rec.note}</Text> : null}
                  <Pressable onPress={() => void toggleTrash(rec.id, true)} disabled={busy}>
                    <Text style={styles.danger}>移入垃圾箱</Text>
                  </Pressable>
                </View>
              ))
            )}

            {trashed.length > 0 ? (
              <View style={styles.trashBox}>
                <Text style={styles.meta}>唱片室垃圾箱 ({trashed.length})</Text>
                {trashed.map((r) => (
                  <View key={r.id} style={styles.trashRow}>
                    <Text style={styles.body}>《{r.title}》</Text>
                    <Pressable onPress={() => void toggleTrash(r.id, false)} disabled={busy}>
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
  danger: { color: palette.color.danger, fontSize: 12, marginTop: 4 },
  link: { color: palette.color.action, fontSize: 13 },
  trashBox: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderColor: palette.color.border, gap: 8 },
  trashRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
