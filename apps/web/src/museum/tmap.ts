import type { GeoRelationState } from '@lifemuseum/domain';

/**
 * Tencent Maps GL JS, default proxy mode.
 *
 * The SDK URL deliberately has no `key` parameter. `_TMapSecurityConfig` must
 * be set before the SDK script is appended. The placeholders are replaced by
 * the WorkBuddy runtime; this app never stores a map credential.
 */
export const TMAP_SDK_URL = 'https://map.qq.com/api/gljs?v=1.exp';
export const TMAP_PROXY_SERVICE_HOST =
  'http://127.0.0.1:__WB_HTTP_PORT__/_TMapService/_wbt/__WB_TMAP_SECRET__';

interface TMapLatLng {
  readonly lat: number;
  readonly lng: number;
}

interface TMapMarkerGeometry {
  readonly id: string;
  readonly styleId: GeoRelationState;
  readonly position: TMapLatLng;
}

interface TMapMultiMarker {
  on(event: 'click', handler: (event: { geometry: TMapMarkerGeometry }) => void): void;
  setGeometries?(geometries: readonly TMapMarkerGeometry[]): void;
  destroy?(): void;
}

interface TMapMapInstance {
  setCenter(center: TMapLatLng): void;
  setZoom(zoom: number): void;
  destroy?(): void;
}

interface TMapNamespace {
  readonly LatLng: new (lat: number, lng: number) => TMapLatLng;
  readonly Map: new (
    container: HTMLElement,
    options: { center: TMapLatLng; zoom: number },
  ) => TMapMapInstance;
  readonly MarkerStyle: new (options: {
    width: number;
    height: number;
    anchor: { x: number; y: number };
    src: string;
  }) => unknown;
  readonly MultiMarker: new (options: {
    map: TMapMapInstance;
    styles: Record<string, unknown>;
    geometries: readonly TMapMarkerGeometry[];
  }) => TMapMultiMarker;
}

declare global {
  interface Window {
    TMap?: TMapNamespace;
    _TMapSecurityConfig?: { serviceHost: string };
  }
}

let sdkPromise: Promise<TMapNamespace> | null = null;

export function loadTencentMapSdk(): Promise<TMapNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('地图只能在浏览器中加载'));
  }
  if (window.TMap) return Promise.resolve(window.TMap);
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise<TMapNamespace>((resolve, reject) => {
    try {
      // Must happen before the SDK script tag is created.
      window._TMapSecurityConfig = { serviceHost: TMAP_PROXY_SERVICE_HOST };

      const existing = document.querySelector<HTMLScriptElement>('script[data-lifemuseum-tmap="true"]');
      const script = existing ?? document.createElement('script');
      if (!existing) {
        script.dataset.lifemuseumTmap = 'true';
        script.src = TMAP_SDK_URL;
        script.async = true;
        document.head.appendChild(script);
      }

      const cleanup = () => {
        window.clearTimeout(timeoutId);
        script.removeEventListener('load', loaded);
        script.removeEventListener('error', failed);
      };
      const loaded = () => {
        cleanup();
        if (window.TMap) resolve(window.TMap);
        else reject(new Error('地图 SDK 已加载，但 TMap 不可用'));
      };
      const failed = () => {
        cleanup();
        reject(new Error('合规地图代理不可用，已切换到本地列表'));
      };

      script.addEventListener('load', loaded);
      script.addEventListener('error', failed);
      const timeoutId = window.setTimeout(() => {
        cleanup();
        reject(new Error('地图 SDK 加载超时，已切换到本地列表'));
      }, 15_000);
    } catch (cause) {
      reject(cause instanceof Error ? cause : new Error('地图初始化失败'));
    }
  }).catch((cause: unknown) => {
    sdkPromise = null;
    throw cause;
  });

  return sdkPromise;
}

export interface RegionalMapPoint {
  readonly id: string;
  readonly state: GeoRelationState;
  readonly lat: number;
  readonly lng: number;
}

export interface RegionalMapHandle {
  focus(point: RegionalMapPoint): void;
  setPoints(points: readonly RegionalMapPoint[]): void;
  destroy(): void;
}

const MARKER_COLORS: Record<GeoRelationState, string> = {
  visited: '#b23a2b',
  lived: '#7c5cc4',
  planned_next: '#b8862b',
  want_to_go: '#2f6f9e',
  not_interested: '#867f75',
};

function markerSource(color: string): string {
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="36" viewBox="0 0 28 36">',
    `<path d="M14 1C7.4 1 2 6.4 2 13.1 2 23 14 35 14 35s12-12 12-21.9C26 6.4 20.6 1 14 1Z" fill="${color}" stroke="#fff" stroke-width="2"/>`,
    '<circle cx="14" cy="13" r="4.2" fill="#fff"/>',
    '</svg>',
  ].join('');
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** China-mainland display fallback; not a boundary or survey reference. */
const DEFAULT_CENTER = { lat: 35.86166, lng: 104.195397 };

export function createRegionalMap(
  container: HTMLElement,
  TMap: TMapNamespace,
  points: readonly RegionalMapPoint[],
  onSelect: (id: string) => void,
): RegionalMapHandle {
  const primary = points[0];
  const map = new TMap.Map(container, {
    center: new TMap.LatLng(primary?.lat ?? DEFAULT_CENTER.lat, primary?.lng ?? DEFAULT_CENTER.lng),
    zoom: primary ? 10 : 4,
  });

  const styles = Object.fromEntries(
    Object.entries(MARKER_COLORS).map(([state, color]) => [
      state,
      new TMap.MarkerStyle({
        width: 28,
        height: 36,
        anchor: { x: 14, y: 34 },
        src: markerSource(color),
      }),
    ]),
  );

  const toGeometries = (items: readonly RegionalMapPoint[]): TMapMarkerGeometry[] =>
    items.map((point) => ({
      id: point.id,
      styleId: point.state,
      position: new TMap.LatLng(point.lat, point.lng),
    }));

  const markers = new TMap.MultiMarker({
    map,
    styles,
    geometries: toGeometries(points),
  });
  markers.on('click', (event) => {
    if (event.geometry?.id) onSelect(event.geometry.id);
  });

  return {
    focus(point) {
      map.setCenter(new TMap.LatLng(point.lat, point.lng));
      map.setZoom(12);
    },
    setPoints(nextPoints) {
      markers.setGeometries?.(toGeometries(nextPoints));
    },
    destroy() {
      markers.destroy?.();
      map.destroy?.();
    },
  };
}
