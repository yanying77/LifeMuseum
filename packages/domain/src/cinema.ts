/** Content types shared by the fixture catalog and the cinema halls. */
export type WorkType = 'movie' | 'series' | 'anime' | 'variety' | 'documentary' | 'short_drama';

export const WORK_TYPES: readonly WorkType[] = [
  'movie', 'series', 'anime', 'variety', 'documentary', 'short_drama',
];

export type WorkRelationState = 'watched' | 'watching' | 'want_to_watch' | 'paused' | 'dropped';

export const WORK_RELATION_STATES: readonly WorkRelationState[] = [
  'watched', 'watching', 'want_to_watch', 'paused', 'dropped',
];

export type ProgressKind = 'complete' | 'partial' | 'episode' | 'rewatch';

export type SpoilerLevel = 'none' | 'contains_spoilers';

export interface CatalogWork {
  readonly id: string;
  readonly workType: WorkType;
  readonly title: string;
  readonly originalTitle: string | null;
  readonly releaseYear: number | null;
  readonly providerNamespace: string | null;
  readonly providerExternalId: string | null;
  readonly sourceType: 'fixture' | 'licensed_provider' | 'user';
  readonly ownerProfileId: string | null;
}

export interface UserWorkRelation {
  readonly id: string;
  readonly museumId: string;
  readonly catalogWorkId: string;
  readonly relationState: WorkRelationState;
  readonly personalRating: number | null;
  readonly personalNote: string | null;
  readonly firstDate: string | null;
  readonly lastDate: string | null;
  readonly visibility: 'private' | 'link_only' | 'discoverable';
}

export interface ViewingEvent {
  readonly id: string;
  readonly relationId: string;
  readonly memoryId: string | null;
  readonly watchedAt: number;
  readonly timezoneId: string;
  readonly progressKind: ProgressKind;
  readonly progressValue: string | null;
  readonly venue: string | null;
  readonly companionNote: string | null;
  readonly reviewText: string | null;
  readonly spoilerLevel: SpoilerLevel;
}

export interface Memory {
  readonly id: string;
  readonly museumId: string;
  readonly hallCode: string;
  readonly title: string | null;
  readonly summary: string | null;
  readonly occurredAtStart: number | null;
  readonly occurredAtEnd: number | null;
  readonly timezoneId: string | null;
  readonly precision: 'exact' | 'day' | 'month' | 'year' | 'unknown';
  readonly visibility: 'private' | 'link_only' | 'discoverable';
  readonly extension?: Record<string, unknown> | null;
}

export function createUserWork(input: {
  id: string;
  title: string;
  workType: WorkType;
  ownerProfileId: string;
  originalTitle?: string | null;
  releaseYear?: number | null;
}): CatalogWork {
  const title = input.title.trim();
  if (!title || title.length > 300) throw new RangeError('Work title must contain between 1 and 300 characters');
  if (!WORK_TYPES.includes(input.workType)) throw new RangeError(`Unsupported work type: ${input.workType}`);
  if (input.releaseYear !== null && input.releaseYear !== undefined) {
    if (!Number.isInteger(input.releaseYear) || input.releaseYear < 1800 || input.releaseYear > 3000) {
      throw new RangeError('Release year is out of range');
    }
  }
  return {
    id: input.id,
    workType: input.workType,
    title,
    originalTitle: input.originalTitle ?? null,
    releaseYear: input.releaseYear ?? null,
    providerNamespace: null,
    providerExternalId: null,
    sourceType: 'user',
    ownerProfileId: input.ownerProfileId,
  };
}

export function fixtureWork(input: {
  id: string;
  title: string;
  workType: WorkType;
  releaseYear: number | null;
}): CatalogWork {
  const namespace = 'fixture';
  const separator = input.id.indexOf(':');
  return {
    id: input.id,
    workType: input.workType,
    title: input.title.trim(),
    originalTitle: null,
    releaseYear: input.releaseYear,
    providerNamespace: namespace,
    providerExternalId: separator >= 0 ? input.id.slice(separator + 1) : input.id,
    sourceType: 'fixture',
    ownerProfileId: null,
  };
}

export function createWorkRelation(input: {
  id: string;
  museumId: string;
  catalogWorkId: string;
  relationState: WorkRelationState;
}): UserWorkRelation {
  if (!WORK_RELATION_STATES.includes(input.relationState)) {
    throw new RangeError(`Unsupported relation state: ${input.relationState}`);
  }
  return {
    id: input.id,
    museumId: input.museumId,
    catalogWorkId: input.catalogWorkId,
    relationState: input.relationState,
    personalRating: null,
    personalNote: null,
    firstDate: null,
    lastDate: null,
    visibility: 'private',
  };
}

export function createViewingEvent(input: {
  id: string;
  relationId: string;
  watchedAt: number;
  timezoneId: string;
  progressKind?: ProgressKind;
  progressValue?: string | null;
  venue?: string | null;
  companionNote?: string | null;
  reviewText?: string | null;
  spoilerLevel?: SpoilerLevel;
}): ViewingEvent {
  if (!Number.isSafeInteger(input.watchedAt) || input.watchedAt <= 0) {
    throw new RangeError('A viewing event needs a valid watch time');
  }
  if (!input.timezoneId.trim()) throw new RangeError('A viewing event needs a timezone');
  return {
    id: input.id,
    relationId: input.relationId,
    memoryId: null,
    watchedAt: input.watchedAt,
    timezoneId: input.timezoneId.trim(),
    progressKind: input.progressKind ?? 'complete',
    progressValue: input.progressValue ?? null,
    venue: input.venue ?? null,
    companionNote: input.companionNote ?? null,
    reviewText: input.reviewText ?? null,
    spoilerLevel: input.spoilerLevel ?? 'none',
  };
}

export function createCinemaMemory(input: {
  id: string;
  museumId: string;
  watchedAt: number;
  timezoneId: string;
  title?: string | null;
  summary?: string | null;
}): Memory {
  return {
    id: input.id,
    museumId: input.museumId,
    hallCode: 'cinema',
    title: input.title ?? null,
    summary: input.summary ?? null,
    occurredAtStart: input.watchedAt,
    occurredAtEnd: null,
    timezoneId: input.timezoneId,
    precision: 'exact',
    visibility: 'private',
  };
}
