'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { addTravelVisit, importTravelMedia, listTravelTimeline, recordTravel, setTravelTrashed, type TravelTimelineEntry } from '@lifemuseum/application';
import type { GeoUnit } from '@lifemuseum/domain';
import { getWebStore } from './store-singleton';
import { createWebTravelPorts } from './travel-ports';
import { readMediaBlob, webMediaFiles } from '../storage/web-media-files';

interface VisitDraft { key: number; geoUnitId: string; visitedOn: string; note: string }
const today = () => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const ports = async () => createWebTravelPorts(await getWebStore());

const clampDate = (value: string, min: string, max: string) => (value < min ? min : value > max ? max : value);

export function TravelJournal({
  museumId,
  units,
  timezoneId,
  initialOpen = false,
  onCountChange,
  onOpenPlace,
}: {
  museumId: string;
  units: readonly GeoUnit[];
  timezoneId: string;
  initialOpen?: boolean;
  onCountChange?: (count: number) => void;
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
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(initialOpen);
  const [addingTripId, setAddingTripId] = useState<string | null>(null);
  const [extraPlaceId, setExtraPlaceId] = useState('');
  const [extraDate, setExtraDate] = useState('');
  const [extraNote, setExtraNote] = useState('');

  useEffect(() => {
    if (initialOpen) setShowForm(true);
  }, [initialOpen]);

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
  }, [museumId, onCountChange]);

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
    let imported = 0;
    try {
      for (const file of Array.from(files)) {
        if (!/^(image|video)\//.test(file.type) || file.size > 40 * 1024 * 1024) throw new Error('支持图片或视频，单个文件最大 40 MB');
        await importTravelMedia(await ports(), { museumId, eventId, source: file, files: webMediaFiles });
        imported++;
      }
      setMessage(`已加入 ${imported} 个文件`);
    } catch (cause) {
      setError(`${imported ? `已保存 ${imported} 个文件；` : ''}${cause instanceof Error ? cause.message : '导入失败'}`);
    } finally { await refresh().catch(() => undefined); setBusy(false); }
  }

  return (
    <section className="hall-section" aria-labelledby="journal-title">
      <div className="hall-section-head">
        <h2 id="journal-title" className="hall-label">记录</h2>
        <button
          type="button"
          className="btn"
          disabled={busy || places.length === 0}
          onClick={() => { setShowForm(!showForm); if (!drafts.length) addDraft(); }}
        >
          {showForm ? '收起' : '记录一次旅行'}
        </button>
      </div>

      {message ? <p className="notice notice--ok" role="status">{message}</p> : null}
      {error ? <p className="notice notice--error" role="alert">{error}</p> : null}

      {showForm ? (
        <form className="trip-form" onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <fieldset disabled={busy}>
            <h2>新旅行</h2>
            <div className="field">
              <label htmlFor="trip-title">标题</label>
              <input id="trip-title" required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} />
            </div>
            <div className="field-row">
              <div className="field">
                <label htmlFor="trip-start">开始</label>
                <input id="trip-start" type="date" required value={startedOn} onChange={(event) => changeStart(event.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="trip-end">结束</label>
                <input id="trip-end" type="date" required min={startedOn} value={endedOn} onChange={(event) => changeEnd(event.target.value)} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="trip-note">文字</label>
              <textarea id="trip-note" rows={4} maxLength={20000} value={note} onChange={(event) => setNote(event.target.value)} />
            </div>

            {drafts.map((draft, index) => (
              <div className="visit-draft" key={draft.key}>
                <div className="visit-draft-head">
                  <span>地点 {index + 1}</span>
                  <button
                    type="button"
                    className="text-link text-link--danger"
                    onClick={() => setDrafts((previous) => previous.filter((item) => item.key !== draft.key))}
                  >
                    移除
                  </button>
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
                  <label htmlFor={`trip-place-note-${draft.key}`}>文字</label>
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

            <div className="form-actions">
              <button type="button" className="btn" disabled={drafts.length >= 100} onClick={addDraft}>添加地点</button>
              <button className="btn btn--primary" type="submit" disabled={!drafts.length}>{busy ? '保存中' : '保存旅行'}</button>
            </div>
          </fieldset>
        </form>
      ) : null}

      {loading ? (
        <p className="empty" role="status">正在打开旅行档案</p>
      ) : timeline.length === 0 ? (
        <p className="empty">还没有旅行记录</p>
      ) : (
        <div className="trip-list" aria-label="旅行时间线">
          {timeline.map((entry) => (
            <article className="trip" key={entry.event.id}>
              <span className="trip-date">{entry.event.startedOn} — {entry.event.endedOn}</span>
              <h3 className="trip-title">{entry.event.title}</h3>
              {entry.event.note ? <p className="trip-note">{entry.event.note}</p> : null}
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
              {entry.media.length > 0 ? (
                <div className="trip-gallery">
                  {entry.media.map((media) => <TravelMedia key={media.assetId} assetId={media.assetId} />)}
                </div>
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
                <button type="button" className="text-link text-link--danger" disabled={busy} onClick={() => void move(entry.event.id, true)}>
                  移入垃圾箱
                </button>
              </div>
            </article>
          ))}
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
    </section>
  );
}

function TravelMedia({ assetId }: { assetId: string }) {
  const [media, setMedia] = useState<{ url: string; kind: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    if (expanded && dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal();
  }, [expanded]);

  useEffect(() => {
    let cancelled = false;
    let url: string | null = null;
    void (async () => {
      const handle = await getWebStore();
      const row = await handle.store.first<{ local_relative_path: string; asset_kind: string; mime_type: string }>(
        'SELECT local_relative_path, asset_kind, mime_type FROM media_asset WHERE id = ?', [assetId],
      );
      if (!row) throw new Error('媒体记录缺失');
      const blob = await readMediaBlob(row.local_relative_path);
      if (!blob) throw new Error('媒体文件缺失');
      if (cancelled) return;
      url = URL.createObjectURL(new Blob([blob], { type: row.mime_type }));
      setMedia({ url, kind: row.asset_kind });
    })().catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [assetId]);

  if (failed) return <span className="field-hint">文件不可用</span>;
  if (!media) return <span className="field-hint">读取中</span>;
  if (media.kind === 'video') return <video className="trip-media" controls preload="metadata" src={media.url} aria-label="旅行视频" />;

  return (
    <>
      <button type="button" className="trip-photo" onClick={() => setExpanded(true)} aria-label="放大照片">
        <img className="trip-media" src={media.url} alt="" />
      </button>
      {expanded ? (
        <dialog
          ref={dialogRef}
          className="lightbox"
          aria-label="照片查看器"
          onCancel={(event) => { event.preventDefault(); setExpanded(false); }}
        >
          <div className="lightbox-bar">
            <button type="button" className="btn" onClick={() => setExpanded(false)}>关闭</button>
          </div>
          <img src={media.url} alt="" />
        </dialog>
      ) : null}
    </>
  );
}
