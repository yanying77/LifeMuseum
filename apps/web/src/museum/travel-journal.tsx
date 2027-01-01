'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { addTravelVisit, importTravelMedia, listTravelTimeline, recordTravel, setTravelTrashed, type TravelTimelineEntry } from '@lifemuseum/application';
import type { GeoUnit } from '@lifemuseum/domain';
import { getWebStore } from './store-singleton';
import { createWebTravelPorts } from './travel-ports';
import { readMediaBlob, webMediaFiles } from '../storage/web-media-files';

interface VisitDraft { key: number; geoUnitId: string; visitedOn: string; note: string }
const today = () => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const ports = async () => createWebTravelPorts(await getWebStore());

const clampDate = (value: string, min: string, max: string) => (value < min ? min : value > max ? max : value);
const NOTE_PREVIEW_LIMIT = 140;

export function TravelJournal({
  museumId,
  units,
  timezoneId,
  initialOpen = false,
  openRequest = 0,
  prefillPlaceId = null,
  prefillTitle = '',
  prefillNote = '',
  initialPlaceFilter = null,
  onCountChange,
  onChanged,
  onOpenPlace,
}: {
  museumId: string;
  units: readonly GeoUnit[];
  timezoneId: string;
  initialOpen?: boolean;
  openRequest?: number;
  prefillPlaceId?: string | null;
  prefillTitle?: string;
  prefillNote?: string;
  initialPlaceFilter?: string | null;
  onCountChange?: (count: number) => void;
  onChanged?: () => void;
  onOpenPlace?: (geoUnitId: string) => void;
}) {
  const places = units.filter((unit) => unit.level !== 'world');
  const [title, setTitle] = useState('');
  const [startedOn, setStartedOn] = useState(today);
  const [endedOn, setEndedOn] = useState(today);
  const [note, setNote] = useState('');
  const [drafts, setDrafts] = useState<VisitDraft[]>([]);
  const [timeline, setTimeline] = useState<readonly TravelTimelineEntry[]>([]);
  const [trash, setTrash] = useState<readonly TravelTimelineEntry[]>([]);
  const [placeFilter, setPlaceFilter] = useState<string | null>(initialPlaceFilter);
  const [expandedNotes, setExpandedNotes] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(initialOpen);
  const [addingTripId, setAddingTripId] = useState<string | null>(null);
  const [extraPlaceId, setExtraPlaceId] = useState('');
  const [extraDate, setExtraDate] = useState('');
  const [extraNote, setExtraNote] = useState('');
  const [lightbox, setLightbox] = useState<{ urls: readonly string[]; index: number } | null>(null);

  useEffect(() => {
    if (initialOpen) setShowForm(true);
  }, [initialOpen]);

  useEffect(() => {
    if (openRequest > 0) {
      setShowForm(true);
      if (prefillTitle) setTitle(prefillTitle);
      const targetPlace = prefillPlaceId ? places.find((u) => u.id === prefillPlaceId) : null;
      const fallbackPlace = targetPlace ?? places.find((unit) => unit.level === 'city') ?? places[0];
      if (fallbackPlace) {
        setDrafts([{ key: Date.now(), geoUnitId: fallbackPlace.id, visitedOn: startedOn, note: prefillNote || '' }]);
      }
    }
  }, [openRequest]);

  useEffect(() => {
    if (initialPlaceFilter !== undefined) setPlaceFilter(initialPlaceFilter);
  }, [initialPlaceFilter]);

  useEffect(() => {
    if (showForm && drafts.length === 0 && places.length > 0) {
      const place = places.find((unit) => unit.level === 'city') ?? places[0];
      if (place) setDrafts([{ key: 1, geoUnitId: place.id, visitedOn: startedOn, note: '' }]);
    }
  }, [showForm, drafts.length, places, startedOn]);

  const refresh = useCallback(async () => {
    const current = await ports();
    const [active, removed] = await Promise.all([listTravelTimeline(current, museumId), listTravelTimeline(current, museumId, true)]);
    setTimeline(active); setTrash(removed);
    onCountChange?.(active.length);
    onChanged?.();
  }, [museumId, onCountChange, onChanged]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const current = await ports();
      const [active, removed] = await Promise.all([listTravelTimeline(current, museumId), listTravelTimeline(current, museumId, true)]);
      if (!cancelled) {
        setTimeline(active);
        setTrash(removed);
        setLoading(false);
        onCountChange?.(active.length);
      }
    })().catch((cause: unknown) => {
      if (!cancelled) { setError(cause instanceof Error ? cause.message : '旅行读取失败'); setLoading(false); }
    });
    return () => { cancelled = true; };
  }, [museumId, onCountChange]);

  const visitedPlaces = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of timeline) {
      for (const visit of entry.visits) map.set(visit.geoUnitId, visit.placeName);
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [timeline]);

  const visibleTimeline = placeFilter
    ? timeline.filter((entry) => entry.visits.some((visit) => visit.geoUnitId === placeFilter))
    : timeline;

  const addDraft = () => {
    const place = places.find((unit) => unit.level === 'city') ?? places[0];
    if (place) setDrafts((previous) => [...previous, { key: (previous.at(-1)?.key ?? 0) + 1, geoUnitId: place.id, visitedOn: startedOn, note: '' }]);
  };
  const updateDraft = (key: number, patch: Partial<VisitDraft>) => setDrafts((previous) => previous.map((draft) => draft.key === key ? { ...draft, ...patch } : draft));
  const changeStart = (nextStart: string) => {
    const nextEnd = endedOn < nextStart ? nextStart : endedOn;
    setStartedOn(nextStart);
    if (nextEnd !== endedOn) setEndedOn(nextEnd);
    setDrafts((previous) => previous.map((draft) => ({ ...draft, visitedOn: clampDate(draft.visitedOn, nextStart, nextEnd) })));
  };
  const changeEnd = (nextEnd: string) => {
    setEndedOn(nextEnd);
    setDrafts((previous) => previous.map((draft) => ({ ...draft, visitedOn: clampDate(draft.visitedOn, startedOn, nextEnd) })));
  };

  const formDirty = Boolean(title.trim() || note.trim() || drafts.some((d) => d.note.trim()));
  const closeForm = useCallback(() => {
    if (busy) return;
    if (formDirty && !window.confirm('有尚未保存的旅行内容，确定放弃？')) return;
    setShowForm(false);
  }, [busy, formDirty]);

  useEffect(() => {
    if (!showForm) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeForm();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showForm, closeForm]);

  function openAddStop(entry: TravelTimelineEntry) {
    if (addingTripId === entry.event.id) {
      setAddingTripId(null);
      return;
    }
    const defaultPlace = places.find((unit) => unit.level === 'city') ?? places[0];
    setAddingTripId(entry.event.id);
    setExtraPlaceId(defaultPlace?.id ?? '');
    setExtraDate(entry.event.startedOn);
    setExtraNote('');
  }

  async function saveExtraStop(eventId: string) {
    if (busy || !extraPlaceId) return;
    setBusy(true); setError(null); setMessage(null);
    try {
      await addTravelVisit(await ports(), { museumId, eventId, geoUnitId: extraPlaceId, visitedOn: extraDate, note: extraNote });
      setAddingTripId(null);
      setExtraNote('');
      await refresh();
      setMessage('已补充地点');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '地点添加失败');
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (busy) return;
    setBusy(true); setError(null); setMessage(null);
    try {
      await recordTravel(await ports(), { museumId, title, startedOn, endedOn, timezoneId, note, visits: drafts });
      setTitle(''); setNote(''); setDrafts([]); setShowForm(false);
      await refresh(); setMessage('已保存');
    } catch (cause) { setError(cause instanceof Error ? cause.message : '旅行保存失败'); }
    finally { setBusy(false); }
  }

  async function move(eventId: string, trashed: boolean) {
    if (trashed && !window.confirm('把这次旅行移入垃圾箱？照片和文字会一起隐藏，可以恢复。')) return;
    setBusy(true); setError(null); setMessage(null);
    try {
      await setTravelTrashed(await ports(), { museumId, eventId, trashed });
      await refresh();
      setMessage(trashed ? '已移入垃圾箱' : '已恢复');
    } catch (cause) { setError(cause instanceof Error ? cause.message : '操作失败'); }
    finally { setBusy(false); }
  }

  async function upload(eventId: string, files: FileList | null) {
    if (!files?.length) return;
    setBusy(true); setError(null); setMessage(null);
    let added = 0;
    let existing = 0;
    try {
      for (const file of Array.from(files)) {
        if (!/^(image|video)\//.test(file.type) || file.size > 40 * 1024 * 1024) throw new Error('支持图片或视频，单个文件最大 40 MB');
        const result = await importTravelMedia(await ports(), { museumId, eventId, source: file, files: webMediaFiles });
        if (result.attached) added++;
        else existing++;
      }
      if (added > 0 && existing > 0) setMessage(`添加完成：${added} 个新增，${existing} 个已存在`);
      else if (added > 0) setMessage(`已新增 ${added} 个文件`);
      else setMessage('所选文件已存在于本次旅行');
    } catch (cause) {
      setError(`${added ? `已新增 ${added} 个文件；` : ''}${cause instanceof Error ? cause.message : '导入失败'}`);
    } finally { await refresh().catch(() => undefined); setBusy(false); }
  }

  return (
    <section className="hall-section" aria-labelledby="journal-title">
      <div className="hall-section-head">
        <h2 id="journal-title" className="hall-label">旅行</h2>
        <button
          type="button"
          className="btn btn--primary"
          disabled={busy || places.length === 0}
          onClick={() => { setShowForm(true); if (!drafts.length) addDraft(); }}
        >
          记录一次旅行
        </button>
      </div>

      {visitedPlaces.length > 0 ? (
        <div className="filter-bar" role="group" aria-label="按途经地点筛选">
          <button type="button" className="filter-pill" aria-pressed={!placeFilter} onClick={() => setPlaceFilter(null)}>
            全部旅行<small>{timeline.length}</small>
          </button>
          {visitedPlaces.map((place) => (
            <button
              key={place.id}
              type="button"
              className="filter-pill"
              aria-pressed={placeFilter === place.id}
              onClick={() => setPlaceFilter(placeFilter === place.id ? null : place.id)}
            >
              {place.name}
            </button>
          ))}
        </div>
      ) : null}

      {message ? <p className="notice notice--ok" role="status">{message}</p> : null}
      {error ? <p className="notice notice--error" role="alert">{error}</p> : null}

      {loading ? (
        <p className="empty" role="status">正在打开旅行档案</p>
      ) : visibleTimeline.length === 0 ? (
        <p className="empty">{placeFilter ? '该地点下暂无旅行记录' : '暂无旅行记录'}</p>
      ) : (
        <div className="trip-list" aria-label="旅行时间线">
          {visibleTimeline.map((entry) => {
            const route = [...new Set(entry.visits.map((visit) => visit.placeName))];
            const isLongNote = (entry.event.note?.length ?? 0) > NOTE_PREVIEW_LIMIT;
            const noteOpen = expandedNotes.has(entry.event.id);
            const displayNote = entry.event.note
              ? (isLongNote && !noteOpen ? `${entry.event.note.slice(0, NOTE_PREVIEW_LIMIT)}…` : entry.event.note)
              : null;
            return (
              <article className="trip" key={entry.event.id}>
                {/* Media precedes long text per editorial museum hierarchy */}
                {entry.media.length > 0 ? (
                  <TravelGallery
                    assetIds={entry.media.map((media) => media.assetId)}
                    onExpand={(urls, index) => setLightbox({ urls, index })}
                  />
                ) : null}
                <div className="trip-head-meta">
                  <span className="trip-date">{entry.event.startedOn} — {entry.event.endedOn}</span>
                  {route.length > 0 ? <span className="trip-route">{route.join(' → ')}</span> : null}
                </div>
                <h3 className="trip-title">{entry.event.title}</h3>
                {displayNote ? (
                  <div>
                    <p className="trip-note">{displayNote}</p>
                    {isLongNote ? (
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => setExpandedNotes((prev) => {
                          const next = new Set(prev);
                          if (next.has(entry.event.id)) next.delete(entry.event.id);
                          else next.add(entry.event.id);
                          return next;
                        })}
                      >
                        {noteOpen ? '收起全文' : '展开全文'}
                      </button>
                    ) : null}
                  </div>
                ) : null}
                <ol className="trip-stops">
                  {entry.visits.map((visit) => (
                    <li key={visit.id}>
                      {onOpenPlace ? (
                        <button type="button" className="trip-stop-btn" onClick={() => onOpenPlace(visit.geoUnitId)}>
                          {visit.placeName}
                        </button>
                      ) : (
                        <strong>{visit.placeName}</strong>
                      )}
                      <time dateTime={visit.visitedOn}>{visit.visitedOn}</time>
                      {visit.note ? <p>{visit.note}</p> : null}
                    </li>
                  ))}
                </ol>
                {addingTripId === entry.event.id ? (
                  <form className="trip-add-stop" onSubmit={(event) => { event.preventDefault(); void saveExtraStop(entry.event.id); }}>
                    <div className="field-row">
                      <div className="field">
                        <label htmlFor={`extra-place-${entry.event.id}`}>地点</label>
                        <select id={`extra-place-${entry.event.id}`} value={extraPlaceId} onChange={(event) => setExtraPlaceId(event.target.value)}>
                          {places.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
                        </select>
                      </div>
                      <div className="field">
                        <label htmlFor={`extra-date-${entry.event.id}`}>到访日期</label>
                        <input
                          id={`extra-date-${entry.event.id}`}
                          type="date"
                          required
                          min={entry.event.startedOn}
                          max={entry.event.endedOn}
                          value={extraDate}
                          onChange={(event) => setExtraDate(event.target.value)}
                        />
                      </div>
                    </div>
                    <div className="field">
                      <label htmlFor={`extra-note-${entry.event.id}`}>文字（选填）</label>
                      <input id={`extra-note-${entry.event.id}`} maxLength={2000} value={extraNote} onChange={(event) => setExtraNote(event.target.value)} />
                    </div>
                    <div className="form-actions">
                      <button type="button" className="btn btn--quiet" onClick={() => setAddingTripId(null)}>取消</button>
                      <button type="submit" className="btn btn--primary" disabled={busy || !extraPlaceId}>保存地点</button>
                    </div>
                  </form>
                ) : null}
                <div className="trip-actions">
                  <label className="file-action">
                    添加照片 / 视频
                    <input
                      aria-label={`为${entry.event.title}添加媒体`}
                      type="file"
                      accept="image/*,video/*"
                      multiple
                      disabled={busy}
                      onChange={(event) => { void upload(entry.event.id, event.target.files); event.target.value = ''; }}
                    />
                  </label>
                  <button
                    type="button"
                    className="text-link"
                    disabled={busy || places.length === 0 || entry.visits.length >= 100}
                    onClick={() => openAddStop(entry)}
                  >
                    {addingTripId === entry.event.id ? '收起地点' : '补充地点'}
                  </button>
                  <details className="more-menu">
                    <summary>更多</summary>
                    <button type="button" className="text-link text-link--danger" disabled={busy} onClick={() => void move(entry.event.id, true)}>
                      移入垃圾箱
                    </button>
                  </details>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <details className="disclosure">
        <summary>旅行垃圾箱（{trash.length}）</summary>
        {trash.length === 0 ? <p className="empty">空</p> : trash.map((entry) => (
          <div className="row-item" key={entry.event.id}>
            <span>{entry.event.title} · {entry.visits.length} 个地点 · {entry.media.length} 个媒体</span>
            <button type="button" className="text-link" disabled={busy} onClick={() => void move(entry.event.id, false)}>恢复</button>
          </div>
        ))}
      </details>

      {/* Dedicated New Trip Modal with unsaved-changes guard */}
      {showForm ? (
        <div
          className="quick-backdrop"
          role="presentation"
          onClick={(event) => { if (event.target === event.currentTarget) closeForm(); }}
        >
          <section className="quick-modal quick-modal--wide" role="dialog" aria-modal="true" aria-labelledby="new-trip-title">
            <header className="quick-head">
              <div>
                <span className="quick-index">06 · 旅游</span>
                <h2 id="new-trip-title">新旅行</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={closeForm} disabled={busy}>关闭</button>
            </header>
            <form onSubmit={(event) => { event.preventDefault(); void save(); }}>
              <fieldset disabled={busy} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
                <div className="field">
                  <label htmlFor="trip-title">标题</label>
                  <input id="trip-title" required maxLength={200} autoFocus value={title} onChange={(event) => setTitle(event.target.value)} />
                </div>
                <div className="field-row">
                  <div className="field">
                    <label htmlFor="trip-start">开始日期</label>
                    <input id="trip-start" type="date" required value={startedOn} onChange={(event) => changeStart(event.target.value)} />
                  </div>
                  <div className="field">
                    <label htmlFor="trip-end">结束日期</label>
                    <input id="trip-end" type="date" required min={startedOn} value={endedOn} onChange={(event) => changeEnd(event.target.value)} />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="trip-note">旅行文字（选填）</label>
                  <textarea id="trip-note" rows={3} maxLength={20000} value={note} onChange={(event) => setNote(event.target.value)} />
                </div>

                {drafts.map((draft, index) => (
                  <div className="visit-draft" key={draft.key}>
                    <div className="visit-draft-head">
                      <span>到访地点 {index + 1}</span>
                      {drafts.length > 1 ? (
                        <button
                          type="button"
                          className="text-link text-link--danger"
                          onClick={() => setDrafts((previous) => previous.filter((item) => item.key !== draft.key))}
                        >
                          移除
                        </button>
                      ) : null}
                    </div>
                    <div className="field-row">
                      <div className="field">
                        <label htmlFor={`trip-place-${draft.key}`}>地点</label>
                        <select id={`trip-place-${draft.key}`} value={draft.geoUnitId} onChange={(event) => updateDraft(draft.key, { geoUnitId: event.target.value })}>
                          {places.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
                        </select>
                      </div>
                      <div className="field">
                        <label htmlFor={`trip-date-${draft.key}`}>到访日期</label>
                        <input
                          id={`trip-date-${draft.key}`}
                          type="date"
                          required
                          min={startedOn}
                          max={endedOn}
                          value={draft.visitedOn}
                          onChange={(event) => updateDraft(draft.key, { visitedOn: event.target.value })}
                        />
                      </div>
                    </div>
                    <div className="field">
                      <label htmlFor={`trip-place-note-${draft.key}`}>地点记忆（选填）</label>
                      <textarea
                        id={`trip-place-note-${draft.key}`}
                        rows={2}
                        maxLength={20000}
                        value={draft.note}
                        onChange={(event) => updateDraft(draft.key, { note: event.target.value })}
                      />
                    </div>
                  </div>
                ))}

                <p className="field-hint">保存旅行后可在卡片中继续添加照片或视频。</p>

                <div className="form-actions">
                  <button type="button" className="btn" disabled={drafts.length >= 100} onClick={addDraft}>添加地点</button>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="button" className="btn btn--quiet" onClick={closeForm}>取消</button>
                    <button className="btn btn--primary" type="submit" disabled={!drafts.length}>{busy ? '保存中…' : '保存旅行'}</button>
                  </div>
                </div>
              </fieldset>
            </form>
          </section>
        </div>
      ) : null}

      {lightbox ? (
        <PhotoLightbox
          urls={lightbox.urls}
          index={lightbox.index}
          onChange={(index) => setLightbox((prev) => prev ? { ...prev, index } : null)}
          onClose={() => setLightbox(null)}
        />
      ) : null}
    </section>
  );
}

function TravelGallery({
  assetIds,
  onExpand,
}: {
  assetIds: readonly string[];
  onExpand(urls: readonly string[], index: number): void;
}) {
  const [items, setItems] = useState<readonly ({ url: string; kind: string } | 'failed' | null)[]>(() => assetIds.map(() => null));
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
          if (!row) return 'failed' as const;
          const blob = await readMediaBlob(row.local_relative_path);
          if (!blob) return 'failed' as const;
          const url = URL.createObjectURL(new Blob([blob], { type: row.mime_type }));
          created.push(url);
          return { url, kind: row.asset_kind };
        } catch {
          return 'failed' as const;
        }
      }));
      if (!cancelled) setItems(loaded);
    })();
    return () => {
      cancelled = true;
      for (const url of created) URL.revokeObjectURL(url);
    };
  }, [key]);

  const photoUrls = items.flatMap((item) => (item && item !== 'failed' && item.kind !== 'video' ? [item.url] : []));

  return (
    <div className="trip-gallery">
      {assetIds.map((assetId, idx) => {
        const media = items[idx];
        if (media === 'failed') return <span key={assetId} className="field-hint">文件缺失</span>;
        if (!media) return <span key={assetId} className="field-hint">读取中</span>;
        if (media.kind === 'video') {
          return <video key={assetId} className="trip-media" controls preload="metadata" src={media.url} aria-label="旅行视频" />;
        }
        return (
          <button
            key={assetId}
            type="button"
            className="trip-photo"
            onClick={() => onExpand(photoUrls, Math.max(0, photoUrls.indexOf(media.url)))}
            aria-label="放大照片"
          >
            <img className="trip-media" src={media.url} alt="" />
          </button>
        );
      })}
    </div>
  );
}

function PhotoLightbox({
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
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  useEffect(() => {
    if (dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal();
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft' && index > 0) onChange(index - 1);
      if (event.key === 'ArrowRight' && index < urls.length - 1) onChange(index + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, urls.length, onChange]);
  const url = urls[index] ?? urls[0];
  if (!url) return null;
  return (
    <dialog
      ref={dialogRef}
      className="lightbox"
      aria-label="照片查看器"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
    >
      <div className="lightbox-bar">
        <span className="lightbox-count">{urls.length > 1 ? `${index + 1} / ${urls.length}` : '我的记录'}</span>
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
