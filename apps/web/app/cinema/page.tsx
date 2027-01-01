'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Check,
  Globe2,
  Heart,
  Plus,
  Search,
  Sparkles,
  Ticket,
} from 'lucide-react';
import {
  createUserCinemaWork,
  importViewingMedia,
  importWorkCover,
  listCinemaTimeline,
  persistCatalogResult,
  recordViewing,
  restoreViewing,
  setWorkRating,
  setWorkRelation,
  trashViewing,
  type CinemaPorts,
  type TimelineEntry,
} from '@lifemuseum/application';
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
import { HallShell } from '../../src/museum/hall-shell';
import { ShimmerActionButton } from '../../src/museum/ui/showcase-primitives';
import { CinemaThumbnailRail } from '../../src/museum/ui/subframe-motion';
import { SpoilerGuard } from '../../src/museum/spoiler-guard';
import { CinemaPoster } from '../../src/museum/cinema-poster';
import { resolveCinemaCover } from '../../src/museum/cover-resolver';
import { triggerLightBurst } from '../../src/museum/light-burst';
import {
  CINEMA_BOARDS,
  CINEMA_GENRES,
  CINEMA_LIBRARY,
  CINEMA_REGIONS,
  filterCinemaLibrary,
  findCinemaLibraryEntry,
  getCinemaBoard,
  libraryEntryToCatalogResult,
  syntheticPosterProfile,
  type CinemaBoardId,
  type CinemaLibraryEntry,
  type CinemaRegion,
} from '../../src/museum/cinema-library';
import {
  getSavedRemotePosterMap,
  getSavedTmdbKey,
  rememberRemotePoster,
  saveTmdbKey,
  searchTmdbWorks,
  tmdbItemToCatalogResult,
  type TmdbSearchItem,
} from '../../src/museum/tmdb-client';
import { useMuseum } from '../../src/museum/museum-provider';
import { getWebStore } from '../../src/museum/store-singleton';
import { createWebCinemaPorts } from '../../src/museum/cinema-ports';
import { readMediaBlob, webMediaFiles } from '../../src/storage/web-media-files';

type CinemaViewTab = 'library' | 'collection' | 'tickets';
type DecadeFilter = 'all' | '2020s' | '2010s' | '2000s' | 'classic';
type LibraryStatusFilter = 'all' | 'unwatched' | 'watched' | 'want_to_watch';
type LibrarySortMode = 'curated' | 'year_desc' | 'year_asc';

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
  rewatch: '重看',
  episode: '看到某集',
  partial: '看到一半',
};

const DECADE_LABELS: readonly { value: DecadeFilter; label: string }[] = [
  { value: 'all', label: '全部年代' },
  { value: '2020s', label: '2020s' },
  { value: '2010s', label: '2010s' },
  { value: '2000s', label: '2000s' },
  { value: 'classic', label: '经典老片' },
];

function nowLocalInput(): string {
  const now = new Date();
  const offset = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return offset.toISOString().slice(0, 16);
}

function formatDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium' }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toISOString().slice(0, 10);
  }
}

function formatDateTime(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toISOString().slice(0, 16);
  }
}

