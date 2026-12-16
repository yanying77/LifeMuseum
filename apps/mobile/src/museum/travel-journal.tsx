import { useCallback, useEffect, useState } from 'react';
import { Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { hallPalette } from './hall-theme';
import { addTravelVisit, importTravelMedia, listTravelTimeline, recordTravel, setTravelTrashed, type TravelTimelineEntry } from '@lifemuseum/application';
import type { GeoUnit } from '@lifemuseum/domain';
import { getMobileStore } from './store-singleton';
import { createMobileTravelPorts } from './travel-ports';
import { mobileMediaFiles, resolveCommittedFile } from '../storage/mobile-media-files';

type Palette = typeof hallPalette;
interface Draft { key: number; geoUnitId: string; visitedOn: string; note: string }
const today = () => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const clampDate = (value: string, min: string, max: string) => (value < min ? min : value > max ? max : value);
const ports = async () => createMobileTravelPorts(await getMobileStore());

export function MobileTravelJournal({ museumId, units, timezoneId }: { museumId: string; units: readonly GeoUnit[]; timezoneId: string }) {
  const palette = hallPalette;
  const places = units.filter((unit) => unit.level !== 'world');
  const [title, setTitle] = useState('');
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  const [note, setNote] = useState('');
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [timeline, setTimeline] = useState<readonly TravelTimelineEntry[]>([]);
  const [trash, setTrash] = useState<readonly TravelTimelineEntry[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [showTrash, setShowTrash] = useState(false);
  const [addingTripId, setAddingTripId] = useState<string | null>(null);
  const [extraPlaceId, setExtraPlaceId] = useState('');
  const [extraDate, setExtraDate] = useState('');
  const [extraNote, setExtraNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    const current = await ports();
    setTimeline(await listTravelTimeline(current, museumId));
    setTrash(await listTravelTimeline(current, museumId, true));
  }, [museumId]);
  useEffect(() => { void refresh().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : '旅行读取失败')); }, [refresh]);
  const addDraft = () => {
    const place = places.find((unit) => unit.level === 'city') ?? places[0];
    if (place) setDrafts((previous) => [...previous, { key: (previous.at(-1)?.key ?? 0) + 1, geoUnitId: place.id, visitedOn: start, note: '' }]);
  };
  const update = (key: number, patch: Partial<Draft>) => setDrafts((previous) => previous.map((draft) => draft.key === key ? { ...draft, ...patch } : draft));
  const changeStart = (nextStart: string) => {
    const nextEnd = end < nextStart ? nextStart : end;
    setStart(nextStart);
    if (nextEnd !== end) setEnd(nextEnd);
    setDrafts((previous) => previous.map((draft) => ({ ...draft, visitedOn: clampDate(draft.visitedOn, nextStart, nextEnd) })));
  };
  const changeEnd = (nextEnd: string) => {
    setEnd(nextEnd);
    setDrafts((previous) => previous.map((draft) => ({ ...draft, visitedOn: clampDate(draft.visitedOn, start, nextEnd) })));
  };
  function openExtraStop(entry: TravelTimelineEntry) {
    if (addingTripId === entry.event.id) { setAddingTripId(null); return; }
    const place = places.find((unit) => unit.level === 'city') ?? places[0];
    setAddingTripId(entry.event.id);
    setExtraPlaceId(place?.id ?? '');
    setExtraDate(entry.event.startedOn);
    setExtraNote('');
  }
  async function saveExtraStop(eventId: string) {
    if (busy || !extraPlaceId) return;
    setBusy(true); setError(null); setMessage(null);
    try {
      await addTravelVisit(await ports(), { museumId, eventId, geoUnitId: extraPlaceId, visitedOn: extraDate, note: extraNote });
      setAddingTripId(null); setExtraNote(''); await refresh(); setMessage('已补充地点');
    } catch (cause) { setError(cause instanceof Error ? cause.message : '地点添加失败'); }
    finally { setBusy(false); }
  }
  async function save() {
    if (busy) return;
    setBusy(true); setError(null); setMessage(null);
    try {
      await recordTravel(await ports(), { museumId, title, startedOn: start, endedOn: end, timezoneId, note, visits: drafts });
      setTitle(''); setNote(''); setDrafts([]); setShowForm(false); await refresh(); setMessage('已保存');
    } catch (cause) { setError(cause instanceof Error ? cause.message : '保存失败'); }
    finally { setBusy(false); }
  }
  async function move(eventId: string, trashed: boolean) {
    setBusy(true); setError(null);
    try { await setTravelTrashed(await ports(), { museumId, eventId, trashed }); await refresh(); setMessage(trashed ? '已移入垃圾箱' : '已恢复'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : '操作失败'); }
    finally { setBusy(false); }
  }
  async function upload(eventId: string) {
    setBusy(true); setError(null); setMessage(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) throw new Error('需要允许访问照片才能添加旅行图片。');
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, base64: true });
      if (picked.canceled) return;
      const image = picked.assets[0];
      if (!image?.base64) throw new Error('图片读取失败');
      if (image.base64.length > 56 * 1024 * 1024) throw new Error('单张图片最大约 40 MB');
      await importTravelMedia(await ports(), { museumId, eventId,
        source: { base64: image.base64, mimeType: image.mimeType || 'image/jpeg' }, files: mobileMediaFiles });
      await refresh(); setMessage('已加入');
    } catch (cause) { setError(cause instanceof Error ? cause.message : '照片导入失败'); }
    finally { setBusy(false); }
  }
  const input = (label: string, value: string, onChange: (value: string) => void, multiline = false, maxLength = 20000) => <View><Text style={[styles.label, { color: palette.color.muted }]}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} editable={!busy} multiline={multiline} maxLength={maxLength} placeholder={label.includes('日期') ? 'YYYY-MM-DD' : label} placeholderTextColor={palette.color.muted} style={[styles.input, { color: palette.color.text, backgroundColor: palette.color.canvas, borderColor: palette.color.border }, multiline && styles.multiline]} /></View>;
  const button = (label: string, onPress: () => void, primary = false, disabled = busy) => <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[styles.button, { borderColor: palette.color.border, backgroundColor: primary ? palette.color.action : palette.color.surface }]}><Text style={{ color: primary ? palette.color['action-text'] : palette.color.action }}>{label}</Text></Pressable>;

  return <View style={styles.section}>
    <Text style={[styles.kicker, { color: palette.color.cinema }]}>旅行</Text>
    <Text accessibilityRole="header" style={[styles.heading, { color: palette.color.text }]}>旅行</Text>

    {button(showForm ? '收起表单' : '记录一次旅行', () => { setShowForm(!showForm); if (!drafts.length) addDraft(); }, true, busy || !places.length)}
    {showForm && <View style={[styles.card, { backgroundColor: palette.color.surface, borderColor: palette.color.border }]}>
      {input('旅行标题', title, setTitle, false, 200)}{input('开始日期', start, changeStart, false, 10)}{input('结束日期', end, changeEnd, false, 10)}{input('旅行记忆', note, setNote, true)}
      {drafts.map((draft, index) => <View key={draft.key} style={[styles.stop, { borderColor: palette.color.border }]}>
        <Text style={[styles.label, { color: palette.color.text }]}>到访地点 {index + 1} · {places.find((place) => place.id === draft.geoUnitId)?.name}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>{places.map((place) => <Pressable key={place.id} disabled={busy} accessibilityRole="button" accessibilityState={{ selected: draft.geoUnitId === place.id }} onPress={() => update(draft.key, { geoUnitId: place.id })} style={[styles.chip, { borderColor: draft.geoUnitId === place.id ? palette.color.action : palette.color.border }]}><Text style={{ color: draft.geoUnitId === place.id ? palette.color.action : palette.color.muted }}>{place.name}</Text></Pressable>)}</ScrollView>
        {input(`到访日期 ${index + 1}`, draft.visitedOn, (value) => update(draft.key, { visitedOn: value }), false, 10)}{input(`地点记忆 ${index + 1}`, draft.note, (value) => update(draft.key, { note: value }), true)}
        {button('移除此地点', () => setDrafts((previous) => previous.filter((item) => item.key !== draft.key)))}
      </View>)}
      {button('添加到访地点', addDraft, false, busy || drafts.length >= 100)}{button(busy ? '正在保存…' : '保存旅行', () => { void save(); }, true, busy || !drafts.length)}
    </View>}
    {message && <Text style={[styles.copy, { color: palette.color.action }]}>{message}</Text>}{error && <Text accessibilityRole="alert" style={[styles.copy, { color: palette.color.cinema }]}>{error}</Text>}
    {!timeline.length && <Text style={[styles.copy, { color: palette.color.muted }]}>还没有旅行记录</Text>}
    {timeline.map((entry) => <View key={entry.event.id} style={[styles.card, { backgroundColor: palette.color.surface, borderColor: palette.color.border }]}>
      <Text style={[styles.kicker, { color: palette.color.muted }]}>{entry.event.startedOn} — {entry.event.endedOn}</Text><Text accessibilityRole="header" style={[styles.title, { color: palette.color.text }]}>{entry.event.title}</Text>{entry.event.note && <Text style={[styles.copy, { color: palette.color.text }]}>{entry.event.note}</Text>}
      {entry.visits.map((visit) => <View key={visit.id} style={[styles.stop, { borderColor: palette.color.border }]}><Text style={[styles.label, { color: palette.color.text }]}>{visit.placeName} · {visit.visitedOn}</Text>{visit.note && <Text style={[styles.copy, { color: palette.color.muted }]}>{visit.note}</Text>}</View>)}
      <View style={styles.gallery}>{entry.media.map((media) => <MobileTravelPhoto key={media.assetId} assetId={media.assetId} palette={palette} />)}</View>
      {addingTripId === entry.event.id && <View style={[styles.stop, { borderColor: palette.color.border }]}>
        <Text style={[styles.label, { color: palette.color.text }]}>补充地点 · {places.find((place) => place.id === extraPlaceId)?.name}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>{places.map((place) => <Pressable key={place.id} disabled={busy} accessibilityRole="button" accessibilityState={{ selected: extraPlaceId === place.id }} onPress={() => setExtraPlaceId(place.id)} style={[styles.chip, { borderColor: extraPlaceId === place.id ? palette.color.action : palette.color.border }]}><Text style={{ color: extraPlaceId === place.id ? palette.color.action : palette.color.muted }}>{place.name}</Text></Pressable>)}</ScrollView>
        {input('到访日期', extraDate, setExtraDate, false, 10)}{input('地点记忆', extraNote, setExtraNote, true, 2000)}
        {button(busy ? '正在保存…' : '保存地点', () => { void saveExtraStop(entry.event.id); }, true, busy || !extraPlaceId)}
      </View>}
      {button('添加旅行照片', () => { void upload(entry.event.id); })}{button(addingTripId === entry.event.id ? '收起地点' : '补充地点', () => openExtraStop(entry), false, busy || !places.length || entry.visits.length >= 100)}{button('移入垃圾箱', () => Alert.alert('移入垃圾箱', '旅行和照片会一起隐藏，可以恢复。', [{ text: '取消', style: 'cancel' }, { text: '移入', onPress: () => { void move(entry.event.id, true); } }]))}
    </View>)}
    {button(`垃圾箱（${trash.length}）`, () => setShowTrash(!showTrash))}{showTrash && trash.map((entry) => <View key={entry.event.id} style={[styles.card, { backgroundColor: palette.color.surface, borderColor: palette.color.border }]}><Text style={[styles.copy, { color: palette.color.text }]}>{entry.event.title} · {entry.visits.length} 个地点 · {entry.media.length} 个媒体</Text>{button('恢复旅行', () => { void move(entry.event.id, false); })}</View>)}
  </View>;
}

