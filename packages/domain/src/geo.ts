export type GeoLevel =
  | 'world'
  | 'country'
  | 'province'
  | 'state'
  | 'prefecture'
  | 'city'
  | 'district'
  | 'place';

export type GeoRelationState = 'visited' | 'lived' | 'planned_next' | 'want_to_go' | 'not_interested';

export interface GeoCoordinates {
  readonly lat: number;
  readonly lng: number;
}

/** Approximate display coordinates. GCJ-02 is required for map providers in China. */
export interface GeoUnit {
  readonly id: string;
  readonly parentId: string | null;
  readonly level: GeoLevel;
  readonly name: string;
  readonly nameNormalized: string;
  readonly countryCode: string | null;
  readonly providerNamespace: string | null;
  readonly providerExternalId: string | null;
  readonly coordinates: GeoCoordinates | null;
  readonly dataVersion: string | null;
}

export interface UserGeoRelation {
  readonly id: string;
  readonly museumId: string;
  readonly geoUnitId: string;
  readonly relationState: GeoRelationState;
  readonly firstDate: string | null;
  readonly lastDate: string | null;
  readonly visitCount: number;
  readonly note: string | null;
}

const GEO_LEVELS: readonly GeoLevel[] = [
  'world', 'country', 'province', 'state', 'prefecture', 'city', 'district', 'place',
];

export const GEO_RELATION_STATES: readonly GeoRelationState[] = [
  'visited', 'lived', 'planned_next', 'want_to_go', 'not_interested',
];

export function isGeoLevel(value: string): value is GeoLevel {
  return GEO_LEVELS.includes(value as GeoLevel);
}

export function isGeoRelationState(value: string): value is GeoRelationState {
  return GEO_RELATION_STATES.includes(value as GeoRelationState);
}

function normaliseDate(value: string | null): string | null {
  if (value === null) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new RangeError('Geo relation dates must use YYYY-MM-DD');
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new RangeError('Geo relation date is not a real calendar date');
  }
  return value;
}

function normaliseCoordinates(value: GeoCoordinates | null): GeoCoordinates | null {
  if (value === null) return null;
  if (!Number.isFinite(value.lat) || value.lat < -90 || value.lat > 90) {
    throw new RangeError('Geo latitude must be between -90 and 90');
  }
  if (!Number.isFinite(value.lng) || value.lng < -180 || value.lng > 180) {
    throw new RangeError('Geo longitude must be between -180 and 180');
  }
  return { lat: value.lat, lng: value.lng };
}

export function createGeoUnit(input: Omit<GeoUnit, 'nameNormalized'> & { nameNormalized?: string }): GeoUnit {
  const name = input.name.trim();
  if (!name || name.length > 120) throw new RangeError('Geo unit name must contain 1 to 120 characters');
  if (!isGeoLevel(input.level)) throw new RangeError(`Unsupported geo level: ${input.level}`);
  if (input.parentId === input.id) throw new RangeError('Geo unit cannot be its own parent');
  if (input.providerNamespace && !input.providerExternalId) {
    throw new RangeError('Provider-backed geo units require an external id');
  }
  return {
    id: input.id,
    parentId: input.parentId,
    level: input.level,
    name,
    nameNormalized: (input.nameNormalized ?? name).trim().toLocaleLowerCase('zh-CN'),
    countryCode: input.countryCode,
    providerNamespace: input.providerNamespace,
    providerExternalId: input.providerExternalId,
    coordinates: normaliseCoordinates(input.coordinates),
    dataVersion: input.dataVersion,
  };
}

export function createUserGeoRelation(input: {
  id: string;
  museumId: string;
  geoUnitId: string;
  relationState: GeoRelationState;
  firstDate?: string | null;
  lastDate?: string | null;
  visitCount?: number;
  note?: string | null;
}): UserGeoRelation {
  if (!isGeoRelationState(input.relationState)) {
    throw new RangeError(`Unsupported geo relation state: ${input.relationState}`);
  }
  const visitCount = input.visitCount ?? 0;
  if (!Number.isSafeInteger(visitCount) || visitCount < 0) {
    throw new RangeError('Geo relation visit count must be a non-negative integer');
  }
  const note = input.note?.trim() ? input.note.trim().slice(0, 2000) : null;
  const firstDate = normaliseDate(input.firstDate ?? null);
  const lastDate = normaliseDate(input.lastDate ?? null);
  if (firstDate && lastDate && lastDate < firstDate) {
    throw new RangeError('Geo relation last date cannot precede first date');
  }
  return {
    id: input.id,
    museumId: input.museumId,
    geoUnitId: input.geoUnitId,
    relationState: input.relationState,
    firstDate,
    lastDate,
    visitCount,
    note,
  };
}
