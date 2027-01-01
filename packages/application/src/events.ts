import type {
  LocalStore,
  MediaAssetPort,
  MediaBindingRepository,
  MediaFilePort,
  MediaRole,
  MemoryRepository,
} from '@lifemuseum/contracts';
import {
  normalizeEventMetadata,
  type EventCategory,
  type EventRecordMetadata,
  type Memory,
  type TicketFoilPalette,
} from '@lifemuseum/domain';
import { importMedia } from './media';

export interface EventPorts {
  readonly store: LocalStore;
  readonly memories: MemoryRepository;
  readonly mediaAssets: MediaAssetPort;
  readonly mediaBindings: MediaBindingRepository;
  newId(): string;
  now(): number;
}

export interface EventEntry {
  readonly id: string;
  readonly museumId: string;
  readonly title: string;
  readonly reflection: string | null;
  readonly occurredAt: number;
  readonly metadata: EventRecordMetadata;
  readonly media: readonly { assetId: string; role: MediaRole; caption: string | null }[];
}

export interface SaveEventEntryInput {
  readonly museumId: string;
  readonly entryId?: string;
  readonly catalogId?: string | null;
  readonly title: string;
  readonly reflection?: string | null;
  readonly category?: EventCategory;
  readonly eventSeries?: string | null;
  readonly venue?: string | null;
  readonly city?: string | null;
  readonly seatOrZone?: string | null;
  readonly ticketSerial?: string | null;
  readonly companion?: string | null;
  readonly dateLabel?: string | null;
  readonly highlightMoment?: string | null;
  readonly memorable?: boolean;
  readonly foil?: TicketFoilPalette;
  readonly occurredAt?: number;
  readonly timezoneId: string;
}

async function hydrateEvent(
  ports: Pick<EventPorts, 'mediaBindings'>,
  memory: Memory,
): Promise<EventEntry> {
  const bindings = await ports.mediaBindings.listForEntity('memory', memory.id);
  return {
    id: memory.id,
    museumId: memory.museumId,
    title: memory.title ?? '现场纪念',
    reflection: memory.summary,
    occurredAt: memory.occurredAtStart ?? 0,
    metadata: normalizeEventMetadata(memory.extension),
    media: bindings.map((b) => ({ assetId: b.assetId, role: b.role, caption: b.caption })),
  };
}

export async function listEventEntries(
  ports: Pick<EventPorts, 'memories' | 'mediaBindings'>,
  museumId: string,
  options?: { readonly trashed?: boolean },
): Promise<readonly EventEntry[]> {
  const rows = await ports.memories.listForMuseum(museumId, {
    hallCode: 'events',
    trashed: options?.trashed ?? false,
  });
  const matching = rows.filter((m) => m.extension?.kind === 'event_entry');
  const hydrated = await Promise.all(matching.map((m) => hydrateEvent(ports, m)));
  return hydrated.sort((a, b) => b.occurredAt - a.occurredAt);
}

function buildDefaultSerial(now: number, id: string): string {
  const year = new Date(now).getFullYear();
  const tail = id.replace(/[^a-zA-Z0-9]/g, '').slice(-5).toUpperCase().padStart(5, '0');
  return `LM-${year}-${tail}`;
}

