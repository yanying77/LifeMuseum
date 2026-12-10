'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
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

  const ports = useCallback(async (): Promise<WebPorts> => createWebCinemaPorts(await getWebStore()), []);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const current = await ports();
    const [works, entries, trash, allEvents] = await Promise.all([
      current.catalogWorks.listMine(museum.id),
      listCinemaTimeline(current, museum.id),
      current.viewingEvents.listTrashed(museum.id),
      current.viewingEvents.listByMuseum(museum.id),
    ]);
    setMyWorks(works);
    setTimeline(entries);
    setTrashed(trash);
    if (activeWork) {
      const activeRelation = await current.relations.findByWork(museum.id, activeWork.id);
      setRelation(activeRelation);
      setEvents(activeRelation ? allEvents.filter((event) => event.relationId === activeRelation.id) : []);
    }
  }, [museum, ports, activeWork]);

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

  const handleCreateWork = useCallback(async (event: React.FormEvent) => {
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

  const handleRecord = useCallback(async (event: React.FormEvent) => {
    event.preventDefault();
    if (!museum || !relation || !activeWork) return;
    const timestamp = new Date(watchedAt).getTime();
    if (!Number.isFinite(timestamp)) {
      setError('请选择有效的观看时间');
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
      setMessage('这条观看记录已经放进时间线。');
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
      const result = await importViewingMedia(await ports(), {
        museumId: museum.id,
        eventId,
        source: file,
        files: webMediaFiles,
        role: 'attachment',
      });
      setMessage(result.reused ? '这张图片已经在馆里，已绑定到这条记录。' : '图片已加入这条记录。');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '图片导入失败');
    } finally {
      setBusy(false);
    }
  }, [museum, ports, refresh]);

  const openViewer = useCallback(async (assetId: string) => {
    try {
      const handle = await getWebStore();
      const row = await handle.store.first<{ local_relative_path: string }>(
        'SELECT local_relative_path FROM media_asset WHERE id = ?', [assetId],
      );
      if (!row) throw new Error('找不到这张图片');
      const blob = await readMediaBlob(row.local_relative_path);
      if (!blob) throw new Error('图片文件缺失，请重新导入');
      setViewerUrl(URL.createObjectURL(blob));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '图片打开失败');
    }
  }, []);

  const closeViewer = useCallback(() => {
    if (viewerUrl) URL.revokeObjectURL(viewerUrl);
    setViewerUrl(null);
  }, [viewerUrl]);

  if (museumStatus !== 'ready') {
    return <main className="museum-page cinema-page"><h1>影视馆</h1><p>正在打开你的本地博物馆…</p><Link href="/">← 回到首页</Link></main>;
  }

  return (
    <>
      <a className="skip" href="#main">跳转到主要内容</a>
      <header className="site-header">
        <span className="wordmark">LifeMuseum <span aria-hidden="true">/</span> 人生博物馆</span>
        <nav className="site-navigation" aria-label="主导航">
          <Link href="/">博物馆</Link>
          <Link href="/cinema" aria-current="page">影视馆</Link>
          <Link href="/travel">旅游馆</Link>
          <Link href="/backup">备份与恢复</Link>
        </nav>
        <span className="build-note">HALL 02 / CINEMA</span>
      </header>

      <main id="main" className="museum-page cinema-page">
        <div className="cinema-head">
          <span className="section-kicker">HALL 02 · CINEMA</span>
          <h1>影视馆</h1>
          <p>公共目录只提供作品名称和测试数据。封面、截图、影评和观看时间，都是属于你自己的记录。</p>
        </div>

        <section className="cinema-search" aria-labelledby="search-title">
          <h2 id="search-title">找一部作品</h2>
          <label className="sr-only" htmlFor="cinema-query">搜索影视作品</label>
          <input
            id="cinema-query"
            type="search"
            value={query}
            placeholder="搜索测试目录，或输入“模拟错误”查看失败状态"
            onChange={(event) => setQuery(event.target.value)}
          />
          <p className="field-hint">目录是合成测试数据，不含真实海报；“模拟错误”用来验证失败提示。</p>

          {searchState === 'loading' && <p className="state-inline" role="status">正在搜索…</p>}
          {searchState === 'error' && <p className="state-inline state-error" role="alert">{searchError}</p>}

          {localResults.length > 0 && (
            <div className="result-group">
              <h3>我创建的作品</h3>
              <div className="result-grid">
                {localResults.map((work) => (
                  <button type="button" className="result-card" key={work.id} onClick={() => void openWork(work)}>
                    <span className="result-source">我的记录</span>
                    <strong>{work.title}</strong>
                    <span className="result-meta">{TYPE_LABELS[work.workType]} · {work.releaseYear ?? '年份未填'}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.length > 0 && (
            <div className="result-group">
              <h3>测试目录</h3>
              <div className="result-grid">
                {results.map((result) => (
                  <button type="button" className="result-card" key={result.id} onClick={() => void openResult(result)}>
                    <span className="result-source">测试目录 · synthetic</span>
                    <strong>{result.title}</strong>
                    <span className="result-meta">{TYPE_LABELS[result.workType]} · {result.releaseYear ?? '年份未填'} · {result.providerExternalId}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {searchState === 'idle' && query.trim() && results.length === 0 && localResults.length === 0 && (
            <div className="empty-state">
              <p>目录里没有找到“{query.trim()}”。你可以自己创建一件作品，它只属于你的博物馆。</p>
            </div>
          )}
        </section>

        <section className="cinema-create" aria-labelledby="create-title">
          <h2 id="create-title">目录里没有？自己创建</h2>
          <form onSubmit={(event) => void handleCreateWork(event)} className="inline-form">
            <label htmlFor="new-work-title">作品名称</label>
            <input id="new-work-title" value={newTitle} onChange={(event) => setNewTitle(event.target.value)} maxLength={300} required placeholder="例如：我的无名电影" />
            <label htmlFor="new-work-type">类型</label>
            <select id="new-work-type" value={newType} onChange={(event) => setNewType(event.target.value as WorkType)}>
              {WORK_TYPES.map((type) => <option key={type} value={type}>{TYPE_LABELS[type]}</option>)}
            </select>
            <button type="submit" className="primary-action" disabled={busy}>创建作品</button>
          </form>
        </section>

        {activeWork && (
          <section className="work-detail" aria-labelledby="work-title">
            <div className="work-head">
              <span className="section-kicker">我的作品 · {TYPE_LABELS[activeWork.workType]}</span>
              <h2 id="work-title">{activeWork.title}</h2>
              <p className="field-hint">
                {activeWork.sourceType === 'fixture'
                  ? `测试目录 · ${activeWork.providerNamespace}:${activeWork.providerExternalId}`
                  : '我创建的作品'}
                {activeWork.releaseYear ? ` · ${activeWork.releaseYear}` : ''}
              </p>
            </div>

            <div className="relation-row" role="group" aria-label="我与这部作品的关系">
              {WORK_RELATION_STATES.map((state) => (
                <button
                  type="button"
                  key={state}
                  className={`relation-chip${relation?.relationState === state ? ' is-active' : ''}`}
                  aria-pressed={relation?.relationState === state}
                  disabled={busy}
                  onClick={() => void handleRelation(state)}
                >
                  {RELATION_LABELS[state]}
                </button>
              ))}
            </div>
            <p className="field-hint">重复点击不会产生重复记录；只会更新同一条关系。</p>

            <div className="record-form-wrap">
              <h3>记录一次观看</h3>
              <form className="record-form" onSubmit={(event) => void handleRecord(event)}>
                <label htmlFor="watched-at">观看时间</label>
                <input id="watched-at" type="datetime-local" value={watchedAt} onChange={(event) => setWatchedAt(event.target.value)} required />
                <label htmlFor="progress-kind">观看进度</label>
                <select id="progress-kind" value={progressKind} onChange={(event) => setProgressKind(event.target.value as ProgressKind)}>
                  <option value="complete">完整观看</option>
                  <option value="partial">部分观看</option>
                  <option value="episode">单集</option>
                  <option value="rewatch">重看</option>
                </select>
                <label htmlFor="venue">在哪里看（选填）</label>
                <input id="venue" value={venue} onChange={(event) => setVenue(event.target.value)} maxLength={120} />
                <label htmlFor="review">影评 / 当时的感受（选填）</label>
                <textarea id="review" rows={4} value={review} onChange={(event) => setReview(event.target.value)} maxLength={4000} />
                <label className="checkbox-row" htmlFor="spoiler"><input id="spoiler" type="checkbox" checked={spoiler} onChange={(event) => setSpoiler(event.target.checked)} /> 包含剧透</label>
                <button type="submit" className="primary-action" disabled={busy || !relation}>保存观看记录</button>
                {!relation && <p className="field-hint">先点亮一种关系，才能保存观看记录。</p>}
              </form>
            </div>

            <div className="event-list">
              <h3>我的观看记录</h3>
              {events.length === 0 && <p className="field-hint">还没有记录。一次观看，一句话，一张截图，都可以。</p>}
              {events.map((event) => (
                <CinemaEvent
                  key={event.id}
                  event={event}
                  portsRef={ports}
                  busy={busy}
                  onMedia={(file) => void handleMedia(event.id, file)}
                  onOpenViewer={(id) => void openViewer(id)}
                  onTrash={() => void (async () => { await trashViewing(await ports(), event.id); await refresh(); })()}
                />
              ))}
            </div>
          </section>
        )}

        <section className="timeline-section" aria-labelledby="timeline-title">
          <h2 id="timeline-title">人生时间线 · 影视</h2>
          {timeline.length === 0 && <p className="field-hint">时间线还是空的。保存第一条观看记录后，它会出现在这里。</p>}
          <ol className="timeline-list">
            {timeline.map((entry) => (
              <li key={entry.eventId}>
                <time>{displayTime(entry.watchedAt)}</time>
                <div>
                  <strong>{entry.workTitle}</strong>
                  {entry.reviewText && <p className={entry.spoilerLevel === 'contains_spoilers' ? 'spoiler' : ''}>{entry.reviewText}</p>}
                  <span className="field-hint">{RELATION_LABELS[entry.relationState]} · {entry.media.length} 张图片</span>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {trashed.length > 0 && (
          <section className="trash-section" aria-labelledby="trash-title">
            <h2 id="trash-title">垃圾箱</h2>
            {trashed.map((event) => (
              <div className="trash-row" key={event.id}>
                <span>{displayTime(event.watchedAt)} · {event.reviewText?.slice(0, 40) ?? '无影评'}</span>
                <button type="button" className="text-action" onClick={() => void (async () => { await restoreViewing(await ports(), event.id); await refresh(); })()}>恢复</button>
              </div>
            ))}
          </section>
        )}

        {myWorks.length > 0 && (
          <section className="mine-section" aria-labelledby="mine-title">
            <h2 id="mine-title">我的影视（{myWorks.length}）</h2>
            <div className="result-grid">
              {myWorks.map((work) => (
                <button type="button" className="result-card" key={work.id} onClick={() => void openWork(work)}>
                  <span className="result-source">{work.sourceType === 'fixture' ? '测试目录' : '我的记录'}</span>
                  <strong>{work.title}</strong>
                  <span className="result-meta">{TYPE_LABELS[work.workType]} · {work.releaseYear ?? '年份未填'}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {message && <p className="success-note" role="status">{message}</p>}
        {error && <p className="state-error" role="alert">{error}</p>}
        <Link className="back-link" href="/">← 回到人生博物馆</Link>
      </main>

      {viewerUrl && (
        <div className="viewer-backdrop" role="presentation" onClick={closeViewer}>
          <div className="viewer-panel" role="dialog" aria-modal="true" aria-label="图片查看器" onClick={(event) => event.stopPropagation()}>
            <img src={viewerUrl} alt="用户上传的观看记录图片" />
            <button type="button" className="primary-action" onClick={closeViewer}>关闭</button>
          </div>
        </div>
      )}
    </>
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
  onOpenViewer(assetId: string): void;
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
    <article className="event-card">
      <header>
        <time>{displayTime(event.watchedAt)}</time>
        <span className="field-hint">{event.progressKind} · {event.venue ?? '未填写地点'}</span>
      </header>
      {event.reviewText && <p className={event.spoilerLevel === 'contains_spoilers' ? 'spoiler' : ''}>{event.reviewText}</p>}
      {bindings.length > 0 && (
        <div className="media-strip">
          {bindings.map((binding) => (
            <button type="button" key={binding.id} className="media-thumb" onClick={() => onOpenViewer(binding.assetId)} aria-label="查看图片">
              <span>查看图片</span>
            </button>
          ))}
        </div>
      )}
      <footer className="event-actions">
        <label className="text-action">
          添加截图
          <input type="file" accept="image/*" disabled={busy} onChange={(input) => onMedia(input.target.files?.[0])} />
        </label>
        <button type="button" className="text-action text-action--danger" onClick={onTrash}>删除记录</button>
      </footer>
    </article>
  );
}
