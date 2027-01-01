'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  buildTravelSnapshot,
  clearGeoRelation,
  createCustomGeoUnit,
  importPlaceMedia,
  listTravelTimeline,
  persistGeoFixtures,
  setGeoRelation,
  type TravelSnapshot,
  type TravelTimelineEntry,
} from '@lifemuseum/application';
import { GEO_RELATION_STATES, type GeoRelationState, type UserGeoRelation } from '@lifemuseum/domain';
import {
  Camera,
  Check,
  Heart,
  LocateFixed,
  MapPin,
  Plane,
  Plus,
} from 'lucide-react';
import { HallShell } from '../../src/museum/hall-shell';
import { CountryFlagBadge } from '../../src/museum/ui/country-flag-badge';
import { ShimmerActionButton } from '../../src/museum/ui/showcase-primitives';
import { useMuseum } from '../../src/museum/museum-provider';
import { getWebStore } from '../../src/museum/store-singleton';
import { createWebTravelPorts } from '../../src/museum/travel-ports';
import { TravelJournal } from '../../src/museum/travel-journal';
import { TravelScenicBanner } from '../../src/museum/travel-scenic-art';
import { resolveTravelCountryCover } from '../../src/museum/cover-resolver';
import { triggerLightBurst } from '../../src/museum/light-burst';
import { MuseumLightbox } from '../../src/museum/museum-lightbox';
import {
  ATLAS_COUNTRIES,
  ATLAS_META_MAP,
  ATLAS_REGIONS,
  WORLD_ATLAS_UNITS,
  type AtlasRegion,
  type CityHotSpot,
} from '../../src/museum/world-atlas';
import type {
  GlobeFlightArc,
  GlobeMarkerKind,
  GlobePhotoProjection,
  GlobePlaceMarker,
  TravelGlobeEngine,
} from '../../src/museum/travel-globe-engine';
import { readMediaBlob, webMediaFiles } from '../../src/storage/web-media-files';

type TravelDeckTab = 'passport' | 'trips';
type PassportFilter = 'all' | 'explored' | 'planned' | 'unexplored';

const RELATION_LABELS: Record<GeoRelationState, string> = {
  visited: '去过',
  lived: '居住过',
  planned_next: '下一站',
  want_to_go: '想去',
  not_interested: '不感兴趣',
};

const MARKER_STATE_TEXT: Record<GlobeMarkerKind, string> = {
  lived: '已探索 · 居住过',
  visited: '已探索 · 去过',
  planned_next: '下一站',
  want_to_go: '想去清单',
  unexplored: '尚未探索',
};

const CUSTOM_PLACE_PRESETS: readonly { label: string; lat: number; lng: number; countryCode: string }[] = [
  { label: '中国中部参考', lat: 34.2, lng: 108.9, countryCode: 'CN' },
  { label: '日本关东参考', lat: 35.68, lng: 139.65, countryCode: 'JP' },
  { label: '欧洲中部参考', lat: 47.37, lng: 8.54, countryCode: 'CH' },
  { label: '北美东岸参考', lat: 40.71, lng: -74.0, countryCode: 'US' },
];

const INITIAL_SNAPSHOT: TravelSnapshot = { units: WORLD_ATLAS_UNITS, relations: [] };
const SPOT_PREFIX = '打卡景点：';

const FLAGSHIP_ORDER: ReadonlyMap<string, number> = new Map([
  ['geo:cn-bj-city', 1],
  ['geo:cn-sh-city', 2],
  ['geo:cn-cq-city', 3],
  ['geo:cn-sn-xa', 4],
  ['geo:cn-sc-cd', 5],
  ['geo:cn-zj-hz', 6],
  ['geo:cn-gd-gz', 7],
  ['geo:cn-gd-sz', 8],
  ['geo:cn-yn-dl', 9],
  ['geo:cn-yn-lj', 10],
  ['geo:cn-xz-ls', 11],
  ['geo:cn-hi-sy', 12],
  ['geo:cn-hl-hrb', 13],
  ['geo:cn-xj-yl', 14],
  ['geo:cn-hn-cs', 15],
  ['geo:cn-hb-wh', 16],
  ['geo:cn-js-nj', 17],
  ['geo:cn-js-sz', 18],
  ['geo:cn-fj-xm', 19],
  ['geo:cn-sd-qd', 20],
  ['geo:cn-hk', 21],
  ['geo:cn-mo', 22],
  ['geo:cn-tw-tp', 23],
  ['geo:jp-tokyo', 24],
  ['geo:jp-kyoto', 25],
  ['geo:jp-osaka', 26],
  ['geo:kr-seoul', 27],
  ['geo:th-bangkok', 28],
  ['geo:sg-singapore', 29],
  ['geo:fr-paris', 30],
  ['geo:gb-london', 31],
  ['geo:it-rome', 32],
  ['geo:ch-interlaken', 33],
  ['geo:is-reykjavik', 34],
  ['geo:us-nyc', 35],
]);

