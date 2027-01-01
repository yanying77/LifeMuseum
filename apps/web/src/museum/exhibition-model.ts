import type {
  FoodEntry,
  GameEntry,
  LifeLightBoardItem,
  MusicEntry,
  NovelEntry,
  StudioWorkEntry,
  TimelineEntry,
  TravelTimelineEntry,
} from '@lifemuseum/application';
import type {
  ActivityRelationState,
  GeoUnit,
  LifeLightHallCode,
  LifeLightLevel,
  UserGeoRelation,
} from '@lifemuseum/domain';

export type ExhibitionRoom =
  | 'lobby'
  | 'cinema'
  | 'novel'
  | 'music'
  | 'gaming'
  | 'travel'
  | 'food'
  | 'lifelight'
  | 'studio';
export interface PlaceExhibit { id: string; name: string; visits: number; travelIds: readonly string[] }
export interface LifeLightExhibit {
  readonly id: string;
  readonly name: string;
  readonly hallCode: LifeLightHallCode;
  readonly historicalPresence: number;
  readonly currentVitality: number;
  readonly recordCount: number;
  readonly level: LifeLightLevel;
  readonly relationState: ActivityRelationState | null;
}
export interface ExhibitionSnapshot {
  cinema: readonly TimelineEntry[];
  novel: readonly NovelEntry[];
  music: readonly MusicEntry[];
  gaming: readonly GameEntry[];
  travel: readonly TravelTimelineEntry[];
  food: readonly FoodEntry[];
  places: readonly PlaceExhibit[];
  lifelight: readonly LifeLightBoardItem[];
  lights: readonly LifeLightExhibit[];
  studio: readonly StudioWorkEntry[];
  hallMemoryCounts: Readonly<Record<string, number>>;
}

export const ROOM_LABELS: Record<ExhibitionRoom, string> = {
  lobby: '展馆大厅',
  cinema: '放映厅',
  novel: '小说书房',
  music: '音乐唱片室',
  gaming: '街机卡带室',
  travel: '旅行展台',
  food: '风味手帐台',
  lifelight: '生命之光',
  studio: '光影画廊',
};

/** An exhibit collection, not geographic positioning or inferred visit counts. */
export function buildPlaceExhibits(
  trips: readonly TravelTimelineEntry[],
  relations: readonly UserGeoRelation[],
  units: readonly GeoUnit[],
): readonly PlaceExhibit[] {
  const result = new Map<string, { id: string; name: string; travelIds: Set<string>; visits: number }>();
  const names = new Map(units.map((unit) => [unit.id, unit.name]));
  for (const trip of trips) {
    for (const visit of trip.visits) {
      const entry = result.get(visit.geoUnitId) ?? {
        id: visit.geoUnitId, name: visit.placeName, travelIds: new Set<string>(), visits: 0,
      };
      entry.travelIds.add(trip.event.id);
      result.set(entry.id, entry);
    }
  }
  for (const relation of relations) {
    if (relation.relationState !== 'visited' && relation.relationState !== 'lived') continue;
    if (!names.has(relation.geoUnitId)) continue;
    const entry = result.get(relation.geoUnitId) ?? {
      id: relation.geoUnitId, name: names.get(relation.geoUnitId)!, travelIds: new Set<string>(), visits: 0,
    };
    entry.visits = Math.max(entry.visits, relation.visitCount);
    result.set(entry.id, entry);
  }
  return [...result.values()].map((place) => ({ ...place, travelIds: [...place.travelIds] }));
}

/** Projects only real user-lit or spark activities onto the 3D LifeLight wall; never fabricates lights. */
export function buildLifeLightExhibits(items: readonly LifeLightBoardItem[]): readonly LifeLightExhibit[] {
  return items
    .filter((item) => item.light.level !== 'unlit')
    .map((item) => ({
      id: item.activity.id,
      name: item.activity.name,
      hallCode: item.activity.hallCode,
      historicalPresence: item.light.historicalPresence,
      currentVitality: item.light.currentVitality,
      recordCount: item.light.recordCount,
      level: item.light.level,
      relationState: item.relation?.relationState ?? null,
    }));
}

export function formatViewingDate(timestamp: number): string {
  return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium' }).format(timestamp);
}
