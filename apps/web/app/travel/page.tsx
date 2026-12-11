'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildTravelSnapshot,
  clearGeoRelation,
  persistGeoFixtures,
  setGeoRelation,
  type TravelSnapshot,
} from '@lifemuseum/application';
import {
  createDeferredWorldGlobeAdapter,
  createTencentRegionalMapAdapter,
} from '@lifemuseum/contracts';
import {
  GEO_RELATION_STATES,
  type GeoLevel,
  type GeoRelationState,
  type GeoUnit,
  type UserGeoRelation,
} from '@lifemuseum/domain';
import { GEO_FIXTURE } from '@lifemuseum/geo-fixture';
import { useMuseum } from '../../src/museum/museum-provider';
import { getWebStore } from '../../src/museum/store-singleton';
import { createWebTravelPorts } from '../../src/museum/travel-ports';
import { TravelJournal } from '../../src/museum/travel-journal';
import {
  createRegionalMap,
  loadTencentMapSdk,
  type RegionalMapHandle,
  type RegionalMapPoint,
} from '../../src/museum/tmap';

const RELATION_LABELS: Record<GeoRelationState, string> = {
  visited: '去过',
  lived: '居住过',
  planned_next: '下一站',
  want_to_go: '想去',
  not_interested: '不感兴趣',
};

const LEVEL_LABELS: Record<GeoLevel, string> = {
  world: '世界',
  country: '国家',
  province: '省级行政区',
  state: '州 / 邦',
  prefecture: '地级行政区',
  city: '城市',
  district: '区县',
  place: '具体地点',
};

type MapState = 'idle' | 'loading' | 'ready' | 'error';

