import { Link } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';
import {
  createUserCinemaWork,
  importViewingMedia,
  listCinemaTimeline,
  persistCatalogResult,
  recordViewing,
  restoreViewing,
  setWorkRelation,
  trashViewing,
  type TimelineEntry,
} from '@lifemuseum/application';
import { FixtureCatalogProvider } from '@lifemuseum/catalog-fixture';
import type { CatalogResult, MediaBindingRepository } from '@lifemuseum/contracts';
import {
  WORK_RELATION_STATES,
  WORK_TYPES,
  type CatalogWork,
  type ProgressKind,
  type UserWorkRelation,
  type ViewingEvent,
  type WorkRelationState,
  type WorkType,
} from '@lifemuseum/domain';
import { nativeTokens } from '@lifemuseum/design-tokens/native';
import { useMuseum } from '../src/museum/museum-provider';
import { createMobileCinemaPorts } from '../src/museum/cinema-ports';
import { getMobileStore } from '../src/museum/store-singleton';
import { mobileMediaFiles, resolveCommittedFile, type MobileImageSource } from '../src/storage/mobile-media-files';

const RELATION_LABELS: Record<WorkRelationState, string> = {
  watched: '已看',
  watching: '在看',
  want_to_watch: '想看',
  paused: '搁置',
  dropped: '弃看',
};

const TYPE_LABELS: Record<WorkType, string> = {
  movie: '电影',
  series: '电视剧',
  anime: '动漫',
  variety: '综艺',
  documentary: '纪录片',
  short_drama: '短剧',
};

const PROGRESS_LABELS: Record<ProgressKind, string> = {
  complete: '完整观看',
  partial: '部分观看',
  episode: '单集',
  rewatch: '重看',
};

const PROGRESS_KINDS: readonly ProgressKind[] = ['complete', 'partial', 'episode', 'rewatch'];
type MediaBindingRow = Awaited<ReturnType<MediaBindingRepository['listForEntity']>>[number];
type MobilePorts = ReturnType<typeof createMobileCinemaPorts>;
type SearchState = 'idle' | 'loading' | 'error';
type PermissionState = 'idle' | 'granted' | 'denied';

function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai';
  } catch {
    return 'Asia/Shanghai';
  }
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function localDateTimeInput(timestamp: number): string {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function parseLocalDateTime(value: string): number | null {
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const timestamp = new Date(year, month - 1, day, hour, minute).getTime();
  if (!Number.isFinite(timestamp)) return null;
  const check = new Date(timestamp);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day ||
    check.getHours() !== hour ||
    check.getMinutes() !== minute
  ) {
    return null;
  }
  return timestamp;
}

function displayTime(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return localDateTimeInput(timestamp);
  }
}

