'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  buildTravelSnapshot,
  listCinemaTimeline,
  listFoodEntries,
  listGameEntries,
  listLifeLightBoard,
  listMusicEntries,
  listNovelEntries,
  listStudioWorks,
  listTravelTimeline,
} from '@lifemuseum/application';
import {
  FOOD_RELATION_LABELS,
  GAME_PLATFORMS,
  GAME_RELATION_LABELS,
  isLifeLightHallCode,
  isObjectHallCode,
  isStudioHallCode,
  MUSIC_RELATION_LABELS,
  NOVEL_RELATION_LABELS,
  type ActivityRelationState,
  type LifeLightHallCode,
  type StudioHallCode,
} from '@lifemuseum/domain';
import { HALL_REGISTRY } from '@lifemuseum/hall-registry';
import { useMuseum } from './museum-provider';
import { getWebStore } from './store-singleton';
import { createWebCinemaPorts } from './cinema-ports';
import { createWebTravelPorts } from './travel-ports';
import { createWebLifeLightPorts } from './lifelight-ports';
import { createWebStudioPorts } from './studio-ports';
import { createWebNovelMusicPorts } from './novel-music-ports';
import { createWebHallsV7Ports } from './halls-v7-ports';
import { readMediaBlob } from '../storage/web-media-files';
import {
  buildLifeLightExhibits,
  buildPlaceExhibits,
  formatViewingDate,
  ROOM_LABELS,
  type ExhibitionRoom,
  type ExhibitionSnapshot,
} from './exhibition-model';
import { QuickRecordModal } from './quick-record-modal';
import { SpoilerGuard } from './spoiler-guard';
import { CommandPalette } from './command-palette';
import { triggerLightBurst } from './light-burst';
import { GlobalAuroraSpotlight } from './ui/showcase-primitives';
import { History, Pause, PenLine, Play, Plus, Search, ShieldCheck, User } from 'lucide-react';
import type { ExhibitionEngine } from './exhibition-engine';

const EMPTY: ExhibitionSnapshot = {
  cinema: [],
  novel: [],
  music: [],
  gaming: [],
  travel: [],
  food: [],
  places: [],
  lifelight: [],
  lights: [],
  studio: [],
  hallMemoryCounts: {},
};

const LIFELIGHT_HALL_TITLES: Record<LifeLightHallCode, string> = {
  sports: '运动',
  talent: '才艺',
  learning: '学习',
};

const RELATION_LABELS: Record<ActivityRelationState, string> = {
  interested: '感兴趣',
  active: '进行中',
  paused: '暂停',
  past: '过往',
};

