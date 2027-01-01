import type {
  LocalStore,
  MediaAssetPort,
  MediaBindingRepository,
  MediaFilePort,
  MediaRole,
  MemoryRepository,
} from '@lifemuseum/contracts';
import {
  isObjectHallCode,
  normalizeObjectMetadata,
  type AcquisitionSource,
  type Memory,
  type ObjectHallCode,
  type ObjectPossessionStatus,
  type ObjectProvenanceStep,
  type ObjectRecordMetadata,
  type SpecimenPalette,
} from '@lifemuseum/domain';
import { importMedia } from './media';

export interface ObjectPorts {
  readonly store: LocalStore;
  readonly memories: MemoryRepository;
  readonly mediaAssets: MediaAssetPort;
  readonly mediaBindings: MediaBindingRepository;
  newId(): string;
  now(): number;
}

export interface ObjectEntry {
  readonly id: string;
  readonly museumId: string;
  readonly hallCode: ObjectHallCode;
  readonly title: string;
  readonly story: string | null;
  readonly recordedAt: number;
  readonly metadata: ObjectRecordMetadata;
  readonly media: readonly { assetId: string; role: MediaRole; caption: string | null }[];
}

export interface SaveObjectEntryInput {
  readonly museumId: string;
  readonly hallCode: ObjectHallCode;
  readonly entryId?: string;
  readonly catalogId?: string | null;
  readonly title: string;
  readonly story?: string | null;
  readonly category?: string;
  readonly brandOrMaker?: string | null;
  readonly modelOrSpec?: string | null;
  readonly styleOrEra?: string | null;
  readonly collectionSet?: string | null;
  readonly acquiredYear?: number | null;
  readonly acquisitionSource?: AcquisitionSource;
  readonly status?: ObjectPossessionStatus;
  readonly signaturePiece?: boolean;
  readonly palette?: SpecimenPalette;
  readonly provenance?: readonly ObjectProvenanceStep[];
  readonly recordedAt?: number;
  readonly timezoneId: string;
}

async function hydrateObject(
  ports: Pick<ObjectPorts, 'mediaBindings'>,
  memory: Memory,
): Promise<ObjectEntry> {
  const hallCode: ObjectHallCode = isObjectHallCode(memory.hallCode) ? memory.hallCode : 'collection';
  const bindings = await ports.mediaBindings.listForEntity('memory', memory.id);
  return {
    id: memory.id,
    museumId: memory.museumId,
    hallCode,
    title: memory.title ?? '器物档案',
    story: memory.summary,
    recordedAt: memory.occurredAtStart ?? 0,
    metadata: normalizeObjectMetadata(hallCode, memory.extension),
    media: bindings.map((b) => ({ assetId: b.assetId, role: b.role, caption: b.caption })),
  };
}

export async function listObjectEntries(
  ports: Pick<ObjectPorts, 'memories' | 'mediaBindings'>,
  museumId: string,
  options?: { readonly hallCode?: ObjectHallCode; readonly trashed?: boolean },
): Promise<readonly ObjectEntry[]> {
  const trashed = options?.trashed ?? false;
  const targets: readonly ObjectHallCode[] = options?.hallCode
    ? [options.hallCode]
    : ['fashion', 'collection', 'technology'];

  const lists = await Promise.all(
    targets.map((code) => ports.memories.listForMuseum(museumId, { hallCode: code, trashed })),
  );
  const matching = lists
    .flat()
    .filter((m) => isObjectHallCode(m.hallCode) && m.extension?.kind === 'object_entry');
  const hydrated = await Promise.all(matching.map((m) => hydrateObject(ports, m)));
  return hydrated.sort((a, b) => b.recordedAt - a.recordedAt);
}

