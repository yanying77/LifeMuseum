'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { importTravelMedia, listTravelTimeline, recordTravel, setTravelTrashed, type TravelTimelineEntry } from '@lifemuseum/application';
import type { GeoUnit } from '@lifemuseum/domain';
import { getWebStore } from './store-singleton';
import { createWebTravelPorts } from './travel-ports';
import { readMediaBlob, webMediaFiles } from '../storage/web-media-files';

interface VisitDraft { key: number; geoUnitId: string; visitedOn: string; note: string }
const today = () => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const ports = async () => createWebTravelPorts(await getWebStore());

export function TravelJournal({ museumId, units, timezoneId }: { museumId: string; units: readonly GeoUnit[]; timezoneId: string }) {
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
  const [showForm, setShowForm] = useState(false);
  const refresh = useCallback(async () => {
    const current = await ports();
    const [active, removed] = await Promise.all([listTravelTimeline(current, museumId), listTravelTimeline(current, museumId, true)]);
    setTimeline(active); setTrash(removed);
  }, [museumId]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const current = await ports();
      const [active, removed] = await Promise.all([listTravelTimeline(current, museumId), listTravelTimeline(current, museumId, true)]);
      if (!cancelled) { setTimeline(active); setTrash(removed); setLoading(false); }
    })().catch((cause: unknown) => { if (!cancelled) { setError(cause instanceof Error ? cause.message : '旅行读取失败'); setLoading(false); } });
    return () => { cancelled = true; };
  }, [museumId]);

  const addDraft = () => {
    const place = places.find((unit) => unit.level === 'city') ?? places[0];
    if (place) setDrafts((previous) => [...previous, { key: (previous.at(-1)?.key ?? 0) + 1, geoUnitId: place.id, visitedOn: startedOn, note: '' }]);
  };
  const updateDraft = (key: number, patch: Partial<VisitDraft>) => setDrafts((previous) => previous.map((draft) => draft.key === key ? { ...draft, ...patch } : draft));

  async function save() {
    if (busy) return;
    setBusy(true); setError(null); setMessage(null);
    try {
      await recordTravel(await ports(), { museumId, title, startedOn, endedOn, timezoneId, note, visits: drafts });
      setTitle(''); setNote(''); setDrafts([]); setShowForm(false);
      await refresh(); setMessage('这次旅行已经收入馆中。你可以在旅行卡片里继续添加照片或视频。');
    } catch (cause) { setError(cause instanceof Error ? cause.message : '旅行保存失败'); }
    finally { setBusy(false); }
  }
  async function move(eventId: string, trashed: boolean) {
    if (trashed && !window.confirm('把这次旅行移入垃圾箱？文字和媒体不会永久删除，可以恢复。')) return;
    setBusy(true); setError(null); setMessage(null);
    try { await setTravelTrashed(await ports(), { museumId, eventId, trashed }); await refresh(); setMessage(trashed ? '旅行已移入垃圾箱，随时可以恢复。' : '旅行及原有照片已恢复。'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : '操作失败'); }
    finally { setBusy(false); }
  }
  async function upload(eventId: string, files: FileList | null) {
    if (!files?.length) return;
    setBusy(true); setError(null); setMessage(null);
    let imported = 0;
    try {
      for (const file of Array.from(files)) {
        if (!/^(image|video)\//.test(file.type) || file.size > 40 * 1024 * 1024) throw new Error('支持图片或视频，单个文件最大 40 MB');
        await importTravelMedia(await ports(), { museumId, eventId, source: file, files: webMediaFiles }); imported++;
      }
      setMessage(`已加入 ${imported} 个媒体文件；重复文件不会重复绑定。`);
    } catch (cause) { setError(`${imported ? `已保存 ${imported} 个文件；` : ''}${cause instanceof Error ? cause.message : '媒体导入失败'}`); }
    finally { await refresh().catch(() => undefined); setBusy(false); }
  }

  return (
    <section className="travel-journal" aria-labelledby="journal-title">
      <div className="travel-section-heading">
        <div><span className="section-kicker">TRAVEL STORIES · LOCAL & PRIVATE</span><h2 id="journal-title">把一段旅途，收入馆中</h2></div>
        <button type="button" className="primary-action" disabled={busy || places.length === 0} onClick={() => { setShowForm(!showForm); if (!drafts.length) addDraft(); }}>{showForm ? '收起表单' : '记录一次旅行'}</button>
      </div>
      <p className="field-hint">一次旅行可以有多个到访地点。这里保存真实经历；下方的“想去 / 下一站”等地点关系独立管理，不会被覆盖。</p>
      {showForm && (
        <form className="travel-record-form" onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <fieldset disabled={busy}>
            <legend>新旅行</legend>
            <label htmlFor="trip-title">旅行标题</label><input id="trip-title" required maxLength={200} placeholder="例如：秋日杭州，沿着西湖慢慢走" value={title} onChange={(event) => setTitle(event.target.value)} />
            <div className="trip-date-row">
              <div><label htmlFor="trip-start">开始日期</label><input id="trip-start" type="date" required value={startedOn} onChange={(event) => setStartedOn(event.target.value)} /></div>
              <div><label htmlFor="trip-end">结束日期</label><input id="trip-end" type="date" required min={startedOn} value={endedOn} onChange={(event) => setEndedOn(event.target.value)} /></div>
            </div>
            <label htmlFor="trip-note">旅行记忆</label><textarea id="trip-note" rows={4} maxLength={20000} placeholder="天气、同伴、某个瞬间，或者只是此刻想记住的话。" value={note} onChange={(event) => setNote(event.target.value)} />
            <h3>到访地点</h3>
            {drafts.map((draft, index) => (
              <div className="trip-visit-draft" key={draft.key}>
                <div className="trip-date-row">
                  <div><label htmlFor={`trip-place-${draft.key}`}>地点 {index + 1}</label><select id={`trip-place-${draft.key}`} value={draft.geoUnitId} onChange={(event) => updateDraft(draft.key, { geoUnitId: event.target.value })}>{places.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}</select></div>
                  <div><label htmlFor={`trip-date-${draft.key}`}>到访日期 {index + 1}</label><input id={`trip-date-${draft.key}`} type="date" required min={startedOn} max={endedOn} value={draft.visitedOn} onChange={(event) => updateDraft(draft.key, { visitedOn: event.target.value })} /></div>
                </div>
                <label htmlFor={`trip-place-note-${draft.key}`}>地点记忆 {index + 1}</label><textarea id={`trip-place-note-${draft.key}`} rows={2} maxLength={20000} value={draft.note} placeholder="在这个地方，发生了什么？" onChange={(event) => updateDraft(draft.key, { note: event.target.value })} />
                <button type="button" className="text-action" onClick={() => setDrafts((previous) => previous.filter((item) => item.key !== draft.key))}>移除此地点</button>
              </div>
            ))}
            <div className="trip-actions"><button type="button" className="secondary-action" disabled={drafts.length >= 100} onClick={addDraft}>添加到访地点</button><button className="primary-action" type="submit" disabled={!drafts.length}>{busy ? '正在保存…' : '保存旅行'}</button></div>
          </fieldset>
        </form>
      )}
      {message && <p className="success-note" role="status">{message}</p>}
      {error && <p className="state-error" role="alert">{error}</p>}
      {loading ? <p className="field-hint" role="status">正在打开旅行档案…</p> : timeline.length === 0 ? (
        <div className="trip-empty"><span className="section-kicker">YOUR FIRST JOURNEY</span><h3>还没有旅行记录</h3><p>不必是一场远行。周末的一次出走，也值得留下一页。</p></div>
      ) : (
        <div className="trip-timeline" aria-label="旅行时间线">
          {timeline.map((entry) => <article className="trip-card" key={entry.event.id}>
            <span className="section-kicker">{entry.event.startedOn} — {entry.event.endedOn}</span><h3>{entry.event.title}</h3>
            {entry.event.note && <p className="trip-prose">{entry.event.note}</p>}
            <ol className="trip-stops">{entry.visits.map((visit) => <li key={visit.id}><strong>{visit.placeName}</strong><time dateTime={visit.visitedOn}>{visit.visitedOn}</time>{visit.note && <p className="trip-prose">{visit.note}</p>}</li>)}</ol>
            <div className="trip-gallery">{entry.media.map((media) => <TravelMedia key={media.assetId} assetId={media.assetId} />)}</div>
            <div className="trip-actions"><label className="trip-upload">添加照片 / 视频<input aria-label={`为${entry.event.title}添加媒体`} type="file" accept="image/*,video/*" multiple disabled={busy} onChange={(event) => { void upload(entry.event.id, event.target.files); event.target.value = ''; }} /></label><button type="button" className="text-action text-action--danger" disabled={busy} onClick={() => void move(entry.event.id, true)}>移入垃圾箱</button></div>
          </article>)}
        </div>
      )}
      <details className="trip-trash"><summary>旅行垃圾箱（{trash.length}）</summary><p className="field-hint">这里只做可恢复移除，不永久删除文件。</p>{trash.map((entry) => <div className="travel-relation-row-item" key={entry.event.id}><span>{entry.event.title} · {entry.visits.length} 个地点 · {entry.media.length} 个媒体</span><button type="button" className="text-action" disabled={busy} onClick={() => void move(entry.event.id, false)}>恢复旅行</button></div>)}</details>
    </section>
  );
}