function MobileTravelPhoto({ assetId, palette }: { assetId: string; palette: Palette }) {
  const [uri, setUri] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const handle = await getMobileStore();
      const row = await handle.store.first<{ local_relative_path: string; asset_kind: string }>('SELECT local_relative_path, asset_kind FROM media_asset WHERE id = ?', [assetId]);
      if (row && row.asset_kind === 'image') { const file = resolveCommittedFile(row.local_relative_path); if (file && !cancelled) setUri(file.uri); }
    })().catch(() => undefined);
    return () => { cancelled = true; };
  }, [assetId]);
  if (!uri) return <Text style={{ color: palette.color.muted }}>媒体暂不可用</Text>;
  return <><Pressable accessibilityRole="button" accessibilityLabel="放大旅行照片" onPress={() => setOpen(true)}><Image source={{ uri }} style={styles.photo} accessibilityLabel="旅行照片" /></Pressable><Modal visible={open} onRequestClose={() => setOpen(false)}><View style={[styles.viewer, { backgroundColor: palette.color.canvas }]}><Pressable accessibilityRole="button" onPress={() => setOpen(false)} style={styles.button}><Text style={{ color: palette.color.action }}>关闭照片</Text></Pressable><Image source={{ uri }} style={styles.fullPhoto} resizeMode="contain" /></View></Modal></>;
}

const styles = StyleSheet.create({
  section: { paddingVertical: 28 }, kicker: { fontSize: 11, letterSpacing: 1.6 }, heading: { fontSize: 28, fontWeight: '500', marginTop: 14 },
  copy: { fontSize: 14, lineHeight: 24, marginTop: 10 }, title: { fontSize: 24, marginTop: 14 }, label: { fontSize: 13, marginTop: 18, marginBottom: 8 },
  card: { padding: 20, borderWidth: 1, borderRadius: 2, marginTop: 20 }, input: { minHeight: 48, borderWidth: 1, borderRadius: 2, padding: 12, fontSize: 15 },
  multiline: { minHeight: 90, textAlignVertical: 'top' }, button: { minHeight: 46, paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1, borderRadius: 2, marginTop: 16, alignItems: 'center' },
  stop: { borderTopWidth: 1, marginTop: 18, paddingTop: 8 }, chips: { gap: 8 }, chip: { padding: 12, borderWidth: 1, borderRadius: 2 },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 }, photo: { width: 132, height: 99, borderRadius: 2 }, viewer: { flex: 1, paddingTop: 48, paddingHorizontal: 18 }, fullPhoto: { flex: 1, width: '100%' },
});