export default function CinemaScreen() {
  const palette = nativeTokens[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const { status: museumStatus, museum, profile } = useMuseum();
  const provider = useMemo(() => new FixtureCatalogProvider(), []);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<readonly CatalogResult[]>([]);
  const [localResults, setLocalResults] = useState<readonly CatalogWork[]>([]);
  const [searchState, setSearchState] = useState<SearchState>('idle');
  const [searchError, setSearchError] = useState<string | null>(null);

  const [myWorks, setMyWorks] = useState<readonly CatalogWork[]>([]);
  const [activeWork, setActiveWork] = useState<CatalogWork | null>(null);
  const [relation, setRelation] = useState<UserWorkRelation | null>(null);
  const [events, setEvents] = useState<readonly ViewingEvent[]>([]);
  const [eventBindings, setEventBindings] = useState<Record<string, readonly MediaBindingRow[]>>({});
  const [timeline, setTimeline] = useState<readonly TimelineEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly ViewingEvent[]>([]);

  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<WorkType>('movie');
  const [watchedAt, setWatchedAt] = useState(() => localDateTimeInput(Date.now()));
  const [progressKind, setProgressKind] = useState<ProgressKind>('complete');
  const [review, setReview] = useState('');
  const [venue, setVenue] = useState('');
  const [spoiler, setSpoiler] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [permissionState, setPermissionState] = useState<PermissionState>('idle');
  const [viewerUri, setViewerUri] = useState<string | null>(null);

  const searchToken = useRef(0);
  const activeWorkRef = useRef<CatalogWork | null>(null);

  const ports = useCallback(async (): Promise<MobilePorts> => createMobileCinemaPorts(await getMobileStore()), []);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const current = await ports();
    const [works, entries, trash, allEvents] = await Promise.all([
      current.catalogWorks.listMine(museum.id),
      listCinemaTimeline(current, museum.id),
      current.viewingEvents.listTrashed(museum.id),
      current.viewingEvents.listByMuseum(museum.id),
    ]);
    const bindings = await Promise.all(
      allEvents.map(async (event) =>
        [event.id, await current.mediaBindings.listForEntity('viewing_event', event.id)] as const,
      ),
    );
    setMyWorks(works);
    setTimeline(entries);
    setTrashed(trash);
    setEventBindings(Object.fromEntries(bindings) as Record<string, readonly MediaBindingRow[]>);
    const active = activeWorkRef.current;
    if (active) {
      const activeRelation = await current.relations.findByWork(museum.id, active.id);
      setRelation(activeRelation);
      setEvents(activeRelation ? allEvents.filter((event) => event.relationId === activeRelation.id) : []);
    }
  }, [museum, ports]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : '读取记录失败'));
  }, [museumStatus, museum, refresh]);

  useEffect(() => {
    const needle = query.trim();
    const token = ++searchToken.current;
    if (!needle) {
      setResults([]);
      setLocalResults([]);
      setSearchState('idle');
      setSearchError(null);
      return;
    }
    setSearchState('loading');
    setSearchError(null);
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const [page, local] = await Promise.all([
            provider.search({ query: needle, limit: 12 }),
            (await ports()).catalogWorks.searchLocal(needle, 12),
          ]);
          if (token !== searchToken.current) return;
          setResults(page.items);
          setLocalResults(local);
          setSearchState('idle');
        } catch (cause) {
          if (token !== searchToken.current) return;
          setSearchState('error');
          setSearchError(cause instanceof Error ? cause.message : '搜索失败');
        }
      })();
    }, 300);
    return () => clearTimeout(timer);
  }, [query, provider, ports]);

  const openWork = useCallback(async (work: CatalogWork) => {
    if (!museum) return;
    setBusy(true);
    setError(null);
    try {
      const current = await ports();
      if (work.sourceType === 'fixture') {
        await persistCatalogResult(current, {
          id: work.id,
          title: work.title,
          releaseYear: work.releaseYear,
          workType: work.workType,
          source: 'fixture',
          providerNamespace: work.providerNamespace,
          providerExternalId: work.providerExternalId,
        });
      }
      const stored = await current.catalogWorks.findById(work.id);
      if (!stored) throw new Error('作品未能写入本地目录');
      const activeRelation = await current.relations.findByWork(museum.id, stored.id);
      const allEvents = await current.viewingEvents.listByMuseum(museum.id);
      activeWorkRef.current = stored;
      setActiveWork(stored);
      setRelation(activeRelation);
      setEvents(activeRelation ? allEvents.filter((event) => event.relationId === activeRelation.id) : []);
      setMessage(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '作品打开失败');
    } finally {
      setBusy(false);
    }
  }, [museum, ports]);

  const openResult = useCallback(async (result: CatalogResult) => {
    await openWork({
      id: result.id,
      workType: result.workType,
      title: result.title,
      originalTitle: null,
      releaseYear: result.releaseYear,
      providerNamespace: result.providerNamespace,
      providerExternalId: result.providerExternalId,
      sourceType: result.source,
      ownerProfileId: null,
    });
  }, [openWork]);

  const handleCreateWork = useCallback(async () => {
    if (!museum || !profile) return;
    if (!newTitle.trim()) {
      setError('请先填写作品名称');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const work = await createUserCinemaWork(await ports(), {
        title: newTitle,
        workType: newType,
        ownerProfileId: profile.id,
      });
      setNewTitle('');
      setQuery('');
      await openWork(work);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '作品创建失败');
    } finally {
      setBusy(false);
    }
  }, [museum, profile, newTitle, newType, ports, openWork, refresh]);

  const handleRelation = useCallback(async (state: WorkRelationState) => {
    if (!museum || !activeWork) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await setWorkRelation(await ports(), {
        museumId: museum.id,
        catalogWorkId: activeWork.id,
        state,
      });
      setRelation(updated);
      setMessage(`已标记为“${RELATION_LABELS[state]}”。`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '关系保存失败');
    } finally {
      setBusy(false);
    }
  }, [museum, activeWork, ports, refresh]);

  const handleRecord = useCallback(async () => {
    if (!museum || !relation || !activeWork) return;
    const timestamp = parseLocalDateTime(watchedAt);
    if (timestamp === null) {
      setError('请按 YYYY-MM-DD HH:mm 格式填写观看时间');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await recordViewing(await ports(), {
        relationId: relation.id,
        museumId: museum.id,
        workTitle: activeWork.title,
        watchedAt: timestamp,
        timezoneId: detectTimezone(),
        progressKind,
        reviewText: review,
        venue,
        spoilerLevel: spoiler ? 'contains_spoilers' : 'none',
      });
      setReview('');
      setVenue('');
      setMessage('这条观看记录已经放进时间线。');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '观看记录保存失败');
    } finally {
      setBusy(false);
    }
  }, [museum, relation, activeWork, watchedAt, progressKind, review, venue, spoiler, ports, refresh]);

  const handleMedia = useCallback(async (eventId: string) => {
    if (!museum || busy) return;
    setBusy(true);
    setError(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setPermissionState('denied');
        setError('需要允许访问照片，才能把截图加入这条观看记录。');
        return;
      }
      setPermissionState('granted');
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        base64: true,
      });
      if (picked.canceled) return;
      const asset = picked.assets[0];
      if (!asset?.base64) throw new Error('图片读取失败，请重新选择');
      const source: MobileImageSource = {
        base64: asset.base64,
        mimeType: asset.mimeType || 'image/jpeg',
      };
      const result = await importViewingMedia(await ports(), {
        museumId: museum.id,
        eventId,
        source,
        files: mobileMediaFiles,
        role: 'attachment',
      });
      setMessage(result.reused ? '这张图片已经在馆里，已绑定到这条记录。' : '图片已加入这条记录。');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '图片导入失败');
    } finally {
      setBusy(false);
    }
  }, [museum, busy, ports, refresh]);

  const handleTrash = useCallback(async (eventId: string) => {
    setBusy(true);
    setError(null);
    try {
      await trashViewing(await ports(), eventId);
      setMessage('记录已移入垃圾箱，可以从下方恢复。');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '删除失败');
    } finally {
      setBusy(false);
    }
  }, [ports, refresh]);

  const handleRestore = useCallback(async (eventId: string) => {
    setBusy(true);
    setError(null);
    try {
      await restoreViewing(await ports(), eventId);
      setMessage('记录已恢复。');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '恢复失败');
    } finally {
      setBusy(false);
    }
  }, [ports, refresh]);

  const openViewer = useCallback(async (assetId: string) => {
    try {
      const handle = await getMobileStore();
      const row = await handle.store.first<{ local_relative_path: string }>(
        'SELECT local_relative_path FROM media_asset WHERE id = ?',
        [assetId],
      );
      if (!row) throw new Error('找不到这张图片');
      const file = resolveCommittedFile(row.local_relative_path);
      if (!file) throw new Error('图片文件缺失，请重新导入');
      setViewerUri(file.uri);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '图片打开失败');
    }
  }, []);

  if (museumStatus === 'loading') {
    return (
      <View style={[styles.screen, styles.centered, { backgroundColor: palette.color.canvas }]}>
        <StatusBar style="auto" />
        <ActivityIndicator color={palette.color.action} />
        <Text style={[styles.body, { color: palette.color.muted }]}>正在打开你的本地博物馆…</Text>
      </View>
    );
  }

  if (museumStatus !== 'ready' || !museum) {
    return (
      <View style={[styles.screen, styles.centered, { backgroundColor: palette.color.canvas }]}>
        <StatusBar style="auto" />
        <Text style={[styles.body, { color: palette.color.muted }]}>请先回到首页创建本地博物馆。</Text>
        <Link href="/" style={[styles.link, { color: palette.color.action }]}>← 回到人生博物馆</Link>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: palette.color.canvas }]}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Link href="/" style={[styles.back, { color: palette.color.action }]}>← 回到人生博物馆</Link>
        <Text style={[styles.kicker, { color: palette.color.cinema }]}>HALL 02 · CINEMA</Text>
        <Text accessibilityRole="header" style={[styles.title, { color: palette.color.text }]}>影视馆</Text>
        <Text style={[styles.body, { color: palette.color.muted }]}>
          公共目录只提供作品名称和测试数据。封面、截图、影评和观看时间，都是属于你自己的记录。
        </Text>

        {message && <Text accessibilityLiveRegion="polite" style={[styles.success, { color: palette.color.action }]}>{message}</Text>}
        {error && <Text accessibilityLiveRegion="polite" style={[styles.error, { color: palette.color.cinema }]}>{error}</Text>}

        <Section title="找一部作品" palette={palette}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="搜索测试目录，或输入“模拟错误”"
            placeholderTextColor={palette.color.muted}
            accessibilityLabel="搜索影视作品"
            autoCorrect={false}
            style={[styles.input, { color: palette.color.text, backgroundColor: palette.color.surface, borderColor: palette.color.border }]}
          />
          <Text style={[styles.hint, { color: palette.color.muted }]}>目录是合成测试数据，不含真实海报。</Text>
          {searchState === 'loading' && <Text style={[styles.hint, { color: palette.color.action }]}>正在搜索…</Text>}
          {searchState === 'error' && <Text accessibilityLiveRegion="polite" style={[styles.error, { color: palette.color.cinema }]}>{searchError}</Text>}

          {localResults.length > 0 && (
            <View style={styles.resultGroup}>
              <Text style={[styles.subHeading, { color: palette.color.text }]}>我创建的作品</Text>
              {localResults.map((work) => (
                <ResultCard key={work.id} title={work.title} meta={`${TYPE_LABELS[work.workType]} · ${work.releaseYear ?? '年份未填'}`} source="我的记录" onPress={() => void openWork(work)} disabled={busy} palette={palette} />
              ))}
            </View>
          )}

          {results.length > 0 && (
            <View style={styles.resultGroup}>
              <Text style={[styles.subHeading, { color: palette.color.text }]}>测试目录</Text>
              {results.map((result) => (
                <ResultCard
                  key={result.id}
                  title={result.title}
                  meta={`${TYPE_LABELS[result.workType]} · ${result.releaseYear ?? '年份未填'} · ${result.providerExternalId}`}
                  source="synthetic"
                  onPress={() => void openResult(result)}
                  disabled={busy}
                  palette={palette}
                />
              ))}
            </View>
          )}

          {searchState === 'idle' && query.trim() && results.length === 0 && localResults.length === 0 && (
            <Text style={[styles.hint, { color: palette.color.muted }]}>目录里没有找到“{query.trim()}”。你可以自己创建一件作品。</Text>
          )}
        </Section>

        <Section title="目录里没有？自己创建" palette={palette}>
          <TextInput
            value={newTitle}
            onChangeText={setNewTitle}
            placeholder="例如：我的无名电影"
            placeholderTextColor={palette.color.muted}
            maxLength={300}
            autoCorrect={false}
            accessibilityLabel="作品名称"
            style={[styles.input, { color: palette.color.text, backgroundColor: palette.color.surface, borderColor: palette.color.border }]}
          />
          <Text style={[styles.fieldLabel, { color: palette.color.muted }]}>类型</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {WORK_TYPES.map((type) => (
              <Chip key={type} label={TYPE_LABELS[type]} selected={newType === type} disabled={busy} palette={palette} onPress={() => setNewType(type)} />
            ))}
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: busy }}
            disabled={busy}
            onPress={() => void handleCreateWork()}
            style={[styles.primary, { backgroundColor: palette.color.action, opacity: busy ? 0.6 : 1 }]}
          >
            <Text style={[styles.primaryText, { color: palette.color['action-text'] }]}>创建作品</Text>
          </Pressable>
        </Section>

        {activeWork && (
          <Section title={`我的作品 · ${activeWork.title}`} palette={palette}>
            <Text style={[styles.hint, { color: palette.color.muted }]}>
              {activeWork.sourceType === 'fixture'
                ? `测试目录 · ${activeWork.providerNamespace}:${activeWork.providerExternalId}`
                : '我创建的作品'}
              {activeWork.releaseYear ? ` · ${activeWork.releaseYear}` : ''}
            </Text>

            <Text style={[styles.fieldLabel, { color: palette.color.muted }]}>我与这部作品的关系</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {WORK_RELATION_STATES.map((state) => (
                <Chip
                  key={state}
                  label={RELATION_LABELS[state]}
                  selected={relation?.relationState === state}
                  disabled={busy}
                  palette={palette}
                  onPress={() => void handleRelation(state)}
                />
              ))}
            </ScrollView>
            <Text style={[styles.hint, { color: palette.color.muted }]}>重复点击只会更新同一条关系。</Text>

            <Text style={[styles.subHeading, { color: palette.color.text }]}>记录一次观看</Text>
            <Text style={[styles.fieldLabel, { color: palette.color.muted }]}>观看时间（YYYY-MM-DD HH:mm）</Text>
            <TextInput
              value={watchedAt}
              onChangeText={setWatchedAt}
              placeholder="2026-12-10 20:30"
              placeholderTextColor={palette.color.muted}
              autoCorrect={false}
              accessibilityLabel="观看时间"
              style={[styles.input, { color: palette.color.text, backgroundColor: palette.color.surface, borderColor: palette.color.border }]}
            />
            <Text style={[styles.fieldLabel, { color: palette.color.muted }]}>观看进度</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {PROGRESS_KINDS.map((kind) => (
                <Chip key={kind} label={PROGRESS_LABELS[kind]} selected={progressKind === kind} disabled={busy} palette={palette} onPress={() => setProgressKind(kind)} />
              ))}
            </ScrollView>
            <TextInput
              value={venue}
              onChangeText={setVenue}
              placeholder="在哪里看（选填）"
              placeholderTextColor={palette.color.muted}
              maxLength={120}
              accessibilityLabel="观看地点"
              style={[styles.input, { color: palette.color.text, backgroundColor: palette.color.surface, borderColor: palette.color.border }]}
            />
            <TextInput
              value={review}
              onChangeText={setReview}
              placeholder="影评 / 当时的感受（选填）"
              placeholderTextColor={palette.color.muted}
              maxLength={4000}
              multiline
              accessibilityLabel="影评"
              style={[styles.input, styles.textArea, { color: palette.color.text, backgroundColor: palette.color.surface, borderColor: palette.color.border }]}
            />
            <Chip label="包含剧透" selected={spoiler} disabled={busy} palette={palette} onPress={() => setSpoiler((value) => !value)} />
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: busy || !relation }}
              disabled={busy || !relation}
              onPress={() => void handleRecord()}
              style={[styles.primary, { backgroundColor: palette.color.action, opacity: busy || !relation ? 0.6 : 1 }]}
            >
              <Text style={[styles.primaryText, { color: palette.color['action-text'] }]}>保存观看记录</Text>
            </Pressable>
            {!relation && <Text style={[styles.hint, { color: palette.color.muted }]}>先点亮一种关系，才能保存观看记录。</Text>}

            <Text style={[styles.subHeading, { color: palette.color.text }]}>我的观看记录</Text>
            {events.length === 0 && <Text style={[styles.hint, { color: palette.color.muted }]}>还没有记录。一次观看，一句话，一张截图，都可以。</Text>}
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                bindings={eventBindings[event.id] ?? []}
                busy={busy}
                palette={palette}
                onMedia={() => void handleMedia(event.id)}
                onOpenViewer={(assetId) => void openViewer(assetId)}
                onTrash={() => void handleTrash(event.id)}
              />
            ))}
          </Section>
        )}

        <Section title="人生时间线 · 影视" palette={palette}>
          {timeline.length === 0 && <Text style={[styles.hint, { color: palette.color.muted }]}>时间线还是空的。保存第一条观看记录后，它会出现在这里。</Text>}
          {timeline.map((entry) => (
            <TimelineCard key={entry.eventId} entry={entry} palette={palette} />
          ))}
        </Section>

        {permissionState === 'denied' && (
          <Text style={[styles.hint, { color: palette.color.cinema }]}>如果系统不再询问照片权限，请到系统设置里重新允许。</Text>
        )}

        {trashed.length > 0 && (
          <Section title="垃圾箱" palette={palette}>
            {trashed.map((event) => (
              <View key={event.id} style={[styles.trashRow, { borderColor: palette.color.border }]}>
                <Text style={[styles.hint, { color: palette.color.muted }]}>
                  {displayTime(event.watchedAt)} · {event.reviewText?.slice(0, 40) ?? '无影评'}
                </Text>
                <Pressable accessibilityRole="button" accessibilityLabel="恢复记录" onPress={() => void handleRestore(event.id)} style={styles.textButton}>
                  <Text style={[styles.link, { color: palette.color.action }]}>恢复</Text>
                </Pressable>
              </View>
            ))}
          </Section>
        )}

        {myWorks.length > 0 && (
          <Section title={`我的影视（${myWorks.length}）`} palette={palette}>
            {myWorks.map((work) => (
              <ResultCard
                key={work.id}
                title={work.title}
                meta={`${TYPE_LABELS[work.workType]} · ${work.releaseYear ?? '年份未填'}`}
                source={work.sourceType === 'fixture' ? '测试目录' : '我的记录'}
                onPress={() => void openWork(work)}
                disabled={busy}
                palette={palette}
              />
            ))}
          </Section>
        )}

        <Text style={[styles.note, { color: palette.color.muted }]}>
          记录只保存在这台设备上。备份与恢复还没有接进来 —— 在它完成之前，请不要把唯一的生活记录放在这里。
        </Text>
      </ScrollView>

      <Modal visible={viewerUri !== null} transparent animationType="fade" onRequestClose={() => setViewerUri(null)}>
        <Pressable style={styles.viewerBackdrop} onPress={() => setViewerUri(null)} accessibilityLabel="关闭图片查看器">
          <View style={[styles.viewerPanel, { backgroundColor: palette.color.surface }]}>
            {viewerUri && <Image source={{ uri: viewerUri }} style={styles.viewerImage} resizeMode="contain" accessibilityLabel="用户上传的观看记录图片" />}
            <Pressable accessibilityRole="button" onPress={() => setViewerUri(null)} style={styles.textButton}>
              <Text style={[styles.link, { color: palette.color.action }]}>关闭</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

