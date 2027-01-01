import type {
  LocalStore,
  MediaAssetPort,
  MediaBindingRepository,
  MediaFilePort,
  MediaRole,
  MemoryRepository,
} from '@lifemuseum/contracts';
import {
  normalizePetMetadata,
  type Memory,
  type PetCompanionStage,
  type PetMedallionPalette,
  type PetMomentItem,
  type PetRecordMetadata,
  type PetSpecies,
} from '@lifemuseum/domain';
import { importMedia } from './media';

export interface PetPorts {
  readonly store: LocalStore;
  readonly memories: MemoryRepository;
  readonly mediaAssets: MediaAssetPort;
  readonly mediaBindings: MediaBindingRepository;
  newId(): string;
  now(): number;
}

export interface PetEntry {
  readonly id: string;
  readonly museumId: string;
  readonly name: string;
  readonly story: string | null;
  readonly recordedAt: number;
  readonly metadata: PetRecordMetadata;
  readonly media: readonly { assetId: string; role: MediaRole; caption: string | null }[];
}

export interface SavePetEntryInput {
  readonly museumId: string;
  readonly entryId?: string;
  readonly catalogId?: string | null;
  readonly name: string;
  readonly story?: string | null;
  readonly nickname?: string | null;
  readonly species?: PetSpecies;
  readonly breedOrColor?: string | null;
  readonly stage?: PetCompanionStage;
  readonly metDate?: string | null;
  readonly birthdayLabel?: string | null;
  readonly memorialDate?: string | null;
  readonly traits?: readonly string[];
  readonly favoriteThing?: string | null;
  readonly palette?: PetMedallionPalette;
  readonly moments?: readonly PetMomentItem[];
  readonly timezoneId: string;
}

async function hydratePet(
  ports: Pick<PetPorts, 'mediaBindings'>,
  memory: Memory,
): Promise<PetEntry> {
  const bindings = await ports.mediaBindings.listForEntity('memory', memory.id);
  return {
    id: memory.id,
    museumId: memory.museumId,
    name: memory.title ?? '小伙伴',
    story: memory.summary,
    recordedAt: memory.occurredAtStart ?? 0,
    metadata: normalizePetMetadata(memory.extension),
    media: bindings.map((b) => ({ assetId: b.assetId, role: b.role, caption: b.caption })),
  };
}

export async function listPetEntries(
  ports: Pick<PetPorts, 'memories' | 'mediaBindings'>,
  museumId: string,
  options?: { readonly trashed?: boolean },
): Promise<readonly PetEntry[]> {
  const rows = await ports.memories.listForMuseum(museumId, {
    hallCode: 'pets',
    trashed: options?.trashed ?? false,
  });
  const matching = rows.filter((m) => m.extension?.kind === 'pet_entry');
  const hydrated = await Promise.all(matching.map((m) => hydratePet(ports, m)));
  return hydrated.sort((a, b) => b.recordedAt - a.recordedAt);
}

