/**
 * 17 活动 (events) — Live events, exhibitions, concerts, sports, expos & ceremonies.
 * Stored cleanly in memory.extension_json with collector ticket-stub metadata.
 */

export type EventCategory =
  | 'music_live'
  | 'exhibition'
  | 'sports_match'
  | 'expo_theme'
  | 'lecture_workshop'
  | 'community'
  | 'ceremony';

export const EVENT_CATEGORIES: readonly { readonly code: EventCategory; readonly label: string; readonly badge: string }[] = [
  { code: 'music_live', label: '音乐现场', badge: 'LIVE' },
  { code: 'exhibition', label: '展览与文化', badge: 'EXPO' },
  { code: 'sports_match', label: '体育赛事', badge: 'MATCH' },
  { code: 'expo_theme', label: '漫展与主题展', badge: 'FEST' },
  { code: 'lecture_workshop', label: '课程与讲座', badge: 'TALK' },
  { code: 'community', label: '社群与公益', badge: 'GUILD' },
  { code: 'ceremony', label: '庆典与仪式', badge: 'GALA' },
] as const;

export const EVENT_CATEGORY_LABELS: Readonly<Record<EventCategory, string>> = {
  music_live: '音乐现场',
  exhibition: '展览与文化',
  sports_match: '体育赛事',
  expo_theme: '漫展与主题展',
  lecture_workshop: '课程与讲座',
  community: '社群与公益',
  ceremony: '庆典与仪式',
};

export type TicketFoilPalette = 'gold' | 'crimson' | 'emerald' | 'cobalt' | 'violet' | 'ivory';

export interface EventRecordMetadata {
  readonly kind: 'event_entry';
  readonly category: EventCategory;
  readonly eventSeries: string | null;
  readonly venue: string | null;
  readonly city: string | null;
  readonly seatOrZone: string | null;
  readonly ticketSerial: string | null;
  readonly companion: string | null;
  readonly dateLabel: string | null;
  readonly highlightMoment: string | null;
  readonly memorable: boolean;
  readonly foil: TicketFoilPalette;
  readonly catalogId: string | null;
}

const VALID_CATEGORIES = new Set<string>(EVENT_CATEGORIES.map((c) => c.code));
const VALID_FOILS = new Set<string>(['gold', 'crimson', 'emerald', 'cobalt', 'violet', 'ivory']);

function trimOpt(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.trim();
  return cleaned ? cleaned.slice(0, max) : null;
}

export function normalizeEventMetadata(raw?: Record<string, unknown> | null): EventRecordMetadata {
  const input = raw ?? {};
  const category = typeof input.category === 'string' && VALID_CATEGORIES.has(input.category)
    ? (input.category as EventCategory)
    : 'exhibition';
  const foil = typeof input.foil === 'string' && VALID_FOILS.has(input.foil)
    ? (input.foil as TicketFoilPalette)
    : category === 'music_live'
      ? 'violet'
      : category === 'sports_match'
        ? 'emerald'
        : category === 'ceremony'
          ? 'crimson'
          : 'gold';

  return {
    kind: 'event_entry',
    category,
    eventSeries: trimOpt(input.eventSeries, 80),
    venue: trimOpt(input.venue, 100),
    city: trimOpt(input.city, 60),
    seatOrZone: trimOpt(input.seatOrZone, 60),
    ticketSerial: trimOpt(input.ticketSerial, 40),
    companion: trimOpt(input.companion, 80),
    dateLabel: trimOpt(input.dateLabel, 32),
    highlightMoment: trimOpt(input.highlightMoment, 240),
    memorable: Boolean(input.memorable),
    foil,
    catalogId: trimOpt(input.catalogId, 80),
  };
}
