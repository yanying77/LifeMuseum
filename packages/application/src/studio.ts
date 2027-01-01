import type {
  LocalStore,
  MediaAssetPort,
  MediaBindingRepository,
  MediaFilePort,
  MediaRole,
  MemoryRepository,
} from '@lifemuseum/contracts';
import {
  isStudioHallCode,
  normalizeStudioMetadata,
  type Memory,
  type StudioFrameStyle,
  type StudioHallCode,
  type StudioWorkMetadata,
} from '@lifemuseum/domain';
import { importMedia } from './media';

export interface StudioPorts {
  readonly store: LocalStore;
  readonly memories: MemoryRepository;
  readonly mediaAssets: MediaAssetPort;
  readonly mediaBindings: MediaBindingRepository;
  newId(): string;
  now(): number;
}

export interface StudioWorkEntry {
  readonly id: string;
  readonly museumId: string;
  readonly hallCode: StudioHallCode;
  readonly title: string;
  readonly story: string | null;
  readonly occurredAt: number;
  readonly timezoneId: string;
  readonly metadata: StudioWorkMetadata;
  readonly media: readonly {
    readonly bindingId: string;
    readonly assetId: string;
    readonly role: MediaRole;
    readonly caption: string | null;
  }[];
}

export interface CreateStudioWorkInput {
  readonly museumId: string;
  readonly hallCode: StudioHallCode;
  readonly title: string;
  readonly story?: string | null;
  readonly occurredAt?: number;
  readonly timezoneId: string;
  readonly theme?: string;
  readonly style?: string;
  readonly series?: string | null;
  readonly gearOrMedium?: string | null;
  readonly locationLabel?: string | null;
  readonly frameStyle?: StudioFrameStyle;
  readonly featured?: boolean;
  /** Zero-copy curation: bind already-imported museum MediaAsset IDs without duplicating file bytes. */
  readonly existingAssetIds?: readonly string[];
}

export interface UpdateStudioWorkInput {
  readonly museumId: string;
  readonly workId: string;
  readonly hallCode?: StudioHallCode;
  readonly title?: string;
  readonly story?: string | null;
  readonly occurredAt?: number;
  readonly theme?: string;
  readonly style?: string;
  readonly series?: string | null;
  readonly gearOrMedium?: string | null;
  readonly locationLabel?: string | null;
  readonly frameStyle?: StudioFrameStyle;
  readonly featured?: boolean;
}

function toStudioEntry(
  memory: Memory,
  bindings: readonly { id: string; assetId: string; role: MediaRole; caption: string | null }[],
): StudioWorkEntry {
  const hallCode: StudioHallCode = isStudioHallCode(memory.hallCode) ? memory.hallCode : 'photography';
  return {
    id: memory.id,
    museumId: memory.museumId,
    hallCode,
    title: memory.title?.trim() || (hallCode === 'photography' ? '无题摄影' : '无题创作'),
    story: memory.summary,
    occurredAt: memory.occurredAtStart ?? 0,
    timezoneId: memory.timezoneId ?? 'Asia/Shanghai',
    metadata: normalizeStudioMetadata(hallCode, memory.extension),
    media: bindings.map((b) => ({
      bindingId: b.id,
      assetId: b.assetId,
      role: b.role,
      caption: b.caption,
    })),
  };
}

/**
 * Curates a Photography or Art creation inside the museum.
 * Stores metadata in `memory.extension_json` and links `MediaAsset` via `MediaBinding`
 * (allowing zero-copy curation of existing Travel/Cinema/Timeline photos).
 */
export async function createStudioWork(
  ports: StudioPorts,
  input: CreateStudioWorkInput,
): Promise<StudioWorkEntry> {
  if (!isStudioHallCode(input.hallCode)) {
    throw new RangeError(`Unsupported studio hall: ${String(input.hallCode)}`);
  }
  const title = input.title.trim();
  if (!title || title.length > 200) {
    throw new RangeError('请填写 1 至 200 字的作品标题');
  }
  const story = input.story?.trim() || null;
  if (story && story.length > 20_000) {
    throw new RangeError('创作手记最多 20000 字');
  }
  const occurredAt = input.occurredAt ?? ports.now();
  if (!Number.isSafeInteger(occurredAt) || occurredAt <= 0) {
    throw new RangeError('请选择有效的拍摄或创作时间');
  }
  const timezoneId = input.timezoneId.trim() || 'Asia/Shanghai';
  const metadata = normalizeStudioMetadata(input.hallCode, {
    theme: input.theme,
    style: input.style,
    series: input.series ?? null,
    gearOrMedium: input.gearOrMedium ?? null,
    locationLabel: input.locationLabel ?? null,
    frameStyle: input.frameStyle,
    featured: input.featured ?? false,
  });

  const memory: Memory = {
    id: ports.newId(),
    museumId: input.museumId,
    hallCode: input.hallCode,
    title,
    summary: story,
    occurredAtStart: occurredAt,
    occurredAtEnd: null,
    timezoneId,
    precision: 'exact',
    visibility: 'private',
    extension: { ...metadata },
  };

  const uniqueAssets = [...new Set((input.existingAssetIds ?? []).filter(Boolean))];
  const createdBindings: { id: string; assetId: string; role: MediaRole; caption: string | null }[] = [];

  await ports.store.transaction(async (tx) => {
    await ports.memories.save(memory, tx);
    for (let i = 0; i < uniqueAssets.length; i += 1) {
      const assetId = uniqueAssets[i]!;
      const role: MediaRole = i === 0 ? 'cover' : 'attachment';
      const bindingId = await ports.mediaBindings.attach({
        id: ports.newId(),
        museumId: input.museumId,
        assetId,
        entityType: 'memory',
        entityId: memory.id,
        role,
        sortOrder: i,
      }, tx);
      createdBindings.push({ id: bindingId, assetId, role, caption: null });
    }
  });

  return toStudioEntry(memory, createdBindings);
}

