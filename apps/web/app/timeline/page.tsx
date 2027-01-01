'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  listTrashedQuickMemories,
  listUnifiedTimeline,
  setMemoryTrashed,
  type UnifiedTimelineEntry,
} from '@lifemuseum/application';
import {
  EVENT_CATEGORY_LABELS,
  EXPERIENCE_KIND_LABELS,
  FOOD_RELATION_LABELS,
  GAME_PLATFORMS,
  GAME_RELATION_LABELS,
  LIFE_ATMOSPHERE_LABELS,
  LIFE_FACET_LABELS,
  MUSIC_RELATION_LABELS,
  NOVEL_RELATION_LABELS,
  OBJECT_STATUS_LABELS,
  PET_SPECIES_LABELS,
  PET_STAGE_LABELS,
  SOCIAL_CIRCLE_LABELS,
  WISH_DIMENSION_LABELS,
  WISH_STATUS_LABELS,
  WORK_STAGE_LABELS,
  type Memory,
} from '@lifemuseum/domain';
import { getHall } from '@lifemuseum/hall-registry';
import { HallShell } from '../../src/museum/hall-shell';
import { SpoilerGuard } from '../../src/museum/spoiler-guard';
import { CinemaPoster } from '../../src/museum/cinema-poster';
import { findCinemaLibraryEntry } from '../../src/museum/cinema-library';
import {
  EDITORIAL_HERO_COVERS,
  resolveCinemaCover,
  resolveFoodCover,
  resolveGameCover,
  resolveLifeLightCover,
  resolveMusicCover,
  resolveNovelCover,
  resolveTravelCityCover,
} from '../../src/museum/cover-resolver';
import { useMuseum } from '../../src/museum/museum-provider';
import { getWebStore } from '../../src/museum/store-singleton';
import { createWebMemoryPorts } from '../../src/museum/memory-ports';
import { QuickRecordModal } from '../../src/museum/quick-record-modal';
import { MuseumLightbox, type LightboxItem } from '../../src/museum/museum-lightbox';
import { readMediaBlob } from '../../src/storage/web-media-files';

function formatEntryTime(timestamp: number): string {
  if (!timestamp) return '日期未定';
  try {
    return new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toISOString().slice(0, 16);
  }
}

function entryYear(entry: UnifiedTimelineEntry): string {
  if (entry.dateLabel) return entry.dateLabel.slice(0, 4);
  if (!entry.occurredAt) return '未分年';
  return String(new Date(entry.occurredAt).getFullYear());
}

function entryMonthIndex(entry: UnifiedTimelineEntry): number | null {
  if (entry.dateLabel && /^\d{4}-\d{2}/.test(entry.dateLabel)) {
    const m = Number(entry.dateLabel.slice(5, 7)) - 1;
    if (m >= 0 && m <= 11) return m;
  }
  if (entry.occurredAt) return new Date(entry.occurredAt).getMonth();
  return null;
}

const MONTH_LABELS = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'] as const;

function resolveTimelineEntryCover(entry: UnifiedTimelineEntry): { url: string; square?: boolean } | null {
  if (entry.source === 'novel') {
    const url = resolveNovelCover(entry.novelMeta?.catalogId ?? null, entry.title);
    return url ? { url } : null;
  }
  if (entry.source === 'music') {
    const url = resolveMusicCover(entry.musicMeta?.catalogId ?? null, entry.title, entry.musicMeta?.artist ?? null);
    return url ? { url, square: true } : null;
  }
  if (entry.source === 'gaming') {
    const url = resolveGameCover(entry.gameMeta?.catalogId ?? null, entry.title);
    return url ? { url } : null;
  }
  if (entry.source === 'food') {
    const url = resolveFoodCover(entry.foodMeta?.catalogId ?? null, entry.title);
    return url ? { url, square: true } : null;
  }
  if (entry.source === 'travel') {
    const url = resolveTravelCityCover(null, entry.placeNames?.[0] ?? entry.title);
    return url ? { url, square: true } : null;
  }
  if (entry.source === 'lifelight') {
    const url = resolveLifeLightCover(entry.activityId ?? null, entry.title);
    return url ? { url, square: true } : null;
  }
  return null;
}