export async function savePetEntry(
  ports: PetPorts,
  input: SavePetEntryInput,
): Promise<PetEntry> {
  const name = input.name.trim();
  if (!name || name.length > 80) {
    throw new RangeError('宠物名字需在 1 至 80 字以内');
  }
  const story = input.story?.trim() ? input.story.trim().slice(0, 12_000) : null;

  let existing: Memory | null = null;
  if (input.entryId) {
    const found = await ports.memories.findById(input.entryId, true);
    if (found && found.museumId === input.museumId && found.hallCode === 'pets') {
      existing = found;
    }
  } else if (input.catalogId) {
    const all = await ports.memories.listForMuseum(input.museumId, { hallCode: 'pets', trashed: false });
    existing = all.find(
      (m) => m.extension?.kind === 'pet_entry' && m.extension.catalogId === input.catalogId,
    ) ?? null;
  }

  const prev = existing ? normalizePetMetadata(existing.extension) : null;
  const metadata = normalizePetMetadata({
    nickname: input.nickname !== undefined ? input.nickname : prev?.nickname,
    species: input.species ?? prev?.species,
    breedOrColor: input.breedOrColor !== undefined ? input.breedOrColor : prev?.breedOrColor,
    stage: input.stage ?? prev?.stage,
    metDate: input.metDate !== undefined ? input.metDate : prev?.metDate,
    birthdayLabel: input.birthdayLabel !== undefined ? input.birthdayLabel : prev?.birthdayLabel,
    memorialDate: input.memorialDate !== undefined ? input.memorialDate : prev?.memorialDate,
    traits: input.traits !== undefined ? input.traits : (prev?.traits ?? []),
    favoriteThing: input.favoriteThing !== undefined ? input.favoriteThing : prev?.favoriteThing,
    palette: input.palette ?? prev?.palette,
    catalogId: input.catalogId !== undefined ? input.catalogId : prev?.catalogId,
    moments: input.moments ?? prev?.moments ?? [],
  });

  const memory: Memory = {
    id: existing?.id ?? ports.newId(),
    museumId: input.museumId,
    hallCode: 'pets',
    title: name,
    summary: story !== null ? story : (existing?.summary ?? null),
    occurredAtStart: existing?.occurredAtStart ?? ports.now(),
    occurredAtEnd: null,
    timezoneId: input.timezoneId.trim() || existing?.timezoneId || 'Asia/Shanghai',
    precision: 'exact',
    visibility: 'private',
    extension: { ...metadata },
  };

  await ports.store.transaction(async (tx) => {
    await ports.memories.save(memory, tx);
  });
  return hydratePet(ports, memory);
}

export async function addPetMoment(
  ports: PetPorts,
  input: {
    readonly museumId: string;
    readonly entryId: string;
    readonly dateLabel: string;
    readonly kind?: 'daily' | 'milestone' | 'memorial';
    readonly title: string;
    readonly note?: string | null;
  },
): Promise<PetEntry> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'pets') {
    throw new Error('宠物档案不存在或已移入回收站');
  }
  const title = input.title.trim();
  if (!title || title.length > 100) throw new RangeError('陪伴记录标题需在 1 至 100 字以内');
  const prev = normalizePetMetadata(existing.extension);
  const moment: PetMomentItem = {
    id: ports.newId(),
    dateLabel: input.dateLabel.trim().slice(0, 32) || new Date(ports.now()).toISOString().slice(0, 10),
    kind: input.kind ?? 'daily',
    title,
    note: input.note?.trim().slice(0, 300) || null,
  };
  const nextMeta = normalizePetMetadata({ ...prev, moments: [moment, ...prev.moments] });
  const updated: Memory = { ...existing, extension: { ...nextMeta } };
  await ports.store.transaction(async (tx) => {
    await ports.memories.save(updated, tx);
  });
  return hydratePet(ports, updated);
}

export async function removePetMoment(
  ports: PetPorts,
  input: { readonly museumId: string; readonly entryId: string; readonly momentId: string },
): Promise<PetEntry> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'pets') {
    throw new Error('宠物档案不存在或已移入回收站');
  }
  const prev = normalizePetMetadata(existing.extension);
  const nextMeta = normalizePetMetadata({
    ...prev,
    moments: prev.moments.filter((m) => m.id !== input.momentId),
  });
  const updated: Memory = { ...existing, extension: { ...nextMeta } };
  await ports.store.transaction(async (tx) => {
    await ports.memories.save(updated, tx);
  });
  return hydratePet(ports, updated);
}

export async function importPetMedia<Source>(
  ports: PetPorts,
  input: {
    readonly museumId: string;
    readonly entryId: string;
    readonly source: Source;
    readonly files: MediaFilePort<Source>;
    readonly caption?: string;
  },
): Promise<{ assetId: string; reused: boolean }> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'pets') {
    throw new Error('宠物档案不存在或已移入回收站');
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

export async function setPetEntryTrashed(
  ports: Pick<PetPorts, 'store' | 'memories'>,
  input: { readonly museumId: string; readonly entryId: string; readonly trashed: boolean },
): Promise<void> {
  await ports.store.transaction(async (tx) => {
    const existing = await ports.memories.findById(input.entryId, true);
    if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'pets') {
      throw new Error('宠物档案不存在或不属于当前博物馆');
    }
    await ports.memories.setTrashed(existing.id, input.trashed, tx);
  });
}