export async function updateStudioWork(
  ports: StudioPorts,
  input: UpdateStudioWorkInput,
): Promise<StudioWorkEntry> {
  const existing = await ports.memories.findById(input.workId);
  if (!existing || existing.museumId !== input.museumId || !isStudioHallCode(existing.hallCode)) {
    throw new Error('作品不存在或已移入垃圾箱');
  }
  const hallCode = input.hallCode ?? existing.hallCode;
  if (!isStudioHallCode(hallCode)) {
    throw new RangeError(`Unsupported studio hall: ${String(hallCode)}`);
  }
  const nextTitle = input.title !== undefined ? input.title.trim() : (existing.title ?? '');
  if (!nextTitle || nextTitle.length > 200) {
    throw new RangeError('请填写 1 至 200 字的作品标题');
  }
  const nextStory = input.story !== undefined ? (input.story?.trim() || null) : existing.summary;
  if (nextStory && nextStory.length > 20_000) {
    throw new RangeError('创作手记最多 20000 字');
  }
  const currentMeta = normalizeStudioMetadata(hallCode, existing.extension);
  const nextMeta = normalizeStudioMetadata(hallCode, {
    theme: input.theme ?? currentMeta.theme,
    style: input.style ?? currentMeta.style,
    series: input.series !== undefined ? input.series : currentMeta.series,
    gearOrMedium: input.gearOrMedium !== undefined ? input.gearOrMedium : currentMeta.gearOrMedium,
    locationLabel: input.locationLabel !== undefined ? input.locationLabel : currentMeta.locationLabel,
    frameStyle: input.frameStyle ?? currentMeta.frameStyle,
    featured: input.featured ?? currentMeta.featured,
  });

  const updated: Memory = {
    ...existing,
    hallCode,
    title: nextTitle,
    summary: nextStory,
    occurredAtStart: input.occurredAt ?? existing.occurredAtStart,
    extension: { ...nextMeta },
  };

  await ports.store.transaction(async (tx) => {
    await ports.memories.save(updated, tx);
  });

  const bindings = await ports.mediaBindings.listForEntity('memory', updated.id);
  return toStudioEntry(updated, bindings);
}

export async function importStudioWorkMedia<Source>(
  ports: StudioPorts,
  input: {
    readonly museumId: string;
    readonly workId: string;
    readonly source: Source;
    readonly files: MediaFilePort<Source>;
    readonly role?: MediaRole;
    readonly caption?: string;
  },
): Promise<{ assetId: string; reused: boolean }> {
  const existing = await ports.memories.findById(input.workId);
  if (!existing || existing.museumId !== input.museumId) {
    throw new Error('作品不存在或已移入垃圾箱');
  }
  const { asset, reused } = await importMedia(
    input.museumId,
    input.source,
    input.files,
    ports.mediaAssets,
  );
  await ports.store.transaction(async (tx) => {
    const bindings = await ports.mediaBindings.listForEntity('memory', input.workId);
    if (bindings.some((binding) => binding.assetId === asset.id)) return;
    await ports.mediaBindings.attach({
      id: ports.newId(),
      museumId: input.museumId,
      assetId: asset.id,
      entityType: 'memory',
      entityId: input.workId,
      role: input.role ?? (bindings.length === 0 ? 'cover' : 'attachment'),
      sortOrder: bindings.length,
      caption: input.caption,
    }, tx);
  });
  return { assetId: asset.id, reused };
}

export async function listStudioWorks(
  ports: Pick<StudioPorts, 'memories' | 'mediaBindings'>,
  museumId: string,
  options?: { readonly hallCode?: StudioHallCode; readonly trashed?: boolean },
): Promise<readonly StudioWorkEntry[]> {
  const trashed = options?.trashed === true;
  const memories = options?.hallCode
    ? await ports.memories.listForMuseum(museumId, { hallCode: options.hallCode, trashed })
    : [
        ...(await ports.memories.listForMuseum(museumId, { hallCode: 'photography', trashed })),
        ...(await ports.memories.listForMuseum(museumId, { hallCode: 'art', trashed })),
      ];

  const entries = await Promise.all(
    memories.map(async (memory) => {
      const bindings = await ports.mediaBindings.listForEntity('memory', memory.id);
      return toStudioEntry(memory, bindings);
    }),
  );

  return entries.sort((a, b) => b.occurredAt - a.occurredAt);
}

export async function setStudioWorkTrashed(
  ports: Pick<StudioPorts, 'store' | 'memories'>,
  input: { readonly museumId: string; readonly workId: string; readonly trashed: boolean },
): Promise<void> {
  await ports.store.transaction(async (tx) => {
    const existing = await ports.memories.findById(input.workId, true);
    if (!existing || existing.museumId !== input.museumId || !isStudioHallCode(existing.hallCode)) {
      throw new Error('作品不存在或不属于当前博物馆');
    }
    await ports.memories.setTrashed(existing.id, input.trashed, tx);
  });
}
