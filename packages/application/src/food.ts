import type {
  LocalStore,
  MediaAssetPort,
  MediaBindingRepository,
  MediaFilePort,
  MediaRole,
  MemoryRepository,
} from '@lifemuseum/contracts';
import {
  normalizeFoodMetadata,
  type CulinaryPalette,
  type FoodKind,
  type FoodRecordMetadata,
  type FoodRelationState,
  type Memory,
} from '@lifemuseum/domain';
import { importMedia } from './media';

export interface FoodPorts {
  readonly store: LocalStore;
  readonly memories: MemoryRepository;
  readonly mediaAssets: MediaAssetPort;
  readonly mediaBindings: MediaBindingRepository;
  newId(): string;
  now(): number;
}

export interface FoodEntry {
  readonly id: string;
  readonly museumId: string;
  readonly title: string;
  readonly note: string | null;
  readonly occurredAt: number;
  readonly timezoneId: string;
  readonly metadata: FoodRecordMetadata;
  readonly media: readonly {
    readonly bindingId: string;
    readonly assetId: string;
    readonly role: MediaRole;
    readonly caption: string | null;
  }[];
}

export interface SaveFoodEntryInput {
  readonly museumId: string;
  readonly entryId?: string;
  readonly title: string;
  readonly note?: string | null;
  readonly occurredAt?: number;
  readonly timezoneId: string;
  readonly catalogId?: string | null;
  readonly foodKind?: FoodKind;
  readonly cuisine?: string | null;
  readonly cityOrPlace?: string | null;
  readonly companion?: string | null;
  readonly flavorTags?: readonly string[];
  readonly relationState?: FoodRelationState;
  readonly rating?: number | null;
  readonly palette?: CulinaryPalette;
  readonly ingredients?: readonly string[];
  readonly recipeSteps?: readonly string[];
}

function toFoodEntry(
  memory: Memory,
  bindings: readonly { id: string; assetId: string; role: MediaRole; caption: string | null }[],
): FoodEntry {
  return {
    id: memory.id,
    museumId: memory.museumId,
    title: memory.title?.trim() || '未命名风味记录',
    note: memory.summary,
    occurredAt: memory.occurredAtStart ?? 0,
    timezoneId: memory.timezoneId ?? 'Asia/Shanghai',
    metadata: normalizeFoodMetadata(memory.extension),
    media: bindings.map((b) => ({
      bindingId: b.id,
      assetId: b.assetId,
      role: b.role,
      caption: b.caption,
    })),
  };
}

/** Creates or updates a personal culinary taste / private recipe entry in hall 'food'. */
export async function saveFoodEntry(
  ports: FoodPorts,
  input: SaveFoodEntryInput,
): Promise<FoodEntry> {
  const title = input.title.trim();
  if (!title || title.length > 200) {
    throw new RangeError('请填写 1 至 200 字的菜品或店名');
  }
  const note = input.note?.trim() || null;
  if (note && note.length > 20_000) {
    throw new RangeError('味蕾手记最多 20000 字');
  }

  let existing: Memory | null = null;
  if (input.entryId) {
    existing = await ports.memories.findById(input.entryId);
    if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'food') {
      throw new Error('该风味记录不存在或已移入垃圾箱');
    }
  } else if (input.catalogId) {
    const all = await ports.memories.listForMuseum(input.museumId, { hallCode: 'food', trashed: false });
    existing = all.find((m) => normalizeFoodMetadata(m.extension).catalogId === input.catalogId) ?? null;
  }

  const prev = existing ? normalizeFoodMetadata(existing.extension) : null;
  const metadata = normalizeFoodMetadata({
    catalogId: input.catalogId !== undefined ? input.catalogId : prev?.catalogId ?? null,
    foodKind: input.foodKind ?? prev?.foodKind ?? 'restaurant',
    cuisine: input.cuisine !== undefined ? input.cuisine : prev?.cuisine ?? null,
    cityOrPlace: input.cityOrPlace !== undefined ? input.cityOrPlace : prev?.cityOrPlace ?? null,
    companion: input.companion !== undefined ? input.companion : prev?.companion ?? null,
    flavorTags: input.flavorTags !== undefined ? input.flavorTags : prev?.flavorTags ?? [],
    relationState: input.relationState ?? prev?.relationState ?? 'tasted',
    rating: input.rating !== undefined ? input.rating : prev?.rating ?? null,
    palette: input.palette ?? prev?.palette ?? 'saffron_bistro',
    ingredients: input.ingredients !== undefined ? input.ingredients : prev?.ingredients ?? [],
    recipeSteps: input.recipeSteps !== undefined ? input.recipeSteps : prev?.recipeSteps ?? [],
  });

  const memory: Memory = {
    id: existing?.id ?? ports.newId(),
    museumId: input.museumId,
    hallCode: 'food',
    title,
    summary: note !== null || input.note !== undefined ? note : (existing?.summary ?? null),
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

  const bindings = await ports.mediaBindings.listForEntity('memory', memory.id);
  return toFoodEntry(memory, bindings);
}

export async function importFoodMedia<Source>(
  ports: FoodPorts,
  input: {
    readonly museumId: string;
    readonly entryId: string;
    readonly source: Source;
    readonly files: MediaFilePort<Source>;
    readonly role?: MediaRole;
  },
): Promise<{ assetId: string; reused: boolean }> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'food') {
    throw new Error('该风味记录不存在或已移入垃圾箱');
  }
  const { asset, reused } = await importMedia(input.museumId, input.source, input.files, ports.mediaAssets);
  await ports.store.transaction(async (tx) => {
    const bindings = await ports.mediaBindings.listForEntity('memory', input.entryId);
    if (bindings.some((b) => b.assetId === asset.id)) return;
    await ports.mediaBindings.attach({
      id: ports.newId(),
      museumId: input.museumId,
      assetId: asset.id,
      entityType: 'memory',
      entityId: input.entryId,
      role: input.role ?? 'attachment',
      sortOrder: bindings.length,
    }, tx);
  });
  return { assetId: asset.id, reused };
}

export async function listFoodEntries(
  ports: Pick<FoodPorts, 'memories' | 'mediaBindings'>,
  museumId: string,
  options?: { readonly trashed?: boolean },
): Promise<readonly FoodEntry[]> {
  const rows = await ports.memories.listForMuseum(museumId, {
    hallCode: 'food',
    trashed: options?.trashed === true,
  });
  const filtered = rows.filter((m) => m.extension?.kind === 'food_entry');
  const entries = await Promise.all(
    filtered.map(async (memory) => {
      const bindings = await ports.mediaBindings.listForEntity('memory', memory.id);
      return toFoodEntry(memory, bindings);
    }),
  );
  return entries.sort((a, b) => b.occurredAt - a.occurredAt);
}

export async function setFoodEntryTrashed(
  ports: Pick<FoodPorts, 'store' | 'memories'>,
  input: { readonly museumId: string; readonly entryId: string; readonly trashed: boolean },
): Promise<void> {
  await ports.store.transaction(async (tx) => {
    const existing = await ports.memories.findById(input.entryId, true);
    if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'food') {
      throw new Error('风味记录不存在');
    }
    await ports.memories.setTrashed(existing.id, input.trashed, tx);
  });
}