export function ExhibitionExperience() {
  const { museum, profile, status, refresh, saving, createMuseum, renameMuseum, error } = useMuseum();
  const [room, setRoom] = useState<ExhibitionRoom>('lobby');
  const [hoveredRoom, setHoveredRoom] = useState<ExhibitionRoom | null>(null);
  const [name, setName] = useState('');
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [settled, setSettled] = useState(true);
  const [sceneState, setSceneState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [recordsState, setRecordsState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [snapshot, setSnapshot] = useState<ExhibitionSnapshot>(EMPTY);
  const [motion, setMotion] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState<string | null>(null);
  const [selectedActivity, setSelectedActivity] = useState<string | null>(null);
  const [lifelightHall, setLifelightHall] = useState<'all' | LifeLightHallCode>('all');
  const [studioHall, setStudioHall] = useState<'all' | StudioHallCode>('all');
  const [quickHallOverride, setQuickHallOverride] = useState<string | null>(null);
  const [selection, setSelection] = useState<string | null>(null);
  const [directory, setDirectory] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [reload, setReload] = useState(0);
  const [recordReload, setRecordReload] = useState(0);
  const canvas = useRef<HTMLDivElement>(null);
  const engine = useRef<ExhibitionEngine | null>(null);
  const panel = useRef<HTMLElement>(null);
  const returnButton = useRef<HTMLButtonElement>(null);
  const requestRef = useRef<(room: ExhibitionRoom) => void>(() => undefined);
  const roomRef = useRef<ExhibitionRoom>('lobby');

  const enter = useCallback((target: ExhibitionRoom) => {
    if (!settled || target === room) return;
    roomRef.current = target;
    setDirectory(false);
    setRenameOpen(false);
    setSettled(false);
    setRoom(target);
    setSelection(null);
    setSelectedPlace(null);
    setSelectedActivity(null);
    engine.current?.selectPlace(null);
    engine.current?.selectActivity(null);
    const finish = () => {
      setSettled(true);
      requestAnimationFrame(() => {
        if (target === 'lobby') returnButton.current?.focus({ preventScroll: true });
        else panel.current?.focus({ preventScroll: true });
      });
    };
    if (engine.current) engine.current.enter(target, finish); else finish();
  }, [settled, room]);
  useEffect(() => { requestRef.current = enter; }, [enter]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { setReduced(media.matches); setMotion(!media.matches); engine.current?.setMotion(!media.matches); };
    update(); media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const host = canvas.current;
    if (!host) return;
    setSceneState('loading');
    void import('./exhibition-engine').then(({ createExhibitionEngine }) => {
      if (cancelled) return;
      engine.current = createExhibitionEngine(host, {
        onRoom: (target) => requestRef.current(target),
        onPlace: (id) => { setSelectedPlace(id); setSelection(null); engine.current?.selectPlace(id); },
        onActivity: (id) => { setSelectedActivity(id); engine.current?.selectActivity(id); },
        onHover: (target) => setHoveredRoom(target),
        onError: () => { setSceneState('error'); setSettled(true); },
      });
      if (roomRef.current !== 'lobby') {
        setSettled(false);
        engine.current.enter(roomRef.current, () => setSettled(true));
      }
      setSceneState('ready');
    }).catch(() => { if (!cancelled) { setSceneState('error'); setSettled(true); } });
    return () => { cancelled = true; engine.current?.destroy(); engine.current = null; };
  }, [reload]);

  useEffect(() => {
    let cancelled = false;
    if (status !== 'ready' || !museum) {
      if (status === 'onboarding') { setSnapshot(EMPTY); setRecordsState('ready'); }
      if (status === 'error') setRecordsState('error');
      return;
    }
    setRecordsState('loading');
    void (async () => {
      const handle = await getWebStore();
      const travelPorts = createWebTravelPorts(handle);
      const lifelightPorts = createWebLifeLightPorts(handle);
      const studioPorts = createWebStudioPorts(handle);
      const novelMusicPorts = createWebNovelMusicPorts(handle);
      const v7Ports = createWebHallsV7Ports(handle);
      const [cinema, novel, music, gaming, travel, food, geo, lifelight, studio, memoryRows] = await Promise.all([
        listCinemaTimeline(createWebCinemaPorts(handle), museum.id),
        listNovelEntries(novelMusicPorts, museum.id),
        listMusicEntries(novelMusicPorts, museum.id),
        listGameEntries(v7Ports, museum.id),
        listTravelTimeline(travelPorts, museum.id),
        listFoodEntries(v7Ports, museum.id),
        buildTravelSnapshot(travelPorts, museum.id),
        listLifeLightBoard(lifelightPorts, museum.id),
        listStudioWorks(studioPorts, museum.id),
        handle.store.all<{ hall_code: string | null; total: number | string }>(
          'SELECT hall_code, COUNT(*) AS total FROM memory WHERE museum_id = ? AND deleted_at IS NULL GROUP BY hall_code',
          [museum.id],
        ),
      ]);
      if (cancelled) return;
      const hallMemoryCounts: Record<string, number> = {};
      for (const row of memoryRows) {
        if (row.hall_code) hallMemoryCounts[row.hall_code] = Number(row.total);
      }
      setSnapshot({
        cinema: [...cinema].sort((a, b) => b.watchedAt - a.watchedAt),
        novel,
        music,
        gaming,
        travel,
        food,
        places: buildPlaceExhibits(travel, geo.relations, geo.units),
        lifelight,
        lights: buildLifeLightExhibits(lifelight),
        studio,
        hallMemoryCounts,
      });
      setRecordsState('ready');
    })().catch(() => { if (!cancelled) setRecordsState('error'); });
    return () => { cancelled = true; };
  }, [museum, status, recordReload]);

  useEffect(() => { if (sceneState === 'ready') engine.current?.setExhibits(snapshot.places); }, [snapshot.places, sceneState]);
  useEffect(() => { if (sceneState === 'ready') engine.current?.setLights(snapshot.lights); }, [snapshot.lights, sceneState]);
  useEffect(() => {
    if (sceneState !== 'ready') return;
    let cancelled = false;
    const urls: string[] = [];
    const prioritized = [...snapshot.studio]
      .filter((w) => w.media.length > 0)
      .sort((a, b) => Number(b.metadata.featured) - Number(a.metadata.featured))
      .slice(0, 3);
    if (prioritized.length === 0) {
      engine.current?.setStudioArtworks([]);
      return;
    }
    void (async () => {
      const { store } = await getWebStore();
      for (const work of prioritized) {
        const assetId = work.media[0]?.assetId;
        if (!assetId) continue;
        const row = await store.first<{ local_relative_path: string; mime_type: string }>(
          'SELECT local_relative_path, mime_type FROM media_asset WHERE id = ?',
          [assetId],
        );
        if (!row) continue;
        const blob = await readMediaBlob(row.local_relative_path);
        if (!blob) continue;
        urls.push(URL.createObjectURL(new Blob([blob], { type: row.mime_type })));
      }
      if (!cancelled) engine.current?.setStudioArtworks(urls);
    })().catch(() => undefined);
    return () => {
      cancelled = true;
      for (const u of urls) URL.revokeObjectURL(u);
    };
  }, [snapshot.studio, sceneState]);
  useEffect(() => {
    if (sceneState === 'ready') {
      engine.current?.setHallActivity({
        cinema: snapshot.cinema.length,
        novel: snapshot.novel.length,
        music: snapshot.music.length,
        gaming: snapshot.gaming.length,
        travel: snapshot.travel.length + snapshot.places.length,
        food: snapshot.food.length,
        lifelight: snapshot.lights.length,
        studio: snapshot.studio.length,
      });
    }
  }, [
    snapshot.cinema.length,
    snapshot.novel.length,
    snapshot.music.length,
    snapshot.gaming.length,
    snapshot.travel.length,
    snapshot.food.length,
    snapshot.places.length,
    snapshot.lights.length,
    snapshot.studio.length,
    sceneState,
  ]);
  useEffect(() => { engine.current?.setMotion(motion && !reduced); }, [motion, reduced, sceneState]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCmdOpen((prev) => !prev);
        return;
      }
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      if (event.key === 'Escape') {
        if (quickOpen) return;
        if (renameOpen) setRenameOpen(false);
        else if (directory) setDirectory(false);
        else if (selection) setSelection(null);
        else if (selectedActivity) { setSelectedActivity(null); engine.current?.selectActivity(null); }
        else if (room !== 'lobby' && settled) enter('lobby');
        return;
      }
      if (typing || status !== 'ready' || sceneState !== 'ready' || quickOpen || renameOpen) return;
      if (event.key === '1') enter('lobby');
      else if (event.key === '2') enter('cinema');
      else if (event.key === '3') enter('novel');
      else if (event.key === '4') enter('music');
      else if (event.key === '5') enter('gaming');
      else if (event.key === '6') enter('travel');
      else if (event.key === '7') enter('food');
      else if (event.key === '8') enter('lifelight');
      else if (event.key === '9') enter('studio');
      else if (event.key.toLowerCase() === 'd') setDirectory((prev) => !prev);
      else if (event.key.toLowerCase() === 'n') { event.preventDefault(); setQuickOpen(true); }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [directory, selection, selectedActivity, room, settled, enter, status, sceneState, quickOpen, renameOpen]);

  const selectedViewing = snapshot.cinema.find((item) => item.eventId === selection);
  const visibleTrips = selectedPlace
    ? snapshot.travel.filter((trip) => trip.visits.some((visit) => visit.geoUnitId === selectedPlace))
    : snapshot.travel;
  const selectedTrip = visibleTrips.find((trip) => trip.event.id === selection);
  const place = snapshot.places.find((item) => item.id === selectedPlace);

  const visibleLights = snapshot.lifelight.filter((item) => {
    if (item.light.level === 'unlit') return false;
    if (lifelightHall !== 'all' && item.activity.hallCode !== lifelightHall) return false;
    return true;
  });
  const focusedLightItem = snapshot.lifelight.find((item) => item.activity.id === selectedActivity) ?? null;
  const litRecordTotal = snapshot.lifelight.reduce((sum, item) => sum + item.light.recordCount, 0);

  const visibleStudioWorks = snapshot.studio.filter((work) => (
    studioHall === 'all' || work.hallCode === studioHall
  ));
  const selectedStudioWork = visibleStudioWorks.find((work) => work.id === selection) ?? null;
  const selectedNovel = snapshot.novel.find((item) => item.id === selection) ?? null;
  const selectedMusic = snapshot.music.find((item) => item.id === selection) ?? null;
  const selectedGame = snapshot.gaming.find((item) => item.id === selection) ?? null;
  const selectedFood = snapshot.food.find((item) => item.id === selection) ?? null;

  const cinemaHref = selectedViewing ? `/cinema?work=${encodeURIComponent(selectedViewing.workId)}` : '/cinema';
  const novelNewHref = '/novel?new=1';
  const musicNewHref = '/music?new=1';
  const gamingNewHref = '/gaming';
  const foodNewHref = '/food';
  const travelNewHref = '/travel?new=1';
  const travelPlacesHref = selectedPlace ? `/travel?place=${encodeURIComponent(selectedPlace)}` : '/travel';
  const lifelightHref = focusedLightItem
    ? `/lifelight?hall=${focusedLightItem.activity.hallCode}&activity=${encodeURIComponent(focusedLightItem.activity.id)}`
    : lifelightHall !== 'all'
      ? `/lifelight?hall=${lifelightHall}`
      : '/lifelight';
  const studioHref = studioHall !== 'all' ? `/studio?hall=${studioHall}` : '/studio';
  const studioNewHref = studioHall !== 'all' ? `/studio?hall=${studioHall}&new=1` : '/studio?new=1';

  const primaryHref = room === 'cinema'
    ? cinemaHref
    : room === 'novel'
      ? novelNewHref
      : room === 'music'
        ? musicNewHref
        : room === 'gaming'
          ? gamingNewHref
          : room === 'travel'
            ? travelNewHref
            : room === 'food'
              ? foodNewHref
              : room === 'studio'
                ? studioNewHref
                : lifelightHref;
  const fullHref = room === 'cinema'
    ? cinemaHref
    : room === 'novel'
      ? '/novel'
      : room === 'music'
        ? '/music'
        : room === 'gaming'
          ? '/gaming'
          : room === 'travel'
            ? travelPlacesHref
            : room === 'food'
              ? '/food'
              : room === 'studio'
                ? studioHref
                : lifelightHref;
  const openHallCount = HALL_REGISTRY.filter((hall) => hall.availability === 'available').length;

  useEffect(() => {
    const subtitle = selectedViewing
      ? [formatViewingDate(selectedViewing.watchedAt), selectedViewing.venue].filter(Boolean).join(' · ')
      : null;
    engine.current?.showFilm(selectedViewing?.workTitle ?? null, subtitle);
  }, [selectedViewing, sceneState]);

  async function submitRename(event: FormEvent) {
    event.preventDefault();
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setRenameError('请输入博物馆名字');
      return;
    }
    setRenameError(null);
    try {
      await renameMuseum(trimmed);
      setRenameOpen(false);
    } catch (cause) {
      setRenameError(cause instanceof Error ? cause.message : '改名失败');
    }
  }

  return (
    <main className="exhibition" data-room={room} data-settled={settled} data-directory={directory ? 'open' : 'closed'}>
      <a className="skip" href="#exhibition-controls">跳转到展厅导航</a>
      <div className="exhibition-canvas" ref={canvas} />
      <GlobalAuroraSpotlight variant="atrium" />

      <header className="exhibition-header">
        <div className="exhibition-title-block">
          <span className="exhibition-brand">LifeMuseum</span>
          <div className="exhibition-title-row">
            <h1>{museum?.name ?? '人生博物馆'}</h1>
            {status === 'ready' && museum ? (
              <button
                type="button"
                className="exhibition-rename-trigger"
                aria-label="修改博物馆名字"
                aria-expanded={renameOpen}
                onClick={() => {
                  setRenameValue(museum.name);
                  setRenameError(null);
                  setRenameOpen((open) => !open);
                }}
              >
                <PenLine size={11} strokeWidth={2} aria-hidden="true" /> 改名
              </button>
            ) : null}
          </div>
          {renameOpen && museum ? (
            <form className="exhibition-rename-form" onSubmit={(event) => void submitRename(event)}>
              <label className="sr-only" htmlFor="exhibition-rename-input">博物馆新名字</label>
              <input
                id="exhibition-rename-input"
                value={renameValue}
                maxLength={100}
                autoFocus
                onChange={(event) => setRenameValue(event.target.value)}
              />
              <button type="submit" disabled={saving}>保存</button>
              <button type="button" onClick={() => setRenameOpen(false)}>取消</button>
              {renameError ? <p className="exhibition-rename-error" role="alert">{renameError}</p> : null}
            </form>
          ) : null}
        </div>
        <div className="exhibition-header-actions">
          {status === 'ready' ? (
            <>
              <button
                type="button"
                className="exhibition-cmd-btn"
                onClick={() => setCmdOpen(true)}
                aria-label="全馆检索 (Ctrl+K)"
              >
                <Search size={13} strokeWidth={2} aria-hidden="true" />
                <span>检索</span> <kbd>⌘K</kbd>
              </button>
              <button type="button" className="exhibition-quick-btn" onClick={() => setQuickOpen(true)}>
                <Plus size={13} strokeWidth={2.5} aria-hidden="true" /> 记录
              </button>
              <Link href="/self" className="exhibition-glass-link">
                <User size={13} strokeWidth={2} aria-hidden="true" /> 策展主页
              </Link>
              <Link href="/timeline" className="exhibition-glass-link">
                <History size={13} strokeWidth={2} aria-hidden="true" /> 时间线
              </Link>
            </>
          ) : null}
          <button
            type="button"
            className="exhibition-glass-link"
            onClick={() => { setMotion(!motion); }}
            disabled={reduced}
            aria-pressed={!motion || reduced}
          >
            {motion && !reduced ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
            <span>{reduced ? '减少动态' : motion ? '暂停动态' : '开启动效'}</span>
          </button>
          <Link href="/backup" className="exhibition-glass-link">
            <ShieldCheck size={13} strokeWidth={2} aria-hidden="true" /> 金库备份
          </Link>
        </div>
      </header>

      <div className="exhibition-breadcrumb" aria-live="polite">
        <span>博物馆</span><span aria-hidden="true"> / </span><span>{ROOM_LABELS[room]}</span>
        {room === 'lobby' && status === 'ready' && sceneState === 'ready' ? (
          <span className="exhibition-hint"> · 拖拽环视或点击展区进入</span>
        ) : null}
      </div>

      {status === 'onboarding' && (
        <section className="exhibition-onboarding" aria-labelledby="onboarding-title">
          <p className="exhibition-onboarding-kicker">OPENING CEREMONY · 开馆仪式</p>
          <h2 id="onboarding-title">给博物馆起个名字</h2>
          <div className="exhibition-plaque-preview" aria-hidden="true">
            <span className="exhibition-plaque-ornament">✦</span>
            <strong>{name.trim() || '我的人生博物馆'}</strong>
            <span className="exhibition-plaque-ornament">✦</span>
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void createMuseum(name.trim() || '我的人生博物馆').then(() => {
                triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.48, ['#ffd573', '#fff4d4', '#68eab8']);
                engine.current?.playOpeningCeremony();
              });
            }}
          >
            <label htmlFor="museum-name">博物馆名字</label>
            <input
              id="museum-name"
              name="museum-name"
              value={name}
              maxLength={100}
              placeholder="我的人生博物馆"
              autoComplete="off"
              onChange={(event) => setName(event.target.value)}
            />
            <button type="submit" disabled={saving}>{saving ? '正在铭刻牌匾并点亮展馆…' : '进入展馆'}</button>
          </form>
          <p className="exhibition-onboarding-note">无需账号，记录保存在当前浏览器，清除站点数据会丢失；建馆后可随时导出备份，馆名之后可以改。</p>
          {error && <p className="exhibition-onboarding-error" role="alert">{error}</p>}
        </section>
      )}

      {status === 'error' && (
        <section className="exhibition-onboarding" role="alert">
          <h2>本地数据库没能打开</h2>
          <p>{error}</p>
          <button type="button" onClick={() => window.location.reload()}>重新打开</button>
        </section>
      )}

      {sceneState === 'loading' && <div className="exhibition-state" role="status">正在打开展馆…</div>}
      {sceneState === 'error' && (
        <div className="exhibition-state" role="alert">
          <p>立体场景暂不可用</p>
          <div className="exhibition-state-actions">
            <button
              type="button"
              onClick={() => {
                engine.current?.destroy();
                engine.current = null;
                roomRef.current = 'lobby';
                setRoom('lobby');
                setReload((value) => value + 1);
              }}
            >
              重试场景
            </button>
            {status === 'ready' ? (
              <>
                <Link href="/cinema">进入影视</Link>
                <Link href="/novel">进入小说书房</Link>
                <Link href="/music">进入音乐唱片室</Link>
                <Link href="/travel">进入旅游</Link>
                <Link href="/lifelight">进入生命之光</Link>
                <Link href="/studio">进入光影画廊</Link>
                <Link href="/timeline">时间线</Link>
              </>
            ) : null}
          </div>
        </div>
      )}

      {room === 'lobby' && sceneState === 'ready' && status === 'ready' && !directory && (
        <div className="exhibition-room-labels">
          <button
            className="exhibition-portal exhibition-portal-cinema"
            data-hover={hoveredRoom === 'cinema' ? 'true' : undefined}
            type="button"
            onClick={() => enter('cinema')}
            onPointerEnter={() => engine.current?.highlightRoom('cinema')}
            onPointerLeave={() => engine.current?.highlightRoom(null)}
            disabled={!settled}
          >
            <span className="exhibition-portal-num">02</span>
            <span className="exhibition-portal-meta">
              <strong>放映厅</strong>
              {snapshot.cinema.length > 0 ? (
                <small>
                  {snapshot.cinema.length} 条观看
                  {snapshot.cinema[0] ? ` · 《${snapshot.cinema[0].workTitle}》` : ''}
                </small>
              ) : (
                <small>228+ 片库待点亮</small>
              )}
            </span>
            <span className="exhibition-portal-arrow" aria-hidden="true">↗</span>
          </button>
          <button
            className="exhibition-portal exhibition-portal-travel"
            data-hover={hoveredRoom === 'travel' ? 'true' : undefined}
            type="button"
            onClick={() => enter('travel')}
            onPointerEnter={() => engine.current?.highlightRoom('travel')}
            onPointerLeave={() => engine.current?.highlightRoom(null)}
            disabled={!settled}
          >
            <span className="exhibition-portal-num">06</span>
            <span className="exhibition-portal-meta">
              <strong>旅行展台</strong>
              {snapshot.travel.length > 0 || snapshot.places.length > 0 ? (
                <small>{snapshot.travel.length} 次旅行 · {snapshot.places.length} 地已点亮</small>
              ) : (
                <small>3D 地球仪待探索</small>
              )}
            </span>
            <span className="exhibition-portal-arrow" aria-hidden="true">↗</span>
          </button>
          <button
            className="exhibition-portal exhibition-portal-studio"
            data-hover={hoveredRoom === 'studio' ? 'true' : undefined}
            type="button"
            onClick={() => enter('studio')}
            onPointerEnter={() => engine.current?.highlightRoom('studio')}
            onPointerLeave={() => engine.current?.highlightRoom(null)}
            disabled={!settled}
          >
            <span className="exhibition-portal-num">09·10</span>
            <span className="exhibition-portal-meta">
              <strong>光影画廊</strong>
              {snapshot.studio.length > 0 ? (
                <small>
                  {snapshot.studio.length} 幅馆藏作品
                  {snapshot.studio[0] ? ` · 《${snapshot.studio[0].title}》` : ''}
                </small>
              ) : (
                <small>摄影暗房与艺术装裱</small>
              )}
            </span>
            <span className="exhibition-portal-arrow" aria-hidden="true">↗</span>
          </button>
          <button
            className="exhibition-portal exhibition-portal-lifelight"
            data-hover={hoveredRoom === 'lifelight' ? 'true' : undefined}
            type="button"
            onClick={() => enter('lifelight')}
            onPointerEnter={() => engine.current?.highlightRoom('lifelight')}
            onPointerLeave={() => engine.current?.highlightRoom(null)}
            disabled={!settled}
          >
            <span className="exhibition-portal-num">07·08·15</span>
            <span className="exhibition-portal-meta">
              <strong>生命之光</strong>
              {snapshot.lights.length > 0 ? (
                <small>{snapshot.lights.length} 颗星辰 · {litRecordTotal} 次记录</small>
              ) : (
                <small>三域星图静候点亮</small>
              )}
            </span>
            <span className="exhibition-portal-arrow" aria-hidden="true">↗</span>
          </button>
        </div>
      )}

      {room !== 'lobby' && status === 'ready' && !directory && (
        <aside
          ref={panel}
          tabIndex={-1}
          inert={!settled}
          className="exhibition-content"
          aria-label={ROOM_LABELS[room]}
          aria-busy={recordsState === 'loading'}
        >
          <header className="exhibition-content-header">
            <div>
              <span className="exhibition-number">
                {room === 'cinema'
                  ? '02 / 影视'
                  : room === 'novel'
                    ? '03 / 小说书房'
                    : room === 'music'
                      ? '04 / 音乐唱片室'
                      : room === 'gaming'
                        ? '05 / 街机与卡带室'
                        : room === 'travel'
                          ? '06 / 旅游'
                          : room === 'food'
                            ? '11 / 风味手帐'
                            : room === 'studio'
                              ? '09 · 10 / 艺术与摄影'
                              : '07 · 08 · 15 / 运动 · 才艺 · 学习'}
              </span>
              <h2>{ROOM_LABELS[room]}</h2>
            </div>
            <Link className="exhibition-primary" href={primaryHref}>
              {room === 'cinema'
                ? '新增观看'
                : room === 'novel'
                  ? '收录藏书'
                  : room === 'music'
                    ? '收录黑胶'
                    : room === 'gaming'
                      ? '收录卡带'
                      : room === 'travel'
                        ? '新增旅行'
                        : room === 'food'
                          ? '记录风味'
                          : room === 'studio'
                            ? '装裱新作品'
                            : '点亮与记录'}
            </Link>
          </header>

          {recordsState === 'loading' && <p className="exhibition-empty" role="status">正在读取记录…</p>}
          {recordsState === 'error' && (
            <div role="alert">
              <p>记录未能打开</p>
              <button
                type="button"
                onClick={() => {
                  void refresh()
                    .then(() => setRecordReload((value) => value + 1))
                    .catch(() => setRecordsState('error'));
                }}
              >
                重新读取
              </button>
            </div>
          )}

          {recordsState === 'ready' && room === 'cinema' && (
            selectedViewing ? (
              <section className="exhibition-detail">
                <button type="button" onClick={() => setSelection(null)}>← 观看记录</button>
                <h3>{selectedViewing.workTitle}</h3>
                <time>
                  {formatViewingDate(selectedViewing.watchedAt)}
                  {selectedViewing.venue ? ` · ${selectedViewing.venue}` : ''}
                  {selectedViewing.personalRating ? ` · ${selectedViewing.personalRating}/10` : ''}
                </time>
                <SpoilerGuard spoiler={selectedViewing.spoilerLevel === 'contains_spoilers'}>
                  {selectedViewing.reviewText ? <p>{selectedViewing.reviewText}</p> : null}
                  {selectedViewing.media.map((media) => (
                    <ExhibitMedia key={media.assetId} assetId={media.assetId} />
                  ))}
                </SpoilerGuard>
              </section>
            ) : (
              <div className="exhibition-list">
                {snapshot.cinema.length === 0 && <p className="exhibition-empty">暂无观看记录</p>}
                {snapshot.cinema.map((entry) => (
                  <button
                    key={entry.eventId}
                    type="button"
                    className="exhibition-record"
                    onClick={() => setSelection(entry.eventId)}
                  >
                    <span className="exhibition-ticket" aria-hidden="true">▸</span>
                    <span>
                      <strong>{entry.workTitle}</strong>
                      <time>
                        {formatViewingDate(entry.watchedAt)}
                        {entry.personalRating ? ` · ${entry.personalRating}/10` : ''}
                      </time>
                    </span>
                    <span aria-hidden="true">→</span>
                  </button>
                ))}
              </div>
            )
          )}

          {recordsState === 'ready' && room === 'travel' && (
            <>
              <div className="exhibition-place-tabs" role="group" aria-label="到访地点">
                <button
                  type="button"
                  aria-pressed={!selectedPlace}
                  onClick={() => { setSelectedPlace(null); setSelection(null); engine.current?.selectPlace(null); }}
                >
                  全部旅行
                </button>
                {snapshot.places.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selectedPlace === item.id}
                    onClick={() => { setSelectedPlace(item.id); setSelection(null); engine.current?.selectPlace(item.id); }}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
              {place && <p className="exhibition-place-caption">{place.name}{place.visits > 0 ? ` · 到访 ${place.visits} 次` : ''}</p>}
              {selectedTrip ? (
                <section className="exhibition-detail">
                  <button type="button" onClick={() => setSelection(null)}>← 旅行记录</button>
                  <h3>{selectedTrip.event.title}</h3>
                  <time>{selectedTrip.event.startedOn} — {selectedTrip.event.endedOn}</time>
                  {selectedTrip.event.note && <p>{selectedTrip.event.note}</p>}
                  <ol>
                    {selectedTrip.visits.map((visit) => (
                      <li key={visit.id}>
                        <strong>{visit.placeName}</strong>
                        <time>{visit.visitedOn}</time>
                        {visit.note && <p>{visit.note}</p>}
                      </li>
                    ))}
                  </ol>
                  {selectedTrip.media.map((media) => <ExhibitMedia key={media.assetId} assetId={media.assetId} />)}
                </section>
              ) : (
                <div className="exhibition-list">
                  {visibleTrips.length === 0 && (
                    <p className="exhibition-empty">{selectedPlace ? '此地点暂无旅行记录' : '暂无旅行记录'}</p>
                  )}
                  {visibleTrips.map((entry) => (
                    <button
                      type="button"
                      key={entry.event.id}
                      className="exhibition-record"
                      onClick={() => setSelection(entry.event.id)}
                    >
                      <span className="exhibition-ticket" aria-hidden="true">↗</span>
                      <span>
                        <strong>{entry.event.title}</strong>
                        <time>{entry.event.startedOn} — {entry.event.endedOn}</time>
                        <small>{entry.visits.map((visit) => visit.placeName).join(' · ')}</small>
                      </span>
                      <span aria-hidden="true">→</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {recordsState === 'ready' && room === 'lifelight' && (
            <>
              <div className="exhibition-place-tabs" role="group" aria-label="生命之光展厅筛选">
                {(['all', 'sports', 'talent', 'learning'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={lifelightHall === code}
                    onClick={() => {
                      setLifelightHall(code);
                      setSelectedActivity(null);
                      engine.current?.selectActivity(null);
                    }}
                  >
                    {code === 'all' ? '全部' : LIFELIGHT_HALL_TITLES[code]}
                  </button>
                ))}
              </div>
              {focusedLightItem ? (
                <section className="exhibition-detail">
                  <button
                    type="button"
                    onClick={() => { setSelectedActivity(null); engine.current?.selectActivity(null); }}
                  >
                    ← 已点亮活动
                  </button>
                  <h3>{focusedLightItem.activity.name}</h3>
                  <time>
                    {LIFELIGHT_HALL_TITLES[focusedLightItem.activity.hallCode]}
                    {focusedLightItem.relation ? ` · ${RELATION_LABELS[focusedLightItem.relation.relationState]}` : ''}
                    {` · ${focusedLightItem.light.recordCount} 次参与`}
                  </time>
                  <div className="exhibition-ll-bars" aria-label="双轴光感">
                    <div className="exhibition-ll-bar-row">
                      <span>历史沉淀</span>
                      <div className="exhibition-ll-bar-track">
                        <div
                          className="exhibition-ll-bar-fill exhibition-ll-bar-fill--presence"
                          style={{ width: `${Math.round(focusedLightItem.light.historicalPresence * 100)}%` }}
                        />
                      </div>
                    </div>
                    <div className="exhibition-ll-bar-row">
                      <span>当下活力</span>
                      <div className="exhibition-ll-bar-track">
                        <div
                          className="exhibition-ll-bar-fill exhibition-ll-bar-fill--vitality"
                          style={{ width: `${Math.round(focusedLightItem.light.currentVitality * 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  {focusedLightItem.records.length === 0 ? (
                    <p className="exhibition-empty">已标记兴趣，记录第一次真实参与后会点亮核心光柱。</p>
                  ) : (
                    <ol>
                      {focusedLightItem.records.slice(0, 6).map((entry) => (
                        <li key={entry.record.id}>
                          <strong>{entry.record.metrics.title ?? focusedLightItem.activity.name}</strong>
                          <time>
                            {formatViewingDate(entry.record.occurredAt)}
                            {entry.record.metrics.durationMinutes ? ` · ${entry.record.metrics.durationMinutes} 分钟` : ''}
                          </time>
                          {entry.record.note ? <p>{entry.record.note}</p> : null}
                          {entry.media.map((media) => <ExhibitMedia key={media.assetId} assetId={media.assetId} />)}
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              ) : (
                <div className="exhibition-list">
                  {visibleLights.length === 0 ? (
                    <p className="exhibition-empty">尚无点亮的活动。每一次真实参与都会让光墙上的一盏灯亮起。</p>
                  ) : (
                    visibleLights.map((item) => {
                      const coreSize = Math.round(6 + item.light.historicalPresence * 12);
                      return (
                        <button
                          key={item.activity.id}
                          type="button"
                          className="exhibition-record"
                          onClick={() => {
                            setSelectedActivity(item.activity.id);
                            engine.current?.selectActivity(item.activity.id);
                          }}
                        >
                          <span className="exhibition-ll-orb" aria-hidden="true">
                            <span
                              className="exhibition-ll-orb-halo"
                              style={{ opacity: 0.18 + item.light.currentVitality * 0.82 }}
                            />
                            <span
                              className="exhibition-ll-orb-core"
                              style={{
                                width: `${coreSize}px`,
                                height: `${coreSize}px`,
                                opacity: item.light.historicalPresence > 0 ? 0.5 + item.light.historicalPresence * 0.5 : 0.35,
                              }}
                            />
                          </span>
                          <span>
                            <strong>{item.activity.name}</strong>
                            <time>
                              {LIFELIGHT_HALL_TITLES[item.activity.hallCode]}
                              {item.relation ? ` · ${RELATION_LABELS[item.relation.relationState]}` : ''}
                              {` · ${item.light.recordCount} 次`}
                            </time>
                          </span>
                          <span aria-hidden="true">→</span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </>
          )}

          {recordsState === 'ready' && room === 'studio' && (
            <>
              <div className="exhibition-place-tabs" role="group" aria-label="光影画廊筛选">
                {(['all', 'photography', 'art'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={studioHall === code}
                    onClick={() => { setStudioHall(code); setSelection(null); }}
                  >
                    {code === 'all' ? '全部作品' : code === 'photography' ? '10 摄影' : '09 艺术'}
                  </button>
                ))}
              </div>
              {selectedStudioWork ? (
                <section className="exhibition-detail">
                  <button type="button" onClick={() => setSelection(null)}>← 画廊作品</button>
                  <h3>{selectedStudioWork.title}</h3>
                  <time>
                    {selectedStudioWork.hallCode === 'photography' ? '10 摄影' : '09 艺术'}
                    {' · '}
                    {selectedStudioWork.metadata.theme} · {selectedStudioWork.metadata.style}
                    {selectedStudioWork.metadata.gearOrMedium ? ` · ${selectedStudioWork.metadata.gearOrMedium}` : ''}
                  </time>
                  {selectedStudioWork.story ? <p>{selectedStudioWork.story}</p> : null}
                  {selectedStudioWork.media.map((media) => (
                    <ExhibitMedia key={media.assetId} assetId={media.assetId} />
                  ))}
                </section>
              ) : (
                <div className="exhibition-list">
                  {visibleStudioWorks.length === 0 ? (
                    <p className="exhibition-empty">暗房灯光已就绪，点击「装裱新作品」挂上你的第一幅摄影或艺术作品。</p>
                  ) : (
                    visibleStudioWorks.map((work) => (
                      <button
                        key={work.id}
                        type="button"
                        className="exhibition-record"
                        onClick={() => setSelection(work.id)}
                      >
                        <span className="exhibition-ticket" aria-hidden="true">
                          {work.metadata.featured ? '★' : '◫'}
                        </span>
                        <span>
                          <strong>{work.title}</strong>
                          <time>
                            {work.hallCode === 'photography' ? '10 摄影' : '09 艺术'}
                            {' · '}
                            {work.metadata.theme}
                            {work.metadata.series ? ` · 系列「${work.metadata.series}」` : ''}
                          </time>
                        </span>
                        <span aria-hidden="true">→</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </>
          )}

          {recordsState === 'ready' && room === 'novel' && (
            selectedNovel ? (
              <section className="exhibition-detail">
                <button type="button" onClick={() => setSelection(null)}>← 深夜藏书架</button>
                <h3>《{selectedNovel.title}》</h3>
                <time>
                  {[
                    selectedNovel.metadata.author,
                    NOVEL_RELATION_LABELS[selectedNovel.metadata.relationState],
                    selectedNovel.metadata.rating ? `${selectedNovel.metadata.rating}/10` : null,
                  ].filter(Boolean).join(' · ')}
                </time>
                {selectedNovel.metadata.readingScene ? <p>阅读场景：{selectedNovel.metadata.readingScene}</p> : null}
                {selectedNovel.review ? <p>{selectedNovel.review}</p> : null}
                {selectedNovel.metadata.excerpts.length > 0 ? (
                  <ol>
                    {selectedNovel.metadata.excerpts.slice(0, 5).map((ex) => (
                      <li key={ex.id}>
                        <strong>「{ex.quote}」</strong>
                        {ex.pageOrChapter ? <time>{ex.pageOrChapter}</time> : null}
                        {ex.note ? <p>{ex.note}</p> : null}
                      </li>
                    ))}
                  </ol>
                ) : null}
              </section>
            ) : (
              <div className="exhibition-list">
                {snapshot.novel.length === 0 ? (
                  <p className="exhibition-empty">胡桃木书架已亮灯，前往深夜书房即可从 64+ 经典书单上架或自建藏书。</p>
                ) : (
                  snapshot.novel.map((book) => (
                    <button
                      key={book.id}
                      type="button"
                      className="exhibition-record"
                      onClick={() => setSelection(book.id)}
                    >
                      <span className="exhibition-ticket" aria-hidden="true">
                        {book.metadata.favorite ? '★' : '卷'}
                      </span>
                      <span>
                        <strong>《{book.title}》</strong>
                        <time>
                          {[
                            book.metadata.author ?? '自建藏书',
                            NOVEL_RELATION_LABELS[book.metadata.relationState],
                            book.metadata.excerpts.length > 0 ? `${book.metadata.excerpts.length} 摘录` : null,
                          ].filter(Boolean).join(' · ')}
                        </time>
                      </span>
                      <span aria-hidden="true">→</span>
                    </button>
                  ))
                )}
              </div>
            )
          )}

          {recordsState === 'ready' && room === 'music' && (
            selectedMusic ? (
              <section className="exhibition-detail">
                <button type="button" onClick={() => setSelection(null)}>← 黑胶唱片架</button>
                <h3>《{selectedMusic.title}》</h3>
                <time>
                  {[
                    selectedMusic.metadata.artist,
                    MUSIC_RELATION_LABELS[selectedMusic.metadata.relationState],
                    selectedMusic.metadata.genre,
                    selectedMusic.metadata.rating ? `${selectedMusic.metadata.rating}/10` : null,
                  ].filter(Boolean).join(' · ')}
                </time>
                {selectedMusic.metadata.playlistName ? <p>人生歌单：「{selectedMusic.metadata.playlistName}」</p> : null}
                {selectedMusic.metadata.liveVenue ? <p>演出现场：{selectedMusic.metadata.liveVenue}</p> : null}
                {selectedMusic.note ? <p>{selectedMusic.note}</p> : null}
              </section>
            ) : (
              <div className="exhibition-list">
                {snapshot.music.length === 0 ? (
                  <p className="exhibition-empty">黑胶唱盘正在低声旋转，前往音乐唱片室挑选 64+ 经典专辑、人生歌单或收藏现场票根。</p>
                ) : (
                  snapshot.music.map((record) => (
                    <button
                      key={record.id}
                      type="button"
                      className="exhibition-record"
                      onClick={() => setSelection(record.id)}
                    >
                      <span className="exhibition-ticket" aria-hidden="true">
                        {record.metadata.musicKind === 'live' ? '票' : '♫'}
                      </span>
                      <span>
                        <strong>《{record.title}》</strong>
                        <time>
                          {[
                            record.metadata.artist,
                            MUSIC_RELATION_LABELS[record.metadata.relationState],
                            record.metadata.playlistName ? `歌单「${record.metadata.playlistName}」` : null,
                          ].filter(Boolean).join(' · ')}
                        </time>
                      </span>
                      <span aria-hidden="true">→</span>
                    </button>
                  ))
                )}
              </div>
            )
          )}

          {recordsState === 'ready' && room === 'gaming' && (
            selectedGame ? (
              <section className="exhibition-detail">
                <button type="button" onClick={() => setSelection(null)}>← 游戏卡带架</button>
                <h3>《{selectedGame.title}》</h3>
                <time>
                  {[
                    GAME_PLATFORMS.find((p) => p.code === selectedGame.metadata.platform)?.label,
                    GAME_RELATION_LABELS[selectedGame.metadata.relationState],
                    selectedGame.metadata.playtimeHours !== null ? `${selectedGame.metadata.playtimeHours}h` : null,
                    selectedGame.metadata.platinum ? '✦ 白金成就' : null,
                  ].filter(Boolean).join(' · ')}
                </time>
                {selectedGame.review ? <p>{selectedGame.review}</p> : null}
                {selectedGame.metadata.milestones.length > 0 ? (
                  <ol>
                    {selectedGame.metadata.milestones.slice(0, 5).map((ms) => (
                      <li key={ms.id}>
                        <strong>{ms.title}</strong>
                        {ms.achievedOn ? <time>{ms.achievedOn}</time> : null}
                      </li>
                    ))}
                  </ol>
                ) : null}
              </section>
            ) : (
              <div className="exhibition-list">
                {snapshot.gaming.length === 0 ? (
                  <p className="exhibition-empty">街机屏幕已经通电待机，进入 05 游戏馆即可从 48+ 经典游戏库插卡入藏。</p>
                ) : (
                  snapshot.gaming.map((game) => (
                    <button
                      key={game.id}
                      type="button"
                      className="exhibition-record"
                      onClick={() => setSelection(game.id)}
                    >
                      <span className="exhibition-ticket" aria-hidden="true">
                        {game.metadata.platinum ? '✦' : '❖'}
                      </span>
                      <span>
                        <strong>《{game.title}》</strong>
                        <time>
                          {[
                            GAME_PLATFORMS.find((p) => p.code === game.metadata.platform)?.label,
                            GAME_RELATION_LABELS[game.metadata.relationState],
                            game.metadata.playtimeHours !== null ? `${game.metadata.playtimeHours}h` : null,
                          ].filter(Boolean).join(' · ')}
                        </time>
                      </span>
                      <span aria-hidden="true">→</span>
                    </button>
                  ))
                )}
              </div>
            )
          )}

          {recordsState === 'ready' && room === 'food' && (
            selectedFood ? (
              <section className="exhibition-detail">
                <button type="button" onClick={() => setSelection(null)}>← 风味手帐台</button>
                <h3>{selectedFood.title}</h3>
                <time>
                  {[
                    selectedFood.metadata.cityOrPlace,
                    selectedFood.metadata.cuisine,
                    FOOD_RELATION_LABELS[selectedFood.metadata.relationState],
                    selectedFood.metadata.rating ? `${selectedFood.metadata.rating}/10` : null,
                  ].filter(Boolean).join(' · ')}
                </time>
                {selectedFood.metadata.companion ? <p>同桌：{selectedFood.metadata.companion}</p> : null}
                {selectedFood.note ? <p>{selectedFood.note}</p> : null}
              </section>
            ) : (
              <div className="exhibition-list">
                {snapshot.food.length === 0 ? (
                  <p className="exhibition-empty">长桌瓷盘与黄铜钟罩已备妥，进入 11 美食馆即可记录难忘风味或私房食谱。</p>
                ) : (
                  snapshot.food.map((dish) => (
                    <button
                      key={dish.id}
                      type="button"
                      className="exhibition-record"
                      onClick={() => setSelection(dish.id)}
                    >
                      <span className="exhibition-ticket" aria-hidden="true">碗</span>
                      <span>
                        <strong>{dish.title}</strong>
                        <time>
                          {[
                            dish.metadata.cityOrPlace ?? dish.metadata.cuisine,
                            FOOD_RELATION_LABELS[dish.metadata.relationState],
                            dish.metadata.recipeSteps.length > 0 ? `${dish.metadata.recipeSteps.length} 步食谱` : null,
                          ].filter(Boolean).join(' · ')}
                        </time>
                      </span>
                      <span aria-hidden="true">→</span>
                    </button>
                  ))
                )}
              </div>
            )
          )}

          <Link className="exhibition-full-link" href={fullHref}>
            {room === 'cinema'
              ? '全部影视与管理'
              : room === 'novel'
                ? '进入完整深夜书房与 64+ 书单'
                : room === 'music'
                  ? '进入完整黑胶唱片室与 64+ 曲库'
                  : room === 'gaming'
                    ? '进入完整街机与卡带收藏室'
                    : room === 'travel'
                      ? '地图与全部记录'
                      : room === 'food'
                        ? '进入完整风味手帐与私房食谱'
                        : room === 'studio'
                          ? '进入完整光影暗房画廊'
                          : '全部生命之光与管理'}
            {' '}
            <span aria-hidden="true">↗</span>
          </Link>
        </aside>
      )}

      {directory && (
        <div
          className="exhibition-directory-backdrop"
          role="presentation"
          onClick={(event) => { if (event.target === event.currentTarget) setDirectory(false); }}
        >
          <section className="exhibition-directory" role="dialog" aria-modal="true" aria-labelledby="exhibition-directory-title">
            <header>
              <div>
                <span className="exhibition-number">22 HALL FLOORPLAN · {openHallCount} / {HALL_REGISTRY.length} 座专馆已开放</span>
                <h2 id="exhibition-directory-title">全馆 22 展厅导览图</h2>
              </div>
              <button type="button" onClick={() => setDirectory(false)} aria-label="关闭展厅目录">×</button>
            </header>
            <p className="exhibition-directory-lead">
              全馆 {openHallCount} / {HALL_REGISTRY.length} 座一级专馆已实现大满贯开放：8 大立体展区可直接在 3D 大厅环游交互，全部 22 座专馆均可点击直达专属策展空间，并统一归档进人生长河与本地加密金库。
            </p>
            <div className="exhibition-directory-grid">
              {HALL_REGISTRY.map((hall) => {
                const open = hall.availability === 'available';
                const count = hall.code === 'cinema'
                  ? snapshot.cinema.length
                  : hall.code === 'novel'
                    ? snapshot.novel.length
                    : hall.code === 'music'
                      ? snapshot.music.length
                      : hall.code === 'gaming'
                        ? snapshot.gaming.length
                        : hall.code === 'travel'
                          ? snapshot.travel.length + snapshot.places.length
                          : hall.code === 'food'
                            ? snapshot.food.length
                            : isLifeLightHallCode(hall.code)
                              ? snapshot.lights.filter((l) => l.hallCode === hall.code).length
                              : isStudioHallCode(hall.code)
                                ? snapshot.studio.filter((w) => w.hallCode === hall.code).length
                                : (snapshot.hallMemoryCounts[hall.code] ?? 0);
                const subtitle = hall.code === 'self'
                  ? '01 人生全景与年度报告 · 已开放'
                  : hall.code === 'cinema'
                    ? '02 放映厅 · 已开放'
                    : hall.code === 'novel'
                      ? '03 深夜书房 · 已开放'
                      : hall.code === 'music'
                        ? '04 黑胶唱片室 · 已开放'
                        : hall.code === 'gaming'
                          ? '05 街机卡带室 · 已开放'
                          : hall.code === 'travel'
                            ? '06 3D 地球仪 · 已开放'
                            : isLifeLightHallCode(hall.code)
                              ? '生命之光星图 · 已开放'
                              : isStudioHallCode(hall.code)
                                ? '光影暗房画廊 · 已开放'
                                : hall.code === 'food'
                                  ? '11 风味手帐与食谱 · 已开放'
                                  : isObjectHallCode(hall.code)
                                    ? '器物美学馆 · 已开放'
                                    : hall.code === 'work'
                                      ? '16 职业编年馆 · 已开放'
                                      : hall.code === 'events'
                                        ? '17 现场票根馆 · 已开放'
                                        : hall.code === 'pets'
                                          ? '18 宠物陪伴馆 · 已开放'
                                          : hall.code === 'social'
                                            ? '19 同行者人物志 · 已开放'
                                            : hall.code === 'life'
                                              ? '20 日常栖居馆 · 已开放'
                                              : hall.code === 'experience'
                                                ? '21 人生经历馆 · 已开放'
                                                : hall.code === 'wishes'
                                                  ? '22 星愿灯塔馆 · 已开放'
                                                  : count > 0
                                                    ? `已有 ${count} 条记录 · 已开放`
                                                    : '已开放专馆';
                return (
                  <button
                    key={hall.code}
                    type="button"
                    data-open={open ? 'true' : 'false'}
                    data-has-records={count > 0 ? 'true' : 'false'}
                    onClick={() => {
                      if (hall.code === 'self') {
                        setDirectory(false);
                        window.location.assign('/self');
                        return;
                      }
                      if (isObjectHallCode(hall.code)) {
                        setDirectory(false);
                        window.location.assign('/objects');
                        return;
                      }
                      if (
                        hall.code === 'work'
                        || hall.code === 'events'
                        || hall.code === 'pets'
                        || hall.code === 'social'
                        || hall.code === 'life'
                        || hall.code === 'experience'
                        || hall.code === 'wishes'
                      ) {
                        setDirectory(false);
                        window.location.assign(`/${hall.code}`);
                        return;
                      }
                      if (
                        hall.code === 'cinema'
                        || hall.code === 'novel'
                        || hall.code === 'music'
                        || hall.code === 'gaming'
                        || hall.code === 'travel'
                        || hall.code === 'food'
                      ) {
                        enter(hall.code);
                      } else if (isLifeLightHallCode(hall.code)) {
                        setLifelightHall(hall.code);
                        if (room === 'lifelight') setDirectory(false);
                        else enter('lifelight');
                      } else if (isStudioHallCode(hall.code)) {
                        setStudioHall(hall.code);
                        if (room === 'studio') setDirectory(false);
                        else enter('studio');
                      } else {
                        setDirectory(false);
                        setQuickHallOverride(hall.code);
                        setQuickOpen(true);
                        return;
                      }
                      setDirectory(false);
                    }}
                  >
                    <div className="exhibition-directory-top">
                      <span className="exhibition-directory-num">{String(hall.sortOrder).padStart(2, '0')}</span>
                      {count > 0 ? <span className="exhibition-directory-badge">{count}</span> : null}
                    </div>
                    <strong>{hall.title}</strong>
                    <small>{subtitle}</small>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {status === 'ready' && (
        <nav id="exhibition-controls" className="exhibition-controls" aria-label="空间展馆导航">
          <button
            ref={returnButton}
            type="button"
            onClick={() => enter('lobby')}
            disabled={!settled || sceneState !== 'ready'}
            aria-current={room === 'lobby' ? 'page' : undefined}
          >
            大厅
          </button>
          <span aria-hidden="true" className="exhibition-divider" />
          <button
            type="button"
            onClick={() => enter('cinema')}
            disabled={!settled || sceneState !== 'ready'}
            aria-current={room === 'cinema' ? 'page' : undefined}
          >
            影视
          </button>
          <button
            type="button"
            onClick={() => enter('novel')}
            disabled={!settled || sceneState !== 'ready'}
            aria-current={room === 'novel' ? 'page' : undefined}
          >
            小说
          </button>
          <button
            type="button"
            onClick={() => enter('music')}
            disabled={!settled || sceneState !== 'ready'}
            aria-current={room === 'music' ? 'page' : undefined}
          >
            音乐
          </button>
          <button
            type="button"
            onClick={() => enter('gaming')}
            disabled={!settled || sceneState !== 'ready'}
            aria-current={room === 'gaming' ? 'page' : undefined}
          >
            游戏
          </button>
          <button
            type="button"
            onClick={() => enter('travel')}
            disabled={!settled || sceneState !== 'ready'}
            aria-current={room === 'travel' ? 'page' : undefined}
          >
            旅游
          </button>
          <button
            type="button"
            onClick={() => enter('food')}
            disabled={!settled || sceneState !== 'ready'}
            aria-current={room === 'food' ? 'page' : undefined}
          >
            美食
          </button>
          <button
            type="button"
            onClick={() => enter('lifelight')}
            disabled={!settled || sceneState !== 'ready'}
            aria-current={room === 'lifelight' ? 'page' : undefined}
          >
            生命之光
          </button>
          <button
            type="button"
            onClick={() => enter('studio')}
            disabled={!settled || sceneState !== 'ready'}
            aria-current={room === 'studio' ? 'page' : undefined}
          >
            画廊
          </button>
          <button
            type="button"
            onClick={() => setDirectory(!directory)}
            disabled={!settled || sceneState !== 'ready'}
            aria-expanded={directory}
          >
            全部展厅
          </button>
        </nav>
      )}

      {status === 'ready' && (
        <nav className="hall-mobile-dock exhibition-mobile-dock" aria-label="移动端展厅导航">
          <Link href="/" className="hall-dock-item" aria-current="page">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <path d="M3 10.5L12 4l9 6.5" /><path d="M5 10v9h14v-9" /><path d="M10 19v-5h4v5" />
            </svg>
            <span>展馆</span>
          </Link>
          <Link href="/cinema" className="hall-dock-item">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <rect x="3" y="5" width="18" height="14" rx="2" /><path d="M7 5v14M17 5v14M3 9h4M17 9h4M3 15h4M17 15h4" />
            </svg>
            <span>影视</span>
          </Link>
          <Link href="/travel" className="hall-dock-item">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3.6 9h16.8M3.6 15h16.8" />
            </svg>
            <span>旅游</span>
          </Link>
          <Link href="/lifelight" className="hall-dock-item">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <circle cx="12" cy="12" r="3.5" /><circle cx="12" cy="12" r="8" strokeDasharray="3 3" />
            </svg>
            <span>生命之光</span>
          </Link>
          <Link href="/timeline" className="hall-dock-item">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <path d="M5 6h14M5 12h10M5 18h14" />
            </svg>
            <span>时间线</span>
          </Link>
          <button
            type="button"
            className="hall-dock-item hall-dock-item--btn"
            aria-expanded={mobileMoreOpen}
            onClick={() => setMobileMoreOpen(true)}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <rect x="4" y="4" width="6.5" height="6.5" rx="1.2" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2" />
              <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2" />
            </svg>
            <span>全部展厅</span>
          </button>
        </nav>
      )}

      {mobileMoreOpen ? (
        <div
          className="hall-more-backdrop"
          role="presentation"
          onClick={(event) => { if (event.target === event.currentTarget) setMobileMoreOpen(false); }}
        >
          <section className="hall-more-sheet" role="dialog" aria-modal="true" aria-label="全部已开放展厅">
            <div className="hall-more-handle" aria-hidden="true" />
            <div className="hall-more-head">
              <div>
                <span>22 / 22 OPEN EXHIBITION HALLS</span>
                <h2>全馆 22 座专馆与档案</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setMobileMoreOpen(false)}>关闭</button>
            </div>
            <div className="hall-more-grid">
              <Link href="/self" className="hall-more-tile" onClick={() => setMobileMoreOpen(false)}>
                <span className="hall-more-tile-num">01 · SELF</span>
                <strong>我 · 策展主页</strong>
                <small>人生全景与年度海报</small>
              </Link>
              <Link href="/cinema" className="hall-more-tile" onClick={() => setMobileMoreOpen(false)}>
                <span className="hall-more-tile-num">02 · CINEMA</span>
                <strong>影视博物馆</strong>
                <small>128+ 片库与票根</small>
              </Link>
              <Link href="/novel" className="hall-more-tile" onClick={() => setMobileMoreOpen(false)}>
                <span className="hall-more-tile-num">03 · NOVEL</span>
                <strong>深夜书房</strong>
                <small>书脊藏书与金句墙</small>
              </Link>
              <Link href="/music" className="hall-more-tile" onClick={() => setMobileMoreOpen(false)}>
                <span className="hall-more-tile-num">04 · MUSIC</span>
                <strong>黑胶唱片室</strong>
                <small>唱机 · 歌单 · 现场票根</small>
              </Link>
              <Link href="/gaming" className="hall-more-tile" onClick={() => setMobileMoreOpen(false)}>
                <span className="hall-more-tile-num">05 · GAMING</span>
                <strong>街机卡带室</strong>
                <small>48+ 游戏 · 时长与白金</small>
              </Link>
              <Link href="/travel" className="hall-more-tile" onClick={() => setMobileMoreOpen(false)}>
                <span className="hall-more-tile-num">06 · TRAVEL</span>
                <strong>3D 地球仪</strong>
                <small>探索点亮与世界护照</small>
              </Link>
              <Link href="/lifelight" className="hall-more-tile" onClick={() => setMobileMoreOpen(false)}>
                <span className="hall-more-tile-num">07·08·15</span>
                <strong>生命之光</strong>
                <small>运动 · 才艺 · 学习星图</small>
              </Link>
              <Link href="/studio" className="hall-more-tile" onClick={() => setMobileMoreOpen(false)}>
                <span className="hall-more-tile-num">09·10 · STUDIO</span>
                <strong>光影画廊</strong>
                <small>摄影暗房与艺术装裱</small>
              </Link>
              <Link href="/food" className="hall-more-tile" onClick={() => setMobileMoreOpen(false)}>
                <span className="hall-more-tile-num">11 · FOOD</span>
                <strong>风味手帐</strong>
                <small>探店 · 私房食谱 · 寻味</small>
              </Link>
              <Link href="/objects" className="hall-more-tile" onClick={() => setMobileMoreOpen(false)}>
                <span className="hall-more-tile-num">12·13·14</span>
                <strong>器物美学馆</strong>
                <small>穿搭 · 收藏 · 科技器物</small>
              </Link>
              <Link href="/work" className="hall-more-tile" onClick={() => setMobileMoreOpen(false)}>
                <span className="hall-more-tile-num">16 · WORK</span>
                <strong>职业编年馆</strong>
                <small>工牌 · 行业与代表交付</small>
              </Link>
              <Link href="/events" className="hall-more-tile" onClick={() => setMobileMoreOpen(false)}>
                <span className="hall-more-tile-num">17 · EVENTS</span>
                <strong>现场票根馆</strong>
                <small>演唱会 · 展览 · 赛事票根</small>
              </Link>
              <Link href="/pets" className="hall-more-tile" onClick={() => setMobileMoreOpen(false)}>
                <span className="hall-more-tile-num">18 · PETS</span>
                <strong>宠物陪伴馆</strong>
                <small>伙伴肖像与日常节点</small>
              </Link>
              <Link href="/social" className="hall-more-tile" onClick={() => setMobileMoreOpen(false)}>
                <span className="hall-more-tile-num">19 · SOCIAL</span>
                <strong>同行者人物志</strong>
                <small>私密羁绊星轨与共同经历</small>
              </Link>
              <Link href="/life" className="hall-more-tile" onClick={() => setMobileMoreOpen(false)}>
                <span className="hall-more-tile-num">20 · LIFE</span>
                <strong>日常栖居馆</strong>
                <small>拍立得墙与日常烟火</small>
              </Link>
              <Link href="/experience" className="hall-more-tile" onClick={() => setMobileMoreOpen(false)}>
                <span className="hall-more-tile-num">21 · EXPERIENCE</span>
                <strong>人生经历馆</strong>
                <small>第一次 · 转折里程碑林</small>
              </Link>
              <Link href="/wishes" className="hall-more-tile" onClick={() => setMobileMoreOpen(false)}>
                <span className="hall-more-tile-num">22 · WISHES</span>
                <strong>星愿灯塔</strong>
                <small>跨馆愿望投影与人生清单</small>
              </Link>
              <Link href="/timeline" className="hall-more-tile" onClick={() => setMobileMoreOpen(false)}>
                <span className="hall-more-tile-num">21 · RIVER</span>
                <strong>人生长河</strong>
                <small>全馆流光时间线</small>
              </Link>
              <Link href="/backup" className="hall-more-tile" onClick={() => setMobileMoreOpen(false)}>
                <span className="hall-more-tile-num">VAULT</span>
                <strong>档案金库</strong>
                <small>本地加密备份与恢复</small>
              </Link>
            </div>
          </section>
        </div>
      ) : null}

      {cmdOpen ? (
        <CommandPalette
          open={cmdOpen}
          onClose={() => setCmdOpen(false)}
          onOpenQuickRecord={status === 'ready' && museum ? () => setQuickOpen(true) : undefined}
        />
      ) : null}

      {status === 'ready' && museum ? (
        <QuickRecordModal
          open={quickOpen}
          museumId={museum.id}
          timezoneId={profile?.timezoneId ?? 'Asia/Shanghai'}
          defaultHallCode={
            quickHallOverride
              ?? (room === 'cinema'
                ? 'cinema'
                : room === 'novel'
                  ? 'novel'
                  : room === 'music'
                    ? 'music'
                    : room === 'gaming'
                      ? 'gaming'
                      : room === 'travel'
                        ? 'travel'
                        : room === 'food'
                          ? 'food'
                          : room === 'studio'
                        ? (studioHall === 'all' ? 'photography' : studioHall)
                        : room === 'lifelight'
                          ? (lifelightHall === 'all' ? 'sports' : lifelightHall)
                          : 'life')
          }
          onClose={() => { setQuickOpen(false); setQuickHallOverride(null); }}
          onSaved={() => setRecordReload((value) => value + 1)}
        />
      ) : null}
    </main>
  );
}

function ExhibitMedia({ assetId }: { assetId: string }) {
  const [media, setMedia] = useState<{ url: string; kind: string } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    let url: string | null = null;
    void (async () => {
      const { store } = await getWebStore();
      const asset = await store.first<{ local_relative_path: string; asset_kind: string; mime_type: string }>(
        'SELECT local_relative_path, asset_kind, mime_type FROM media_asset WHERE id = ?',
        [assetId],
      );
      if (!asset) throw new Error('Missing asset');
      const blob = await readMediaBlob(asset.local_relative_path);
      if (!blob) throw new Error('Missing media');
      if (cancelled) return;
      url = URL.createObjectURL(new Blob([blob], { type: asset.mime_type }));
      setMedia({ url, kind: asset.asset_kind });
    })().catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [assetId]);
  if (failed) return <p>媒体暂不可用</p>;
  if (!media) return <p role="status">正在读取媒体…</p>;
  return media.kind === 'video'
    ? <video src={media.url} controls preload="metadata" aria-label="记录视频" />
    : <img src={media.url} alt="个人记录附件" />;
}