export default function CinemaPage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const portsRef = useRef<CinemaPorts | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // View & 2-Tier Board -> Genre filter state (defaults directly to structured Board + Catalog explorer!)
  const [activeTab, setActiveTab] = useState<CinemaViewTab>('library');
  const [boardFilter, setBoardFilter] = useState<CinemaBoardId>('all');
  const [typeFilter, setTypeFilter] = useState<WorkType | 'all'>('all');
  const [genreFilter, setGenreFilter] = useState<string>('all');
  const [regionFilter, setRegionFilter] = useState<CinemaRegion | 'all'>('all');
  const [decadeFilter, setDecadeFilter] = useState<DecadeFilter>('all');
  const [libStatusFilter, setLibStatusFilter] = useState<LibraryStatusFilter>('all');
  const [libSort, setLibSort] = useState<LibrarySortMode>('curated');
  const [heroReelIndex, setHeroReelIndex] = useState(0);
  const [heroReelInstant, setHeroReelInstant] = useState(false);
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState<WorkRelationState | 'all'>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'rating' | 'year'>('recent');

  // Museum data
  const [myWorks, setMyWorks] = useState<readonly CatalogWork[]>([]);
  const [relationsByWork, setRelationsByWork] = useState<ReadonlyMap<string, UserWorkRelation>>(new Map());
  const [coversByWork, setCoversByWork] = useState<ReadonlyMap<string, string>>(new Map());
  const [remotePosters, setRemotePosters] = useState<Record<string, string>>({});
  const [timeline, setTimeline] = useState<readonly TimelineEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly ViewingEvent[]>([]);

  // Active detail modal work
  const [selectedWork, setSelectedWork] = useState<CatalogWork | null>(null);
  const [selectedRelation, setSelectedRelation] = useState<UserWorkRelation | null>(null);
  const [selectedEvents, setSelectedEvents] = useState<readonly ViewingEvent[]>([]);
  const [mediaRevision, setMediaRevision] = useState(0);
  const [detailPosterSearching, setDetailPosterSearching] = useState(false);
  const [detailPosterCandidates, setDetailPosterCandidates] = useState<readonly { title: string; imageUrl: string }[]>([]);

  // Record viewing modal
  const [recordOpen, setRecordOpen] = useState(false);
  const [watchedAt, setWatchedAt] = useState(nowLocalInput);
  const [progressKind, setProgressKind] = useState<ProgressKind>('complete');
  const [progressValue, setProgressValue] = useState('');
  const [venue, setVenue] = useState('');
  const [companionNote, setCompanionNote] = useState('');
  const [reviewText, setReviewText] = useState('');
  const [spoiler, setSpoiler] = useState(false);

  // Custom work modal
  const [createOpen, setCreateOpen] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customOriginal, setCustomOriginal] = useState('');
  const [customType, setCustomType] = useState<WorkType>('movie');
  const [customYear, setCustomYear] = useState('');
  const [customState, setCustomState] = useState<WorkRelationState>('watched');
  const [customPosterFile, setCustomPosterFile] = useState<File | null>(null);
  const [customPosterPreview, setCustomPosterPreview] = useState<string | null>(null);
  const [customRemotePoster, setCustomRemotePoster] = useState<string | null>(null);
  const [posterCandidates, setPosterCandidates] = useState<readonly { title: string; imageUrl: string }[]>([]);
  const [posterSearching, setPosterSearching] = useState(false);

  // Optional TMDB live search
  const [tmdbKey, setTmdbKey] = useState('');
  const [tmdbDraft, setTmdbDraft] = useState('');
  const [tmdbModalOpen, setTmdbModalOpen] = useState(false);
  const [tmdbResults, setTmdbResults] = useState<readonly TmdbSearchItem[]>([]);
  const [tmdbLoading, setTmdbLoading] = useState(false);
  const [tmdbError, setTmdbError] = useState<string | null>(null);

  // Feedback & lightbox
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ urls: readonly string[]; index: number } | null>(null);

  useEffect(() => {
    setTmdbKey(getSavedTmdbKey());
    setRemotePosters(getSavedRemotePosterMap());
  }, []);

  useEffect(() => {
    if (!customPosterFile) {
      setCustomPosterPreview(null);
      return;
    }
    const url = URL.createObjectURL(customPosterFile);
    setCustomPosterPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [customPosterFile]);

  const ensurePorts = useCallback(async () => {
    if (!portsRef.current) portsRef.current = createWebCinemaPorts(await getWebStore());
    return portsRef.current;
  }, []);

  const refreshMuseum = useCallback(async (focusWorkId?: string) => {
    if (!museum || !profile) return;
    const ports = await ensurePorts();
    const [pairs, created, nextTimeline, nextTrashed, allBindings] = await Promise.all([
      ports.relations.listMuseumWorks(museum.id),
      ports.catalogWorks.listCreated(profile.id),
      listCinemaTimeline(ports, museum.id),
      ports.viewingEvents.listTrashed(museum.id),
      ports.mediaBindings.listByMuseum(museum.id),
    ]);

    const seen = new Map<string, CatalogWork>();
    const relMap = new Map<string, UserWorkRelation>();
    for (const pair of pairs) {
      seen.set(pair.work.id, pair.work);
      relMap.set(pair.work.id, pair.relation);
    }
    for (const work of created) if (!seen.has(work.id)) seen.set(work.id, work);

    const coverMap = new Map<string, string>();
    for (const binding of allBindings) {
      if (binding.entityType === 'catalog_work') coverMap.set(binding.entityId, binding.assetId);
    }

    setMyWorks([...seen.values()]);
    setRelationsByWork(relMap);
    setCoversByWork(coverMap);
    setTimeline(nextTimeline);
    setTrashed(nextTrashed);

    const targetId = focusWorkId ?? selectedWork?.id;
    if (targetId) {
      const work = seen.get(targetId) ?? await ports.catalogWorks.findById(targetId);
      if (work) {
        const rel = relMap.get(work.id) ?? await ports.relations.findByWork(museum.id, work.id);
        setSelectedWork(work);
        setSelectedRelation(rel);
        setSelectedEvents(rel ? await ports.viewingEvents.listByRelation(rel.id) : []);
      }
    }
  }, [ensurePorts, museum, profile, selectedWork?.id]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const paramWork = params?.get('work') ?? undefined;
    const paramQuery = params?.get('q');
    if (paramQuery) {
      setQuery(paramQuery);
      setActiveTab('library');
    }
    void refreshMuseum(paramWork).catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取影视数据失败');
    });
  }, [museumStatus, museum?.id, refreshMuseum]);

  // Optional TMDB live search debounce
  useEffect(() => {
    const trimmed = query.trim();
    if (!tmdbKey || !trimmed || activeTab !== 'library') {
      setTmdbResults([]);
      setTmdbError(null);
      setTmdbLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setTmdbLoading(true);
      setTmdbError(null);
      void searchTmdbWorks(trimmed, tmdbKey, controller.signal)
        .then((items) => {
          if (!controller.signal.aborted) {
            setTmdbResults(items);
            setTmdbLoading(false);
          }
        })
        .catch((cause: unknown) => {
          if (controller.signal.aborted) return;
          setTmdbError(cause instanceof Error ? cause.message : '联网片库检索失败');
          setTmdbLoading(false);
        });
    }, 360);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, tmdbKey, activeTab]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (event.key === '/' && !typing && !selectedWork && !createOpen && !tmdbModalOpen) {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (event.key === 'Escape') {
        if (recordOpen) return;
        if (createOpen) setCreateOpen(false);
        else if (tmdbModalOpen) setTmdbModalOpen(false);
        else if (selectedWork) setSelectedWork(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedWork, recordOpen, createOpen, tmdbModalOpen]);

  const watchCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of timeline) counts.set(entry.workId, (counts.get(entry.workId) ?? 0) + 1);
    return counts;
  }, [timeline]);

  const stateCounts = useMemo(() => {
    const counts: Record<WorkRelationState, number> = {
      watched: 0, watching: 0, want_to_watch: 0, paused: 0, dropped: 0,
    };
    for (const rel of relationsByWork.values()) counts[rel.relationState] += 1;
    return counts;
  }, [relationsByWork]);

  // Board item counts & watched counts per board
  const boardStats = useMemo(() => {
    const map = new Map<Exclude<CinemaBoardId, 'all'>, { total: number; watched: number }>();
    for (const b of CINEMA_BOARDS) map.set(b.id, { total: 0, watched: 0 });
    for (const item of CINEMA_LIBRARY) {
      const bid = getCinemaBoard(item);
      const cur = map.get(bid)!;
      cur.total += 1;
      if (relationsByWork.get(item.id)?.relationState === 'watched') cur.watched += 1;
    }
    return map;
  }, [relationsByWork]);

  // Per-genre counts for currently selected Board (so secondary genres dynamically reflect the chosen Board!)
  const genreCountsForBoard = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of CINEMA_LIBRARY) {
      if (boardFilter !== 'all' && getCinemaBoard(entry) !== boardFilter) continue;
      for (const g of entry.genres) {
        counts.set(g, (counts.get(g) ?? 0) + 1);
      }
    }
    return counts;
  }, [boardFilter]);

  const availableGenresForBoard = useMemo(() => {
    return CINEMA_GENRES.filter((g) => (genreCountsForBoard.get(g) ?? 0) > 0);
  }, [genreCountsForBoard]);

  const selectBoard = useCallback((nextBoard: CinemaBoardId) => {
    setActiveTab('library');
    setBoardFilter(nextBoard);
    if (nextBoard !== 'all' && genreFilter !== 'all') {
      const hasGenreInBoard = CINEMA_LIBRARY.some(
        (entry) => getCinemaBoard(entry) === nextBoard && entry.genres.includes(genreFilter),
      );
      if (!hasGenreInBoard) setGenreFilter('all');
    }
  }, [genreFilter]);

  useEffect(() => {
    setDetailPosterCandidates([]);
    setDetailPosterSearching(false);
  }, [selectedWork?.id]);

  const filteredLibrary = useMemo(() => {
    const base = filterCinemaLibrary({
      query,
      board: boardFilter,
      genre: genreFilter,
      region: regionFilter,
      decade: decadeFilter,
    });
    const byStatus = libStatusFilter === 'all'
      ? base
      : base.filter((entry) => {
          const rel = relationsByWork.get(entry.id)?.relationState;
          if (libStatusFilter === 'unwatched') return !rel;
          return rel === libStatusFilter;
        });
    if (libSort === 'year_desc') return [...byStatus].sort((a, b) => b.releaseYear - a.releaseYear);
    if (libSort === 'year_asc') return [...byStatus].sort((a, b) => a.releaseYear - b.releaseYear);
    return byStatus;
  }, [query, boardFilter, genreFilter, regionFilter, decadeFilter, libStatusFilter, libSort, relationsByWork]);

  const filteredCollection = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('zh-CN');
    const items = myWorks.filter((work) => {
      if (typeFilter !== 'all' && work.workType !== typeFilter) return false;
      const rel = relationsByWork.get(work.id);
      if (stateFilter !== 'all' && rel?.relationState !== stateFilter) return false;
      if (needle) {
        const lib = findCinemaLibraryEntry(work.id, work.title);
        const hay = `${work.title} ${work.originalTitle ?? ''} ${lib?.director ?? ''} ${lib?.genres.join(' ') ?? ''}`
          .toLocaleLowerCase('zh-CN');
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
    return [...items].sort((a, b) => {
      if (sortBy === 'rating') {
        const ra = relationsByWork.get(a.id)?.personalRating ?? -1;
        const rb = relationsByWork.get(b.id)?.personalRating ?? -1;
        if (rb !== ra) return rb - ra;
      }
      if (sortBy === 'year') {
        const ya = a.releaseYear ?? 0;
        const yb = b.releaseYear ?? 0;
        if (yb !== ya) return yb - ya;
      }
      return (watchCounts.get(b.id) ?? 0) - (watchCounts.get(a.id) ?? 0);
    });
  }, [myWorks, typeFilter, stateFilter, query, relationsByWork, sortBy, watchCounts]);

  useEffect(() => {
    setHeroReelIndex(0);
  }, [boardFilter]);

  // 5-Film Curated Cinema Reel for Subframe `thumbnail-index` Hero Spotlight
  const heroReelSlides = useMemo(() => {
    const curatedPool = boardFilter !== 'all'
      ? CINEMA_LIBRARY.filter((e) => getCinemaBoard(e) === boardFilter)
      : [
          'lib:movie:interstellar',
          'lib:movie:avengers-endgame',
          'lib:movie:spirited-away',
          'lib:movie:inception',
          'lib:movie:dune-2',
        ]
          .map((id) => CINEMA_LIBRARY.find((e) => e.id === id))
          .filter((x): x is CinemaLibraryEntry => Boolean(x));

    const slides: {
      id: string;
      title: string;
      imageUrl: string;
      isUserWork: boolean;
      work: CatalogWork | null;
      libraryEntry: CinemaLibraryEntry | null;
      latestViewing: TimelineEntry | null;
    }[] = [];
    const seen = new Set<string>();

    // Slot 0: user's latest watched or top-rated film if any
    if (timeline.length > 0) {
      const latest = [...timeline].sort((a, b) => b.watchedAt - a.watchedAt)[0]!;
      const work = myWorks.find((item) => item.id === latest.workId);
      if (work) {
        const lib = findCinemaLibraryEntry(work.id, work.title) ?? null;
        const img = remotePosters[work.id] ?? resolveCinemaCover(work.id, work.title, work.originalTitle);
        if (img) {
          seen.add(work.id);
          slides.push({
            id: work.id,
            title: work.title,
            imageUrl: img,
            isUserWork: true,
            work,
            libraryEntry: lib,
            latestViewing: latest,
          });
        }
      }
    } else if (myWorks.length > 0) {
      const top = [...myWorks].sort(
        (a, b) => (relationsByWork.get(b.id)?.personalRating ?? 0) - (relationsByWork.get(a.id)?.personalRating ?? 0),
      )[0]!;
      const lib = findCinemaLibraryEntry(top.id, top.title) ?? null;
      const img = remotePosters[top.id] ?? resolveCinemaCover(top.id, top.title, top.originalTitle);
      if (img) {
        seen.add(top.id);
        slides.push({
          id: top.id,
          title: top.title,
          imageUrl: img,
          isUserWork: true,
          work: top,
          libraryEntry: lib,
          latestViewing: null,
        });
      }
    }

    for (const entry of curatedPool) {
      if (slides.length >= 5) break;
      if (seen.has(entry.id)) continue;
      const img = remotePosters[entry.id] ?? resolveCinemaCover(entry.id, entry.title, entry.originalTitle);
      if (!img) continue;
      seen.add(entry.id);
      const savedWork = myWorks.find((w) => w.id === entry.id) ?? null;
      slides.push({
        id: entry.id,
        title: entry.title,
        imageUrl: img,
        isUserWork: Boolean(savedWork),
        work: savedWork,
        libraryEntry: entry,
        latestViewing: null,
      });
    }

    if (slides.length === 0) {
      const fallback = CINEMA_LIBRARY[0]!;
      slides.push({
        id: fallback.id,
        title: fallback.title,
        imageUrl: resolveCinemaCover(fallback.id, fallback.title, fallback.originalTitle) ?? '',
        isUserWork: false,
        work: null,
        libraryEntry: fallback,
        latestViewing: null,
      });
    }
    return slides;
  }, [timeline, myWorks, relationsByWork, boardFilter, remotePosters]);

  const activeReelIndex = Math.min(heroReelIndex, heroReelSlides.length - 1);
  const activeSlide = heroReelSlides[activeReelIndex]!;

  // Featured hero spotlight driven by the active thumbnail slide
  const heroSpotlight = useMemo(() => {
    if (activeSlide.isUserWork && activeSlide.work) {
      return {
        isUserWork: true as const,
        work: activeSlide.work,
        libraryEntry: activeSlide.libraryEntry,
        relation: relationsByWork.get(activeSlide.work.id) ?? null,
        latestViewing: activeSlide.latestViewing,
      };
    }
    return {
      isUserWork: false as const,
      work: null,
      libraryEntry: activeSlide.libraryEntry ?? CINEMA_LIBRARY[0]!,
      relation: null,
      latestViewing: null,
    };
  }, [activeSlide, relationsByWork]);

  const heroPalette = heroSpotlight.libraryEntry?.palette
    ?? (heroSpotlight.work
      ? syntheticPosterProfile(heroSpotlight.work.title, heroSpotlight.work.workType).palette
      : CINEMA_LIBRARY[0]!.palette);

  const BOARD_POSTER_SAMPLES: Record<Exclude<CinemaBoardId, 'all'>, readonly string[]> = {
    movie: ['lib:movie:interstellar', 'lib:movie:avengers-endgame', 'lib:movie:spirited-away'],
    series: ['lib:series:the-knockout', 'lib:series:joy-of-life', 'lib:series:long-season'],
    variety: ['lib:variety:whos-the-murderer', 'lib:variety:happily-ever-after', 'lib:variety:big-band'],
    jp_anime: ['lib:anime:aot', 'lib:anime:demon-slayer', 'lib:anime:one-piece'],
    cn_anime: ['lib:anime:mortal-journey', 'lib:anime:nezha-1', 'lib:anime:battle-through-heavens'],
    doc_short: ['lib:documentary:planet-earth', 'lib:documentary:bite-of-china', 'lib:short_drama:escape-british-museum'],
  };

  function resetRecordForm() {
    setWatchedAt(nowLocalInput());
    setProgressKind('complete');
    setProgressValue('');
    setVenue('');
    setCompanionNote('');
    setReviewText('');
    setSpoiler(false);
  }

  async function openCatalogEntry(entry: CinemaLibraryEntry, openTicketEditor = false) {
    if (!museum) return;
    setBusy(true);
    setError(null);
    try {
      const ports = await ensurePorts();
      const workId = await persistCatalogResult(ports, libraryEntryToCatalogResult(entry));
      const work = await ports.catalogWorks.findById(workId);
      const rel = await ports.relations.findByWork(museum.id, workId);
      setSelectedWork(work);
      setSelectedRelation(rel);
      setSelectedEvents(rel ? await ports.viewingEvents.listByRelation(rel.id) : []);
      if (openTicketEditor) {
        resetRecordForm();
        setRecordOpen(true);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '打开作品失败');
    } finally {
      setBusy(false);
    }
  }

  async function quickAddLibraryEntry(entry: CinemaLibraryEntry, state: WorkRelationState) {
    if (!museum) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = await ensurePorts();
      const workId = await persistCatalogResult(ports, libraryEntryToCatalogResult(entry));
      await setWorkRelation(ports, { museumId: museum.id, catalogWorkId: workId, state });
      setMessage(`已将《${entry.title}》收入我的放映厅 · ${RELATION_LABELS[state]}`);
      if (state === 'watched') {
        triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.42, [entry.palette[2], '#ffd573', '#fff4d4']);
      }
      await refreshMuseum();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '加入放映厅失败');
    } finally {
      setBusy(false);
    }
  }

  async function openTmdbItem(item: TmdbSearchItem, autoState?: WorkRelationState) {
    if (!museum) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = await ensurePorts();
      const workId = await persistCatalogResult(ports, tmdbItemToCatalogResult(item));
      if (item.posterUrl) {
        rememberRemotePoster(workId, item.posterUrl);
        setRemotePosters(getSavedRemotePosterMap());
      }
      if (autoState) {
        await setWorkRelation(ports, { museumId: museum.id, catalogWorkId: workId, state: autoState });
        setMessage(`已将《${item.title}》收入放映厅 · ${RELATION_LABELS[autoState]}`);
        await refreshMuseum();
      } else {
        await refreshMuseum(workId);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '导入作品失败');
    } finally {
      setBusy(false);
    }
  }

  async function openExistingWork(work: CatalogWork, openTicketEditor = false) {
    if (!museum) return;
    const ports = await ensurePorts();
    const rel = relationsByWork.get(work.id) ?? await ports.relations.findByWork(museum.id, work.id);
    setSelectedWork(work);
    setSelectedRelation(rel);
    setSelectedEvents(rel ? await ports.viewingEvents.listByRelation(rel.id) : []);
    if (openTicketEditor) {
      resetRecordForm();
      setRecordOpen(true);
    }
  }

  async function handleRelationChange(state: WorkRelationState) {
    if (!museum || !selectedWork) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = await ensurePorts();
      const rel = await setWorkRelation(ports, { museumId: museum.id, catalogWorkId: selectedWork.id, state });
      setSelectedRelation(rel);
      setMessage(`已标记《${selectedWork.title}》为「${RELATION_LABELS[state]}」`);
      await refreshMuseum(selectedWork.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存状态失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleRatingChange(score: number) {
    if (!museum || !selectedWork) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = await ensurePorts();
      let rel = selectedRelation;
      if (!rel) {
        rel = await setWorkRelation(ports, { museumId: museum.id, catalogWorkId: selectedWork.id, state: 'watched' });
      }
      const nextRating = rel.personalRating === score ? null : score;
      const updated = await setWorkRating(ports, {
        museumId: museum.id,
        catalogWorkId: selectedWork.id,
        rating: nextRating,
      });
      setSelectedRelation(updated);
      setMessage(nextRating === null ? '已清除个人评分' : `已评分 ${nextRating} / 10`);
      await refreshMuseum(selectedWork.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存评分失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleUploadWorkCover(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !museum || !selectedWork) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = await ensurePorts();
      await importWorkCover(ports, {
        museumId: museum.id,
        catalogWorkId: selectedWork.id,
        source: file,
        files: webMediaFiles,
      });
      setMessage('已更新作品专属海报');
      await refreshMuseum(selectedWork.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '更换海报失败');
    } finally {
      setBusy(false);
    }
  }

  function openRecordModal() {
    resetRecordForm();
    setRecordOpen(true);
  }

  function closeRecordModal() {
    const dirty = Boolean(reviewText.trim() || venue.trim() || progressValue.trim() || companionNote.trim());
    if (dirty && !window.confirm('当前观看记录尚未保存，确定放弃吗？')) return;
    setRecordOpen(false);
  }

  async function handleSaveViewing(event: FormEvent) {
    event.preventDefault();
    if (!museum || !selectedWork) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = await ensurePorts();
      let rel = selectedRelation;
      if (!rel) {
        rel = await setWorkRelation(ports, { museumId: museum.id, catalogWorkId: selectedWork.id, state: 'watched' });
      }
      const timestamp = Date.parse(watchedAt);
      if (!Number.isFinite(timestamp)) throw new Error('请选择有效的观看时间');
      await recordViewing(ports, {
        relationId: rel.id,
        museumId: museum.id,
        workTitle: selectedWork.title,
        watchedAt: timestamp,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
        progressKind,
        progressValue: progressValue.trim() || null,
        venue: venue.trim() || null,
        companionNote: companionNote.trim() || null,
        reviewText: reviewText.trim() || null,
        spoilerLevel: spoiler ? 'contains_spoilers' : 'none',
      });
      setRecordOpen(false);
      setMessage(`已保存《${selectedWork.title}》的观看票根`);
      triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.4, ['#ffd573', '#f07b6a', '#fff4d4']);
      await refreshMuseum(selectedWork.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存观看失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleViewingMedia(eventId: string, event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!museum || files.length === 0) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = await ensurePorts();
      for (const file of files) {
        await importViewingMedia(ports, {
          museumId: museum.id,
          eventId,
          source: file,
          files: webMediaFiles,
        });
      }
      setMediaRevision((n) => n + 1);
      setMessage(`已附加 ${files.length} 个观影截图/票根附件`);
      await refreshMuseum(selectedWork?.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '上传截图失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleTrashViewing(eventId: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = await ensurePorts();
      await trashViewing(ports, eventId);
      setMessage('已移入垃圾箱');
      await refreshMuseum(selectedWork?.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '操作失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleRestoreViewing(eventId: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = await ensurePorts();
      await restoreViewing(ports, eventId);
      setMessage('已从垃圾箱恢复');
      await refreshMuseum(selectedWork?.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '恢复失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateCustom(event: FormEvent) {
    event.preventDefault();
    if (!museum || !profile) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const year = customYear.trim() ? Number(customYear.trim()) : null;
      if (year !== null && (!Number.isInteger(year) || year < 1888 || year > 2100)) {
        throw new Error('年份请填写 1888 到 2100 之间的整数');
      }
      const ports = await ensurePorts();
      const work = await createUserCinemaWork(ports, {
        title: customTitle,
        originalTitle: customOriginal.trim() || null,
        workType: customType,
        ownerProfileId: profile.id,
        releaseYear: year,
      });
      await setWorkRelation(ports, { museumId: museum.id, catalogWorkId: work.id, state: customState });
      if (customPosterFile) {
        await importWorkCover(ports, {
          museumId: museum.id,
          catalogWorkId: work.id,
          source: customPosterFile,
          files: webMediaFiles,
        });
      } else if (customRemotePoster) {
        rememberRemotePoster(work.id, customRemotePoster);
        setRemotePosters(getSavedRemotePosterMap());
      }
      setCreateOpen(false);
      setCustomTitle('');
      setCustomOriginal('');
      setCustomYear('');
      setCustomPosterFile(null);
      setCustomRemotePoster(null);
      setPosterCandidates([]);
      setActiveTab('collection');
      setMessage(`已添加自定义作品《${work.title}》`);
      await refreshMuseum(work.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '添加作品失败');
    } finally {
      setBusy(false);
    }
  }

  if (museumStatus !== 'ready' || !museum) {
    return (
      <HallShell hall="cinema" index="02" title="影视" lead="每一部看过的作品，都有属于你的银幕光影与观看时刻。" wide>
        <section className="hall-section">
          <p className="empty">
            {museumStatus === 'loading' ? '正在打开放映厅' : '还没有博物馆。'}
            {' '}
            <Link href="/" className="text-link">回到展馆</Link>
          </p>
        </section>
      </HallShell>
    );
  }

  const selectedEntry = selectedWork ? findCinemaLibraryEntry(selectedWork.id, selectedWork.title) : null;
  const selectedPalette = selectedEntry?.palette
    ?? (selectedWork ? syntheticPosterProfile(selectedWork.title, selectedWork.workType).palette : CINEMA_LIBRARY[0]!.palette);
  const selectedDetailCoverUrl = selectedWork
    ? (remotePosters[selectedWork.id] ?? resolveCinemaCover(selectedWork.id, selectedWork.title, selectedWork.originalTitle))
    : null;
  const currentBoardSpec = boardFilter === 'all' ? null : CINEMA_BOARDS.find((b) => b.id === boardFilter) ?? null;

  return (
    <HallShell
      hall="cinema"
      index="02"
      title="影视典藏与六大放映板块"
      lead={`内置 ${CINEMA_LIBRARY.length} 部家喻户晓的电影、电视剧、综艺、日漫、国漫与纪录片；按板块与细分类型一眼回想看过的人生光影，一键点亮海报与票根。`}
      wide
      compactHead
      onQuickSaved={() => { void refreshMuseum(); }}
    >
      {/* Immersive 5-Film Cinema Reel Hero Spotlight (Subframe thumbnail-index crossfade) */}
      <section
        className="cm-hero cm-hero--reel"
        data-calm={heroReelInstant ? 'true' : undefined}
        style={{
          ['--hero-c0' as string]: heroPalette[0],
          ['--hero-c1' as string]: heroPalette[1],
          ['--hero-c2' as string]: heroPalette[2],
        }}
        aria-label="放映厅精选"
      >
        <div className="cm-hero-reel-stack" aria-hidden="true">
          {heroReelSlides.map((slide, idx) => (
            <img
              key={slide.id}
              src={slide.imageUrl}
              alt=""
              className="cm-hero-reel-bg"
              style={{
                opacity: idx === activeReelIndex ? 0.34 : 0,
                transform: `scale(${idx === activeReelIndex ? 1.04 : 1.08})`,
              }}
            />
          ))}
        </div>
        <div className="cm-hero-backdrop" aria-hidden="true" />
        <div className="cm-hero-inner cm-hero-inner--with-rail">
          <div className="cm-hero-poster-wrap">
            {heroSpotlight.isUserWork && heroSpotlight.work ? (
              <CinemaPoster
                workId={heroSpotlight.work.id}
                title={heroSpotlight.work.title}
                originalTitle={heroSpotlight.work.originalTitle}
                workType={heroSpotlight.work.workType}
                releaseYear={heroSpotlight.work.releaseYear}
                entry={heroSpotlight.libraryEntry}
                coverAssetId={coversByWork.get(heroSpotlight.work.id) ?? null}
                remotePosterUrl={remotePosters[heroSpotlight.work.id] ?? null}
                size="lg"
              />
            ) : (
              <CinemaPoster
                workId={heroSpotlight.libraryEntry.id}
                title={heroSpotlight.libraryEntry.title}
                originalTitle={heroSpotlight.libraryEntry.originalTitle}
                workType={heroSpotlight.libraryEntry.workType}
                releaseYear={heroSpotlight.libraryEntry.releaseYear}
                entry={heroSpotlight.libraryEntry}
                size="lg"
              />
            )}
          </div>

          <div className="cm-hero-copy">
            <div className="cm-hero-eyebrow">
              <span>02 · 私人放映厅</span>
              <span>·</span>
              <span>
                {heroSpotlight.isUserWork ? '最近驻足的银幕' : '精选作品 · 点击即可标记看过'}
              </span>
            </div>
            <h2 className="cm-hero-title">
              {heroSpotlight.isUserWork && heroSpotlight.work
                ? heroSpotlight.work.title
                : heroSpotlight.libraryEntry.title}
            </h2>
            <p className="cm-hero-meta">
              {heroSpotlight.libraryEntry ? (
                <>
                  <span>{TYPE_LABELS[heroSpotlight.libraryEntry.workType]}</span>
                  <span>{heroSpotlight.libraryEntry.releaseYear}</span>
                  <span>{heroSpotlight.libraryEntry.region}</span>
                  <span>{heroSpotlight.libraryEntry.genres.join(' / ')}</span>
                  <span>主创：{heroSpotlight.libraryEntry.director}</span>
                </>
              ) : heroSpotlight.work ? (
                <>
                  <span>{TYPE_LABELS[heroSpotlight.work.workType]}</span>
                  {heroSpotlight.work.releaseYear ? <span>{heroSpotlight.work.releaseYear}</span> : null}
                </>
              ) : null}
            </p>
            <p className="cm-hero-quote">
              {heroSpotlight.latestViewing?.reviewText && heroSpotlight.latestViewing.spoilerLevel !== 'contains_spoilers'
                ? `“${heroSpotlight.latestViewing.reviewText.slice(0, 120)}”`
                : heroSpotlight.libraryEntry?.tagline
                  ? `“${heroSpotlight.libraryEntry.tagline}”`
                  : '每一部留在馆里的作品，都是人生某个时期的切面。'}
            </p>

            <div className="cm-hero-stats">
              <div className="cm-stat">
                <strong>{CINEMA_LIBRARY.length}</strong>
                <span>内置影视库</span>
              </div>
              <div className="cm-stat">
                <strong>{stateCounts.watched}</strong>
                <span>已看过</span>
              </div>
              <div className="cm-stat">
                <strong>{myWorks.length}</strong>
                <span>我的馆藏</span>
              </div>
              <div className="cm-stat">
                <strong>{timeline.length}</strong>
                <span>观影票根</span>
              </div>
            </div>

            <div className="cm-hero-actions">
              {heroSpotlight.isUserWork && heroSpotlight.work ? (
                <ShimmerActionButton
                  type="button"
                  variant="gold"
                  icon={<Sparkles size={15} />}
                  onClick={() => void openExistingWork(heroSpotlight.work!)}
                >
                  进入《{heroSpotlight.work.title}》档案
                </ShimmerActionButton>
              ) : (
                <>
                  <ShimmerActionButton
                    type="button"
                    variant="gold"
                    icon={<Check size={15} strokeWidth={2.5} />}
                    disabled={busy}
                    onClick={() => void quickAddLibraryEntry(heroSpotlight.libraryEntry, 'watched')}
                  >
                    我看过《{heroSpotlight.libraryEntry.title}》
                  </ShimmerActionButton>
                  <ShimmerActionButton
                    type="button"
                    variant="aurora"
                    icon={<Ticket size={15} />}
                    disabled={busy}
                    onClick={() => void openCatalogEntry(heroSpotlight.libraryEntry)}
                  >
                    查看详情与写票根
                  </ShimmerActionButton>
                </>
              )}
              <ShimmerActionButton
                type="button"
                variant="glass"
                icon={<Plus size={15} />}
                onClick={() => {
                  setCustomTitle(query.trim());
                  setCreateOpen(true);
                }}
              >
                自建影视与海报
              </ShimmerActionButton>
              <button
                type="button"
                className="btn btn--quiet"
                onClick={() => {
                  setTmdbDraft(tmdbKey);
                  setTmdbModalOpen(true);
                }}
              >
                <Globe2 size={14} aria-hidden="true" />
                <span>{tmdbKey ? '联网片库：已开启' : '联网片库设置'}</span>
              </button>
            </div>
          </div>

          <CinemaThumbnailRail
            slides={heroReelSlides.map((s) => ({ id: s.id, title: s.title, imageUrl: s.imageUrl }))}
            currentIndex={activeReelIndex}
            onSelect={(idx, immediate) => {
              setHeroReelInstant(immediate);
              setHeroReelIndex(idx);
            }}
          />
        </div>
      </section>

      {message ? <p className="notice notice--ok" role="status">{message}</p> : null}
      {error ? <p className="notice notice--error" role="alert">{error}</p> : null}

      {/* Cinema Mode Switcher & Search */}
      <section className="cm-workspace" aria-label="影视展厅工作台">
        <div className="cm-topbar">
          <div className="cm-mode-tabs" role="tablist" aria-label="视图切换">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'library'}
              onClick={() => setActiveTab('library')}
            >
              六大板块影视库<small>{CINEMA_LIBRARY.length}</small>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'collection'}
              onClick={() => setActiveTab('collection')}
            >
              我的放映厅<small>{myWorks.length}</small>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'tickets'}
              onClick={() => setActiveTab('tickets')}
            >
              票根时间线<small>{timeline.length}</small>
            </button>
          </div>

          <div className="cm-search-box">
            <label className="sr-only" htmlFor="cinema-query">搜索片名、导演、题材或年份</label>
            <input
              ref={searchInputRef}
              id="cinema-query"
              type="search"
              value={query}
              placeholder={
                activeTab === 'library'
                  ? `搜索 ${CINEMA_LIBRARY.length} 部影视：复仇者联盟、凡人修仙传、狂飙、招魂、火影…（/）`
                  : '在我的放映厅搜索片名或导演…（/）'
              }
              onChange={(event) => setQuery(event.target.value)}
            />
            {query ? (
              <button type="button" className="search-clear" aria-label="清空搜索" onClick={() => setQuery('')}>
                ×
              </button>
            ) : null}
          </div>
        </div>

        {/* TAB 1: Compact Single-Row 6-Board Selector -> Scrollable Genre & Filter Bar -> Real Poster Wall */}
        {activeTab === 'library' ? (
          <div className="cm-explorer-stack cm-explorer-stack--streamlined">
            {/* Compact 6-Board Horizontal Fanned-Poster Strip */}
            <div className="cm-board-strip-wrap" aria-label="六大影视板块">
              <div className="cm-board-strip" role="group" aria-label="影视大板块选择">
                {CINEMA_BOARDS.map((board) => {
                  const st = boardStats.get(board.id) ?? { total: 0, watched: 0 };
                  const active = boardFilter === board.id;
                  const sampleCovers = BOARD_POSTER_SAMPLES[board.id]
                    .slice(0, 2)
                    .map((sid) => resolveCinemaCover(sid))
                    .filter((u): u is string => Boolean(u));
                  return (
                    <button
                      key={board.id}
                      type="button"
                      className="cm-board-pill-card"
                      aria-pressed={active}
                      onClick={() => selectBoard(active ? 'all' : board.id)}
                    >
                      {sampleCovers.length > 0 ? (
                        <div className="cm-board-mini-stack" aria-hidden="true">
                          {sampleCovers.map((src, idx) => (
                            <img key={src} src={src} alt="" className={`cm-mini-poster cm-mini-poster--${idx}`} loading="lazy" />
                          ))}
                        </div>
                      ) : null}
                      <div className="cm-board-mini-copy">
                        <strong>{board.title}</strong>
                        <span>{st.watched > 0 ? `${st.watched}/${st.total} 已看` : `${st.total} 部`}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Unified Single-Row Genre Ribbon + Status / Region / Decade / Sort Controls */}
            <div className="cm-filter-ribbon-deck" aria-label="题材与状态筛选">
              <div className="cm-genre-ribbon" role="group" aria-label="题材筛选">
                <button
                  type="button"
                  className="cm-genre-pill"
                  aria-pressed={genreFilter === 'all'}
                  onClick={() => setGenreFilter('all')}
                >
                  <span>全部题材</span>
                  <small>
                    {boardFilter === 'all'
                      ? CINEMA_LIBRARY.length
                      : (boardStats.get(boardFilter)?.total ?? 0)}
                  </small>
                </button>
                {availableGenresForBoard.map((genre) => {
                  const cnt = genreCountsForBoard.get(genre) ?? 0;
                  const active = genreFilter === genre;
                  return (
                    <button
                      key={genre}
                      type="button"
                      className="cm-genre-pill"
                      aria-pressed={active}
                      onClick={() => setGenreFilter(active ? 'all' : genre)}
                    >
                      <span>{genre}</span>
                      <small>{cnt}</small>
                    </button>
                  );
                })}
              </div>

              <div className="cm-filter-subbar">
                <div className="cm-status-seg" role="group" aria-label="观看状态过滤">
                  {([
                    ['all', '全部'],
                    ['unwatched', '未标记'],
                    ['watched', '已看过'],
                    ['want_to_watch', '想看'],
                  ] as const).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      aria-pressed={libStatusFilter === val}
                      onClick={() => setLibStatusFilter(val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="cm-sub-filters">
                  <label className="cm-select-inline">
                    <span>地区</span>
                    <select value={regionFilter} onChange={(e) => setRegionFilter(e.target.value as CinemaRegion | 'all')}>
                      <option value="all">全部地区</option>
                      {CINEMA_REGIONS.map((region) => <option key={region} value={region}>{region}</option>)}
                    </select>
                  </label>
                  <label className="cm-select-inline">
                    <span>年代</span>
                    <select value={decadeFilter} onChange={(e) => setDecadeFilter(e.target.value as DecadeFilter)}>
                      {DECADE_LABELS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                    </select>
                  </label>
                  <label className="cm-select-inline">
                    <span>排序</span>
                    <select value={libSort} onChange={(e) => setLibSort(e.target.value as LibrarySortMode)}>
                      <option value="curated">策展顺序</option>
                      <option value="year_desc">年份最新</option>
                      <option value="year_asc">经典优先</option>
                    </select>
                  </label>
                  {(boardFilter !== 'all' || genreFilter !== 'all' || regionFilter !== 'all' || decadeFilter !== 'all' || libStatusFilter !== 'all' || libSort !== 'curated' || query) ? (
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => {
                        setBoardFilter('all');
                        setGenreFilter('all');
                        setRegionFilter('all');
                        setDecadeFilter('all');
                        setLibStatusFilter('all');
                        setLibSort('curated');
                        setQuery('');
                      }}
                    >
                      重置筛选
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Optional TMDB live search results */}
            {tmdbKey && query.trim() ? (
              <div className="cm-tmdb-section">
                <div className="hall-section-head">
                  <h3 className="hall-label">全球联网片库检索（TMDB）</h3>
                  <span className="hall-count">{tmdbLoading ? '检索中…' : `${tmdbResults.length} 条`}</span>
                </div>
                {tmdbError ? <p className="notice notice--error">{tmdbError}</p> : null}
                {tmdbResults.length > 0 ? (
                  <div className="cm-poster-grid">
                    {tmdbResults.slice(0, 12).map((item) => {
                      const savedRel = relationsByWork.get(item.id);
                      return (
                        <article className="cm-card" key={item.id}>
                          <button type="button" className="cm-card-hit" onClick={() => void openTmdbItem(item)}>
                            <CinemaPoster
                              workId={item.id}
                              title={item.title}
                              originalTitle={item.originalTitle}
                              workType={item.workType}
                              releaseYear={item.releaseYear}
                              remotePosterUrl={item.posterUrl}
                            />
                            {savedRel ? (
                              <span className="cm-ribbon" data-state={savedRel.relationState}>
                                {RELATION_LABELS[savedRel.relationState]}
                              </span>
                            ) : null}
                          </button>
                          <div className="cm-card-foot">
                            <strong>{item.title}</strong>
                            <span>{TYPE_LABELS[item.workType]}{item.releaseYear ? ` · ${item.releaseYear}` : ''}</span>
                            <div className="cm-card-action-bar">
                              <button
                                type="button"
                                className="cm-act-btn cm-act-btn--gold"
                                aria-pressed={savedRel?.relationState === 'watched'}
                                disabled={busy}
                                onClick={() => void openTmdbItem(item, 'watched')}
                              >
                                {savedRel?.relationState === 'watched' ? '✓ 已看' : '✓ 看过'}
                              </button>
                              <button
                                type="button"
                                className="cm-act-btn"
                                aria-pressed={savedRel?.relationState === 'want_to_watch'}
                                disabled={busy}
                                onClick={() => void openTmdbItem(item, 'want_to_watch')}
                              >
                                ♡ 想看
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* LEVEL 3: Recognizable Works Catalog Wall */}
            <div className="cm-tier-box" aria-label="影视资料库海报墙">
              <div className="cm-tier-head">
                <div>
                  <h3>
                    {currentBoardSpec ? currentBoardSpec.title : '全部片单'}
                    {genreFilter !== 'all' ? ` · ${genreFilter}` : ''}
                  </h3>
                </div>
                <span className="hall-count">共 {filteredLibrary.length} 部作品 · 点击「看过」即可收入馆藏</span>
              </div>

              {filteredLibrary.length === 0 ? (
                <div className="cm-empty-card">
                  <p>当前筛选下未找到匹配「{query || genreFilter}」的作品，你可以直接手动创建并上传海报。</p>
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => {
                      setCustomTitle(query.trim());
                      setCreateOpen(true);
                    }}
                  >
                    + 手动添加「{query.trim() || '新作品'}」并上传海报
                  </button>
                </div>
              ) : (
                <div className="cm-poster-grid">
                  {filteredLibrary.map((entry) => {
                    const savedRel = relationsByWork.get(entry.id);
                    const count = watchCounts.get(entry.id) ?? 0;
                    const isWatched = savedRel?.relationState === 'watched';
                    const isWant = savedRel?.relationState === 'want_to_watch';

                    return (
                      <article
                        className="cm-card"
                        key={entry.id}
                        data-watched={isWatched ? 'true' : undefined}
                        style={{ ['--card-glow' as string]: entry.palette[2] }}
                      >
                        <div className="cm-card-stage">
                          <button
                            type="button"
                            className="cm-card-hit"
                            onClick={() => void openCatalogEntry(entry)}
                          >
                            <CinemaPoster
                              workId={entry.id}
                              title={entry.title}
                              originalTitle={entry.originalTitle}
                              workType={entry.workType}
                              releaseYear={entry.releaseYear}
                              entry={entry}
                              coverAssetId={coversByWork.get(entry.id) ?? null}
                              remotePosterUrl={remotePosters[entry.id] ?? null}
                            />
                            {savedRel ? (
                              <span className="cm-ribbon" data-state={savedRel.relationState}>
                                {RELATION_LABELS[savedRel.relationState]}
                                {savedRel.personalRating ? ` · ★${savedRel.personalRating}` : ''}
                              </span>
                            ) : null}
                            <div className="cm-card-hover-info" aria-hidden="true">
                              <p>{entry.tagline}</p>
                              <span>{entry.genres.slice(0, 3).join(' · ')}</span>
                            </div>
                          </button>
                        </div>

                        <div className="cm-card-foot">
                          <strong>{entry.title}</strong>
                          <span>
                            {entry.releaseYear} · {entry.region} · {entry.genres.slice(0, 2).join('/')}
                            {count > 0 ? ` · ${count}次` : ''}
                          </span>
                          <div className="cm-card-action-bar cm-card-action-bar--clean">
                            <button
                              type="button"
                              className="cm-act-btn cm-act-btn--gold"
                              aria-pressed={isWatched}
                              disabled={busy}
                              onClick={() => void quickAddLibraryEntry(entry, 'watched')}
                            >
                              <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                              <span>{isWatched ? '已看' : '看过'}</span>
                            </button>
                            <button
                              type="button"
                              className="cm-act-btn"
                              aria-pressed={isWant}
                              disabled={busy}
                              onClick={() => void quickAddLibraryEntry(entry, 'want_to_watch')}
                            >
                              <Heart size={12} strokeWidth={2.1} aria-hidden="true" />
                              <span>{isWant ? '已想' : '想看'}</span>
                            </button>
                            <button
                              type="button"
                              className="cm-act-btn cm-act-btn--icon"
                              disabled={busy}
                              aria-label={`为《${entry.title}》记录观影票根`}
                              title="记录观看日期、影评与电影票根"
                              onClick={() => void openCatalogEntry(entry, true)}
                            >
                              <Ticket size={13} strokeWidth={2.1} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : null}

        {/* TAB 2: My Personal Cinema Poster Wall */}
        {activeTab === 'collection' ? (
          <div>
            <div className="cm-filter-deck" style={{ marginBottom: 18 }}>
              <div className="cm-type-rail" role="group" aria-label="作品门类">
                <button
                  type="button"
                  className="cm-pill"
                  aria-pressed={typeFilter === 'all'}
                  onClick={() => setTypeFilter('all')}
                >
                  全部门类
                </button>
                {WORK_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    className="cm-pill"
                    aria-pressed={typeFilter === type}
                    onClick={() => setTypeFilter(typeFilter === type ? 'all' : type)}
                  >
                    {TYPE_LABELS[type]}
                  </button>
                ))}
              </div>
              <div className="cm-sub-filters">
                <div className="cm-genre-rail" role="group" aria-label="我的状态">
                  <button
                    type="button"
                    className="cm-chip"
                    aria-pressed={stateFilter === 'all'}
                    onClick={() => setStateFilter('all')}
                  >
                    全部状态 ({myWorks.length})
                  </button>
                  {WORK_RELATION_STATES.map((state) => (
                    <button
                      key={state}
                      type="button"
                      className="cm-chip"
                      aria-pressed={stateFilter === state}
                      onClick={() => setStateFilter(stateFilter === state ? 'all' : state)}
                    >
                      {RELATION_LABELS[state]} ({stateCounts[state]})
                    </button>
                  ))}
                </div>
                <label className="cm-select-inline">
                  <span>排序</span>
                  <select value={sortBy} onChange={(e) => setSortBy(e.target.value as 'recent' | 'rating' | 'year')}>
                    <option value="recent">观看次数优先</option>
                    <option value="rating">个人评分从高到低</option>
                    <option value="year">上映年份最新</option>
                  </select>
                </label>
              </div>
            </div>

            {filteredCollection.length === 0 ? (
              <div className="cm-empty-card">
                <p>
                  {myWorks.length === 0
                    ? `你的私人放映厅还是空的。去 ${CINEMA_LIBRARY.length} 部六大板块影视库挑几部看过的作品点亮海报墙，或直接添加自定义影视。`
                    : '当前筛选条件下没有匹配的馆藏作品。'}
                </p>
                <div className="cm-empty-actions">
                  <button type="button" className="btn btn--primary" onClick={() => setActiveTab('library')}>
                    浏览六大板块影视库
                  </button>
                  <button type="button" className="btn" onClick={() => setCreateOpen(true)}>
                    + 自建影视
                  </button>
                </div>
              </div>
            ) : (
              <div className="cm-poster-grid">
                {filteredCollection.map((work) => {
                  const rel = relationsByWork.get(work.id);
                  const lib = findCinemaLibraryEntry(work.id, work.title) ?? null;
                  const count = watchCounts.get(work.id) ?? 0;
                  const glow = lib?.palette[2] ?? syntheticPosterProfile(work.title, work.workType).palette[2];
                  return (
                    <article className="cm-card" key={work.id} style={{ ['--card-glow' as string]: glow }}>
                      <button type="button" className="cm-card-hit" onClick={() => void openExistingWork(work)}>
                        <CinemaPoster
                          workId={work.id}
                          title={work.title}
                          originalTitle={work.originalTitle}
                          workType={work.workType}
                          releaseYear={work.releaseYear}
                          entry={lib}
                          coverAssetId={coversByWork.get(work.id) ?? null}
                          remotePosterUrl={remotePosters[work.id] ?? null}
                        />
                        {rel ? (
                          <span className="cm-ribbon" data-state={rel.relationState}>
                            {RELATION_LABELS[rel.relationState]}
                            {rel.personalRating ? ` · ★${rel.personalRating}` : ''}
                          </span>
                        ) : null}
                      </button>
                      <div className="cm-card-foot">
                        <strong>{work.title}</strong>
                        <span>
                          {TYPE_LABELS[work.workType]}
                          {work.releaseYear ? ` · ${work.releaseYear}` : ''}
                          {count > 0 ? ` · ${count} 次观看` : ''}
                        </span>
                        <div className="cm-card-action-bar">
                          <button type="button" className="cm-act-btn cm-act-btn--gold" onClick={() => void openExistingWork(work)}>
                            查看档案
                          </button>
                          <button type="button" className="cm-act-btn" onClick={() => void openExistingWork(work, true)}>
                            + 记票根
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        {/* TAB 3: Cinema Ticket-Stub Viewing Timeline */}
        {activeTab === 'tickets' ? (
          timeline.length === 0 ? (
            <div className="cm-empty-card">
              <p>还没有留下任何观影票根。在片库卡片点击「✎ 票根」，即可记录观看它的日期、影院、影评与截图。</p>
              <button type="button" className="btn btn--primary" onClick={() => setActiveTab('library')}>
                去六大板块挑选作品
              </button>
            </div>
          ) : (
            <div className="cm-ticket-list">
              {[...timeline].sort((a, b) => b.watchedAt - a.watchedAt).map((entry) => {
                const work = myWorks.find((item) => item.id === entry.workId);
                const lib = findCinemaLibraryEntry(entry.workId, entry.workTitle) ?? null;
                return (
                  <article className="cm-ticket" key={entry.eventId}>
                    <button
                      type="button"
                      className="cm-ticket-poster"
                      onClick={() => { if (work) void openExistingWork(work); }}
                      aria-label={`打开《${entry.workTitle}》`}
                    >
                      <CinemaPoster
                        workId={entry.workId}
                        title={entry.workTitle}
                        workType={work?.workType ?? lib?.workType ?? 'movie'}
                        releaseYear={work?.releaseYear ?? lib?.releaseYear ?? null}
                        entry={lib}
                        coverAssetId={coversByWork.get(entry.workId) ?? null}
                        remotePosterUrl={remotePosters[entry.workId] ?? null}
                        size="sm"
                      />
                    </button>
                    <div className="cm-ticket-perf" aria-hidden="true" />
                    <div className="cm-ticket-body">
                      <div className="cm-ticket-head">
                        <span className="cm-ticket-stamp">ADMIT ONE · {PROGRESS_LABELS[entry.progressKind]}</span>
                        <time>{formatDateTime(entry.watchedAt)}</time>
                      </div>
                      <h3>
                        <button type="button" className="cm-ticket-title-btn" onClick={() => { if (work) void openExistingWork(work); }}>
                          {entry.workTitle}
                        </button>
                      </h3>
                      <p className="cm-ticket-meta">
                        {RELATION_LABELS[entry.relationState]}
                        {entry.venue ? ` · ${entry.venue}` : ''}
                        {entry.personalRating ? ` · ★ ${entry.personalRating} / 10` : ''}
                      </p>
                      <SpoilerGuard spoiler={entry.spoilerLevel === 'contains_spoilers'}>
                        {entry.reviewText ? <p className="cm-ticket-review">{entry.reviewText}</p> : null}
                        {entry.media.length > 0 ? (
                          <div className="user-media-wrap">
                            <span className="media-owner-tag">我的记录</span>
                            <CinemaMediaStrip
                              assetIds={entry.media.map((m) => m.assetId)}
                              onOpen={(urls, index) => setLightbox({ urls, index })}
                            />
                          </div>
                        ) : null}
                      </SpoilerGuard>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : null}

        {/* Recoverable Trash */}
        <details className="disclosure">
          <summary>观看记录垃圾箱（{trashed.length}）</summary>
          {trashed.length === 0 ? (
            <p className="empty">空</p>
          ) : (
            trashed.map((item) => (
              <div className="row-item" key={item.id}>
                <span>{formatDate(item.watchedAt)}{item.reviewText ? ` · ${item.reviewText.slice(0, 48)}` : ''}</span>
                <button type="button" className="text-link" disabled={busy} onClick={() => void handleRestoreViewing(item.id)}>
                  恢复
                </button>
              </div>
            ))
          )}
        </details>
      </section>

      {/* Immersive Film Detail Modal / Sheet (Apple TV+ / Letterboxd Blurred-Poster Dossier) */}
      {selectedWork ? (
        <div
          className="cm-detail-backdrop"
          role="presentation"
          onClick={(event) => { if (event.target === event.currentTarget) setSelectedWork(null); }}
        >
          <section
            className="cm-detail-sheet cm-detail-sheet--cinematic"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cm-detail-title"
            style={{
              ['--hero-c0' as string]: selectedPalette[0],
              ['--hero-c1' as string]: selectedPalette[1],
              ['--hero-c2' as string]: selectedPalette[2],
            }}
          >
            {selectedDetailCoverUrl ? (
              <div
                className="cm-detail-hero-backdrop"
                style={{ backgroundImage: `url(${selectedDetailCoverUrl})` }}
                aria-hidden="true"
              />
            ) : null}
            <div className="cm-detail-hero-scrim" aria-hidden="true" />
            <div className="cm-detail-top">
              <span className="cm-detail-kicker">
                {TYPE_LABELS[selectedWork.workType]}
                {selectedWork.releaseYear ? ` · ${selectedWork.releaseYear}` : ''}
                {selectedEntry ? ` · ${selectedEntry.region}` : selectedWork.sourceType === 'user' ? ' · 我的自建' : ''}
              </span>
              <button type="button" className="btn btn--sm" onClick={() => setSelectedWork(null)} aria-label="关闭作品详情">
                关闭 ×
              </button>
            </div>

            <div className="cm-detail-layout">
              <div className="cm-detail-aside">
                <CinemaPoster
                  workId={selectedWork.id}
                  title={selectedWork.title}
                  originalTitle={selectedWork.originalTitle}
                  workType={selectedWork.workType}
                  releaseYear={selectedWork.releaseYear}
                  entry={selectedEntry}
                  coverAssetId={coversByWork.get(selectedWork.id) ?? null}
                  remotePosterUrl={remotePosters[selectedWork.id] ?? null}
                  size="lg"
                />
                <div className="cm-detail-poster-tools">
                  <button
                    type="button"
                    className="btn btn--sm"
                    disabled={detailPosterSearching || busy}
                    onClick={() => {
                      setDetailPosterSearching(true);
                      void fetch(`/api/cover-search?kind=movie&q=${encodeURIComponent(selectedWork.title)}`)
                        .then((r) => r.json())
                        .then((d: { results?: { title: string; imageUrl: string }[] }) => {
                          const list = d.results ?? [];
                          setDetailPosterCandidates(list);
                          if (list[0]) {
                            rememberRemotePoster(selectedWork.id, list[0].imageUrl);
                            setRemotePosters(getSavedRemotePosterMap());
                            setMessage(`已为《${selectedWork.title}》自动匹配新海报`);
                          }
                        })
                        .catch(() => undefined)
                        .finally(() => setDetailPosterSearching(false));
                    }}
                  >
                    <Search size={12} aria-hidden="true" />
                    <span>{detailPosterSearching ? '搜图中…' : '自动换海报'}</span>
                  </button>
                  <label className="btn btn--sm cm-cover-upload">
                    上传海报
                    <input type="file" accept="image/*" hidden disabled={busy} onChange={(e) => void handleUploadWorkCover(e)} />
                  </label>
                </div>
                {detailPosterCandidates.length > 1 ? (
                  <div className="cm-poster-candidates" role="group" aria-label="切换候选海报">
                    {detailPosterCandidates.slice(0, 4).map((cand, idx) => (
                      <button
                        key={cand.imageUrl}
                        type="button"
                        className="cm-poster-cand-btn"
                        aria-pressed={remotePosters[selectedWork.id] === cand.imageUrl}
                        onClick={() => {
                          rememberRemotePoster(selectedWork.id, cand.imageUrl);
                          setRemotePosters(getSavedRemotePosterMap());
                        }}
                        title={`候选海报 ${idx + 1}`}
                      >
                        <img src={cand.imageUrl} alt="" referrerPolicy="no-referrer" />
                      </button>
                    ))}
                  </div>
                ) : null}
                {selectedEntry ? (
                  <dl className="cm-dossier-facts">
                    <div><dt>导演 / 主创</dt><dd>{selectedEntry.director}</dd></div>
                    <div><dt>题材</dt><dd>{selectedEntry.genres.join(' · ')}</dd></div>
                    <div><dt>地区</dt><dd>{selectedEntry.region}</dd></div>
                  </dl>
                ) : null}
              </div>

              <div className="cm-detail-main">
                <h2 id="cm-detail-title">{selectedWork.title}</h2>
                {(selectedWork.originalTitle || selectedEntry?.originalTitle) ? (
                  <p className="cm-detail-orig">{selectedWork.originalTitle || selectedEntry?.originalTitle}</p>
                ) : null}
                {selectedEntry?.tagline ? <p className="cm-detail-tagline">“{selectedEntry.tagline}”</p> : null}
                {selectedEntry?.synopsis ? <p className="cm-detail-synopsis">{selectedEntry.synopsis}</p> : null}

                <div className="cm-detail-section">
                  <h3>我的观看状态</h3>
                  <div className="chip-row" role="group" aria-label="观看状态">
                    {WORK_RELATION_STATES.map((state) => (
                      <button
                        key={state}
                        type="button"
                        className="chip"
                        aria-pressed={selectedRelation?.relationState === state}
                        disabled={busy}
                        onClick={() => void handleRelationChange(state)}
                      >
                        {RELATION_LABELS[state]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="cm-detail-section">
                  <div className="rating-head">
                    <h3>个人评分</h3>
                    <span className="cm-rating-readout">
                      {selectedRelation?.personalRating ? `★ ${selectedRelation.personalRating} / 10` : '点击分数打分'}
                    </span>
                  </div>
                  <div className="rating-bar rating-bar--scale" role="group" aria-label="个人评分 1 到 10 分">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => {
                      const currentScore = selectedRelation?.personalRating ?? 0;
                      return (
                        <button
                          key={score}
                          type="button"
                          className="rating-dot"
                          data-filled={currentScore > 0 && score <= currentScore ? 'true' : undefined}
                          aria-pressed={currentScore === score}
                          disabled={busy}
                          onClick={() => void handleRatingChange(score)}
                        >
                          {score}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="cm-detail-section">
                  <div className="cm-detail-section-head">
                    <h3>我的观看记录（{selectedEvents.length}）</h3>
                    <button type="button" className="btn btn--primary btn--sm" disabled={busy} onClick={openRecordModal}>
                      + 记录观看
                    </button>
                  </div>
                  {selectedEvents.length === 0 ? (
                    <p className="empty">还没有观看记录。点击「+ 记录观看」留下影院、感受、票根或截图。</p>
                  ) : (
                    <div className="event-list">
                      {selectedEvents.map((ev) => (
                        <WorkViewingItem
                          key={ev.id}
                          event={ev}
                          portsRef={portsRef}
                          mediaRevision={mediaRevision}
                          busy={busy}
                          onMedia={(e) => void handleViewingMedia(ev.id, e)}
                          onTrash={() => void handleTrashViewing(ev.id)}
                          onOpenLightbox={(urls, index) => setLightbox({ urls, index })}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>
      ) : null}

      {/* Dedicated Record Viewing Modal */}
      {recordOpen && selectedWork ? (
        <div
          className="quick-backdrop"
          role="presentation"
          onClick={(event) => { if (event.target === event.currentTarget) closeRecordModal(); }}
        >
          <section className="quick-modal" role="dialog" aria-modal="true" aria-labelledby="record-viewing-title">
            <div className="quick-head">
              <div>
                <span className="quick-index">{selectedWork.title}</span>
                <h2 id="record-viewing-title">记录观看票根</h2>
              </div>
              <button type="button" className="btn btn--sm" onClick={closeRecordModal}>关闭</button>
            </div>
            <form onSubmit={(event) => void handleSaveViewing(event)}>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="watched-at">观看时间</label>
                  <input id="watched-at" type="datetime-local" value={watchedAt} onChange={(e) => setWatchedAt(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="progress-kind">观看进度</label>
                  <select id="progress-kind" value={progressKind} onChange={(e) => setProgressKind(e.target.value as ProgressKind)}>
                    {Object.entries(PROGRESS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
              </div>
              <div className="field">
                <label htmlFor="review">影评 / 当时的心情（选填）</label>
                <textarea id="review" rows={4} value={reviewText} onChange={(e) => setReviewText(e.target.value)} placeholder="写下看完这一刻的感受、金句或同行记忆…" />
              </div>
              <details className="disclosure disclosure--compact">
                <summary>更多选项（地点、进度细节、同行人、剧透）</summary>
                <div className="field-row">
                  <div className="field">
                    <label htmlFor="venue">影院 / 地点（选填）</label>
                    <input id="venue" value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="如：上海大光明、家中客厅" />
                  </div>
                  <div className="field">
                    <label htmlFor="progress-value">进度备注（选填）</label>
                    <input id="progress-value" value={progressValue} onChange={(e) => setProgressValue(e.target.value)} placeholder="如：第 6 集 / IMAX 重映" />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="companion">同行人（选填）</label>
                  <input id="companion" value={companionNote} onChange={(e) => setCompanionNote(e.target.value)} />
                </div>
                <label className="check-row">
                  <input type="checkbox" checked={spoiler} onChange={(e) => setSpoiler(e.target.checked)} />
                  <span>包含剧透</span>
                </label>
              </details>
              <div className="form-actions">
                <button type="button" className="btn btn--quiet" onClick={closeRecordModal}>取消</button>
                <button type="submit" className="btn btn--primary" disabled={busy}>{busy ? '正在保存…' : '保存'}</button>
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {/* Create Custom Work + Poster Upload Modal */}
      {createOpen ? (
        <div
          className="quick-backdrop"
          role="presentation"
          onClick={(event) => { if (event.target === event.currentTarget) setCreateOpen(false); }}
        >
          <section className="quick-modal" role="dialog" aria-modal="true" aria-labelledby="custom-work-title">
            <div className="quick-head">
              <div>
                <span className="quick-index">自定义馆藏</span>
                <h2 id="custom-work-title">添加影视作品</h2>
              </div>
              <button type="button" className="btn btn--sm" onClick={() => setCreateOpen(false)}>关闭</button>
            </div>
            <form onSubmit={(event) => void handleCreateCustom(event)}>
              <div className="cm-custom-form-grid">
                <div className="cm-custom-poster-col">
                  {customPosterPreview || customRemotePoster ? (
                    <div className="cinema-poster cinema-poster--md">
                      <img
                        src={customPosterPreview ?? customRemotePoster!}
                        alt="自定义海报预览"
                        className="cinema-poster-img"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  ) : (
                    <CinemaPoster
                      title={customTitle.trim() || '新作品'}
                      originalTitle={customOriginal.trim() || null}
                      workType={customType}
                      releaseYear={customYear ? Number(customYear) || null : null}
                      size="md"
                    />
                  )}
                  <button
                    type="button"
                    className="btn btn--sm"
                    disabled={posterSearching || !customTitle.trim()}
                    onClick={() => {
                      setPosterSearching(true);
                      void fetch(`/api/cover-search?kind=movie&q=${encodeURIComponent(customTitle.trim())}`)
                        .then((r) => r.json())
                        .then((d: { results?: { title: string; imageUrl: string }[] }) => {
                          const list = d.results ?? [];
                          setPosterCandidates(list);
                          if (list[0]) {
                            setCustomPosterFile(null);
                            setCustomRemotePoster(list[0].imageUrl);
                          }
                        })
                        .catch(() => undefined)
                        .finally(() => setPosterSearching(false));
                    }}
                  >
                    <Search size={12} aria-hidden="true" />
                    <span>{posterSearching ? '搜图中…' : '自动匹配海报'}</span>
                  </button>
                  <label className="btn btn--sm cm-cover-upload">
                    {customPosterFile ? '重新选择海报' : '本地上传海报'}
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => {
                        setCustomRemotePoster(null);
                        setCustomPosterFile(e.target.files?.[0] ?? null);
                      }}
                    />
                  </label>
                  {posterCandidates.length > 1 ? (
                    <div className="cm-poster-candidates" role="group" aria-label="候选海报">
                      {posterCandidates.slice(0, 4).map((cand, idx) => (
                        <button
                          key={cand.imageUrl}
                          type="button"
                          className="cm-poster-cand-btn"
                          aria-pressed={customRemotePoster === cand.imageUrl}
                          onClick={() => {
                            setCustomPosterFile(null);
                            setCustomRemotePoster(cand.imageUrl);
                          }}
                          title={`候选海报 ${idx + 1}`}
                        >
                          <img src={cand.imageUrl} alt="" referrerPolicy="no-referrer" />
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
                <div>
                  <div className="field">
                    <label htmlFor="custom-title">作品名称</label>
                    <input id="custom-title" value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} required placeholder="输入片名、剧名或节目名" />
                  </div>
                  <div className="field">
                    <label htmlFor="custom-orig">外文名 / 别名（选填）</label>
                    <input id="custom-orig" value={customOriginal} onChange={(e) => setCustomOriginal(e.target.value)} />
                  </div>
                  <div className="field-row">
                    <div className="field">
                      <label htmlFor="custom-type">门类</label>
                      <select id="custom-type" value={customType} onChange={(e) => setCustomType(e.target.value as WorkType)}>
                        {WORK_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="custom-year">年份（选填）</label>
                      <input id="custom-year" type="number" min={1888} max={2100} value={customYear} onChange={(e) => setCustomYear(e.target.value)} placeholder="如 2024" />
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="custom-state">初始状态</label>
                    <select id="custom-state" value={customState} onChange={(e) => setCustomState(e.target.value as WorkRelationState)}>
                      {WORK_RELATION_STATES.map((s) => <option key={s} value={s}>{RELATION_LABELS[s]}</option>)}
                    </select>
                  </div>
                </div>
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn--quiet" onClick={() => setCreateOpen(false)}>取消</button>
                <button type="submit" className="btn btn--primary" disabled={busy || !customTitle.trim()}>
                  {busy ? '正在添加…' : '加入我的放映厅'}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {/* Optional TMDB Settings Modal */}
      {tmdbModalOpen ? (
        <div
          className="quick-backdrop"
          role="presentation"
          onClick={(event) => { if (event.target === event.currentTarget) setTmdbModalOpen(false); }}
        >
          <section className="quick-modal" role="dialog" aria-modal="true" aria-labelledby="tmdb-modal-title">
            <div className="quick-head">
              <div>
                <span className="quick-index">可选扩展</span>
                <h2 id="tmdb-modal-title">联网影视片库设置（TMDB）</h2>
              </div>
              <button type="button" className="btn btn--sm" onClick={() => setTmdbModalOpen(false)}>关闭</button>
            </div>
            <p className="field-hint">
              系统已内置 {CINEMA_LIBRARY.length} 部经典与热门影视及艺术海报。如需实时检索全球百万部影视官方剧照，可填入你自己的 TMDB API Key 或 Read Access Token（仅保存在当前浏览器本地）。
            </p>
            <div className="field">
              <label htmlFor="tmdb-key-input">TMDB Key / Read Access Token</label>
              <input
                id="tmdb-key-input"
                type="password"
                value={tmdbDraft}
                onChange={(e) => setTmdbDraft(e.target.value)}
                placeholder="留空保存即关闭联网检索"
              />
            </div>
            <div className="form-actions">
              <button
                type="button"
                className="btn btn--quiet"
                onClick={() => {
                  saveTmdbKey('');
                  setTmdbKey('');
                  setTmdbDraft('');
                  setTmdbModalOpen(false);
                  setMessage('已关闭联网片库检索');
                }}
              >
                清除配置
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  saveTmdbKey(tmdbDraft);
                  setTmdbKey(tmdbDraft.trim());
                  setTmdbModalOpen(false);
                  setMessage(tmdbDraft.trim() ? '已保存 TMDB 联网检索配置' : '已关闭联网片库检索');
                }}
              >
                保存设置
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {lightbox ? (
        <CinemaLightbox
          urls={lightbox.urls}
          index={lightbox.index}
          onChange={(index) => setLightbox((prev) => prev ? { ...prev, index } : null)}
          onClose={() => setLightbox(null)}
        />
      ) : null}
    </HallShell>
  );
}

function WorkViewingItem({
  event,
  portsRef,
  mediaRevision,
  busy,
  onMedia,
  onTrash,
  onOpenLightbox,
}: {
  event: ViewingEvent;
  portsRef: React.RefObject<CinemaPorts | null>;
  mediaRevision: number;
  busy: boolean;
  onMedia: (event: ChangeEvent<HTMLInputElement>) => void;
  onTrash: () => void;
  onOpenLightbox: (urls: readonly string[], index: number) => void;
}) {
  const [assetIds, setAssetIds] = useState<readonly string[]>([]);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const ports = portsRef.current;
      if (!ports) return;
      const bindings = await ports.mediaBindings.listForEntity('viewing_event', event.id);
      if (!cancelled) setAssetIds(bindings.map((b) => b.assetId));
    })();
    return () => { cancelled = true; };
  }, [event.id, portsRef, mediaRevision]);

  return (
    <article className="event">
      <div className="event-meta">
        <time>{formatDateTime(event.watchedAt)}</time>
        <span className="event-tag">{PROGRESS_LABELS[event.progressKind]}</span>
        {event.progressValue ? <span>{event.progressValue}</span> : null}
        {event.venue ? <span>{event.venue}</span> : null}
        {event.companionNote ? <span>同行：{event.companionNote}</span> : null}
      </div>
      <SpoilerGuard spoiler={event.spoilerLevel === 'contains_spoilers'}>
        {entryText(event.reviewText)}
        {assetIds.length > 0 ? (
          <div className="user-media-wrap">
            <span className="media-owner-tag">我的记录</span>
            <CinemaMediaStrip assetIds={assetIds} onOpen={onOpenLightbox} />
          </div>
        ) : null}
      </SpoilerGuard>
      <div className="event-actions">
        <label className="text-link">
          添加截图 / 票根
          <input type="file" accept="image/*,video/*" multiple hidden disabled={busy} onChange={onMedia} />
        </label>
        <details className="more-menu">
          <summary>更多</summary>
          <button type="button" className="text-link text-link--danger" disabled={busy} onClick={onTrash}>
            移入垃圾箱
          </button>
        </details>
      </div>
    </article>
  );
}

function entryText(text: string | null) {
  return text ? <p className="event-text">{text}</p> : null;
}

function CinemaMediaStrip({
  assetIds,
  onOpen,
}: {
  assetIds: readonly string[];
  onOpen(urls: readonly string[], index: number): void;
}) {
  const [items, setItems] = useState<readonly ({ url: string; kind: string } | null)[]>(() => assetIds.map(() => null));
  const key = assetIds.join(',');

  useEffect(() => {
    let cancelled = false;
    const created: string[] = [];
    void (async () => {
      const { store } = await getWebStore();
      const loaded = await Promise.all(assetIds.map(async (assetId) => {
        try {
          const row = await store.first<{ local_relative_path: string; asset_kind: string; mime_type: string }>(
            'SELECT local_relative_path, asset_kind, mime_type FROM media_asset WHERE id = ?',
            [assetId],
          );
          if (!row) return null;
          const blob = await readMediaBlob(row.local_relative_path);
          if (!blob) return null;
          const url = URL.createObjectURL(new Blob([blob], { type: row.mime_type }));
          created.push(url);
          return { url, kind: row.asset_kind };
        } catch {
          return null;
        }
      }));
      if (!cancelled) setItems(loaded);
    })();
    return () => {
      cancelled = true;
      for (const url of created) URL.revokeObjectURL(url);
    };
  }, [key]);

  const photoUrls = items.flatMap((item) => (item && item.kind !== 'video' ? [item.url] : []));
  return (
    <div className="media-grid">
      {assetIds.map((assetId, idx) => {
        const media = items[idx];
        if (!media) return <span key={assetId} className="media-thumb"><span>读取中</span></span>;
        if (media.kind === 'video') {
          return <video key={assetId} className="trip-media" controls preload="metadata" src={media.url} aria-label="观影视频" />;
        }
        return (
          <button
            key={assetId}
            type="button"
            className="media-thumb"
            onClick={() => onOpen(photoUrls, Math.max(0, photoUrls.indexOf(media.url)))}
            aria-label="查看大图"
          >
            <img src={media.url} alt="" />
          </button>
        );
      })}
    </div>
  );
}

function CinemaLightbox({
  urls,
  index,
  onChange,
  onClose,
}: {
  urls: readonly string[];
  index: number;
  onChange(index: number): void;
  onClose(): void;
}) {
  const ref = useRef<HTMLDialogElement | null>(null);
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);
  const url = urls[index] ?? urls[0];
  if (!url) return null;
  return (
    <dialog
      ref={ref}
      className="lightbox"
      aria-label="图片查看器"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
    >
      <div className="lightbox-bar">
        <span className="lightbox-count">{urls.length > 1 ? `${index + 1} / ${urls.length}` : ''}</span>
        <div className="lightbox-nav">
          {urls.length > 1 ? (
            <>
              <button type="button" className="btn" disabled={index <= 0} onClick={() => onChange(index - 1)}>上一张</button>
              <button type="button" className="btn" disabled={index >= urls.length - 1} onClick={() => onChange(index + 1)}>下一张</button>
            </>
          ) : null}
          <button type="button" className="btn" onClick={onClose}>关闭</button>
        </div>
      </div>
      <img src={url} alt="" />
    </dialog>
  );
}
