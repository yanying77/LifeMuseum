'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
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
import type { CatalogResult, MediaRole } from '@lifemuseum/contracts';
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
import { useMuseum } from '../../src/museum/museum-provider';
import { getWebStore } from '../../src/museum/store-singleton';
import { createWebCinemaPorts } from '../../src/museum/cinema-ports';
import { readMediaBlob, webMediaFiles } from '../../src/storage/web-media-files';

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

function localDateTime(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 16);
}

function displayTime(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toISOString();
  }
}

type WebPorts = ReturnType<typeof createWebCinemaPorts>;

export default function CinemaPage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const provider = useMemo(() => new FixtureCatalogProvider(), []);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<readonly CatalogResult[]>([]);
  const [localResults, setLocalResults] = useState<readonly CatalogWork[]>([]);
  const [searchState, setSearchState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [searchError, setSearchError] = useState<string | null>(null);

  const [myWorks, setMyWorks] = useState<readonly CatalogWork[]>([]);
  const [activeWork, setActiveWork] = useState<CatalogWork | null>(null);
  const [relation, setRelation] = useState<UserWorkRelation | null>(null);
  const [events, setEvents] = useState<readonly ViewingEvent[]>([]);
  const [timeline, setTimeline] = useState<readonly TimelineEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly ViewingEvent[]>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<WorkType>('movie');
  const [watchedAt, setWatchedAt] = useState(localDateTime);
  const [progressKind, setProgressKind] = useState<ProgressKind>('complete');
  const [review, setReview] = useState('');
  const [venue, setVenue] = useState('');
  const [spoiler, setSpoiler] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const pendingWorkIdRef = useRef<string | null>(null);

  useEffect(() => {
    const workParam = new URLSearchParams(window.location.search).get('work');
    if (workParam) pendingWorkIdRef.current = workParam;
  }, []);

  const ports = useCallback(async (): Promise<WebPorts> => createWebCinemaPorts(await getWebStore()), []);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const current = await ports();
    const [works, created, entries, trash, allEvents] = await Promise.all([
      current.catalogWorks.listMine(museum.id),
      profile ? current.catalogWorks.listCreated(profile.id) : Promise.resolve([]),
      listCinemaTimeline(current, museum.id),
      current.viewingEvents.listTrashed(museum.id),
      current.viewingEvents.listByMuseum(museum.id),
    ]);
    // A work the user created has no relation yet, so listMine alone would hide it.
    const shelf = [...works];
    for (const work of created) {
      if (!shelf.some((item) => item.id === work.id)) shelf.push(work);
    }
    setMyWorks(shelf);
    setTimeline(entries);
    setTrashed(trash);
    if (pendingWorkIdRef.current) {
      const targetId = pendingWorkIdRef.current;
      pendingWorkIdRef.current = null;
      const target = shelf.find((item) => item.id === targetId) ?? await current.catalogWorks.findById(targetId);
      if (target) {
        const activeRelation = await current.relations.findByWork(museum.id, target.id);
        setActiveWork(target);
        setRelation(activeRelation);
        setEvents(activeRelation ? allEvents.filter((event) => event.relationId === activeRelation.id) : []);
        return;
      }
    }
    if (activeWork) {
      const activeRelation = await current.relations.findByWork(museum.id, activeWork.id);
      setRelation(activeRelation);
      setEvents(activeRelation ? allEvents.filter((event) => event.relationId === activeRelation.id) : []);
    }
  }, [museum, ports, activeWork, profile]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : '读取记录失败'));
  }, [museumStatus, museum, refresh]);

  useEffect(() => {
    const needle = query.trim();
    if (!needle) {
      setResults([]);
      setLocalResults([]);
      setSearchState('idle');
      setSearchError(null);
      return;
    }
    const controller = new AbortController();
    setSearchState('loading');
    setSearchError(null);
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const [page, local] = await Promise.all([
            provider.search({ query: needle, limit: 12, signal: controller.signal }),
            (await ports()).catalogWorks.searchLocal(needle, 12),
          ]);
          if (controller.signal.aborted) return;
          setResults(page.items);
          setLocalResults(local);
          setSearchState('idle');
        } catch (cause) {
          if (controller.signal.aborted) return;
          setSearchState('error');
          setSearchError(cause instanceof Error ? cause.message : '搜索失败');
        }
      })();
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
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

  const handleCreateWork = useCallback(async (event: FormEvent) => {
    event.preventDefault();
    if (!museum || !profile) return;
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
      setCreateOpen(false);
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
      setMessage(`已标记为「${RELATION_LABELS[state]}」`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '状态保存失败');
    } finally {
      setBusy(false);
    }
  }, [museum, activeWork, ports, refresh]);

  const handleRecord = useCallback(async (event: FormEvent) => {
    event.preventDefault();
    if (!museum || !relation || !activeWork) return;
    const timestamp = new Date(watchedAt).getTime();
    if (!Number.isFinite(timestamp)) {
      setError('请选择观看时间');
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
        timezoneId: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai',
        progressKind,
        reviewText: review,
        venue,
        spoilerLevel: spoiler ? 'contains_spoilers' : 'none',
      });
      setReview('');
      setVenue('');
      setMessage('已保存');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '观看记录保存失败');
    } finally {
      setBusy(false);
    }
  }, [museum, relation, activeWork, watchedAt, progressKind, review, venue, spoiler, ports, refresh]);

  const handleMedia = useCallback(async (eventId: string, file: File | undefined) => {
    if (!museum || !file) return;
    setBusy(true);
    setError(null);
    try {
      await importViewingMedia(await ports(), {
        museumId: museum.id,
        eventId,
        source: file,
        files: webMediaFiles,
        role: 'attachment',
      });
      setMessage('已加入');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '图片导入失败');
    } finally {
      setBusy(false);
    }
  }, [museum, ports, refresh]);

  if (museumStatus !== 'ready' || !museum) {
    return (
      <HallShell hall="cinema" index="02" title="影视" lead="看过的作品、当时的文字与截图。">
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

  const workStats = useMemo(() => {
    const map = new Map<string, { state: WorkRelationState; count: number }>();
    for (const entry of timeline) {
      const prev = map.get(entry.workId);
      map.set(entry.workId, { state: entry.relationState, count: (prev?.count ?? 0) + 1 });
    }
    return map;
  }, [timeline]);

  const shelfItems: readonly { key: string; work: CatalogWork; result: CatalogResult | null }[] = query.trim()
    ? [
      ...localResults.map((work) => ({ key: `mine-${work.id}`, work, result: null })),
      ...results.map((result) => ({
        key: `catalog-${result.id}`,
        work: {
          id: result.id,
          workType: result.workType,
          title: result.title,
          originalTitle: null,
          releaseYear: result.releaseYear,
          providerNamespace: result.providerNamespace,
          providerExternalId: result.providerExternalId,
          sourceType: result.source,
          ownerProfileId: null,
        } satisfies CatalogWork,
        result,
      })),
    ]
    : myWorks.map((work) => ({ key: `mine-${work.id}`, work, result: null }));

  return (
    <HallShell
      hall="cinema"
      index="02"
      title="影视"
      lead="看过的作品、当时的文字与截图。"
      facts={[
        { label: '部作品', value: myWorks.length },
        { label: '条观看', value: timeline.length },
      ]}
    >
      {message ? <p className="notice notice--ok" role="status">{message}</p> : null}
      {error ? <p className="notice notice--error" role="alert">{error}</p> : null}

      <section className="hall-section" aria-label="作品">
        <div className="workspace">
          <div className="workspace-main">
            <div className="hall-toolbar">
              <div className="field">
                <label className="sr-only" htmlFor="cinema-query">搜索作品</label>
                <input
                  id="cinema-query"
                  type="search"
                  value={query}
                  placeholder="搜索作品名称"
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
              <button type="button" className="btn" onClick={() => setCreateOpen((open) => !open)} aria-expanded={createOpen}>
                {createOpen ? '取消' : '添加作品'}
              </button>
            </div>

            {createOpen ? (
              <form className="trip-form" onSubmit={(event) => void handleCreateWork(event)}>
                <h2>新作品</h2>
                <div className="field">
                  <label htmlFor="new-work-title">名称</label>
                  <input
                    id="new-work-title"
                    value={newTitle}
                    onChange={(event) => setNewTitle(event.target.value)}
                    maxLength={300}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="new-work-type">类型</label>
                  <select id="new-work-type" value={newType} onChange={(event) => setNewType(event.target.value as WorkType)}>
                    {WORK_TYPES.map((type) => <option key={type} value={type}>{TYPE_LABELS[type]}</option>)}
                  </select>
                </div>
                <div className="form-actions">
                  <span />
                  <button type="submit" className="btn btn--primary" disabled={busy}>添加</button>
                </div>
              </form>
            ) : null}

            {searchState === 'loading' ? <p className="notice notice--muted" role="status">搜索中</p> : null}
            {searchState === 'error' ? <p className="notice notice--error" role="alert">{searchError}</p> : null}

            {shelfItems.length === 0 ? (
              <p className="empty">
                {query.trim() ? `没有找到「${query.trim()}」。` : '还没有作品。搜索名称，或自己添加一部。'}
              </p>
            ) : (
              <div className="shelf">
                {shelfItems.map((item) => (
                  <button
                    type="button"
                    className="shelf-item"
                    key={item.key}
                    aria-current={activeWork?.id === item.work.id ? 'true' : undefined}
                    onClick={() => { if (item.result) void openResult(item.result); else void openWork(item.work); }}
                  >
                    <span className="shelf-source">
                      {item.work.sourceType === 'fixture' ? '目录' : '我的'}
                      {item.work.releaseYear ? ` · ${item.work.releaseYear}` : ''}
                    </span>
                    <span className="shelf-title">{item.work.title}</span>
                    <span className="shelf-meta">
                      {TYPE_LABELS[item.work.workType]}
                      {workStats.get(item.work.id) ? ` · ${RELATION_LABELS[workStats.get(item.work.id)!.state]} · ${workStats.get(item.work.id)!.count} 次` : ''}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {activeWork ? (
            <aside className="workspace-panel" aria-label="作品详情">
              <div className="panel-head">
                <div>
                  <p className="panel-meta">
                    {TYPE_LABELS[activeWork.workType]}
                    {activeWork.releaseYear ? ` · ${activeWork.releaseYear}` : ''}
                  </p>
                  <h2 className="panel-title">{activeWork.title}</h2>
                </div>
                <button type="button" className="btn btn--quiet panel-close" onClick={() => setActiveWork(null)}>
                  关闭
                </button>
              </div>

              <div className="chip-row" role="group" aria-label="观看状态">
                {WORK_RELATION_STATES.map((state) => (
                  <button
                    type="button"
                    key={state}
                    className="chip"
                    aria-pressed={relation?.relationState === state}
                    disabled={busy}
                    onClick={() => void handleRelation(state)}
                  >
                    {RELATION_LABELS[state]}
                  </button>
                ))}
              </div>
              {!relation ? <p className="field-hint">选择一种状态后即可记录。</p> : null}

              <div className="panel-block">
                <h3 className="hall-label">记录一次观看</h3>
                <form className="panel-form" onSubmit={(event) => void handleRecord(event)}>
                  <div className="field">
                    <label htmlFor="watched-at">时间</label>
                    <input id="watched-at" type="datetime-local" value={watchedAt} onChange={(event) => setWatchedAt(event.target.value)} required />
                  </div>
                  <div className="field">
                    <label htmlFor="progress-kind">进度</label>
                    <select id="progress-kind" value={progressKind} onChange={(event) => setProgressKind(event.target.value as ProgressKind)}>
                      {(Object.keys(PROGRESS_LABELS) as ProgressKind[]).map((kind) => (
                        <option key={kind} value={kind}>{PROGRESS_LABELS[kind]}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="venue">地点（选填）</label>
                    <input id="venue" value={venue} onChange={(event) => setVenue(event.target.value)} maxLength={120} />
                  </div>
                  <div className="field">
                    <label htmlFor="review">文字（选填）</label>
                    <textarea id="review" rows={4} value={review} onChange={(event) => setReview(event.target.value)} maxLength={4000} />
                  </div>
                  <label className="check-row" htmlFor="spoiler">
                    <input id="spoiler" type="checkbox" checked={spoiler} onChange={(event) => setSpoiler(event.target.checked)} />
                    包含剧透
                  </label>
                  <button type="submit" className="btn btn--primary" disabled={busy || !relation}>
                    保存
                  </button>
                </form>
              </div>

              <div className="panel-block">
                <div className="hall-section-head">
                  <h3 className="hall-label">观看记录</h3>
                  <span className="hall-count">{events.length}</span>
                </div>
                {events.length === 0 ? <p className="empty">还没有记录。</p> : null}
                {events.map((event) => (
                  <CinemaEvent
                    key={event.id}
                    event={event}
                    portsRef={ports}
                    busy={busy}
                    onMedia={(file) => void handleMedia(event.id, file)}
                    onOpenViewer={setViewerUrl}
                    onTrash={() => void (async () => { await trashViewing(await ports(), event.id); setMessage('已移入垃圾箱'); await refresh(); })()}
                  />
                ))}
              </div>
            </aside>
          ) : null}
        </div>
      </section>

      <section className="hall-section" aria-label="时间线">
        <div className="hall-section-head">
          <h2 className="hall-label">时间线</h2>
          <span className="hall-count">{timeline.length}</span>
        </div>
        {timeline.length === 0 ? (
          <p className="empty">还没有观看记录。</p>
        ) : (
          <ol className="timeline">
            {timeline.map((entry) => (
              <li key={entry.eventId}>
                <time>{displayTime(entry.watchedAt)}</time>
                <div>
                  <strong>{entry.workTitle}</strong>
                  {entry.reviewText ? (
                    <p className={entry.spoilerLevel === 'contains_spoilers' ? 'spoiler' : undefined}>{entry.reviewText}</p>
                  ) : null}
                  <p className="timeline-meta">
                    {RELATION_LABELS[entry.relationState]}
                    {entry.media.length > 0 ? ` · ${entry.media.length} 张图片` : ''}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {trashed.length > 0 ? (
        <details className="disclosure">
          <summary>垃圾箱（{trashed.length}）</summary>
          {trashed.map((event) => (
            <div className="row-item" key={event.id}>
              <span>{displayTime(event.watchedAt)}{event.reviewText ? ` · ${event.reviewText.slice(0, 40)}` : ''}</span>
              <button
                type="button"
                className="text-link"
                onClick={() => void (async () => { await restoreViewing(await ports(), event.id); setMessage('已恢复'); await refresh(); })()}
              >
                恢复
              </button>
            </div>
          ))}
        </details>
      ) : null}

      {viewerUrl ? <ImageViewer url={viewerUrl} onClose={() => setViewerUrl(null)} /> : null}
    </HallShell>
  );
}

function ImageViewer({ url, onClose }: { url: string; onClose(): void }) {
  const ref = useRef<HTMLDialogElement | null>(null);
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="lightbox"
      aria-label="图片查看器"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
    >
      <div className="lightbox-bar">
        <button type="button" className="btn" onClick={onClose}>关闭</button>
      </div>
      <img src={url} alt="" />
    </dialog>
  );
}

function MediaThumb({ assetId, onOpen }: { assetId: string; onOpen(url: string): void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    void (async () => {
      const handle = await getWebStore();
      const row = await handle.store.first<{ local_relative_path: string; mime_type: string }>(
        'SELECT local_relative_path, mime_type FROM media_asset WHERE id = ?', [assetId],
      );
      if (!row) throw new Error('媒体记录缺失');
      const blob = await readMediaBlob(row.local_relative_path);
      if (!blob) throw new Error('媒体文件缺失');
      if (cancelled) return;
      objectUrl = URL.createObjectURL(new Blob([blob], { type: row.mime_type }));
      setUrl(objectUrl);
    })().catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [assetId]);

  if (failed) return <span className="media-thumb"><span>不可用</span></span>;
  if (!url) return <span className="media-thumb"><span>读取中</span></span>;
  return (
    <button type="button" className="media-thumb" onClick={() => onOpen(url)} aria-label="查看图片">
      <img src={url} alt="" />
    </button>
  );
}

function CinemaEvent({
  event,
  portsRef,
  busy,
  onMedia,
  onOpenViewer,
  onTrash,
}: {
  event: ViewingEvent;
  portsRef: () => Promise<WebPorts>;
  busy: boolean;
  onMedia(file: File | undefined): void;
  onOpenViewer(url: string): void;
  onTrash(): void;
}) {
  const [bindings, setBindings] = useState<readonly { id: string; assetId: string; caption: string | null; role: MediaRole }[]>([]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const current = await portsRef();
      const rows = await current.mediaBindings.listForEntity('viewing_event', event.id);
      if (!cancelled) setBindings(rows);
    })();
    return () => { cancelled = true; };
  }, [event.id, portsRef]);

  return (
    <article className="event">
      <time className="event-time" dateTime={new Date(event.watchedAt).toISOString()}>{displayTime(event.watchedAt)}</time>
      <p className="event-sub">
        {PROGRESS_LABELS[event.progressKind]}
        {event.venue ? ` · ${event.venue}` : ''}
      </p>
      {event.reviewText ? (
        <p className={event.spoilerLevel === 'contains_spoilers' ? 'event-text spoiler' : 'event-text'}>{event.reviewText}</p>
      ) : null}
      {bindings.length > 0 ? (
        <div className="media-grid">
          {bindings.map((binding) => <MediaThumb key={binding.id} assetId={binding.assetId} onOpen={onOpenViewer} />)}
        </div>
      ) : null}
      <div className="event-actions">
        <label className="file-action">
          添加图片
          <input type="file" accept="image/*" disabled={busy} onChange={(input) => { onMedia(input.target.files?.[0]); input.target.value = ''; }} />
        </label>
        <button type="button" className="text-link text-link--danger" onClick={onTrash}>移入垃圾箱</button>
      </div>
    </article>
  );
}