export default function TravelPage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const worldGlobe = useMemo(() => createDeferredWorldGlobeAdapter(), []);
  const regionalMap = useMemo(() => createTencentRegionalMapAdapter(), []);

  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<readonly GeoUnit[]>([]);
  const [snapshot, setSnapshot] = useState<TravelSnapshot>({ units: [], relations: [] });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mapState, setMapState] = useState<MapState>('idle');
  const [mapError, setMapError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapHandleRef = useRef<RegionalMapHandle | null>(null);
  const ports = useCallback(async () => createWebTravelPorts(await getWebStore()), []);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const current = await ports();
    setSnapshot(await buildTravelSnapshot(current, museum.id));
  }, [museum, ports]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    let cancelled = false;
    void (async () => {
      const current = await ports();
      await persistGeoFixtures(current, GEO_FIXTURE);
      const next = await buildTravelSnapshot(current, museum.id);
      if (cancelled) return;
      setSnapshot(next);
      setSelectedId((previous) => previous ?? next.units.find((unit) => unit.coordinates)?.id ?? null);
    })().catch((cause: unknown) => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : '读取地理目录失败');
    });
    return () => { cancelled = true; };
  }, [museumStatus, museum, ports]);

  useEffect(() => {
    if (museumStatus !== 'ready') return;
    const needle = query.trim();
    if (!needle) {
      setSearchResults(snapshot.units.filter((unit) => unit.coordinates).slice(0, 12));
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const found = await (await ports()).units.searchLocal(needle, 12);
          if (!controller.signal.aborted) setSearchResults(found);
        } catch (cause) {
          if (!controller.signal.aborted) {
            setSearchResults([]);
            setError(cause instanceof Error ? cause.message : '本地搜索失败');
          }
        }
      })();
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, snapshot.units, museumStatus, ports]);

  const selectedUnit = snapshot.units.find((unit) => unit.id === selectedId) ?? null;
  const selectedRelations = snapshot.relations.filter((relation) => relation.geoUnitId === selectedId);
  const unitById = useMemo(
    () => new Map(snapshot.units.map((unit) => [unit.id, unit])),
    [snapshot.units],
  );

  const mapPoints = useMemo<readonly RegionalMapPoint[]>(
    () => snapshot.relations.flatMap((relation) => {
      const coordinates = unitById.get(relation.geoUnitId)?.coordinates;
      if (!coordinates) return [];
      return [{
        id: relation.id,
        state: relation.relationState,
        lat: coordinates.lat,
        lng: coordinates.lng,
      }];
    }),
    [snapshot.relations, unitById],
  );

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || museumStatus !== 'ready') return;
    let cancelled = false;
    let handle: RegionalMapHandle | null = null;
    setMapState('loading');
    setMapError(null);

    void loadTencentMapSdk().then((TMap) => {
      if (cancelled || !mapContainerRef.current) return;
      handle = createRegionalMap(mapContainerRef.current, TMap, mapPoints, (relationId) => {
        const relation = snapshot.relations.find((item) => item.id === relationId);
        if (relation) setSelectedId(relation.geoUnitId);
        const coordinates = relation
          ? unitById.get(relation.geoUnitId)?.coordinates
          : undefined;
        if (coordinates) handle?.focus({ id: relationId, state: relation?.relationState ?? 'visited', ...coordinates });
      });
      mapHandleRef.current = handle;
      setMapState('ready');
    }).catch((cause: unknown) => {
      if (cancelled) return;
      setMapState('error');
      setMapError(cause instanceof Error ? cause.message : '地图不可用');
    });

    return () => {
      cancelled = true;
      handle?.destroy();
      mapHandleRef.current = null;
    };
  }, [museumStatus, mapPoints, snapshot.relations, unitById]);

  const handleSetRelation = useCallback(async (state: GeoRelationState) => {
    if (!museum || !selectedUnit) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await setGeoRelation(await ports(), {
        museumId: museum.id,
        geoUnitId: selectedUnit.id,
        state,
      });
      setMessage(`已记录“${selectedUnit.name} · ${RELATION_LABELS[state]}”。`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '关系保存失败');
    } finally {
      setBusy(false);
    }
  }, [museum, selectedUnit, ports, refresh]);

  const handleClearRelation = useCallback(async (relation: UserGeoRelation) => {
    if (!museum) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await clearGeoRelation(await ports(), { museumId: museum.id, relationId: relation.id });
      setMessage('这条地点关系已移除。');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '关系移除失败');
    } finally {
      setBusy(false);
    }
  }, [museum, ports, refresh]);

  return (
    <>
      <a className="skip" href="#main">跳转到主要内容</a>
      <header className="site-header">
        <span className="wordmark">LifeMuseum <span aria-hidden="true">/</span> 人生博物馆</span>
        <nav className="site-navigation" aria-label="主导航">
          <Link href="/">博物馆</Link>
          <Link href="/cinema">影视馆</Link>
          <Link href="/travel" aria-current="page">旅游馆</Link>
          <Link href="/backup">备份与恢复</Link>
        </nav>
        <span className="build-note">HALL 06 · TRAVEL STORIES</span>
      </header>

      <main id="main" className="museum-page travel-page">
        <div className="cinema-head">
          <span className="section-kicker">HALL 06 · GEO RELATIONS</span>
          <h1>旅游馆</h1>
          <p>把去过的地方，变成可以回看的旅途。日期、文字、照片，和那些不愿忘记的瞬间。</p>
        </div>

        <section className="travel-adapters" aria-labelledby="adapter-title">
          <h2 id="adapter-title" className="sr-only">地图能力与合规边界</h2>
          <article className="adapter-note">
            <span className="adapter-state">全球 3D 地球 · 暂缓</span>
            <p>{worldGlobe.reason}</p>
          </article>
          <article className="adapter-note adapter-note--active">
            <span className="adapter-state">区域 3D/2D 地图 · 腾讯位置服务</span>
            <p>{regionalMap.reason} 坐标使用 GCJ-02；SDK 从官方 CDN 加载，前端不保存任何密钥。</p>
          </article>
        </section>

        {museumStatus !== 'ready' && (
          <section className="state-panel" aria-live="polite">
            <span className="section-kicker">OPENING</span>
            <h2>正在打开你的旅游馆</h2>
            <p>本地地理目录和关系记录都在当前设备上，不需要账号。</p>
          </section>
        )}

        {museumStatus === 'ready' && (
          <>
            {museum && <TravelJournal museumId={museum.id} units={snapshot.units} timezoneId={profile?.timezoneId ?? 'Asia/Shanghai'} />}
            <section className="travel-map-section" aria-labelledby="travel-map-title">
              <div className="travel-section-heading">
                <div>
                  <span className="section-kicker">REGIONAL MAP · V0 SPIKE</span>
                  <h2 id="travel-map-title">区域地图上的关系</h2>
                </div>
                <span className="travel-map-status" role="status">
                  {mapState === 'loading' && '正在加载合规地图…'}
                  {mapState === 'ready' && `已显示 ${mapPoints.length} 个标记`}
                  {mapState === 'error' && '地图不可用 · 已启用本地列表'}
                </span>
              </div>

              <div className="travel-map-frame">
                <div ref={mapContainerRef} className="travel-map-canvas" aria-label="腾讯位置服务区域地图" />
                {mapState === 'error' && (
                  <div className="travel-map-fallback">
                    <strong>地图没有打开</strong>
                    <p>{mapError ?? '合规地图代理不可用。你仍然可以在下面的列表里记录和查看地点关系。'}</p>
                  </div>
                )}
              </div>
              <p className="field-hint">
                本轮不绘制世界边界、不渲染海外瓦片、不做定位或路线规划。每个标记对应本地库中的一条地点关系。
              </p>
            </section>

            <section className="travel-search" aria-labelledby="travel-search-title">
              <h2 id="travel-search-title">选择地点</h2>
              <label className="sr-only" htmlFor="travel-query">搜索本地地理目录</label>
              <input
                id="travel-query"
                type="search"
                value={query}
                maxLength={80}
                placeholder="搜索北京、上海、杭州、香港、台北…"
                onChange={(event) => setQuery(event.target.value)}
              />
              <p className="field-hint">目录是人工整理的展示数据，不是测绘成果或权威边界数据。</p>
              <div className="travel-result-grid">
                {searchResults.map((unit) => (
                  <button
                    type="button"
                    key={unit.id}
                    className={`travel-result-card${unit.id === selectedId ? ' is-active' : ''}`}
                    onClick={() => setSelectedId(unit.id)}
                  >
                    <span>{LEVEL_LABELS[unit.level]}</span>
                    <strong>{unit.name}</strong>
                    <small>{unit.coordinates ? `${unit.coordinates.lat.toFixed(3)}, ${unit.coordinates.lng.toFixed(3)}` : '无展示坐标'}</small>
                  </button>
                ))}
                {searchResults.length === 0 && <div className="empty-state">本地目录没有找到“{query.trim()}”。</div>}
              </div>
            </section>

            {selectedUnit && (
              <section className="travel-detail" aria-labelledby="travel-detail-title">
                <div className="travel-detail-head">
                  <span className="section-kicker">SELECTED GEO UNIT · {LEVEL_LABELS[selectedUnit.level]}</span>
                  <h2 id="travel-detail-title">{selectedUnit.name}</h2>
                  <p className="field-hint">
                    {selectedUnit.coordinates
                      ? `GCJ-02 展示坐标：${selectedUnit.coordinates.lat}, ${selectedUnit.coordinates.lng}`
                      : '这个地理单元没有展示坐标，但仍可记录关系。'}
                  </p>
                </div>

                <div className="travel-relation-row" role="group" aria-label="我与这个地方的关系">
                  {GEO_RELATION_STATES.map((state) => (
                    <button
                      type="button"
                      key={state}
                      className={`relation-chip${selectedRelations.some((relation) => relation.relationState === state) ? ' is-active' : ''}`}
                      aria-pressed={selectedRelations.some((relation) => relation.relationState === state)}
                      disabled={busy}
                      onClick={() => void handleSetRelation(state)}
                    >
                      {RELATION_LABELS[state]}
                    </button>
                  ))}
                </div>
                <p className="field-hint">关系彼此独立；同一地点可以同时“去过”和“居住过”。“下一站”在整座博物馆里只有一个。</p>

                {selectedRelations.length > 0 && (
                  <div className="travel-active-list">
                    <h3>这个地点已记录</h3>
                    {selectedRelations.map((relation) => (
                      <div className="travel-relation-row-item" key={relation.id}>
                        <span>{RELATION_LABELS[relation.relationState]}</span>
                        <button
                          type="button"
                          className="text-action text-action--danger"
                          disabled={busy}
                          onClick={() => void handleClearRelation(relation)}
                        >
                          移除
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            <section className="travel-relations" aria-labelledby="travel-relations-title">
              <h2 id="travel-relations-title">我的地点关系（{snapshot.relations.length}）</h2>
              {snapshot.relations.length === 0 && (
                <p className="field-hint">还没有地点关系。选择一个地方，点亮第一种关系即可。</p>
              )}
              {snapshot.relations.map((relation) => (
                <div className="travel-relation-row-item" key={relation.id}>
                  <span>
                    <strong>{unitById.get(relation.geoUnitId)?.name ?? relation.geoUnitId}</strong>
                    {' · '}
                    {RELATION_LABELS[relation.relationState]}
                    {relation.visitCount > 0 ? ` · 到访 ${relation.visitCount} 次` : ''}
                  </span>
                  <button
                    type="button"
                    className="text-action text-action--danger"
                    disabled={busy}
                    onClick={() => void handleClearRelation(relation)}
                  >
                    移除
                  </button>
                </div>
              ))}
            </section>

            {message && <p className="success-note" role="status">{message}</p>}
            {error && <p className="state-error" role="alert">{error}</p>}
          </>
        )}

        <Link className="back-link" href="/">← 回到人生博物馆</Link>
      </main>
    </>
  );
}
