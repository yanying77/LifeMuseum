import type {
  LocalStore,
  MediaAssetPort,
  MediaBindingRepository,
  MediaFilePort,
  MediaRole,
  MemoryRepository,
} from '@lifemuseum/contracts';
import {
  normalizeLifeMetadata,
  type LifeAtmosphere,
  type LifeFacet,
  type LifeRecordMetadata,
  type Memory,
} from '@lifemuseum/domain';
import { importMedia } from './media';

export interface LifePorts {
  readonly store: LocalStore;
  readonly memories: MemoryRepository;
  readonly mediaAssets: MediaAssetPort;
  readonly mediaBindings: MediaBindingRepository;
  newId(): string;
  now(): number;
}

export interface LifeEntry {
  readonly id: string;
  readonly museumId: string;
  readonly title: string;
  readonly body: string | null;
  readonly occurredAt: number;
  readonly metadata: LifeRecordMetadata;
  readonly media: readonly { assetId: string; role: MediaRole; caption: string | null }[];
}

export interface SaveLifeEntryInput {
  readonly museumId: string;
  readonly entryId?: string;
  readonly catalogId?: string | null;
  readonly title: string;
  readonly body?: string | null;
  readonly facet?: LifeFacet;
  readonly spaceOrPlace?: string | null;
  readonly atmosphere?: LifeAtmosphere;
  readonly seasonOrTime?: string | null;
  readonly ritualFrequency?: string | null;
  readonly cherished?: boolean;
  readonly occurredAt?: number;
  readonly timezoneId: string;
}

async function hydrateLife(
  ports: Pick<LifePorts, 'mediaBindings'>,
  memory: Memory,
): Promise<LifeEntry> {
  const bindings = await ports.mediaBindings.listForEntity('memory', memory.id);
  return {
    id: memory.id,
    museumId: memory.museumId,
    title: memory.title ?? (memory.summary?.slice(0, 28) || '日常切片'),
    body: memory.summary,
    occurredAt: memory.occurredAtStart ?? 0,
    metadata: normalizeLifeMetadata(memory.extension),
    media: bindings.map((b) => ({ assetId: b.assetId, role: b.role, caption: b.caption })),
  };
}

/**
 * Lists all Hall 20 Life vignettes, seamlessly adopting standalone `hallCode === 'life'`
 * quick memories written via the global "+ 记录" button so no everyday note is orphaned.
 */
export async function listLifeEntries(
  ports: Pick<LifePorts, 'memories' | 'mediaBindings'>,
  museumId: string,
  options?: { readonly trashed?: boolean },
): Promise<readonly LifeEntry[]> {
  const rows = await ports.memories.listForMuseum(museumId, {
    hallCode: 'life',
    trashed: options?.trashed ?? false,
  });
  const matching = rows.filter((m) => !m.extension?.kind || m.extension.kind === 'life_entry');
  const hydrated = await Promise.all(matching.map((m) => hydrateLife(ports, m)));
  return hydrated.sort((a, b) => b.occurredAt - a.occurredAt);
}

export async function saveLifeEntry(
  ports: LifePorts,
  input: SaveLifeEntryInput,
): Promise<LifeEntry> {
  const title = input.title.trim();
  if (!title || title.length > 160) {
    throw new RangeError('生活记录标题需在 1 至 160 字以内');
  }
  const body = input.body?.trim() ? input.body.trim().slice(0, 12_000) : null;

  let existing: Memory | null = null;
  if (input.entryId) {
    const found = await ports.memories.findById(input.entryId, true);
    if (found && found.museumId === input.museumId && found.hallCode === 'life') {
      existing = found;
    }
  } else if (input.catalogId) {
    const all = await ports.memories.listForMuseum(input.museumId, { hallCode: 'life', trashed: false });
    existing = all.find(
      (m) => m.extension?.kind === 'life_entry' && m.extension.catalogId === input.catalogId,
    ) ?? null;
  }

  const prev = existing ? normalizeLifeMetadata(existing.extension) : null;
  const metadata = normalizeLifeMetadata({
    facet: input.facet ?? prev?.facet,
    spaceOrPlace: input.spaceOrPlace !== undefined ? input.spaceOrPlace : prev?.spaceOrPlace,
    atmosphere: input.atmosphere ?? prev?.atmosphere,
    seasonOrTime: input.seasonOrTime !== undefined ? input.seasonOrTime : prev?.seasonOrTime,
    ritualFrequency: input.ritualFrequency !== undefined ? input.ritualFrequency : prev?.ritualFrequency,
    cherished: input.cherished !== undefined ? input.cherished : (prev?.cherished ?? false),
    catalogId: input.catalogId !== undefined ? input.catalogId : prev?.catalogId,
  });

  const memory: Memory = {
    id: existing?.id ?? ports.newId(),
    museumId: input.museumId,
    hallCode: 'life',
    title,
    summary: body !== null ? body : (existing?.summary ?? null),
    occurredAtStart: input.occurredAt ?? existing?.occurredAtStart ?? ports.now(),
    occurredAtEnd: null,
    timezoneId: input.timezoneId.trim() || existing?.timezoneId || 'Asia/Shanghai',
    precision: 'exact',
    visibility: 'private',
    extension: { ...metadata },
  };

  await ports.store.transaction(async (tx) => {
    await ports.memories.save(memory, tx);
  });
  return hydrateLife(ports, memory);
}

export async function importLifeMedia<Source>(
  ports: LifePorts,
  input: {
    readonly museumId: string;
    readonly entryId: string;
    readonly source: Source;
    readonly files: MediaFilePort<Source>;
    readonly caption?: string;
  },
): Promise<{ assetId: string; reused: boolean }> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'life') {
    throw new Error('生活记录不存在或已移入回收站');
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

export async function setLifeEntryTrashed(
  ports: Pick<LifePorts, 'store' | 'memories'>,
  input: { readonly museumId: string; readonly entryId: string; readonly trashed: boolean },
): Promise<void> {
  await ports.store.transaction(async (tx) => {
    const existing = await ports.memories.findById(input.entryId, true);
    if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'life') {
      throw new Error('生活记录不存在或不属于当前博物馆');
    }
    await ports.memories.setTrashed(existing.id, input.trashed, tx);
  });
}