function formatCoord(lat: number, lng: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}°${ns}, ${Math.abs(lng).toFixed(2)}°${ew}`;
}

function dominantMarkerKind(
  relations: readonly UserGeoRelation[],
  hasTripVisit: boolean,
): GlobeMarkerKind {
  const states = new Set(relations.map((r) => r.relationState));
  if (states.has('lived')) return 'lived';
  if (states.has('visited') || hasTripVisit) return 'visited';
  if (states.has('planned_next')) return 'planned_next';
  if (states.has('want_to_go')) return 'want_to_go';
  return 'unexplored';
}

function parseCheckedSpots(relations: readonly UserGeoRelation[]): ReadonlySet<string> {
  const spots = new Set<string>();
  for (const rel of relations) {
    if (!rel.note) continue;
    for (const line of rel.note.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed.startsWith(SPOT_PREFIX)) continue;
      const body = trimmed.slice(SPOT_PREFIX.length);
      for (const token of body.split('·')) {
        const clean = token.trim();
        if (clean) spots.add(clean);
      }
    }
  }
  return spots;
}

function buildNoteWithSpots(existingNote: string | null | undefined, spots: ReadonlySet<string>): string | null {
  const otherLines = (existingNote ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith(SPOT_PREFIX));
  if (spots.size > 0) {
    otherLines.unshift(`${SPOT_PREFIX}${[...spots].join(' · ')}`);
  }
  return otherLines.length > 0 ? otherLines.join('\n').slice(0, 1950) : null;
}

export default function TravelPage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const globeHostRef = useRef<HTMLDivElement | null>(null);
  const globeEngineRef = useRef<TravelGlobeEngine | null>(null);
  const blobUrlsRef = useRef<string[]>([]);
  const seedPromiseRef = useRef<Promise<void> | null>(null);

  const [snapshot, setSnapshot] = useState<TravelSnapshot>(INITIAL_SNAPSHOT);
  const [trips, setTrips] = useState<readonly TravelTimelineEntry[]>([]);
  const [placeDirectMedia, setPlaceDirectMedia] = useState<ReadonlyMap<string, readonly string[]>>(new Map());
  const [assetUrls, setAssetUrls] = useState<ReadonlyMap<string, string>>(new Map());

  // 3D Globe HUD controls (showUnexplored defaults to true so all 85+ cities are immediately clickable!)
  const [globeState, setGlobeState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [autoRotate, setAutoRotate] = useState(true);
  const [showUnexplored, setShowUnexplored] = useState(true);
  const [photoProjection, setPhotoProjection] = useState(true);
  const [hoveredPin, setHoveredPin] = useState<{
    id: string;
    name: string;
    kind: GlobeMarkerKind;
    x: number;
    y: number;
  } | null>(null);

  // Selected destination & 3-tier Country -> City -> Hot Spots explorer state
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deckTab, setDeckTab] = useState<TravelDeckTab>('passport');
  const [passportFilter, setPassportFilter] = useState<PassportFilter>('all');
  const [regionFilter, setRegionFilter] = useState<AtlasRegion | 'all'>('all');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [expandedSpotCities, setExpandedSpotCities] = useState<Record<string, boolean>>({});

  // Reliable counter-driven trip modal trigger (never gets stuck when closed/cancelled!)
  const [openTripRequest, setOpenTripRequest] = useState(0);
  const [tripPrefill, setTripPrefill] = useState<{ placeId: string | null; title: string; note: string }>({
    placeId: null,
    title: '',
    note: '',
  });
  const [tripPlaceFilter, setTripPlaceFilter] = useState<string | null>(null);

  // Custom destination modal
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customCountry, setCustomCountry] = useState('CN');
  const [customLat, setCustomLat] = useState('30.27');
  const [customLng, setCustomLng] = useState('120.16');

  // Status & Lightbox
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ urls: readonly string[]; index: number; caption?: string } | null>(null);

  const ports = useCallback(async () => createWebTravelPorts(await getWebStore()), []);

  const ensureAtlasSeeded = useCallback(async (travelPorts: Awaited<ReturnType<typeof ports>>) => {
    if (!seedPromiseRef.current) {
      seedPromiseRef.current = (async () => {
        const existing = await travelPorts.units.listAll();
        const existingIds = new Set(existing.map((u) => u.id));
        const missing = WORLD_ATLAS_UNITS.filter((u) => !existingIds.has(u.id));
        if (missing.length > 0) {
          await persistGeoFixtures(travelPorts, missing);
        }
      })().catch((err) => {
        seedPromiseRef.current = null;
        throw err;
      });
    }
    await seedPromiseRef.current;
  }, []);

  const triggerNewTripModal = useCallback((opts?: { placeId?: string | null; title?: string; note?: string }) => {
    setTripPrefill({
      placeId: opts?.placeId ?? null,
      title: opts?.title ?? '',
      note: opts?.note ?? '',
    });
    if (opts?.placeId) setTripPlaceFilter(opts.placeId);
    setDeckTab('trips');
    setOpenTripRequest((n) => n + 1);
  }, []);

  // Read deep-link query params (?new=1&place=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const placeParam = params.get('place');
    if (placeParam) setSelectedId(placeParam);
    if (params.get('new') === '1') {
      triggerNewTripModal({ placeId: placeParam });
    }
  }, [triggerNewTripModal]);

  const refreshAll = useCallback(async () => {
    if (!museum) return;
    const travelPorts = await ports();
    await ensureAtlasSeeded(travelPorts);
    const [nextSnapshot, nextTrips, bindings] = await Promise.all([
      buildTravelSnapshot(travelPorts, museum.id),
      listTravelTimeline(travelPorts, museum.id),
      travelPorts.mediaBindings.listByMuseum(museum.id),
    ]);

    const directMap = new Map<string, string[]>();
    const allAssetIds = new Set<string>();
    for (const binding of bindings) {
      if (binding.entityType === 'geo_unit') {
        const list = directMap.get(binding.entityId) ?? [];
        list.push(binding.assetId);
        directMap.set(binding.entityId, list);
        allAssetIds.add(binding.assetId);
      }
    }
    for (const trip of nextTrips) {
      for (const m of trip.media) allAssetIds.add(m.assetId);
    }

    const { store } = await getWebStore();
    const nextUrls = new Map<string, string>();
    const created: string[] = [];
    for (const assetId of allAssetIds) {
      try {
        const row = await store.first<{ local_relative_path: string; asset_kind: string; mime_type: string }>(
          'SELECT local_relative_path, asset_kind, mime_type FROM media_asset WHERE id = ?',
          [assetId],
        );
        if (!row || row.asset_kind === 'video') continue;
        const blob = await readMediaBlob(row.local_relative_path);
        if (!blob) continue;
        const url = URL.createObjectURL(new Blob([blob], { type: row.mime_type }));
        created.push(url);
        nextUrls.set(assetId, url);
      } catch {
        // Ignore single unreadable asset without blocking the globe.
      }
    }
    for (const old of blobUrlsRef.current) URL.revokeObjectURL(old);
    blobUrlsRef.current = created;

    setSnapshot(nextSnapshot);
    setTrips(nextTrips);
    setPlaceDirectMedia(directMap);
    setAssetUrls(nextUrls);
  }, [museum, ports]);

  useEffect(() => {
    return () => {
      for (const url of blobUrlsRef.current) URL.revokeObjectURL(url);
      blobUrlsRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    void refreshAll().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取旅游档案失败');
    });
  }, [museumStatus, museum?.id, refreshAll]);

  // Displayable destinations with coordinates (exclude 'world' & 'country' container shells for clean pins)
  const destinations = useMemo(() => {
    return snapshot.units.filter((unit) => {
      if (!unit.coordinates) return false;
      if (unit.level === 'world' || unit.level === 'country') return false;
      if (unit.level === 'province') {
        const hasChild = snapshot.units.some((u) => u.parentId === unit.id);
        const hasRel = snapshot.relations.some((r) => r.geoUnitId === unit.id);
        return !hasChild || hasRel;
      }
      return true;
    });
  }, [snapshot.units, snapshot.relations]);

  const unitById = useMemo(() => new Map(snapshot.units.map((u) => [u.id, u])), [snapshot.units]);

  const relationsByUnit = useMemo(() => {
    const map = new Map<string, UserGeoRelation[]>();
    for (const rel of snapshot.relations) {
      const list = map.get(rel.geoUnitId) ?? [];
      list.push(rel);
      map.set(rel.geoUnitId, list);
    }
    return map;
  }, [snapshot.relations]);

  const checkedSpotsByPlace = useMemo(() => {
    const map = new Map<string, ReadonlySet<string>>();
    for (const [placeId, rels] of relationsByUnit.entries()) {
      const parsed = parseCheckedSpots(rels);
      if (parsed.size > 0) map.set(placeId, parsed);
    }
    return map;
  }, [relationsByUnit]);

  const totalCheckedSpots = useMemo(() => {
    let sum = 0;
    for (const set of checkedSpotsByPlace.values()) sum += set.size;
    return sum;
  }, [checkedSpotsByPlace]);

  const tripsByUnit = useMemo(() => {
    const map = new Map<string, TravelTimelineEntry[]>();
    for (const trip of trips) {
      const seen = new Set<string>();
      for (const visit of trip.visits) {
        if (seen.has(visit.geoUnitId)) continue;
        seen.add(visit.geoUnitId);
        const list = map.get(visit.geoUnitId) ?? [];
        list.push(trip);
        map.set(visit.geoUnitId, list);
      }
    }
    return map;
  }, [trips]);

  // Build real 3D Photo Projections for every city with uploaded photos
  const photoProjections = useMemo<readonly GlobePhotoProjection[]>(() => {
    const list: GlobePhotoProjection[] = [];
    const seen = new Set<string>();
    for (const unit of destinations) {
      if (!unit.coordinates) continue;
      const directAssets = placeDirectMedia.get(unit.id) ?? [];
      for (const assetId of directAssets) {
        const url = assetUrls.get(assetId);
        if (!url) continue;
        const key = `${unit.id}:${assetId}`;
        if (seen.has(key)) continue;
        seen.add(key);
        list.push({
          id: key,
          placeId: unit.id,
          placeName: unit.name,
          lat: unit.coordinates.lat,
          lng: unit.coordinates.lng,
          imageUrl: url,
          dateLabel: '地点相册',
        });
      }
      const linked = tripsByUnit.get(unit.id) ?? [];
      for (const trip of linked) {
        for (const m of trip.media) {
          const url = assetUrls.get(m.assetId);
          if (!url) continue;
          const key = `${unit.id}:${m.assetId}`;
          if (seen.has(key)) continue;
          seen.add(key);
          list.push({
            id: key,
            placeId: unit.id,
            placeName: unit.name,
            lat: unit.coordinates.lat,
            lng: unit.coordinates.lng,
            imageUrl: url,
            dateLabel: trip.event.startedOn,
            caption: trip.event.title,
          });
        }
      }
    }
    return list;
  }, [destinations, placeDirectMedia, tripsByUnit, assetUrls]);

  const photosByPlace = useMemo(() => {
    const map = new Map<string, GlobePhotoProjection[]>();
    for (const photo of photoProjections) {
      const arr = map.get(photo.placeId) ?? [];
      arr.push(photo);
      map.set(photo.placeId, arr);
    }
    return map;
  }, [photoProjections]);

  const markers = useMemo<readonly GlobePlaceMarker[]>(() => {
    return destinations.map((unit) => {
      const rels = relationsByUnit.get(unit.id) ?? [];
      const linked = tripsByUnit.get(unit.id) ?? [];
      const photos = photosByPlace.get(unit.id) ?? [];
      return {
        id: unit.id,
        name: unit.name,
        lat: unit.coordinates!.lat,
        lng: unit.coordinates!.lng,
        countryCode: unit.countryCode,
        kind: dominantMarkerKind(rels, linked.length > 0),
        photoCount: photos.length,
        tripCount: linked.length,
      };
    });
  }, [destinations, relationsByUnit, tripsByUnit, photosByPlace]);

  // Great-circle flight arcs between consecutive stops of each trip
  const flightArcs = useMemo<readonly GlobeFlightArc[]>(() => {
    const arcs: GlobeFlightArc[] = [];
    for (const trip of trips) {
      const coords = trip.visits
        .map((visit) => unitById.get(visit.geoUnitId)?.coordinates ?? null)
        .filter((c): c is NonNullable<typeof c> => c !== null);
      for (let i = 0; i < coords.length - 1; i += 1) {
        arcs.push({
          id: `${trip.event.id}:${i}`,
          from: coords[i]!,
          to: coords[i + 1]!,
          label: trip.event.title,
        });
      }
    }
    return arcs;
  }, [trips, unitById]);

  const exploredCount = useMemo(
    () => markers.filter((m) => m.kind === 'visited' || m.kind === 'lived').length,
    [markers],
  );
  const nextStopRelation = useMemo(
    () => snapshot.relations.find((r) => r.relationState === 'planned_next') ?? null,
    [snapshot.relations],
  );
  const nextStopUnit = nextStopRelation ? unitById.get(nextStopRelation.geoUnitId) ?? null : null;

  // Country stats (city count & lit count per country)
  const countryStats = useMemo(() => {
    const stats = new Map<string, { total: number; lit: number }>();
    for (const m of markers) {
      const label = ATLAS_META_MAP.get(m.id)?.countryLabel ?? (m.countryCode === 'CN' ? '中国' : '自定义');
      const cur = stats.get(label) ?? { total: 0, lit: 0 };
      cur.total += 1;
      if (m.kind === 'visited' || m.kind === 'lived') cur.lit += 1;
      stats.set(label, cur);
    }
    return stats;
  }, [markers]);

  const litCountryCount = useMemo(() => {
    let count = 0;
    for (const val of countryStats.values()) {
      if (val.lit > 0) count += 1;
    }
    return count;
  }, [countryStats]);

  // Mount Three.js Interactive 3D Globe Engine ONCE per museum.id (never re-mounts on snapshot refresh!)
  const museumId = museum?.id ?? null;
  const photosByPlaceRef = useRef(photosByPlace);
  useEffect(() => { photosByPlaceRef.current = photosByPlace; }, [photosByPlace]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museumId) return;
    const host = globeHostRef.current;
    if (!host) return;
    let cancelled = false;
    setGlobeState('loading');
    void import('../../src/museum/travel-globe-engine')
      .then(({ createTravelGlobeEngine }) => {
        if (cancelled) return;
        const engine = createTravelGlobeEngine(host, {
          onSelectPlace: (placeId) => {
            setSelectedId(placeId);
            setAutoRotate(false);
          },
          onHoverPlace: (pin) => setHoveredPin(pin),
          onClickPhoto: (photo) => {
            const group = photosByPlaceRef.current.get(photo.placeId) ?? [photo];
            const urls = group.map((p) => p.imageUrl);
            const idx = Math.max(0, urls.indexOf(photo.imageUrl));
            setLightbox({ urls, index: idx, caption: `${photo.placeName}${photo.caption ? ` · ${photo.caption}` : ''}` });
          },
          onError: () => setGlobeState('error'),
        });
        globeEngineRef.current = engine;
        setGlobeState('ready');
      })
      .catch(() => {
        if (!cancelled) setGlobeState('error');
      });
    return () => {
      cancelled = true;
      globeEngineRef.current?.destroy();
      globeEngineRef.current = null;
    };
  }, [museumStatus, museumId]);

  // Sync live state to 3D Globe Engine (engine internally skips canvas rasterization when explored set hasn't changed!)
  useEffect(() => {
    if (globeState !== 'ready' || !globeEngineRef.current) return;
    globeEngineRef.current.setData({
      markers,
      arcs: flightArcs,
      photos: photoProjections,
      selectedPlaceId: selectedId,
      showUnexplored,
      photoProjectionEnabled: photoProjection,
    });
  }, [globeState, markers, flightArcs, photoProjections, selectedId, showUnexplored, photoProjection]);

  useEffect(() => {
    globeEngineRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  const focusPlace = useCallback((placeId: string, scrollToGlobe = false) => {
    setSelectedId(placeId);
    setAutoRotate(false);
    const unit = unitById.get(placeId);
    if (unit?.coordinates) {
      globeEngineRef.current?.flyTo(unit.coordinates.lat, unit.coordinates.lng);
    }
    if (scrollToGlobe) {
      globeHostRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [unitById]);

  const selectedUnit = selectedId ? unitById.get(selectedId) ?? null : null;
  const selectedRelations = selectedId ? relationsByUnit.get(selectedId) ?? [] : [];
  const selectedTrips = selectedId ? tripsByUnit.get(selectedId) ?? [] : [];
  const selectedPhotos = selectedId ? photosByPlace.get(selectedId) ?? [] : [];
  const selectedKind = selectedUnit ? dominantMarkerKind(selectedRelations, selectedTrips.length > 0) : 'unexplored';
  const selectedMeta = selectedId ? ATLAS_META_MAP.get(selectedId) ?? null : null;
  const selectedCheckedSpots = selectedId ? checkedSpotsByPlace.get(selectedId) ?? new Set<string>() : new Set<string>();

  async function handleSetPlaceRelation(placeId: string, state: GeoRelationState) {
    if (!museum) return;
    const targetUnit = unitById.get(placeId);
    if (!targetUnit) return;
    const curRelations = relationsByUnit.get(placeId) ?? [];
    const existingSame = curRelations.find((r) => r.relationState === state);

    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const travelPorts = await ports();
      await ensureAtlasSeeded(travelPorts);
      if (existingSame) {
        await clearGeoRelation(travelPorts, { museumId: museum.id, relationId: existingSame.id });
        setMessage(`已取消「${targetUnit.name} · ${RELATION_LABELS[state]}」`);
      } else {
        const previousNext = state === 'planned_next'
          ? snapshot.relations.find((r) => r.relationState === 'planned_next' && r.geoUnitId !== placeId)
          : undefined;
        await setGeoRelation(travelPorts, {
          museumId: museum.id,
          geoUnitId: placeId,
          state,
        });
        if (state === 'planned_next' && previousNext) {
          const prevName = unitById.get(previousNext.geoUnitId)?.name ?? previousNext.geoUnitId;
          setMessage(`下一站已改为「${targetUnit.name}」（原「${prevName}」）`);
        } else {
          setMessage(`已点亮「${targetUnit.name} · ${RELATION_LABELS[state]}」`);
        }
        if (state === 'visited' || state === 'lived' || state === 'planned_next') {
          if (targetUnit.coordinates) {
            globeEngineRef.current?.flyTo(targetUnit.coordinates.lat, targetUnit.coordinates.lng);
          }
          triggerLightBurst(
            window.innerWidth * 0.5,
            window.innerHeight * 0.42,
            state === 'lived' ? ['#68eab8', '#fff4d4', '#ffd573'] : state === 'planned_next' ? ['#52dcff', '#c6f4ff'] : ['#ffd573', '#fff4d4', '#f4a84e'],
          );
        }
      }
      await refreshAll();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存地点状态失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleHotSpot(placeId: string, spotName: string) {
    if (!museum) return;
    const targetUnit = unitById.get(placeId);
    if (!targetUnit) return;
    const curRelations = relationsByUnit.get(placeId) ?? [];
    const curSpots = new Set(parseCheckedSpots(curRelations));
    const adding = !curSpots.has(spotName);
    if (adding) curSpots.add(spotName);
    else curSpots.delete(spotName);

    const primaryRel =
      curRelations.find((r) => r.relationState === 'visited')
      ?? curRelations.find((r) => r.relationState === 'lived')
      ?? null;
    const targetState: GeoRelationState = primaryRel?.relationState ?? 'visited';
    const nextNote = buildNoteWithSpots(primaryRel?.note, curSpots);

    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const travelPorts = await ports();
      await ensureAtlasSeeded(travelPorts);
      await setGeoRelation(travelPorts, {
        museumId: museum.id,
        geoUnitId: placeId,
        state: targetState,
        note: nextNote,
      });
      if (adding) {
        if (targetUnit.coordinates) {
          globeEngineRef.current?.flyTo(targetUnit.coordinates.lat, targetUnit.coordinates.lng);
        }
        triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.44, ['#ffd573', '#68eab8', '#fff4d4']);
        setMessage(`已打卡热门地标「${targetUnit.name} · ${spotName}」，地球仪已同步点亮`);
      } else {
        setMessage(`已取消打卡「${spotName}」`);
      }
      await refreshAll();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '打卡景点失败');
    } finally {
      setBusy(false);
    }
  }

  async function handlePlacePhotoUpload(placeId: string, event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    const targetUnit = unitById.get(placeId);
    if (!museum || !targetUnit || files.length === 0) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const travelPorts = await ports();
      await ensureAtlasSeeded(travelPorts);
      const curRels = relationsByUnit.get(placeId) ?? [];
      const curKind = dominantMarkerKind(curRels, (tripsByUnit.get(placeId) ?? []).length > 0);
      if (curKind === 'unexplored') {
        await setGeoRelation(travelPorts, { museumId: museum.id, geoUnitId: targetUnit.id, state: 'visited' });
      }
      let added = 0;
      for (const file of files) {
        const res = await importPlaceMedia(travelPorts, {
          museumId: museum.id,
          geoUnitId: targetUnit.id,
          source: file,
          files: webMediaFiles,
        });
        if (res.attached) added += 1;
      }
      setPhotoProjection(true);
      if (targetUnit.coordinates) {
        globeEngineRef.current?.flyTo(targetUnit.coordinates.lat, targetUnit.coordinates.lng);
      }
      setMessage(
        added > 0
          ? `已将 ${added} 张实景照片投影到「${targetUnit.name}」的 3D 地球坐标与城市卡片上`
          : '所选照片已在此地点相册中',
      );
      await refreshAll();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '上传投影照片失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateCustomPlace(event: FormEvent) {
    event.preventDefault();
    if (!museum) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const lat = Number(customLat);
      const lng = Number(customLng);
      if (!Number.isFinite(lat) || lat < -85 || lat > 85) throw new Error('纬度须在 -85 到 85 之间');
      if (!Number.isFinite(lng) || lng < -180 || lng > 180) throw new Error('经度须在 -180 到 180 之间');
      const travelPorts = await ports();
      const created = await createCustomGeoUnit(travelPorts, {
        name: customName,
        countryCode: customCountry,
        coordinates: { lat, lng },
      });
      await setGeoRelation(travelPorts, { museumId: museum.id, geoUnitId: created.id, state: 'visited' });
      setCustomOpen(false);
      setCustomName('');
      await refreshAll();
      setSelectedId(created.id);
      globeEngineRef.current?.flyTo(lat, lng);
      setMessage(`已将自定义地点「${created.name}」点亮到地球仪上`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '添加地点失败');
    } finally {
      setBusy(false);
    }
  }

  // Filter Tier-1 Countries by continent region
  const visibleCountries = useMemo(() => {
    return ATLAS_COUNTRIES.filter((c) => regionFilter === 'all' || c.region === regionFilter);
  }, [regionFilter]);

  // Filter Tier-3 City Cards by Status, Region, Country, and Search (including hot spot names!)
  const filteredPassport = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('zh-CN');
    return markers.filter((m) => {
      if (passportFilter === 'explored' && m.kind !== 'visited' && m.kind !== 'lived') return false;
      if (passportFilter === 'planned' && m.kind !== 'planned_next' && m.kind !== 'want_to_go') return false;
      if (passportFilter === 'unexplored' && m.kind !== 'unexplored') return false;
      const meta = ATLAS_META_MAP.get(m.id);
      const countryLabel = meta?.countryLabel ?? (m.countryCode === 'CN' ? '中国' : '自定义');
      if (regionFilter !== 'all' && meta?.region !== regionFilter) return false;
      if (countryFilter !== 'all' && countryLabel !== countryFilter) return false;
      if (!needle) return true;
      const unit = unitById.get(m.id);
      const spotText = meta?.hotSpots.map((s) => `${s.name} ${s.tag}`).join(' ') ?? '';
      const hay = `${m.name} ${unit?.nameNormalized ?? ''} ${countryLabel} ${meta?.region ?? ''} ${meta?.flavor ?? ''} ${spotText}`
        .toLocaleLowerCase('zh-CN');
      return hay.includes(needle);
    }).sort((a, b) => {
      const rank = (k: GlobeMarkerKind) => (k === 'lived' ? 0 : k === 'visited' ? 1 : k === 'planned_next' ? 2 : k === 'want_to_go' ? 3 : 4);
      const diff = rank(a.kind) - rank(b.kind);
      if (diff !== 0) return diff;
      const spotsA = checkedSpotsByPlace.get(a.id)?.size ?? 0;
      const spotsB = checkedSpotsByPlace.get(b.id)?.size ?? 0;
      if (spotsB !== spotsA) return spotsB - spotsA;
      if (b.photoCount !== a.photoCount) return b.photoCount - a.photoCount;
      const orderA = FLAGSHIP_ORDER.get(a.id) ?? 999;
      const orderB = FLAGSHIP_ORDER.get(b.id) ?? 999;
      if (orderA !== orderB) return orderA - orderB;
      return a.name.localeCompare(b.name, 'zh-CN');
    });
  }, [markers, passportFilter, regionFilter, countryFilter, query, unitById, checkedSpotsByPlace]);

  // Tier-2 Hot Attractions Showcase derived from filtered cities
  const featuredHotSpots = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('zh-CN');
    const items: {
      placeId: string;
      cityName: string;
      countryLabel: string;
      spot: CityHotSpot;
      checked: boolean;
    }[] = [];
    const sourceMarkers = filteredPassport.slice(0, countryFilter === 'all' && !needle ? 16 : 40);
    for (const m of sourceMarkers) {
      const meta = ATLAS_META_MAP.get(m.id);
      if (!meta) continue;
      const checkedSet = checkedSpotsByPlace.get(m.id);
      const limit = countryFilter === 'all' && !needle ? 2 : 3;
      let taken = 0;
      for (const spot of meta.hotSpots) {
        if (needle && !`${spot.name} ${spot.tag} ${m.name} ${meta.countryLabel}`.toLocaleLowerCase('zh-CN').includes(needle)) {
          continue;
        }
        items.push({
          placeId: m.id,
          cityName: m.name.replace(/市$/, ''),
          countryLabel: meta.countryLabel,
          spot,
          checked: Boolean(checkedSet?.has(spot.name)),
        });
        taken += 1;
        if (taken >= limit) break;
      }
    }
    return items.slice(0, 24);
  }, [filteredPassport, countryFilter, query, checkedSpotsByPlace]);

  if (museumStatus !== 'ready' || !museum) {
    return (
      <HallShell hall="travel" index="06" title="旅游" lead="点亮你走过的星球角落，让每一张旅途照片从地球仪上升起。" wide>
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

  const explorePercent = markers.length > 0 ? Math.round((exploredCount / markers.length) * 100) : 0;

  return (
    <HallShell
      hall="travel"
      index="06"
      title="旅游与世界地球仪"
      lead="国家 · 城市 · 火热必游景点三层探索图鉴；已去过的地方在 3D 行星上璀璨点亮，旅途实景照片沿坐标光柱凌空投影。"
      wide
      compactHead
      onQuickSaved={() => { void refreshAll(); }}
    >
      {/* Full-Bleed Interactive 3D Planetary Globe Stage */}
      <section className="tr-globe-stage" aria-label="交互式 3D 世界地球仪">
        <div ref={globeHostRef} className="tr-globe-canvas" />

        {globeState === 'loading' ? (
          <div className="tr-globe-state" role="status">正在点亮 3D 地球仪…</div>
        ) : null}
        {globeState === 'error' ? (
          <div className="tr-globe-state" role="alert">
            <p>3D 地球仪暂不可用，可使用下方国家·城市·热门景点图鉴与旅行手记继续记录。</p>
          </div>
        ) : null}

        {/* Hover Pin Tooltip */}
        {hoveredPin ? (
          <div
            className="tr-globe-tooltip"
            style={{ left: `${hoveredPin.x + 14}px`, top: `${hoveredPin.y - 16}px` }}
            aria-hidden="true"
          >
            <strong>{hoveredPin.name}</strong>
            <span data-kind={hoveredPin.kind}>{MARKER_STATE_TEXT[hoveredPin.kind]}</span>
          </div>
        ) : null}

        {/* Top-Left Celestial HUD & Exploration Telemetry */}
        <div className="tr-hud-left">
          <span className="tr-hud-kicker">06 · 旅行与世界足迹</span>
          <h2 className="tr-hud-title">我的探索星球</h2>
          <div className="tr-hud-metrics">
            <div>
              <strong>{litCountryCount}</strong>
              <span>点亮国家/地区</span>
            </div>
            <div>
              <strong>{exploredCount}</strong>
              <span>点亮城市</span>
            </div>
            <div>
              <strong>{totalCheckedSpots}</strong>
              <span>打卡景点</span>
            </div>
            <div>
              <strong>{photoProjections.length}</strong>
              <span>投影照片</span>
            </div>
          </div>
          <div className="tr-explore-meter" aria-label={`全球图鉴点亮进度 ${explorePercent}%`}>
            <div className="tr-explore-meter-bar">
              <div style={{ width: `${Math.max(explorePercent, exploredCount > 0 ? 4 : 0)}%` }} />
            </div>
            <span>已点亮 {exploredCount} / {markers.length} 城市坐标（{explorePercent}%） · {trips.length} 段旅程</span>
          </div>
          {nextStopUnit ? (
            <button
              type="button"
              className="tr-next-pill"
              onClick={() => focusPlace(nextStopUnit.id)}
            >
              ✈ 下一站：{nextStopUnit.name}
            </button>
          ) : null}
        </div>

        {/* Top-Right Single-Row Non-Overlapping Interactive Globe Controls */}
        <div className="tr-hud-controls" role="toolbar" aria-label="地球仪视图控制">
          <button
            type="button"
            className="tr-hud-btn"
            aria-pressed={photoProjection}
            onClick={() => setPhotoProjection((v) => !v)}
          >
            照片投影：{photoProjection ? '开' : '关'}
          </button>
          <button
            type="button"
            className="tr-hud-btn"
            aria-pressed={showUnexplored}
            onClick={() => setShowUnexplored((v) => !v)}
          >
            未探索坐标：{showUnexplored ? '显' : '隐'}
          </button>
          <button
            type="button"
            className="tr-hud-btn"
            aria-pressed={autoRotate}
            onClick={() => setAutoRotate((v) => !v)}
          >
            {autoRotate ? '暂停自转' : '开启自转'}
          </button>
          <div className="tr-zoom-pair">
            <button type="button" className="tr-hud-btn" aria-label="放大地球仪" onClick={() => globeEngineRef.current?.zoomBy(-0.9)}>+</button>
            <button type="button" className="tr-hud-btn" aria-label="缩小地球仪" onClick={() => globeEngineRef.current?.zoomBy(0.9)}>−</button>
          </div>
          <button
            type="button"
            className="tr-hud-btn tr-hud-btn--gold"
            onClick={() => triggerNewTripModal({ placeId: selectedId })}
          >
            + 记录旅行
          </button>
        </div>

        {/* Bottom-Left Illumination Legend */}
        <div className="tr-hud-legend" aria-label="地球仪图例">
          <span><i className="tr-dot tr-dot--visited" />已探索·去过</span>
          <span><i className="tr-dot tr-dot--lived" />居住过</span>
          <span><i className="tr-dot tr-dot--next" />下一站 / 想去</span>
          <span><i className="tr-dot tr-dot--unexplored" />待探索坐标</span>
          <span className="tr-hud-hint">拖拽旋转 · 滚轮缩放 · 点击任意城市或景点即刻点亮星球</span>
        </div>

        {/* Floating Destination Inspector Drawer (positioned cleanly below top toolbar) */}
        {selectedUnit ? (
          <aside className="tr-inspector" aria-label={`${selectedUnit.name} 探索详情`}>
            <TravelScenicBanner
              motif={selectedMeta?.motif ?? 'skyline'}
              placeId={selectedUnit.id}
              placeName={selectedUnit.name}
              photoUrl={selectedPhotos[0]?.imageUrl ?? null}
              badge={selectedMeta ? `${selectedMeta.countryLabel} · ${selectedMeta.region}` : (selectedUnit.countryCode ?? '自定义坐标')}
              subtitle={selectedUnit.coordinates ? formatCoord(selectedUnit.coordinates.lat, selectedUnit.coordinates.lng) : undefined}
              compact
            />

            <div className="tr-inspector-head">
              <div>
                <span className="tr-inspector-badge" data-kind={selectedKind}>
                  {MARKER_STATE_TEXT[selectedKind]}
                </span>
                <h3>{selectedUnit.name}</h3>
              </div>
              <button type="button" className="btn btn--sm" onClick={() => setSelectedId(null)} aria-label="关闭地点面板">
                ×
              </button>
            </div>

            {selectedMeta?.flavor ? <p className="tr-inspector-flavor">{selectedMeta.flavor}</p> : null}

            <div className="tr-inspector-block">
              <h4>城市探索状态（点击即刻点亮地球仪）</h4>
              <div className="chip-row" role="group" aria-label="地点关系">
                {GEO_RELATION_STATES.map((state) => {
                  const active = selectedRelations.some((r) => r.relationState === state);
                  return (
                    <button
                      key={state}
                      type="button"
                      className="chip"
                      aria-pressed={active}
                      disabled={busy}
                      onClick={() => void handleSetPlaceRelation(selectedUnit.id, state)}
                    >
                      {RELATION_LABELS[state]}
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedMeta && selectedMeta.hotSpots.length > 0 ? (
              <div className="tr-inspector-block">
                <h4>火热必游景点（一键勾选去过的地方）</h4>
                <div className="tr-card-spots">
                  {selectedMeta.hotSpots.map((spot) => {
                    const checked = selectedCheckedSpots.has(spot.name);
                    return (
                      <button
                        key={spot.name}
                        type="button"
                        className="tr-spot-chip"
                        data-checked={checked ? 'true' : undefined}
                        aria-pressed={checked}
                        disabled={busy}
                        onClick={() => void handleToggleHotSpot(selectedUnit.id, spot.name)}
                      >
                        <span>{checked ? '✓' : '+'}</span>
                        <strong>{spot.name}</strong>
                        <small>{spot.tag}</small>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div className="tr-inspector-block">
              <div className="tr-inspector-row-head">
                <h4>3D 地球投影相册（{selectedPhotos.length}）</h4>
                <label className="btn btn--primary btn--sm">
                  + 投影照片
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    hidden
                    disabled={busy}
                    onChange={(e) => void handlePlacePhotoUpload(selectedUnit.id, e)}
                  />
                </label>
              </div>
              {selectedPhotos.length === 0 ? (
                <p className="tr-inspector-empty">
                  上传你的游玩实景照片，它会同时展示在城市明信片与 3D 地球仪「{selectedUnit.name}」光柱上。
                </p>
              ) : (
                <div className="tr-photo-strip">
                  {selectedPhotos.map((photo, idx) => (
                    <button
                      key={photo.id}
                      type="button"
                      className="tr-photo-thumb"
                      onClick={() => setLightbox({
                        urls: selectedPhotos.map((p) => p.imageUrl),
                        index: idx,
                        caption: `${photo.placeName}${photo.caption ? ` · ${photo.caption}` : ''}`,
                      })}
                      aria-label={`放大查看 ${photo.placeName} 照片`}
                    >
                      <img src={photo.imageUrl} alt={photo.placeName} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="tr-inspector-block">
              <div className="tr-inspector-row-head">
                <h4>关联旅行手记（{selectedTrips.length}）</h4>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => triggerNewTripModal({
                    placeId: selectedUnit.id,
                    title: `${selectedUnit.name.replace(/市$/, '')}之旅`,
                  })}
                >
                  + 记录一段旅行
                </button>
              </div>
              {selectedTrips.length === 0 ? (
                <p className="tr-inspector-empty">此地点还没有关联的完整旅行手记。</p>
              ) : (
                <div className="tr-linked-trips">
                  {selectedTrips.map((trip) => (
                    <button
                      key={trip.event.id}
                      type="button"
                      className="tr-linked-trip-btn"
                      onClick={() => {
                        setTripPlaceFilter(selectedUnit.id);
                        setDeckTab('trips');
                      }}
                    >
                      <strong>{trip.event.title}</strong>
                      <span>{trip.event.startedOn} — {trip.event.endedOn}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        ) : null}
      </section>

      {message ? <p className="notice notice--ok" role="status">{message}</p> : null}
      {error ? <p className="notice notice--error" role="alert">{error}</p> : null}

      {/* Lower Exploration Deck: 3-Tier Country -> City -> Hot Spots Explorer & Travelogue */}
      <section className="tr-deck" aria-label="世界探索图鉴与旅行手记">
        <div className="tr-deck-bar">
          <div className="cm-mode-tabs" role="tablist" aria-label="旅游视图">
            <button
              id="tab-passport"
              type="button"
              role="tab"
              aria-selected={deckTab === 'passport'}
              onClick={() => setDeckTab('passport')}
            >
              国家 · 城市 · 热门景点图鉴<small>{exploredCount}/{markers.length}</small>
            </button>
            <button
              id="tab-trips"
              type="button"
              role="tab"
              aria-selected={deckTab === 'trips'}
              onClick={() => setDeckTab('trips')}
            >
              旅行手记与航线<small>{trips.length}</small>
            </button>
          </div>
          <div className="tr-deck-actions">
            <ShimmerActionButton
              type="button"
              variant="aurora"
              size="sm"
              icon={<MapPin size={14} />}
              onClick={() => setCustomOpen(true)}
            >
              添加自定义地点
            </ShimmerActionButton>
            <ShimmerActionButton
              type="button"
              variant="gold"
              size="sm"
              icon={<Plus size={14} strokeWidth={2.4} />}
              onClick={() => triggerNewTripModal({ placeId: selectedId })}
            >
              记录一次旅行
            </ShimmerActionButton>
          </div>
        </div>

        {deckTab === 'passport' ? (
          <div className="tr-explorer-stack tr-explorer-stack--guide">
            {/* Compact Travel Guide Filter Bar (Continent Ribbon + Search & Status Segmented Bar) */}
            <div className="tr-guide-bar">
              <div className="tr-continent-ribbon" role="group" aria-label="按大洲区域筛选">
                <button
                  type="button"
                  className="cm-pill"
                  aria-pressed={regionFilter === 'all'}
                  onClick={() => {
                    setRegionFilter('all');
                    setCountryFilter('all');
                  }}
                >
                  全球板块
                </button>
                {ATLAS_REGIONS.map((region) => (
                  <button
                    key={region}
                    type="button"
                    className="cm-pill"
                    aria-pressed={regionFilter === region}
                    onClick={() => {
                      const next = regionFilter === region ? 'all' : region;
                      setRegionFilter(next);
                      setCountryFilter('all');
                    }}
                  >
                    {region}
                  </button>
                ))}
              </div>

              <div className="tr-toolbar-top">
                <div className="search-wrap tr-passport-search">
                  <label className="sr-only" htmlFor="travel-search">搜索国家、城市或热门景点</label>
                  <input
                    id="travel-search"
                    type="search"
                    value={query}
                    placeholder="搜索 34 个国家地区、85+ 城市或 350+ 热门景点：故宫、迪士尼、洪崖洞、清水寺、冰岛…"
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  {query ? (
                    <button type="button" className="search-clear" aria-label="清空搜索" onClick={() => setQuery('')}>×</button>
                  ) : null}
                </div>
                <div className="cm-status-seg tr-status-seg" role="group" aria-label="探索状态筛选">
                  {([
                    ['all', `全部 ${markers.length}`],
                    ['explored', `已去 ${exploredCount}`],
                    ['planned', '想去'],
                    ['unexplored', `未探索 ${markers.length - exploredCount}`],
                  ] as const).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      aria-pressed={passportFilter === val}
                      onClick={() => setPassportFilter(val)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* TIER 1: Single-Row Horizontal Snap-Scrolling Photographic Country Ribbon */}
            <div className="tr-ribbon-block" aria-label="国家与地区选择">
              <div className="tr-ribbon-head">
                <div className="tr-ribbon-title-wrap">
                  <h3>国家与地区</h3>
                  <span className="hall-count">{visibleCountries.length} 个目的地 · 横向滑动，点击定位 3D 地球仪</span>
                </div>
                {countryFilter !== 'all' ? (
                  <button type="button" className="text-link" onClick={() => setCountryFilter('all')}>
                    显示全部国家 →
                  </button>
                ) : null}
              </div>

              <div className="tr-country-rail tr-country-rail--ribbon" role="group" aria-label="国家与地区选择">
                <button
                  type="button"
                  className="tr-country-card tr-country-card--photo tr-country-card--ribbon"
                  aria-pressed={countryFilter === 'all'}
                  onClick={() => setCountryFilter('all')}
                >
                  {resolveTravelCountryCover('WORLD') ? (
                    <img src={resolveTravelCountryCover('WORLD')!} alt="" className="tr-country-bg" loading="lazy" />
                  ) : null}
                  <span className="tr-country-scrim" aria-hidden="true" />
                  <CountryFlagBadge code="WORLD" size={22} />
                  <div className="tr-country-body">
                    <strong>全部国家</strong>
                    <small>{exploredCount}/{markers.length} 城已点亮</small>
                  </div>
                </button>

                {visibleCountries.map((country) => {
                  const st = countryStats.get(country.label) ?? { total: 0, lit: 0 };
                  const active = countryFilter === country.label;
                  const bg = resolveTravelCountryCover(country.code);
                  return (
                    <button
                      key={country.label}
                      type="button"
                      className="tr-country-card tr-country-card--photo tr-country-card--ribbon"
                      data-lit={st.lit > 0 ? 'true' : undefined}
                      aria-pressed={active}
                      onClick={() => {
                        const next = active ? 'all' : country.label;
                        setCountryFilter(next);
                        if (!active) {
                          setAutoRotate(false);
                          globeEngineRef.current?.flyTo(country.center.lat, country.center.lng);
                        }
                      }}
                    >
                      {bg ? <img src={bg} alt="" className="tr-country-bg" loading="lazy" /> : null}
                      <span className="tr-country-scrim" aria-hidden="true" />
                      <CountryFlagBadge code={country.code} size={22} />
                      <div className="tr-country-body">
                        <strong>{country.label}</strong>
                        <small>{st.lit}/{st.total} 城 · {country.tagline.slice(0, 12)}</small>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* TIER 2: Single-Row Horizontal Scrollable Hot Landmarks Quick-Check Ribbon */}
            {featuredHotSpots.length > 0 ? (
              <div className="tr-ribbon-block" aria-label="热门游玩地标速选">
                <div className="tr-ribbon-head">
                  <div className="tr-ribbon-title-wrap">
                    <h3>{countryFilter === 'all' ? '热门必游地标 · 一键打卡' : `${countryFilter} · 热门地标`}</h3>
                    <span className="hall-count">点击去过的景点，同步点亮城市与 3D 地球仪</span>
                  </div>
                </div>
                <div className="tr-hotspot-wall tr-hotspot-wall--ribbon">
                  {featuredHotSpots.map(({ placeId, cityName, spot, checked }) => (
                    <button
                      key={`${placeId}:${spot.name}`}
                      type="button"
                      className="tr-hotspot-pill tr-hotspot-pill--ribbon"
                      data-checked={checked ? 'true' : undefined}
                      aria-pressed={checked}
                      disabled={busy}
                      onClick={() => void handleToggleHotSpot(placeId, spot.name)}
                    >
                      <span className="tr-hotspot-check" aria-hidden="true">
                        {checked ? <Check size={12} strokeWidth={2.8} /> : <Plus size={12} strokeWidth={2.4} />}
                      </span>
                      <div className="tr-hotspot-copy">
                        <strong>{spot.name}</strong>
                        <small>{cityName}</small>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {/* TIER 3: Elevated Magazine City Postcards */}
            <div className="tr-ribbon-block tr-cities-block" aria-label="城市风貌与打卡矩阵">
              <div className="tr-ribbon-head">
                <div className="tr-ribbon-title-wrap">
                  <h3>{countryFilter === 'all' ? '城市风貌明信片' : `${countryFilter} · 城市与景点`}</h3>
                  <span className="hall-count">共 {filteredPassport.length} 座城市</span>
                </div>
                {(regionFilter !== 'all' || countryFilter !== 'all' || passportFilter !== 'all' || query) ? (
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => {
                      setRegionFilter('all');
                      setCountryFilter('all');
                      setPassportFilter('all');
                      setQuery('');
                    }}
                  >
                    重置全部筛选
                  </button>
                ) : null}
              </div>

              {filteredPassport.length === 0 ? (
                <div className="cm-empty-card">
                  <p>当前筛选下没有匹配的城市或景点，你可以手动将任意心仪地点添加到地球仪。</p>
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => {
                      setCustomName(query.trim());
                      setCustomOpen(true);
                    }}
                  >
                    + 添加自定义地点
                  </button>
                </div>
              ) : (
                <div className="tr-city-grid">
                  {filteredPassport.map((marker) => {
                    const meta = ATLAS_META_MAP.get(marker.id);
                    const photos = photosByPlace.get(marker.id) ?? [];
                    const rels = relationsByUnit.get(marker.id) ?? [];
                    const checkedSet = checkedSpotsByPlace.get(marker.id) ?? new Set<string>();
                    const isVisited = rels.some((r) => r.relationState === 'visited');
                    const isLived = rels.some((r) => r.relationState === 'lived');
                    const isWant = rels.some((r) => r.relationState === 'want_to_go');
                    const isNext = rels.some((r) => r.relationState === 'planned_next');
                    const isExplored = marker.kind === 'visited' || marker.kind === 'lived';
                    const allSpots = meta?.hotSpots ?? [];
                    const spotsExpanded = Boolean(expandedSpotCities[marker.id]);
                    const visibleSpots = spotsExpanded ? allSpots : allSpots.slice(0, 4);
                    const hiddenSpotsCount = Math.max(0, allSpots.length - visibleSpots.length);

                    return (
                      <article
                        key={marker.id}
                        className="tr-city-card tr-city-card--editorial"
                        data-kind={marker.kind}
                        data-selected={selectedId === marker.id ? 'true' : undefined}
                      >
                        <button
                          type="button"
                          className="tr-city-banner-hit"
                          onClick={() => focusPlace(marker.id, false)}
                          aria-label={`在地球仪定位 ${marker.name}`}
                        >
                          <TravelScenicBanner
                            motif={meta?.motif ?? 'skyline'}
                            placeId={marker.id}
                            placeName={marker.name}
                            photoUrl={photos[0]?.imageUrl ?? null}
                            badge={meta?.countryLabel ?? '自定义坐标'}
                            subtitle={
                              isExplored
                                ? `✦ 已点亮${checkedSet.size > 0 ? ` · ${checkedSet.size} 处景点` : ''}`
                                : marker.kind === 'planned_next'
                                  ? '✈ 下一站目的地'
                                  : marker.kind === 'want_to_go'
                                    ? '♡ 想去清单'
                                    : formatCoord(marker.lat, marker.lng)
                            }
                          />
                        </button>

                        <div className="tr-city-body">
                          <div className="tr-city-title-row">
                            <div>
                              <strong className="tr-city-name">{marker.name}</strong>
                              <span className="tr-city-region">{meta?.region ?? formatCoord(marker.lat, marker.lng)}</span>
                            </div>
                            {isExplored ? (
                              <span className="tr-city-seal" data-kind={marker.kind}>
                                {isLived ? '居住过' : '已去过'}
                              </span>
                            ) : null}
                          </div>

                          <p className="tr-city-flavor">{meta?.flavor ?? '属于你的人生地图坐标，上传照片即可投影至星球之上。'}</p>

                          {allSpots.length > 0 ? (
                            <div className="tr-card-spots" role="group" aria-label={`${marker.name} 热门游玩景点`}>
                              {visibleSpots.map((spot) => {
                                const checked = checkedSet.has(spot.name);
                                return (
                                  <button
                                    key={spot.name}
                                    type="button"
                                    className="tr-spot-chip"
                                    data-checked={checked ? 'true' : undefined}
                                    aria-pressed={checked}
                                    disabled={busy}
                                    title={`${checked ? '已打卡' : '点击打卡'}：${spot.name}（${spot.tag}）`}
                                    onClick={() => void handleToggleHotSpot(marker.id, spot.name)}
                                  >
                                    <span>{checked ? '✓' : '+'}</span>
                                    <strong>{spot.name}</strong>
                                  </button>
                                );
                              })}
                              {hiddenSpotsCount > 0 ? (
                                <button
                                  type="button"
                                  className="tr-spot-more-btn"
                                  onClick={() => setExpandedSpotCities((prev) => ({ ...prev, [marker.id]: true }))}
                                >
                                  +{hiddenSpotsCount} 处
                                </button>
                              ) : null}
                            </div>
                          ) : null}

                          <div className="tr-city-actions tr-city-actions--clean">
                            <button
                              type="button"
                              className="tr-act-btn tr-act-btn--gold"
                              aria-pressed={isVisited || isLived}
                              disabled={busy}
                              onClick={() => void handleSetPlaceRelation(marker.id, 'visited')}
                            >
                              <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                              <span>{isVisited || isLived ? '已去过' : '去过'}</span>
                            </button>
                            <button
                              type="button"
                              className="tr-act-btn"
                              aria-pressed={isWant}
                              disabled={busy}
                              onClick={() => void handleSetPlaceRelation(marker.id, 'want_to_go')}
                            >
                              <Heart size={12} strokeWidth={2.1} aria-hidden="true" />
                              <span>{isWant ? '已想' : '想去'}</span>
                            </button>
                            <button
                              type="button"
                              className="tr-act-btn"
                              aria-pressed={isNext}
                              disabled={busy}
                              onClick={() => void handleSetPlaceRelation(marker.id, 'planned_next')}
                            >
                              <Plane size={12} strokeWidth={2.1} aria-hidden="true" />
                              <span>下一站</span>
                            </button>
                            <label className="tr-act-btn" title="上传实景游玩照片并投影到地球仪">
                              <Camera size={12} strokeWidth={2.1} aria-hidden="true" />
                              <span>{marker.photoCount > 0 ? `${marker.photoCount}图` : '传图'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                multiple
                                hidden
                                disabled={busy}
                                onChange={(e) => void handlePlacePhotoUpload(marker.id, e)}
                              />
                            </label>
                            <button
                              type="button"
                              className="tr-act-btn"
                              aria-label="🌍 定位"
                              title="在顶部 3D 地球仪定位并展开详情"
                              onClick={() => focusPlace(marker.id, true)}
                            >
                              <LocateFixed size={12} strokeWidth={2.1} aria-hidden="true" />
                              <span>定位</span>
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
        ) : (
          <TravelJournal
            museumId={museum.id}
            units={snapshot.units}
            timezoneId={profile?.timezoneId ?? 'Asia/Shanghai'}
            openRequest={openTripRequest}
            prefillPlaceId={tripPrefill.placeId}
            prefillTitle={tripPrefill.title}
            prefillNote={tripPrefill.note}
            initialPlaceFilter={tripPlaceFilter}
            onChanged={() => {
              void refreshAll();
            }}
            onOpenPlace={(geoUnitId) => focusPlace(geoUnitId, true)}
          />
        )}
      </section>

      {/* Add Custom Place Modal */}
      {customOpen ? (
        <div
          className="quick-backdrop"
          role="presentation"
          onClick={(e) => { if (e.target === e.currentTarget) setCustomOpen(false); }}
        >
          <section className="quick-modal" role="dialog" aria-modal="true" aria-labelledby="custom-place-title">
            <div className="quick-head">
              <div>
                <span className="quick-index">自定义地球坐标</span>
                <h2 id="custom-place-title">添加新地点到地球仪</h2>
              </div>
              <button type="button" className="btn btn--sm" onClick={() => setCustomOpen(false)}>关闭</button>
            </div>
            <form onSubmit={(e) => void handleCreateCustomPlace(e)}>
              <div className="field">
                <label htmlFor="custom-place-name">地点名称</label>
                <input
                  id="custom-place-name"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  required
                  placeholder="如：阿那亚、雨崩村、五渔村、马特洪峰"
                />
              </div>
              <div className="field">
                <label htmlFor="custom-place-country">国家 / 地区简称（选填）</label>
                <input id="custom-place-country" value={customCountry} onChange={(e) => setCustomCountry(e.target.value)} maxLength={8} />
              </div>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="custom-place-lat">纬度（-85 ~ 85）</label>
                  <input id="custom-place-lat" type="number" step="0.01" min={-85} max={85} value={customLat} onChange={(e) => setCustomLat(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="custom-place-lng">经度（-180 ~ 180）</label>
                  <input id="custom-place-lng" type="number" step="0.01" min={-180} max={180} value={customLng} onChange={(e) => setCustomLng(e.target.value)} required />
                </div>
              </div>
              <div className="cm-genre-rail" style={{ marginTop: 10 }}>
                {CUSTOM_PLACE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className="cm-chip"
                    onClick={() => {
                      setCustomLat(String(preset.lat));
                      setCustomLng(String(preset.lng));
                      setCustomCountry(preset.countryCode);
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn--quiet" onClick={() => setCustomOpen(false)}>取消</button>
                <button type="submit" className="btn btn--primary" disabled={busy || !customName.trim()}>
                  {busy ? '正在添加…' : '添加并点亮'}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {/* Fullscreen Photo Projection Lightbox */}
      {lightbox ? (
        <MuseumLightbox
          items={lightbox.urls.map((url) => ({
            url,
            kind: 'image',
            title: lightbox.caption ?? '地球仪投影照片',
            badge: '06 旅游 · 3D 星球投影',
          }))}
          initialIndex={lightbox.index}
          initialFramed
          onClose={() => setLightbox(null)}
        />
      ) : null}
    </HallShell>
  );
}