export async function saveEventEntry(
  ports: EventPorts,
  input: SaveEventEntryInput,
): Promise<EventEntry> {
  const title = input.title.trim();
  if (!title || title.length > 160) {
    throw new RangeError('活动名称需在 1 至 160 字以内');
  }
  const reflection = input.reflection?.trim() ? input.reflection.trim().slice(0, 12_000) : null;

  let existing: Memory | null = null;
  if (input.entryId) {
    const found = await ports.memories.findById(input.entryId, true);
    if (found && found.museumId === input.museumId && found.hallCode === 'events') {
      existing = found;
    }
  } else if (input.catalogId) {
    const all = await ports.memories.listForMuseum(input.museumId, { hallCode: 'events', trashed: false });
    existing = all.find(
      (m) => m.extension?.kind === 'event_entry' && m.extension.catalogId === input.catalogId,
    ) ?? null;
  }

  const now = ports.now();
  const id = existing?.id ?? ports.newId();
  const prev = existing ? normalizeEventMetadata(existing.extension) : null;
  const dateLabel = input.dateLabel !== undefined
    ? input.dateLabel
    : (prev?.dateLabel ?? new Date(input.occurredAt ?? existing?.occurredAtStart ?? now).toISOString().slice(0, 10));
  const parsedDateMs = dateLabel && /^\d{4}-\d{2}-\d{2}$/.test(dateLabel.trim())
    ? Date.parse(`${dateLabel.trim()}T12:00:00Z`)
    : null;
  const occurredAt = input.occurredAt
    ?? (parsedDateMs && Number.isFinite(parsedDateMs) ? parsedDateMs : null)
    ?? existing?.occurredAtStart
    ?? now;

  const metadata = normalizeEventMetadata({
    category: input.category ?? prev?.category,
    eventSeries: input.eventSeries !== undefined ? input.eventSeries : prev?.eventSeries,
    venue: input.venue !== undefined ? input.venue : prev?.venue,
    city: input.city !== undefined ? input.city : prev?.city,
    seatOrZone: input.seatOrZone !== undefined ? input.seatOrZone : prev?.seatOrZone,
    ticketSerial: input.ticketSerial !== undefined
      ? (input.ticketSerial?.trim() || buildDefaultSerial(occurredAt, id))
      : (prev?.ticketSerial ?? buildDefaultSerial(occurredAt, id)),
    companion: input.companion !== undefined ? input.companion : prev?.companion,
    dateLabel,
    highlightMoment: input.highlightMoment !== undefined ? input.highlightMoment : prev?.highlightMoment,
    memorable: input.memorable !== undefined ? input.memorable : (prev?.memorable ?? false),
    foil: input.foil ?? prev?.foil,
    catalogId: input.catalogId !== undefined ? input.catalogId : prev?.catalogId,
  });

  const memory: Memory = {
    id,
    museumId: input.museumId,
    hallCode: 'events',
    title,
    summary: reflection !== null ? reflection : (existing?.summary ?? null),
    occurredAtStart: occurredAt,
    occurredAtEnd: null,
    timezoneId: input.timezoneId.trim() || existing?.timezoneId || 'Asia/Shanghai',
    precision: 'exact',
    visibility: 'private',
    extension: { ...metadata },
  };

  await ports.store.transaction(async (tx) => {
    await ports.memories.save(memory, tx);
  });
  return hydrateEvent(ports, memory);
}

export async function importEventMedia<Source>(
  ports: EventPorts,
  input: {
    readonly museumId: string;
    readonly entryId: string;
    readonly source: Source;
    readonly files: MediaFilePort<Source>;
    readonly caption?: string;
  },
): Promise<{ assetId: string; reused: boolean }> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'events') {
    throw new Error('活动票根不存在或已移入回收站');
  }
  const { asset, reused } = await importMedia(input.museumId, input.source, input.files, ports.mediaAssets);
  await ports.store.transaction(async (tx) => {
    const bindings = await ports.mediaBindings.listForEntity('memory', existing.id);
    if (bindings.some((b) => b.assetId === asset.id)) return;
    await ports.mediaBindings.attach({
      id: ports.newId(),
      museumId: input.museumId,
      assetId: asset.id,
      entityType: 'memory',
      entityId: existing.id,
      role: 'attachment',
      sortOrder: bindings.length,
      caption: input.caption,
    }, tx);
  });
  return { assetId: asset.id, reused };
}

export async function setEventEntryTrashed(
  ports: Pick<EventPorts, 'store' | 'memories'>,
  input: { readonly museumId: string; readonly entryId: string; readonly trashed: boolean },
): Promise<void> {
  await ports.store.transaction(async (tx) => {
    const existing = await ports.memories.findById(input.entryId, true);
    if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'events') {
      throw new Error('活动票根不存在或不属于当前博物馆');
    }
    await ports.memories.setTrashed(existing.id, input.trashed, tx);
  });
}