export async function saveObjectEntry(
  ports: ObjectPorts,
  input: SaveObjectEntryInput,
): Promise<ObjectEntry> {
  const title = input.title.trim();
  if (!title || title.length > 160) {
    throw new RangeError('器物名称需在 1 至 160 字以内');
  }
  const story = input.story?.trim() ? input.story.trim().slice(0, 12_000) : null;

  let existing: Memory | null = null;
  if (input.entryId) {
    const found = await ports.memories.findById(input.entryId, true);
    if (found && found.museumId === input.museumId && isObjectHallCode(found.hallCode)) {
      existing = found;
    }
  } else if (input.catalogId) {
    const all = await ports.memories.listForMuseum(input.museumId, { hallCode: input.hallCode, trashed: false });
    existing = all.find(
      (m) => m.extension?.kind === 'object_entry' && m.extension.catalogId === input.catalogId,
    ) ?? null;
  }

  const prev = existing ? normalizeObjectMetadata(input.hallCode, existing.extension) : null;
  const metadata = normalizeObjectMetadata(input.hallCode, {
    category: input.category ?? prev?.category,
    brandOrMaker: input.brandOrMaker !== undefined ? input.brandOrMaker : prev?.brandOrMaker,
    modelOrSpec: input.modelOrSpec !== undefined ? input.modelOrSpec : prev?.modelOrSpec,
    styleOrEra: input.styleOrEra !== undefined ? input.styleOrEra : prev?.styleOrEra,
    collectionSet: input.collectionSet !== undefined ? input.collectionSet : prev?.collectionSet,
    acquiredYear: input.acquiredYear !== undefined ? input.acquiredYear : prev?.acquiredYear,
    acquisitionSource: input.acquisitionSource ?? prev?.acquisitionSource,
    status: input.status ?? prev?.status,
    signaturePiece: input.signaturePiece !== undefined ? input.signaturePiece : (prev?.signaturePiece ?? false),
    palette: input.palette ?? prev?.palette,
    catalogId: input.catalogId !== undefined ? input.catalogId : prev?.catalogId,
    provenance: input.provenance ?? prev?.provenance ?? [],
  });

  const memory: Memory = {
    id: existing?.id ?? ports.newId(),
    museumId: input.museumId,
    hallCode: input.hallCode,
    title,
    summary: story !== null ? story : (existing?.summary ?? null),
    occurredAtStart: input.recordedAt ?? existing?.occurredAtStart ?? ports.now(),
    occurredAtEnd: null,
    timezoneId: input.timezoneId.trim() || existing?.timezoneId || 'Asia/Shanghai',
    precision: 'exact',
    visibility: 'private',
    extension: { ...metadata },
  };

  await ports.store.transaction(async (tx) => {
    await ports.memories.save(memory, tx);
  });
  return hydrateObject(ports, memory);
}

export async function addObjectProvenanceStep(
  ports: ObjectPorts,
  input: {
    readonly museumId: string;
    readonly entryId: string;
    readonly dateLabel: string;
    readonly eventLabel: string;
    readonly note?: string | null;
  },
): Promise<ObjectEntry> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || !isObjectHallCode(existing.hallCode)) {
    throw new Error('器物档案不存在或已移入回收站');
  }
  const eventLabel = input.eventLabel.trim();
  if (!eventLabel || eventLabel.length > 80) {
    throw new RangeError('流转节点标题需在 1 至 80 字以内');
  }
  const prev = normalizeObjectMetadata(existing.hallCode, existing.extension);
  const step: ObjectProvenanceStep = {
    id: ports.newId(),
    dateLabel: input.dateLabel.trim().slice(0, 32) || new Date(ports.now()).toISOString().slice(0, 10),
    eventLabel,
    note: input.note?.trim().slice(0, 240) || null,
  };
  const nextMeta = normalizeObjectMetadata(existing.hallCode, {
    ...prev,
    provenance: [step, ...prev.provenance],
  });
  const updated: Memory = { ...existing, extension: { ...nextMeta } };
  await ports.store.transaction(async (tx) => {
    await ports.memories.save(updated, tx);
  });
  return hydrateObject(ports, updated);
}

export async function removeObjectProvenanceStep(
  ports: ObjectPorts,
  input: { readonly museumId: string; readonly entryId: string; readonly stepId: string },
): Promise<ObjectEntry> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || !isObjectHallCode(existing.hallCode)) {
    throw new Error('器物档案不存在或已移入回收站');
  }
  const prev = normalizeObjectMetadata(existing.hallCode, existing.extension);
  const nextMeta = normalizeObjectMetadata(existing.hallCode, {
    ...prev,
    provenance: prev.provenance.filter((s) => s.id !== input.stepId),
  });
  const updated: Memory = { ...existing, extension: { ...nextMeta } };
  await ports.store.transaction(async (tx) => {
    await ports.memories.save(updated, tx);
  });
  return hydrateObject(ports, updated);
}

export async function importObjectMedia<Source>(
  ports: ObjectPorts,
  input: {
    readonly museumId: string;
    readonly entryId: string;
    readonly source: Source;
    readonly files: MediaFilePort<Source>;
    readonly caption?: string;
  },
): Promise<{ assetId: string; reused: boolean }> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || !isObjectHallCode(existing.hallCode)) {
    throw new Error('器物档案不存在或已移入回收站');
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

export async function setObjectEntryTrashed(
  ports: Pick<ObjectPorts, 'store' | 'memories'>,
  input: { readonly museumId: string; readonly entryId: string; readonly trashed: boolean },
): Promise<void> {
  await ports.store.transaction(async (tx) => {
    const existing = await ports.memories.findById(input.entryId, true);
    if (!existing || existing.museumId !== input.museumId || !isObjectHallCode(existing.hallCode)) {
      throw new Error('器物档案不存在或不属于当前博物馆');
    }
    await ports.memories.setTrashed(existing.id, input.trashed, tx);
  });
}