function TravelMedia({ assetId }: { assetId: string }) {
  const [media, setMedia] = useState<{ url: string; kind: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  useEffect(() => { if (expanded && dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal(); }, [expanded]);
  useEffect(() => {
    let cancelled = false;
    let url: string | null = null;
    void (async () => {
      const handle = await getWebStore();
      const row = await handle.store.first<{ local_relative_path: string; asset_kind: string; mime_type: string }>('SELECT local_relative_path, asset_kind, mime_type FROM media_asset WHERE id = ?', [assetId]);
      if (!row) throw new Error('媒体记录缺失');
      const blob = await readMediaBlob(row.local_relative_path);
      if (!blob) throw new Error('媒体文件缺失');
      if (cancelled) return;
      url = URL.createObjectURL(new Blob([blob], { type: row.mime_type }));
      setMedia({ url, kind: row.asset_kind });
    })().catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [assetId]);
  if (failed) return <span className="field-hint">媒体文件暂不可用</span>;
  if (!media) return <span className="field-hint">正在读取照片…</span>;
  if (media.kind === 'video') return <video className="trip-media" controls preload="metadata" src={media.url} aria-label="旅行视频" />;
  return <><button type="button" className="trip-photo-button" onClick={() => setExpanded(true)} aria-label="放大旅行照片"><img className="trip-media" src={media.url} alt="旅行照片" /></button>{expanded && <dialog ref={dialogRef} className="trip-lightbox" aria-label="旅行照片查看器" onCancel={(event) => { event.preventDefault(); setExpanded(false); }}><button type="button" className="secondary-action" onClick={() => setExpanded(false)}>关闭照片</button><img src={media.url} alt="放大的旅行照片" /></dialog>}</>;
}