type Palette = (typeof nativeTokens)[keyof typeof nativeTokens];

function Section({ title, palette, children }: { title: string; palette: Palette; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: palette.color.text }]}>{title}</Text>
      <View style={[styles.sectionBody, { backgroundColor: palette.color.surface, borderColor: palette.color.border }]}>{children}</View>
    </View>
  );
}

function Chip({ label, selected, disabled, onPress, palette }: {
  label: string;
  selected: boolean;
  disabled: boolean;
  onPress(): void;
  palette: Palette;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.chip,
        {
          borderColor: selected ? palette.color.action : palette.color.border,
          backgroundColor: selected ? palette.color.action : 'transparent',
        },
      ]}
    >
      <Text style={[styles.chipText, { color: selected ? palette.color['action-text'] : palette.color.text }]}>{label}</Text>
    </Pressable>
  );
}

function ResultCard({ title, meta, source, onPress, disabled, palette }: {
  title: string;
  meta: string;
  source: string;
  onPress(): void;
  disabled: boolean;
  palette: Palette;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`打开作品 ${title}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.resultCard, { borderColor: palette.color.border }]}
    >
      <Text style={[styles.resultSource, { color: palette.color.cinema }]}>{source}</Text>
      <Text style={[styles.resultTitle, { color: palette.color.text }]}>{title}</Text>
      <Text style={[styles.hint, { color: palette.color.muted }]}>{meta}</Text>
    </Pressable>
  );
}

function EventCard({ event, bindings, busy, palette, onMedia, onOpenViewer, onTrash }: {
  event: ViewingEvent;
  bindings: readonly MediaBindingRow[];
  busy: boolean;
  palette: Palette;
  onMedia(): void;
  onOpenViewer(assetId: string): void;
  onTrash(): void;
}) {
  const [revealed, setRevealed] = useState(false);
  return (
    <View style={[styles.eventCard, { borderColor: palette.color.border }]}>
      <Text style={[styles.eventTime, { color: palette.color.text }]}>{displayTime(event.watchedAt)}</Text>
      <Text style={[styles.hint, { color: palette.color.muted }]}>{event.progressKind} · {event.venue ?? '未填写地点'}</Text>
      {event.reviewText && event.spoilerLevel === 'contains_spoilers' && !revealed ? (
        <Pressable accessibilityRole="button" accessibilityLabel="显示剧透影评" onPress={() => setRevealed(true)} style={styles.textButton}>
          <Text style={[styles.hint, { color: palette.color.cinema }]}>这条影评包含剧透，点击显示</Text>
        </Pressable>
      ) : event.reviewText ? (
        <Text style={[styles.review, { color: palette.color.text }]}>{event.reviewText}</Text>
      ) : null}
      {bindings.length > 0 && (
        <ScrollView horizontal contentContainerStyle={styles.mediaRow}>
          {bindings.map((binding) => (
            <Pressable
              key={binding.id}
              accessibilityRole="button"
              accessibilityLabel="查看图片"
              onPress={() => onOpenViewer(binding.assetId)}
              style={[styles.mediaThumb, { backgroundColor: palette.color.canvas, borderColor: palette.color.border }]}
            >
              <Text style={[styles.hint, { color: palette.color.text }]}>查看图片</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      <View style={styles.eventActions}>
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={onMedia} style={styles.textButton}>
          <Text style={[styles.link, { color: palette.color.action }]}>添加截图</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={onTrash} style={styles.textButton}>
          <Text style={[styles.link, { color: palette.color.cinema }]}>删除记录</Text>
        </Pressable>
      </View>
    </View>
  );
}

function TimelineCard({ entry, palette }: { entry: TimelineEntry; palette: Palette }) {
  const [revealed, setRevealed] = useState(false);
  const hidden = entry.spoilerLevel === 'contains_spoilers' && !revealed;
  return (
    <View style={[styles.timelineCard, { borderColor: palette.color.border }]}>
      <Text style={[styles.hint, { color: palette.color.muted }]}>{displayTime(entry.watchedAt)}</Text>
      <Text style={[styles.resultTitle, { color: palette.color.text }]}>{entry.workTitle}</Text>
      {entry.reviewText && hidden ? (
        <Pressable accessibilityRole="button" accessibilityLabel="显示剧透影评" onPress={() => setRevealed(true)} style={styles.textButton}>
          <Text style={[styles.hint, { color: palette.color.cinema }]}>这条影评包含剧透，点击显示</Text>
        </Pressable>
      ) : entry.reviewText ? (
        <Text style={[styles.review, { color: palette.color.text }]}>{entry.reviewText}</Text>
      ) : null}
      <Text style={[styles.hint, { color: palette.color.muted }]}>{RELATION_LABELS[entry.relationState]} · {entry.media.length} 张图片</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center', padding: nativeTokens.light.space.page },
  container: {
    flexGrow: 1,
    paddingHorizontal: nativeTokens.light.space.page,
    paddingTop: nativeTokens.light.space.page * 2,
    paddingBottom: nativeTokens.light.space.page * 4,
  },
  back: { fontSize: nativeTokens.light.type.small, minHeight: 44, marginBottom: nativeTokens.light.space.gap },
  kicker: { fontSize: nativeTokens.light.type.kicker, letterSpacing: 2, fontWeight: '600' },
  title: { fontSize: nativeTokens.light.type.display, letterSpacing: -1.2, marginTop: nativeTokens.light.space.gap / 2, fontWeight: '500' },
  body: { fontSize: nativeTokens.light.type.body, lineHeight: nativeTokens.light.type.body * 1.8, marginTop: nativeTokens.light.space.gap },
  hint: { fontSize: nativeTokens.light.type.note, lineHeight: nativeTokens.light.type.note * 1.7 },
  note: { fontSize: nativeTokens.light.type.note, lineHeight: nativeTokens.light.type.note * 1.9, marginTop: nativeTokens.light.space.page },
  success: { fontSize: nativeTokens.light.type.small, marginTop: nativeTokens.light.space.gap },
  error: { fontSize: nativeTokens.light.type.small, marginTop: nativeTokens.light.space.gap },
  link: { fontSize: nativeTokens.light.type.small, fontWeight: '600' },
  textButton: { minHeight: 44, justifyContent: 'center', paddingRight: nativeTokens.light.space.gap },
  section: { marginTop: nativeTokens.light.space.page * 1.5 },
  sectionTitle: { fontSize: nativeTokens.light.type.card * 0.72, fontWeight: '600', marginBottom: nativeTokens.light.space.gap / 2 },
  sectionBody: { borderWidth: 1, borderRadius: nativeTokens.light.radius.surface, padding: nativeTokens.light.space.card },
  subHeading: { fontSize: nativeTokens.light.type.body, fontWeight: '600', marginTop: nativeTokens.light.space.card, marginBottom: nativeTokens.light.space.gap / 2 },
  fieldLabel: { fontSize: nativeTokens.light.type.note, letterSpacing: 1, marginTop: nativeTokens.light.space.gap, marginBottom: nativeTokens.light.space.gap / 2 },
  input: {
    minHeight: 52,
    marginTop: nativeTokens.light.space.gap / 2,
    paddingHorizontal: nativeTokens.light.space.gap,
    borderRadius: 14,
    borderWidth: 1,
    fontSize: nativeTokens.light.type.body,
  },
  textArea: { minHeight: 96, paddingTop: nativeTokens.light.space.gap / 2, textAlignVertical: 'top' },
  chipRow: { gap: nativeTokens.light.space.gap / 2, paddingVertical: nativeTokens.light.space.gap / 2 },
  chip: {
    minHeight: 44,
    paddingHorizontal: nativeTokens.light.space.gap,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontSize: nativeTokens.light.type.small },
  primary: {
    minHeight: 52,
    marginTop: nativeTokens.light.space.gap,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { fontSize: nativeTokens.light.type.body, fontWeight: '600' },
  resultGroup: { marginTop: nativeTokens.light.space.card },
  resultCard: { minHeight: 88, borderWidth: 1, borderRadius: 14, padding: nativeTokens.light.space.gap, marginTop: nativeTokens.light.space.gap / 2, justifyContent: 'center' },
  resultSource: { fontSize: nativeTokens.light.type.note, letterSpacing: 1.2 },
  resultTitle: { fontSize: nativeTokens.light.type.body, fontWeight: '600', marginTop: 2 },
  eventCard: { borderWidth: 1, borderRadius: 14, padding: nativeTokens.light.space.gap, marginTop: nativeTokens.light.space.gap },
  eventTime: { fontSize: nativeTokens.light.type.small, fontWeight: '600' },
  review: { fontSize: nativeTokens.light.type.small, lineHeight: nativeTokens.light.type.small * 1.7, marginTop: nativeTokens.light.space.gap / 2 },
  mediaRow: { gap: nativeTokens.light.space.gap / 2, paddingTop: nativeTokens.light.space.gap / 2 },
  mediaThumb: { minWidth: 88, minHeight: 44, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: nativeTokens.light.space.gap / 2 },
  eventActions: { flexDirection: 'row', marginTop: nativeTokens.light.space.gap / 2 },
  timelineCard: { borderWidth: 1, borderRadius: 14, padding: nativeTokens.light.space.gap, marginTop: nativeTokens.light.space.gap },
  trashRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, minHeight: 44 },
  viewerBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.82)', alignItems: 'center', justifyContent: 'center', padding: nativeTokens.light.space.page },
  viewerPanel: { width: '100%', maxHeight: '80%', borderRadius: 18, padding: nativeTokens.light.space.card, alignItems: 'center' },
  viewerImage: { width: '100%', height: 420 },
});
