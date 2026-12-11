import type { TimelineEntry, TravelTimelineEntry } from '@lifemuseum/application';
import type { GeoUnit, UserGeoRelation } from '@lifemuseum/domain';

export type ExhibitionRoom = 'lobby' | 'cinema' | 'travel';
export interface PlaceExhibit { id: string; name: string; visits: number; travelIds: readonly string[] }
export interface ExhibitionSnapshot {
  cinema: readonly TimelineEntry[];
  travel: readonly TravelTimelineEntry[];
  places: readonly PlaceExhibit[];
}

export const ROOM_LABELS: Record<ExhibitionRoom, string> = {
  lobby: '展馆大厅', cinema: '放映厅', travel: '旅行展台',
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

export function formatViewingDate(timestamp: number): string {
  return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium' }).format(timestamp);
}