export default function TimelinePage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const [entries, setEntries] = useState<readonly UnifiedTimelineEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly Memory[]>([]);
  const [hallFilter, setHallFilter] = useState<string>('all');
  const [monthFilter, setMonthFilter] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewer, setViewer] = useState<{ items: readonly LightboxItem[]; index: number; framed?: boolean } | null>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createWebMemoryPorts(await getWebStore());
    const [active, removed] = await Promise.all([
      listUnifiedTimeline(ports, museum.id),
      listTrashedQuickMemories(ports, museum.id),
    ]);
    setEntries(active);
    setTrashed(removed);
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取时间线失败');
      setLoading(false);
    });
  }, [museumStatus, museum, refresh]);

  const hallCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of entries) {
      map.set(entry.hallCode, (map.get(entry.hallCode) ?? 0) + 1);
    }
    return [...map.entries()].map(([code, count]) => ({
      code,
      title: getHall(code)?.title ?? code,
      count,
    }));
  }, [entries]);

  // 12-Month Luminous Heatmap computed strictly from real records (0 fabricated cells)
  const monthlyHeat = useMemo(() => {
    const counts = Array.from({ length: 12 }, () => 0);
    for (const entry of entries) {
      const m = entryMonthIndex(entry);
      if (m !== null) counts[m]! += 1;
    }
    const max = Math.max(1, ...counts);
    return counts.map((count, index) => ({
      index,
      label: MONTH_LABELS[index]!,
      count,
      level: count === 0 ? 0 : Math.min(4, Math.ceil((count / max) * 4)),
    }));
  }, [entries]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('zh-CN');
    return entries.filter((entry) => {
      if (hallFilter !== 'all' && entry.hallCode !== hallFilter) return false;
      if (monthFilter !== null && entryMonthIndex(entry) !== monthFilter) return false;
      if (!needle) return true;
      const haystack = [
        entry.title,
        entry.summary ?? '',
        entry.venue ?? '',
        entry.novelMeta?.author ?? '',
        entry.novelMeta?.readingScene ?? '',
        entry.musicMeta?.artist ?? '',
        entry.musicMeta?.playlistName ?? '',
        entry.musicMeta?.liveVenue ?? '',
        entry.gameMeta?.studio ?? '',
        entry.gameMeta?.genre ?? '',
        entry.foodMeta?.cityOrPlace ?? '',
        entry.foodMeta?.cuisine ?? '',
        entry.foodMeta?.companion ?? '',
        entry.objectMeta?.category ?? '',
        entry.objectMeta?.brandOrMaker ?? '',
        entry.objectMeta?.styleOrEra ?? '',
        entry.eventMeta?.venue ?? '',
        entry.eventMeta?.city ?? '',
        entry.eventMeta?.companion ?? '',
        entry.wishMeta?.whyItMatters ?? '',
        entry.workMeta?.organization ?? '',
        entry.workMeta?.roleTitle ?? '',
        entry.petMeta?.nickname ?? '',
        entry.socialMeta?.relationLabel ?? '',
        entry.lifeMeta?.spaceOrPlace ?? '',
        entry.experienceMeta?.chapterOrEra ?? '',
        ...(entry.placeNames ?? []),
        getHall(entry.hallCode)?.title ?? entry.hallCode,
      ].join(' ').toLocaleLowerCase('zh-CN');
      return haystack.includes(needle);
    });
  }, [entries, hallFilter, monthFilter, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, UnifiedTimelineEntry[]>();
    for (const entry of filtered) {
      const year = entryYear(entry);
      const list = map.get(year) ?? [];
      list.push(entry);
      map.set(year, list);
    }
    return [...map.entries()];
  }, [filtered]);

  async function toggleTrash(memoryId: string, toTrash: boolean) {
    if (!museum) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = createWebMemoryPorts(await getWebStore());
      await setMemoryTrashed(ports, { museumId: museum.id, memoryId, trashed: toTrash });
      setMessage(toTrash ? '已移入垃圾箱' : '已恢复');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '操作失败');
    } finally {
      setBusy(false);
    }
  }

  if (museumStatus !== 'ready' || !museum) {
    return (
      <HallShell hall="timeline" index="21" title="时间线" lead="光阴如河，收纳你全部展厅里的每一束记忆。">
        <section className="hall-section">
          <p className="empty">
            {museumStatus === 'loading' ? '正在打开本地记录' : '还没有博物馆。'}
            {' '}
            <Link href="/" className="text-link">回到展馆</Link>
          </p>
        </section>
      </HallShell>
    );
  }

  return (
    <HallShell
      hall="timeline"
      index="21"
      title="人生长河 · 时间线"
      lead="光阴如河，收纳影视、旅途、生命之光与此刻的每一段流光。"
      wide
      compactHead
      onQuickSaved={() => {
        setMessage('已写入人生长河');
        void refresh();
      }}
    >
      {/* River of Light Hero & Luminous Monthly Heatmap */}
      <section className="rl-hero" aria-label="人生长河概览">
        <div className="rl-hero-top">
          <div>
            <span className="rl-kicker">21 · RIVER OF LIFE</span>
            <h2 className="rl-title">人生长河</h2>
            <p className="rl-lead">按时间回看全部展厅的真实记忆。每一段电影、旅途与热爱，都在这里汇流成光。</p>
          </div>
          <div className="rl-hero-actions">
            <div className="rl-metrics">
              <div>
                <strong>{entries.length}</strong>
                <span>流光记忆</span>
              </div>
              <div>
                <strong>{hallCounts.length}</strong>
                <span>点亮展厅</span>
              </div>
              <div>
                <strong>{grouped.length}</strong>
                <span>时间坐标</span>
              </div>
            </div>
            <button type="button" className="btn btn--primary" onClick={() => setQuickOpen(true)}>
              ✦ 记录此刻
            </button>
            <Link href="/experience" className="btn btn--quiet">
              21 经历节点策展 →
            </Link>
          </div>
        </div>

        {/* 12-Month Luminous Density Bar */}
        <div className="rl-heatmap" aria-label="月份记忆密度热力带">
          <div className="rl-heatmap-head">
            <span>光阴热力带</span>
            <small>
              {monthFilter !== null
                ? `已筛选 ${MONTH_LABELS[monthFilter]} · 点击再次查看全年`
                : entries.length > 0
                  ? '点击任意发光月份快速筛选'
                  : '记录会按月份在这里逐格点亮'}
            </small>
          </div>
          <div className="rl-heatmap-grid">
            {monthlyHeat.map((cell) => (
              <button
                key={cell.index}
                type="button"
                className="rl-heat-cell"
                data-level={cell.level}
                aria-pressed={monthFilter === cell.index}
                onClick={() => setMonthFilter(monthFilter === cell.index ? null : cell.index)}
              >
                <span className="rl-heat-bar" aria-hidden="true" />
                <span className="rl-heat-month">{cell.label}</span>
                <strong>{cell.count}</strong>
              </button>
            ))}
          </div>
        </div>
      </section>

      {message ? <p className="notice notice--ok" role="status">{message}</p> : null}
      {error ? <p className="notice notice--error" role="alert">{error}</p> : null}

      {/* Filter & Year Jump Deck */}
      <section className="rl-deck" aria-label="全部时间线">
        <div className="rl-controls">
          <div className="search-wrap rl-search">
            <label className="sr-only" htmlFor="timeline-query">筛选时间线</label>
            <input
              id="timeline-query"
              type="search"
              value={query}
              placeholder="在长河中检索标题、影评、城市或心境…"
              onChange={(event) => setQuery(event.target.value)}
            />
            {query ? (
              <button type="button" className="search-clear" aria-label="清空搜索" onClick={() => setQuery('')}>×</button>
            ) : null}
          </div>

          {hallCounts.length > 0 ? (
            <div className="cm-genre-rail" role="group" aria-label="按展厅筛选">
              <button
                type="button"
                className="cm-chip"
                aria-pressed={hallFilter === 'all'}
                onClick={() => setHallFilter('all')}
              >
                全部 ({entries.length})
              </button>
              {hallCounts.map((hall) => (
                <button
                  key={hall.code}
                  type="button"
                  className="cm-chip"
                  aria-pressed={hallFilter === hall.code}
                  onClick={() => setHallFilter(hallFilter === hall.code ? 'all' : hall.code)}
                >
                  {hall.title} ({hall.count})
                </button>
              ))}
            </div>
          ) : null}

          {grouped.length > 1 ? (
            <div className="rl-year-jumps" aria-label="年份直达">
              {grouped.map(([year]) => (
                <a key={year} href={`#river-year-${year}`} className="rl-year-pill">
                  {year}
                </a>
              ))}
            </div>
          ) : null}
        </div>

        {/* River Body */}
        {loading ? (
          <p className="empty" role="status">正在读取时间线…</p>
        ) : grouped.length === 0 ? (
          entries.length === 0 ? (
            <div className="rl-empty-stage rl-empty-stage--editorial">
              <div className="rl-empty-head">
                <span className="rl-kicker">CHRONICLE ARCHIVE · 静候第一束光</span>
                <h3>长河静候第一束光</h3>
                <p>还没有任何记录汇入时间线。任选一座专馆启程，你的每一段观影、唱片、旅途与热爱都会按时间自动汇聚于此。</p>
              </div>
              <div className="rl-empty-portals rl-empty-portals--photo">
                <Link href="/cinema" className="rl-portal-card rl-portal-card--photo" data-source="cinema">
                  <div className="rl-portal-thumb">
                    <img src={resolveCinemaCover('lib:movie:interstellar') ?? EDITORIAL_HERO_COVERS.self} alt="" loading="lazy" />
                    <span className="rl-portal-scrim" aria-hidden="true" />
                    <span className="rl-portal-badge">02 · 影视</span>
                  </div>
                  <div className="rl-portal-copy">
                    <strong>点亮第一部人生电影</strong>
                    <small>浏览 228 部经典电影、剧集、综艺与动漫海报墙</small>
                  </div>
                </Link>
                <Link href="/music" className="rl-portal-card rl-portal-card--photo" data-source="music">
                  <div className="rl-portal-thumb">
                    <img src={resolveMusicCover('music:ye-huimei') ?? EDITORIAL_HERO_COVERS.music} alt="" loading="lazy" />
                    <span className="rl-portal-scrim" aria-hidden="true" />
                    <span className="rl-portal-badge">04 · 黑胶</span>
                  </div>
                  <div className="rl-portal-copy">
                    <strong>放上一张深夜黑胶</strong>
                    <small>从 64 张华语、欧美、爵士与原声名盘中收藏旋律</small>
                  </div>
                </Link>
                <Link href="/travel" className="rl-portal-card rl-portal-card--photo" data-source="travel">
                  <div className="rl-portal-thumb">
                    <img src={resolveTravelCityCover('geo:cn-bj-city') ?? EDITORIAL_HERO_COVERS.self} alt="" loading="lazy" />
                    <span className="rl-portal-scrim" aria-hidden="true" />
                    <span className="rl-portal-badge">06 · 地球仪</span>
                  </div>
                  <div className="rl-portal-copy">
                    <strong>在星球上点亮一座城</strong>
                    <small>探索 34 个国家地区、85+ 城市与 350+ 热门地标</small>
                  </div>
                </Link>
                <button type="button" className="rl-portal-card rl-portal-card--photo" data-source="memory" onClick={() => setQuickOpen(true)}>
                  <div className="rl-portal-thumb">
                    <img src={EDITORIAL_HERO_COVERS.self} alt="" loading="lazy" />
                    <span className="rl-portal-scrim" aria-hidden="true" />
                    <span className="rl-portal-badge">✦ 此刻手记</span>
                  </div>
                  <div className="rl-portal-copy">
                    <strong>封存此刻的一段念头</strong>
                    <small>无需归类，立即写下今天的故事、心情或灵感</small>
                  </div>
                </button>
              </div>
            </div>
          ) : (
            <div className="cm-empty-card">
              <p>当前筛选条件下没有匹配的流光记录。</p>
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => {
                  setHallFilter('all');
                  setMonthFilter(null);
                  setQuery('');
                }}
              >
                查看全部记录
              </button>
            </div>
          )
        ) : (
          <div className="rl-river">
            <div className="rl-river-spine" aria-hidden="true" />
            {grouped.map(([year, items]) => (
              <div className="rl-year-section" key={year} id={`river-year-${year}`}>
                <div className="rl-year-anchor">
                  <span className="rl-year-orb" aria-hidden="true" />
                  <h3 className="rl-year-badge">{year}</h3>
                  <small>{items.length} 段记忆</small>
                </div>

                <ol className="rl-nodes">
                  {items.map((entry, idx) => {
                    const hallTitle = getHall(entry.hallCode)?.title ?? entry.hallCode;
                    const side = idx % 2 === 0 ? 'left' : 'right';
                    const href = entry.source === 'cinema' && entry.workId
                      ? `/cinema?work=${encodeURIComponent(entry.workId)}`
                      : entry.source === 'novel'
                        ? '/novel'
                        : entry.source === 'music'
                          ? '/music'
                          : entry.source === 'gaming'
                            ? '/gaming'
                            : entry.source === 'food'
                              ? '/food'
                              : entry.source === 'objects'
                                ? '/objects'
                                : entry.source === 'events'
                                  ? '/events'
                                  : entry.source === 'wishes'
                                    ? '/wishes'
                                    : entry.source === 'work'
                                      ? '/work'
                                      : entry.source === 'pets'
                                        ? '/pets'
                                        : entry.source === 'social'
                                          ? '/social'
                                          : entry.source === 'life'
                                            ? '/life'
                                            : entry.source === 'experience'
                                              ? '/experience'
                                              : entry.source === 'travel'
                                ? '/travel'
                                : entry.source === 'lifelight'
                                  ? `/lifelight?hall=${encodeURIComponent(entry.hallCode)}${entry.activityId ? `&activity=${encodeURIComponent(entry.activityId)}` : ''}`
                                  : entry.source === 'studio'
                                    ? `/studio?hall=${encodeURIComponent(entry.hallCode)}`
                                    : null;
                    return (
                      <li className={`rl-node rl-node--${side}`} key={entry.id} data-source={entry.source}>
                        <span className="rl-node-dot" aria-hidden="true" />
                        <article className="rl-card" data-source={entry.source}>
                          <div className="rl-card-meta">
                            <span className="ut-hall-tag" data-source={entry.source}>{hallTitle}</span>
                            <time>{entry.dateLabel ?? formatEntryTime(entry.occurredAt)}</time>
                          </div>

                          {entry.source === 'cinema' ? (
                            <div className="ut-cinema-row">
                              <CinemaPoster
                                workId={entry.workId}
                                title={entry.title}
                                workType={findCinemaLibraryEntry(entry.workId, entry.title)?.workType ?? 'movie'}
                                releaseYear={findCinemaLibraryEntry(entry.workId, entry.title)?.releaseYear ?? null}
                                size="sm"
                              />
                              <div className="ut-body">
                                <h4>{href ? <Link href={href}>{entry.title}</Link> : entry.title}</h4>
                                {entry.venue ? <p className="ut-sub">{entry.venue}</p> : null}
                                <SpoilerGuard spoiler={entry.spoilerLevel === 'contains_spoilers'}>
                                  {entry.summary ? <p className="ut-text">{entry.summary}</p> : null}
                                  {entry.media.length > 0 ? (
                                    <TimelineMediaStrip
                                      assetIds={entry.media.map((m) => m.assetId)}
                                      onOpen={(urls, index) => setViewer({
                                        items: urls.map((url) => ({
                                          url,
                                          title: entry.title,
                                          subtitle: entry.dateLabel ?? formatEntryTime(entry.occurredAt),
                                          caption: entry.summary,
                                          badge: hallTitle,
                                        })),
                                        index,
                                      })}
                                    />
                                  ) : null}
                                </SpoilerGuard>
                              </div>
                            </div>
                          ) : (() => {
                            const thumb = resolveTimelineEntryCover(entry);
                            return (
                            <div className={thumb ? 'ut-cover-row' : undefined}>
                              {thumb ? (
                                <div className={`ut-cover-thumb${thumb.square ? ' ut-cover-thumb--sq' : ''}`}>
                                  <img src={thumb.url} alt="" loading="lazy" />
                                </div>
                              ) : null}
                              <div className="ut-body">
                              <h4>{href ? <Link href={href}>{entry.title}</Link> : entry.title}</h4>
                              {entry.studioMeta ? (
                                <p className="ut-sub">
                                  {[
                                    entry.studioMeta.theme,
                                    entry.studioMeta.style,
                                    entry.studioMeta.series ? `系列「${entry.studioMeta.series}」` : null,
                                    entry.studioMeta.gearOrMedium,
                                  ].filter(Boolean).join(' · ')}
                                </p>
                              ) : null}
                              {entry.novelMeta ? (
                                <p className="ut-sub">
                                  {[
                                    entry.novelMeta.author,
                                    NOVEL_RELATION_LABELS[entry.novelMeta.relationState],
                                    entry.novelMeta.rating ? `★ ${entry.novelMeta.rating}/10` : null,
                                    entry.novelMeta.excerpts.length > 0 ? `${entry.novelMeta.excerpts.length} 条金句摘录` : null,
                                    entry.novelMeta.readingScene,
                                  ].filter(Boolean).join(' · ')}
                                </p>
                              ) : null}
                              {entry.musicMeta ? (
                                <p className="ut-sub">
                                  {[
                                    entry.musicMeta.artist,
                                    MUSIC_RELATION_LABELS[entry.musicMeta.relationState],
                                    entry.musicMeta.genre,
                                    entry.musicMeta.playlistName ? `歌单「${entry.musicMeta.playlistName}」` : null,
                                    entry.musicMeta.liveVenue,
                                    entry.musicMeta.rating ? `★ ${entry.musicMeta.rating}/10` : null,
                                  ].filter(Boolean).join(' · ')}
                                </p>
                              ) : null}
                              {entry.gameMeta ? (
                                <p className="ut-sub">
                                  {[
                                    GAME_PLATFORMS.find((p) => p.code === entry.gameMeta!.platform)?.label,
                                    GAME_RELATION_LABELS[entry.gameMeta.relationState],
                                    entry.gameMeta.playtimeHours !== null ? `${entry.gameMeta.playtimeHours}h` : null,
                                    entry.gameMeta.platinum ? '✦ 白金' : null,
                                    entry.gameMeta.rating ? `★ ${entry.gameMeta.rating}/10` : null,
                                  ].filter(Boolean).join(' · ')}
                                </p>
                              ) : null}
                              {entry.foodMeta ? (
                                <p className="ut-sub">
                                  {[
                                    entry.foodMeta.cityOrPlace,
                                    entry.foodMeta.cuisine,
                                    FOOD_RELATION_LABELS[entry.foodMeta.relationState],
                                    entry.foodMeta.companion ? `同桌：${entry.foodMeta.companion}` : null,
                                    entry.foodMeta.rating ? `★ ${entry.foodMeta.rating}/10` : null,
                                  ].filter(Boolean).join(' · ')}
                                </p>
                              ) : null}
                              {entry.objectMeta ? (
                                <p className="ut-sub">
                                  {[
                                    entry.objectMeta.category,
                                    entry.objectMeta.brandOrMaker,
                                    OBJECT_STATUS_LABELS[entry.objectMeta.status],
                                    entry.objectMeta.styleOrEra,
                                  ].filter(Boolean).join(' · ')}
                                </p>
                              ) : null}
                              {entry.eventMeta ? (
                                <p className="ut-sub">
                                  {[
                                    EVENT_CATEGORY_LABELS[entry.eventMeta.category],
                                    entry.eventMeta.city,
                                    entry.eventMeta.venue,
                                    entry.eventMeta.seatOrZone,
                                    entry.eventMeta.companion ? `同行：${entry.eventMeta.companion}` : null,
                                  ].filter(Boolean).join(' · ')}
                                </p>
                              ) : null}
                              {entry.wishMeta ? (
                                <p className="ut-sub">
                                  {[
                                    WISH_DIMENSION_LABELS[entry.wishMeta.dimension],
                                    WISH_STATUS_LABELS[entry.wishMeta.status],
                                    entry.wishMeta.targetYear ? `目标 ${entry.wishMeta.targetYear}` : null,
                                  ].filter(Boolean).join(' · ')}
                                </p>
                              ) : null}
                              {entry.workMeta ? (
                                <p className="ut-sub">
                                  {[
                                    entry.workMeta.organization,
                                    entry.workMeta.roleTitle,
                                    WORK_STAGE_LABELS[entry.workMeta.stage],
                                    entry.workMeta.industry,
                                  ].filter(Boolean).join(' · ')}
                                </p>
                              ) : null}
                              {entry.petMeta ? (
                                <p className="ut-sub">
                                  {[
                                    PET_SPECIES_LABELS[entry.petMeta.species],
                                    entry.petMeta.nickname ? `昵称「${entry.petMeta.nickname}」` : null,
                                    PET_STAGE_LABELS[entry.petMeta.stage],
                                  ].filter(Boolean).join(' · ')}
                                </p>
                              ) : null}
                              {entry.socialMeta ? (
                                <p className="ut-sub">
                                  {[
                                    SOCIAL_CIRCLE_LABELS[entry.socialMeta.circle],
                                    entry.socialMeta.relationLabel,
                                    entry.socialMeta.cityOrBond,
                                  ].filter(Boolean).join(' · ')}
                                </p>
                              ) : null}
                              {entry.lifeMeta ? (
                                <p className="ut-sub">
                                  {[
                                    LIFE_FACET_LABELS[entry.lifeMeta.facet],
                                    entry.lifeMeta.spaceOrPlace,
                                    LIFE_ATMOSPHERE_LABELS[entry.lifeMeta.atmosphere],
                                  ].filter(Boolean).join(' · ')}
                                </p>
                              ) : null}
                              {entry.experienceMeta ? (
                                <p className="ut-sub">
                                  {[
                                    EXPERIENCE_KIND_LABELS[entry.experienceMeta.experienceKind],
                                    entry.experienceMeta.chapterOrEra,
                                    entry.experienceMeta.placeLabel,
                                  ].filter(Boolean).join(' · ')}
                                </p>
                              ) : null}
                              {(!entry.musicMeta && !entry.gameMeta && !entry.foodMeta && !entry.objectMeta && !entry.eventMeta && !entry.wishMeta && !entry.workMeta && !entry.petMeta && !entry.socialMeta && !entry.lifeMeta && !entry.experienceMeta && (entry.venue || entry.durationMinutes)) ? (
                                <p className="ut-sub">
                                  {[entry.venue, entry.durationMinutes ? `${entry.durationMinutes} 分钟` : null].filter(Boolean).join(' · ')}
                                </p>
                              ) : null}
                              {entry.placeNames && entry.placeNames.length > 0 ? (
                                <p className="rl-route-pills">
                                  {entry.placeNames.map((place, i) => (
                                    <span key={`${place}-${i}`}>{i > 0 ? '→ ' : ''}{place}</span>
                                  ))}
                                </p>
                              ) : null}
                              <SpoilerGuard spoiler={entry.spoilerLevel === 'contains_spoilers'}>
                                {entry.summary ? <p className="ut-text">{entry.summary}</p> : null}
                                {entry.media.length > 0 ? (
                                  <TimelineMediaStrip
                                    assetIds={entry.media.map((m) => m.assetId)}
                                    onOpen={(urls, index) => setViewer({
                                      items: urls.map((url) => ({
                                        url,
                                        title: entry.title,
                                        subtitle: entry.studioMeta
                                          ? [entry.studioMeta.theme, entry.studioMeta.style, entry.studioMeta.gearOrMedium].filter(Boolean).join(' · ')
                                          : (entry.dateLabel ?? formatEntryTime(entry.occurredAt)),
                                        caption: entry.summary,
                                        badge: hallTitle,
                                      })),
                                      index,
                                      framed: entry.source === 'studio',
                                    })}
                                  />
                                ) : null}
                              </SpoilerGuard>
                            </div>
                          </div>
                          ); })()}

                          {entry.source === 'memory' ? (
                            <div className="ut-actions">
                              <button
                                type="button"
                                className="text-link text-link--danger"
                                disabled={busy}
                                onClick={() => void toggleTrash(entry.memoryId, true)}
                              >
                                移入垃圾箱
                              </button>
                            </div>
                          ) : null}
                        </article>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </div>
        )}

        <details className="disclosure">
          <summary>此刻垃圾箱（{trashed.length}）</summary>
          {trashed.length === 0 ? (
            <p className="empty">空</p>
          ) : (
            trashed.map((memory) => (
              <div className="row-item" key={memory.id}>
                <span>
                  {memory.title || memory.summary?.slice(0, 40) || '未命名记录'}
                  {' · '}
                  {getHall(memory.hallCode)?.title ?? memory.hallCode}
                </span>
                <button
                  type="button"
                  className="text-link"
                  disabled={busy}
                  onClick={() => void toggleTrash(memory.id, false)}
                >
                  恢复
                </button>
              </div>
            ))
          )}
        </details>
      </section>

      <QuickRecordModal
        open={quickOpen}
        museumId={museum.id}
        timezoneId={profile?.timezoneId ?? 'Asia/Shanghai'}
        defaultHallCode={hallFilter !== 'all' ? hallFilter : 'life'}
        onClose={() => setQuickOpen(false)}
        onSaved={() => {
          setMessage('已写入人生长河');
          void refresh();
        }}
      />

      {viewer ? (
        <MuseumLightbox
          items={viewer.items}
          initialIndex={viewer.index}
          initialFramed={viewer.framed === true}
          onClose={() => setViewer(null)}
        />
      ) : null}
    </HallShell>
  );
}

function TimelineMediaStrip({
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
      const handle = await getWebStore();
      const loaded = await Promise.all(assetIds.map(async (assetId) => {
        try {
          const row = await handle.store.first<{ local_relative_path: string; asset_kind: string; mime_type: string }>(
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
          return <video key={assetId} className="trip-media" controls preload="metadata" src={media.url} aria-label="记录视频" />;
        }
        return (
          <button
            key={assetId}
            type="button"
            className="media-thumb"
            onClick={() => onOpen(photoUrls, Math.max(0, photoUrls.indexOf(media.url)))}
            aria-label="查看图片"
          >
            <img src={media.url} alt="" />
          </button>
        );
      })}
    </div>
  );
}
