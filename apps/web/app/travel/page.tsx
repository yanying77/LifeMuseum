'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildTravelSnapshot,
  clearGeoRelation,
  listTravelTimeline,
  persistGeoFixtures,
  setGeoRelation,
  type TravelSnapshot,
} from '@lifemuseum/application';
import {
  GEO_RELATION_STATES,
  type GeoLevel,
  type GeoRelationState,
  type GeoUnit,
  type UserGeoRelation,
} from '@lifemuseum/domain';
import { GEO_FIXTURE } from '@lifemuseum/geo-fixture';
import { HallShell } from '../../src/museum/hall-shell';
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
  province: '省',
  state: '州 / 邦',
  prefecture: '地区',
  city: '城市',
  district: '区县',
  place: '地点',
};

type MapState = 'idle' | 'loading' | 'ready' | 'error';
type Tab = 'trips' | 'places';

export default function TravelPage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const [tab, setTab] = useState<Tab>('trips');
  const [initialNewTrip, setInitialNewTrip] = useState(false);
  const [tripCount, setTripCount] = useState(0);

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
  const pendingFocusIdRef = useRef<string | null>(null);
  const ports = useCallback(async () => createWebTravelPorts(await getWebStore()), []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('tab') === 'places') setTab('places');
    if (params.get('new') === '1') setInitialNewTrip(true);
    const placeParam = params.get('place');
    if (placeParam) {
      setTab('places');
      setSelectedId(placeParam);
      pendingFocusIdRef.current = placeParam;
    }
  }, []);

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
      const [next, trips] = await Promise.all([
        buildTravelSnapshot(current, museum.id),
        listTravelTimeline(current, museum.id),
      ]);
      if (cancelled) return;
      setSnapshot(next);
      setTripCount(trips.length);
      setSelectedId((previous) => previous
        ?? next.units.find((unit) => unit.coordinates && unit.level === 'city')?.id
        ?? next.units.find((unit) => unit.coordinates)?.id
        ?? null);
    })().catch((cause: unknown) => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : '读取地点失败');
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
            setError(cause instanceof Error ? cause.message : '搜索失败');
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

  const mapPointsRef = useRef<readonly RegionalMapPoint[]>(mapPoints);
  const relationsRef = useRef(snapshot.relations);
  const unitByIdRef = useRef(unitById);
  mapPointsRef.current = mapPoints;
  relationsRef.current = snapshot.relations;
  unitByIdRef.current = unitById;

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || museumStatus !== 'ready' || tab !== 'places') return;
    let cancelled = false;
    let handle: RegionalMapHandle | null = null;
    setMapState('loading');
    setMapError(null);

    void loadTencentMapSdk().then((TMap) => {
      if (cancelled || !mapContainerRef.current) return;
      handle = createRegionalMap(mapContainerRef.current, TMap, mapPointsRef.current, (relationId) => {
        const relation = relationsRef.current.find((item) => item.id === relationId);
        if (relation) setSelectedId(relation.geoUnitId);
        const coordinates = relation
          ? unitByIdRef.current.get(relation.geoUnitId)?.coordinates
          : undefined;
        if (coordinates) handle?.focus({ id: relationId, state: relation?.relationState ?? 'visited', ...coordinates });
      });
      mapHandleRef.current = handle;
      if (pendingFocusIdRef.current) {
        const unit = unitByIdRef.current.get(pendingFocusIdRef.current);
        pendingFocusIdRef.current = null;
        if (unit?.coordinates) {
          const relation = relationsRef.current.find((item) => item.geoUnitId === unit.id);
          handle.focus({ id: relation?.id ?? unit.id, state: relation?.relationState ?? 'visited', ...unit.coordinates });
        }
      }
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
  }, [museumStatus, tab]);

  useEffect(() => {
    if (mapState === 'ready') mapHandleRef.current?.setPoints(mapPoints);
  }, [mapPoints, mapState]);

  const focusUnit = useCallback((unitId: string) => {
    setSelectedId(unitId);
    const unit = unitById.get(unitId);
    if (unit?.coordinates && mapState === 'ready') {
      const relation = snapshot.relations.find((item) => item.geoUnitId === unitId);
      mapHandleRef.current?.focus({
        id: relation?.id ?? unit.id,
        state: relation?.relationState ?? 'visited',
        ...unit.coordinates,
      });
    }
  }, [unitById, mapState, snapshot.relations]);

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
      setMessage(`已记录「${selectedUnit.name} · ${RELATION_LABELS[state]}」`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存失败');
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
      setMessage('已移除');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '移除失败');
    } finally {
      setBusy(false);
    }
  }, [museum, ports, refresh]);

  if (museumStatus !== 'ready' || !museum) {
    return (
      <HallShell hall="travel" index="06" title="旅游" lead="去过的城市、住过的地方、下一站。">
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
      hall="travel"
      index="06"
      title="旅游"
      lead="去过的城市、住过的地方、下一站。"
      facts={[
        { label: '次旅行', value: tripCount },
        { label: '个地点', value: snapshot.relations.length },
      ]}
    >
      <div className="tabs" role="tablist" aria-label="旅游视图">
        <button type="button" role="tab" id="tab-trips" aria-selected={tab === 'trips'} aria-controls="panel-trips" onClick={() => setTab('trips')}>
          旅行
        </button>
        <button type="button" role="tab" id="tab-places" aria-selected={tab === 'places'} aria-controls="panel-places" onClick={() => setTab('places')}>
          地图与地点
        </button>
      </div>

      {message ? <p className="notice notice--ok" role="status">{message}</p> : null}
      {error ? <p className="notice notice--error" role="alert">{error}</p> : null}

      {tab === 'trips' ? (
        <div role="tabpanel" id="panel-trips" aria-labelledby="tab-trips">
          <TravelJournal
            museumId={museum.id}
            units={snapshot.units}
            timezoneId={profile?.timezoneId ?? 'Asia/Shanghai'}
            initialOpen={initialNewTrip}
            onCountChange={setTripCount}
            onOpenPlace={(geoUnitId) => {
              pendingFocusIdRef.current = geoUnitId;
              setSelectedId(geoUnitId);
              setTab('places');
            }}
          />
        </div>
      ) : (
        <div role="tabpanel" id="panel-places" aria-labelledby="tab-places">
          <section className="hall-section" aria-label="地图">
            <div className="map-frame">
              <div ref={mapContainerRef} className="map-canvas" aria-label="区域地图" />
              {mapState !== 'ready' ? (
                <div className="map-fallback">
                  <strong>{mapState === 'error' ? '地图没有打开' : '正在加载地图'}</strong>
                  <p>{mapState === 'error' ? (mapError ?? '下面的地点列表仍然可以正常使用。') : '地点列表不依赖地图，可以直接使用。'}</p>
                </div>
              ) : null}
            </div>
            <p className="map-meta">
              <span>地图数据 © 腾讯位置服务</span>
              <span role="status">
                {mapState === 'loading' ? '加载中' : null}
                {mapState === 'ready' ? `${mapPoints.length} 个标记` : null}
                {mapState === 'error' ? '已切换到列表' : null}
              </span>
            </p>
          </section>

          <section className="hall-section" aria-label="地点">
            <div className="hall-section-head">
              <h2 className="hall-label">地点</h2>
              <span className="hall-count">{snapshot.relations.length}</span>
            </div>
            <div className="hall-toolbar">
              <div className="field">
                <label className="sr-only" htmlFor="travel-query">搜索地点</label>
                <input
                  id="travel-query"
                  type="search"
                  value={query}
                  maxLength={80}
                  placeholder="搜索城市或地区"
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
            </div>
            <p className="field-hint">地点为本地整理的示例目录，不是权威行政区划数据。</p>

            {searchResults.length === 0 ? (
              <p className="empty">没有找到「{query.trim()}」。</p>
            ) : (
              <div className="place-grid">
                {searchResults.map((unit) => (
                  <button
                    type="button"
                    key={unit.id}
                    className="place"
                    aria-current={unit.id === selectedId ? 'true' : undefined}
                    onClick={() => focusUnit(unit.id)}
                  >
                    <span>{LEVEL_LABELS[unit.level]}</span>
                    <strong>{unit.name}</strong>
                    <small>{relationCountLabel(snapshot.relations, unit.id)}</small>
                  </button>
                ))}
              </div>
            )}
          </section>

          {selectedUnit ? (
            <section className="hall-section" aria-label="地点详情">
              <div className="hall-section-head">
                <h2 className="hall-label">{LEVEL_LABELS[selectedUnit.level]}</h2>
              </div>
              <h3 className="panel-title">{selectedUnit.name}</h3>
              <div className="chip-row" role="group" aria-label="我与这个地方的关系">
                {GEO_RELATION_STATES.map((state) => (
                  <button
                    type="button"
                    key={state}
                    className="chip"
                    aria-pressed={selectedRelations.some((relation) => relation.relationState === state)}
                    disabled={busy}
                    onClick={() => void handleSetRelation(state)}
                  >
                    {RELATION_LABELS[state]}
                  </button>
                ))}
              </div>

              {selectedRelations.length > 0 ? (
                <div className="relation-list">
                  {selectedRelations.map((relation) => (
                    <div className="row-item" key={relation.id}>
                      <span>
                        {RELATION_LABELS[relation.relationState]}
                        {relation.visitCount > 0 ? ` · 到访 ${relation.visitCount} 次` : ''}
                      </span>
                      <button
                        type="button"
                        className="text-link text-link--danger"
                        disabled={busy}
                        onClick={() => void handleClearRelation(relation)}
                      >
                        移除
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}

          <section className="hall-section" aria-label="全部地点关系">
            <div className="hall-section-head">
              <h2 className="hall-label">已记录</h2>
              <span className="hall-count">{snapshot.relations.length}</span>
            </div>
            {snapshot.relations.length === 0 ? (
              <p className="empty">还没有地点。选择一个地方，标记「去过」。</p>
            ) : (
              snapshot.relations.map((relation) => (
                <div className="row-item" key={relation.id}>
                  <span>
                    {unitById.get(relation.geoUnitId)?.name ?? relation.geoUnitId}
                    {' · '}
                    {RELATION_LABELS[relation.relationState]}
                    {relation.visitCount > 0 ? ` · 到访 ${relation.visitCount} 次` : ''}
                  </span>
                  <button
                    type="button"
                    className="text-link text-link--danger"
                    disabled={busy}
                    onClick={() => void handleClearRelation(relation)}
                  >
                    移除
                  </button>
                </div>
              ))
            )}
          </section>
        </div>
      )}
    </HallShell>
  );
}

function relationCountLabel(relations: readonly UserGeoRelation[], geoUnitId: string): string {
  const count = relations.filter((relation) => relation.geoUnitId === geoUnitId).length;
  return count > 0 ? `${count} 条关系` : '未记录';
}
