'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { buildTravelSnapshot, listCinemaTimeline, listTravelTimeline } from '@lifemuseum/application';
import { HALL_REGISTRY } from '@lifemuseum/hall-registry';
import { useMuseum } from './museum-provider';
import { getWebStore } from './store-singleton';
import { createWebCinemaPorts } from './cinema-ports';
import { createWebTravelPorts } from './travel-ports';
import { readMediaBlob } from '../storage/web-media-files';
import { buildPlaceExhibits, formatViewingDate, ROOM_LABELS, type ExhibitionRoom, type ExhibitionSnapshot } from './exhibition-model';
import type { ExhibitionEngine } from './exhibition-engine';

const EMPTY: ExhibitionSnapshot = { cinema: [], travel: [], places: [] };

export function ExhibitionExperience() {
  const { museum, status, refresh, saving, createMuseum, error } = useMuseum();
  const [room, setRoom] = useState<ExhibitionRoom>('lobby');
  const [name, setName] = useState('');
  const [settled, setSettled] = useState(true);
  const [sceneState, setSceneState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [recordsState, setRecordsState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [snapshot, setSnapshot] = useState<ExhibitionSnapshot>(EMPTY);
  const [motion, setMotion] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState<string | null>(null);
  const [selection, setSelection] = useState<string | null>(null);
  const [directory, setDirectory] = useState(false);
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
    setDirectory(false); setSettled(false); setRoom(target); setSelection(null); setSelectedPlace(null);
    engine.current?.selectPlace(null);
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
      const [cinema, travel, geo] = await Promise.all([
        listCinemaTimeline(createWebCinemaPorts(handle), museum.id),
        listTravelTimeline(travelPorts, museum.id),
        buildTravelSnapshot(travelPorts, museum.id),
      ]);
      if (cancelled) return;
      setSnapshot({ cinema: [...cinema].sort((a,b) => b.watchedAt-a.watchedAt), travel,
        places: buildPlaceExhibits(travel, geo.relations, geo.units) });
      setRecordsState('ready');
    })().catch(() => { if (!cancelled) setRecordsState('error'); });
    return () => { cancelled = true; };
  }, [museum, status, recordReload]);

  useEffect(() => { if (sceneState === 'ready') engine.current?.setExhibits(snapshot.places); }, [snapshot.places, sceneState]);
  useEffect(() => { engine.current?.setMotion(motion && !reduced); }, [motion, reduced, sceneState]);
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      if (directory) setDirectory(false);
      else if (selection) setSelection(null);
      else if (room !== 'lobby' && settled) enter('lobby');
    }
    window.addEventListener('keydown',key); return () => window.removeEventListener('keydown',key);
  }, [directory, selection, room, settled, enter]);

  const selectedViewing = snapshot.cinema.find((item) => item.eventId === selection);
  const visibleTrips = selectedPlace
    ? snapshot.travel.filter((trip) => trip.visits.some((visit) => visit.geoUnitId === selectedPlace))
    : snapshot.travel;
  const selectedTrip = visibleTrips.find((trip) => trip.event.id === selection);
  const place = snapshot.places.find((item) => item.id === selectedPlace);
  const cinemaHref = selectedViewing ? `/cinema?work=${encodeURIComponent(selectedViewing.workId)}` : '/cinema';
  const travelNewHref = '/travel?new=1';
  const travelPlacesHref = selectedPlace ? `/travel?tab=places&place=${encodeURIComponent(selectedPlace)}` : '/travel?tab=places';
  const primaryHref = room === 'cinema' ? cinemaHref : travelNewHref;
  const fullHref = room === 'cinema' ? cinemaHref : travelPlacesHref;
  useEffect(() => { engine.current?.showFilm(selectedViewing?.workTitle ?? null); }, [selectedViewing?.workTitle, sceneState]);

  return (
    <main className="exhibition" data-room={room} data-settled={settled}>
      <a className="skip" href="#exhibition-controls">跳转到展厅导航</a>
      <div className="exhibition-canvas" ref={canvas} />
      <header className="exhibition-header">
        <div><span className="exhibition-brand">LifeMuseum</span><h1>{museum?.name ?? '人生博物馆'}</h1></div>
        <div className="exhibition-header-actions">
          <button type="button" onClick={() => { setMotion(!motion); }} disabled={reduced} aria-pressed={!motion || reduced}>{reduced ? '减少动态' : motion ? '暂停动态' : '开启动效'}</button>
          <Link href="/backup">备份</Link>
        </div>
      </header>
      <div className="exhibition-breadcrumb" aria-live="polite">
        <span>博物馆</span><span aria-hidden="true"> / </span><span>{ROOM_LABELS[room]}</span>
      </div>
      {status === 'onboarding' && (
        <section className="exhibition-onboarding" aria-labelledby="onboarding-title">
          <p className="exhibition-onboarding-kicker">第一间展厅</p>
          <h2 id="onboarding-title">给博物馆起个名字</h2>
          <form onSubmit={(event) => { event.preventDefault(); void createMuseum(name.trim() || '我的人生博物馆'); }}>
            <label htmlFor="museum-name">博物馆名字</label>
            <input id="museum-name" name="museum-name" value={name} maxLength={100} placeholder="我的人生博物馆" autoComplete="off" onChange={(event) => setName(event.target.value)} />
            <button type="submit" disabled={saving}>{saving ? '正在建馆…' : '进入展馆'}</button>
          </form>
          <p className="exhibition-onboarding-note">只保存在这台设备上，之后可以改。</p>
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
      {sceneState === 'error' && <div className="exhibition-state" role="alert"><p>立体场景暂不可用</p><button type="button" onClick={() => { engine.current?.destroy(); engine.current = null; roomRef.current = 'lobby'; setRoom('lobby'); setReload((value)=>value+1); }}>重试场景</button></div>}

      {room === 'lobby' && sceneState === 'ready' && status === 'ready' && <div className="exhibition-room-labels">
        <button className="exhibition-portal exhibition-portal-cinema" type="button" onClick={()=>enter('cinema')} disabled={!settled}><span>02</span><strong>放映厅</strong><span aria-hidden="true">↗</span></button>
        <button className="exhibition-portal exhibition-portal-travel" type="button" onClick={()=>enter('travel')} disabled={!settled}><span>06</span><strong>旅行展台</strong><span aria-hidden="true">↗</span></button>
      </div>}

      {room !== 'lobby' && status === 'ready' && <aside ref={panel} tabIndex={-1} inert={!settled} className="exhibition-content" aria-label={ROOM_LABELS[room]} aria-busy={recordsState === 'loading'}>
        <header className="exhibition-content-header"><div><span className="exhibition-number">{room === 'cinema' ? '02 / 影视' : '06 / 旅游'}</span><h2>{ROOM_LABELS[room]}</h2></div><Link className="exhibition-primary" href={primaryHref}>{room==='cinema'?'新增观看':'新增旅行'}</Link></header>
        {recordsState === 'loading' && <p role="status">正在读取记录…</p>}
        {recordsState === 'error' && <div role="alert"><p>记录未能打开</p><button type="button" onClick={() => { void refresh().then(()=>setRecordReload((value)=>value+1)).catch(()=>setRecordsState('error')); }}>重新读取</button></div>}
        {recordsState === 'ready' && room === 'cinema' && <>
          {selectedViewing ? <section className="exhibition-detail"><button type="button" onClick={()=>setSelection(null)}>← 观看记录</button><h3>{selectedViewing.workTitle}</h3><time>{formatViewingDate(selectedViewing.watchedAt)}</time><SpoilerText value={selectedViewing.reviewText} spoiler={selectedViewing.spoilerLevel === 'contains_spoilers'} />{selectedViewing.media.map((media)=><ExhibitMedia key={media.assetId} assetId={media.assetId} spoiler={selectedViewing.spoilerLevel==='contains_spoilers'} />)}</section> : <div className="exhibition-list">
            {snapshot.cinema.length===0&&<p className="exhibition-empty">暂无观看记录</p>}
            {snapshot.cinema.map((entry)=><button key={entry.eventId} type="button" className="exhibition-record" onClick={()=>setSelection(entry.eventId)}><span className="exhibition-ticket" aria-hidden="true">▸</span><span><strong>{entry.workTitle}</strong><time>{formatViewingDate(entry.watchedAt)}</time></span><span aria-hidden="true">→</span></button>)}
          </div>}
        </>}
        {recordsState === 'ready' && room === 'travel' && <>
          <div className="exhibition-place-tabs" role="group" aria-label="到访地点"><button type="button" aria-pressed={!selectedPlace} onClick={()=>{setSelectedPlace(null);setSelection(null);engine.current?.selectPlace(null);}}>全部旅行</button>{snapshot.places.map((item)=><button key={item.id} type="button" aria-pressed={selectedPlace===item.id} onClick={()=>{setSelectedPlace(item.id);setSelection(null);engine.current?.selectPlace(item.id);}}>{item.name}</button>)}</div>
          {place&&<p className="exhibition-place-caption">{place.name}{place.visits>0?` · 到访 ${place.visits} 次`:''}</p>}
          {selectedTrip?<section className="exhibition-detail"><button type="button" onClick={()=>setSelection(null)}>← 旅行记录</button><h3>{selectedTrip.event.title}</h3><time>{selectedTrip.event.startedOn} — {selectedTrip.event.endedOn}</time>{selectedTrip.event.note&&<p>{selectedTrip.event.note}</p>}<ol>{selectedTrip.visits.map((visit)=><li key={visit.id}><strong>{visit.placeName}</strong><time>{visit.visitedOn}</time>{visit.note&&<p>{visit.note}</p>}</li>)}</ol>{selectedTrip.media.map((media)=><ExhibitMedia key={media.assetId} assetId={media.assetId}/>)}</section>:<div className="exhibition-list">
            {visibleTrips.length===0&&<p className="exhibition-empty">{selectedPlace?'此地点暂无旅行记录':'暂无旅行记录'}</p>}
            {visibleTrips.map((entry)=><button type="button" key={entry.event.id} className="exhibition-record" onClick={()=>setSelection(entry.event.id)}><span className="exhibition-ticket" aria-hidden="true">↗</span><span><strong>{entry.event.title}</strong><time>{entry.event.startedOn} — {entry.event.endedOn}</time><small>{entry.visits.map((visit)=>visit.placeName).join(' · ')}</small></span><span aria-hidden="true">→</span></button>)}
          </div>}
        </>}
        <Link className="exhibition-full-link" href={fullHref}>{room === 'cinema' ? '全部影视与管理' : '地图与全部记录'} <span aria-hidden="true">↗</span></Link>
      </aside>}

      {directory&&<section className="exhibition-directory" aria-labelledby="exhibition-directory-title"><header><div><span className="exhibition-number">2 / {HALL_REGISTRY.length} 已开放</span><h2 id="exhibition-directory-title">展厅</h2></div><button type="button" onClick={()=>setDirectory(false)} aria-label="关闭展厅目录">×</button></header><div>{HALL_REGISTRY.map((hall)=><button key={hall.code} type="button" data-open={hall.code==='cinema'||hall.code==='travel'?'true':'false'} disabled={hall.code!=='cinema'&&hall.code!=='travel'} onClick={()=>{enter(hall.code as ExhibitionRoom);setDirectory(false);}}><strong>{hall.title}</strong><small>{hall.code==='cinema'?'放映厅':hall.code==='travel'?'旅行展台':'暂未开放'}</small></button>)}</div></section>}

      {status === 'ready' && <nav id="exhibition-controls" className="exhibition-controls" aria-label="空间展馆导航">
        <button ref={returnButton} type="button" onClick={()=>enter('lobby')} disabled={!settled || sceneState !== 'ready'} aria-current={room==='lobby'?'page':undefined}>大厅</button>
        <span aria-hidden="true" className="exhibition-divider"/>
        <button type="button" onClick={()=>enter('cinema')} disabled={!settled || sceneState !== 'ready'} aria-current={room==='cinema'?'page':undefined}>影视</button>
        <button type="button" onClick={()=>enter('travel')} disabled={!settled || sceneState !== 'ready'} aria-current={room==='travel'?'page':undefined}>旅游</button>
        <button type="button" onClick={()=>setDirectory(!directory)} disabled={!settled || sceneState !== 'ready'} aria-expanded={directory}>全部展厅</button>
      </nav>}
    </main>
  );
}

function SpoilerText({value,spoiler}:{value:string|null;spoiler:boolean}) {
  const [shown,setShown]=useState(!spoiler);
  if(!value)return null;
  return shown?<p>{value}</p>:<button type="button" onClick={()=>setShown(true)}>显示剧透</button>;
}
function ExhibitMedia({assetId,spoiler=false}:{assetId:string;spoiler?:boolean}) {
  const [media,setMedia]=useState<{url:string;kind:string}|null>(null);
  const [failed,setFailed]=useState(false);
  const [shown,setShown]=useState(!spoiler);
  useEffect(()=>{
    let cancelled=false,url:string|null=null;
    if(!shown)return;
    void(async()=>{
      const {store}=await getWebStore();
      const asset=await store.first<{local_relative_path:string;asset_kind:string}>('SELECT local_relative_path,asset_kind FROM media_asset WHERE id = ?',[assetId]);
      if(!asset)throw new Error('Missing asset');
      const blob=await readMediaBlob(asset.local_relative_path);
      if(!blob)throw new Error('Missing media');
      if(cancelled)return;
      url=URL.createObjectURL(blob);setMedia({url,kind:asset.asset_kind});
    })().catch(()=>{if(!cancelled)setFailed(true);});
    return()=>{cancelled=true;if(url)URL.revokeObjectURL(url);};
  },[assetId,shown]);
  if(!shown)return <button type="button" onClick={()=>setShown(true)}>显示剧透图片</button>;
  if(failed)return <p>媒体暂不可用</p>;
  if(!media)return <p role="status">正在读取媒体…</p>;
  return media.kind==='video'?<video src={media.url} controls preload="metadata" aria-label="旅行视频"/>:<img src={media.url} alt="个人记录附件"/>;
}
