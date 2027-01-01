import type {
  LocalStore,
  MediaAssetPort,
  MediaBindingRepository,
  MediaFilePort,
  MediaRole,
  MemoryRepository,
} from '@lifemuseum/contracts';
import {
  normalizeWorkMetadata,
  type Memory,
  type WorkBadgePalette,
  type WorkProjectItem,
  type WorkRecordMetadata,
  type WorkStage,
} from '@lifemuseum/domain';
import { importMedia } from './media';

export interface WorkPorts {
  readonly store: LocalStore;
  readonly memories: MemoryRepository;
  readonly mediaAssets: MediaAssetPort;
  readonly mediaBindings: MediaBindingRepository;
  newId(): string;
  now(): number;
}

export interface WorkEntry {
  readonly id: string;
  readonly museumId: string;
  readonly title: string;
  readonly reflection: string | null;
  readonly recordedAt: number;
  readonly metadata: WorkRecordMetadata;
  readonly media: readonly { assetId: string; role: MediaRole; caption: string | null }[];
}

export interface SaveWorkEntryInput {
  readonly museumId: string;
  readonly entryId?: string;
  readonly catalogId?: string | null;
  readonly title: string;
  readonly reflection?: string | null;
  readonly organization?: string | null;
  readonly roleTitle?: string;
  readonly industry?: string;
  readonly stage?: WorkStage;
  readonly cityOrMode?: string | null;
  readonly periodStart?: string | null;
  readonly periodEnd?: string | null;
  readonly current?: boolean;
  readonly highlightAchievement?: string | null;
  readonly palette?: WorkBadgePalette;
  readonly projects?: readonly WorkProjectItem[];
  readonly timezoneId: string;
}

async function hydrateWork(
  ports: Pick<WorkPorts, 'mediaBindings'>,
  memory: Memory,
): Promise<WorkEntry> {
  const bindings = await ports.mediaBindings.listForEntity('memory', memory.id);
  return {
    id: memory.id,
    museumId: memory.museumId,
    title: memory.title ?? '职业篇章',
    reflection: memory.summary,
    recordedAt: memory.occurredAtStart ?? 0,
    metadata: normalizeWorkMetadata(memory.extension),
    media: bindings.map((b) => ({ assetId: b.assetId, role: b.role, caption: b.caption })),
  };
}

export async function listWorkEntries(
  ports: Pick<WorkPorts, 'memories' | 'mediaBindings'>,
  museumId: string,
  options?: { readonly trashed?: boolean },
): Promise<readonly WorkEntry[]> {
  const rows = await ports.memories.listForMuseum(museumId, {
    hallCode: 'work',
    trashed: options?.trashed ?? false,
  });
  const matching = rows.filter((m) => m.extension?.kind === 'work_entry');
  const hydrated = await Promise.all(matching.map((m) => hydrateWork(ports, m)));
  return hydrated.sort((a, b) => Number(b.metadata.current) - Number(a.metadata.current) || b.recordedAt - a.recordedAt);
}

export async function saveWorkEntry(
  ports: WorkPorts,
  input: SaveWorkEntryInput,
): Promise<WorkEntry> {
  const title = input.title.trim();
  if (!title || title.length > 160) {
    throw new RangeError('职业篇章标题需在 1 至 160 字以内');
  }
  const reflection = input.reflection?.trim() ? input.reflection.trim().slice(0, 12_000) : null;

  let existing: Memory | null = null;
  if (input.entryId) {
    const found = await ports.memories.findById(input.entryId, true);
    if (found && found.museumId === input.museumId && found.hallCode === 'work') {
      existing = found;
    }
  } else if (input.catalogId) {
    const all = await ports.memories.listForMuseum(input.museumId, { hallCode: 'work', trashed: false });
    existing = all.find(
      (m) => m.extension?.kind === 'work_entry' && m.extension.catalogId === input.catalogId,
    ) ?? null;
  }

  const prev = existing ? normalizeWorkMetadata(existing.extension) : null;
  const metadata = normalizeWorkMetadata({
    organization: input.organization !== undefined ? input.organization : prev?.organization,
    roleTitle: input.roleTitle ?? prev?.roleTitle ?? title,
    industry: input.industry ?? prev?.industry,
    stage: input.stage ?? prev?.stage,
    cityOrMode: input.cityOrMode !== undefined ? input.cityOrMode : prev?.cityOrMode,
    periodStart: input.periodStart !== undefined ? input.periodStart : prev?.periodStart,
    periodEnd: input.periodEnd !== undefined ? input.periodEnd : prev?.periodEnd,
    current: input.current !== undefined ? input.current : (prev?.current ?? false),
    highlightAchievement: input.highlightAchievement !== undefined ? input.highlightAchievement : prev?.highlightAchievement,
    palette: input.palette ?? prev?.palette,
    catalogId: input.catalogId !== undefined ? input.catalogId : prev?.catalogId,
    projects: input.projects ?? prev?.projects ?? [],
  });

  const startYearMatch = metadata.periodStart?.match(/^(\d{4})/);
  const parsedStart = startYearMatch ? Date.parse(`${startYearMatch[1]}-06-01T00:00:00Z`) : null;

  const memory: Memory = {
    id: existing?.id ?? ports.newId(),
    museumId: input.museumId,
    hallCode: 'work',
    title,
    summary: reflection !== null ? reflection : (existing?.summary ?? null),
    occurredAtStart: existing?.occurredAtStart ?? (parsedStart && Number.isFinite(parsedStart) ? parsedStart : ports.now()),
    occurredAtEnd: null,
    timezoneId: input.timezoneId.trim() || existing?.timezoneId || 'Asia/Shanghai',
    precision: 'exact',
    visibility: 'private',
    extension: { ...metadata },
  };

  await ports.store.transaction(async (tx) => {
    await ports.memories.save(memory, tx);
  });
  return hydrateWork(ports, memory);
}

export async function addWorkProject(
  ports: WorkPorts,
  input: {
    readonly museumId: string;
    readonly entryId: string;
    readonly name: string;
    readonly yearOrPeriod?: string | null;
    readonly outcome?: string | null;
  },
): Promise<WorkEntry> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'work') {
    throw new Error('职业篇章不存在或已移入回收站');
  }
  const name = input.name.trim();
  if (!name || name.length > 100) throw new RangeError('项目名称需在 1 至 100 字以内');
  const prev = normalizeWorkMetadata(existing.extension);
  const project: WorkProjectItem = {
    id: ports.newId(),
    name,
    yearOrPeriod: input.yearOrPeriod?.trim().slice(0, 40) || null,
    outcome: input.outcome?.trim().slice(0, 240) || null,
  };
  const nextMeta = normalizeWorkMetadata({ ...prev, projects: [project, ...prev.projects] });
  const updated: Memory = { ...existing, extension: { ...nextMeta } };
  await ports.store.transaction(async (tx) => {
    await ports.memories.save(updated, tx);
  });
  return hydrateWork(ports, updated);
}

export async function removeWorkProject(
  ports: WorkPorts,
  input: { readonly museumId: string; readonly entryId: string; readonly projectId: string },
): Promise<WorkEntry> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'work') {
    throw new Error('职业篇章不存在或已移入回收站');
  }
  const prev = normalizeWorkMetadata(existing.extension);
  const nextMeta = normalizeWorkMetadata({
    ...prev,
    projects: prev.projects.filter((p) => p.id !== input.projectId),
  });
  const updated: Memory = { ...existing, extension: { ...nextMeta } };
  await ports.store.transaction(async (tx) => {
    await ports.memories.save(updated, tx);
  });
  return hydrateWork(ports, updated);
}

export async function importWorkMedia<Source>(
  ports: WorkPorts,
  input: {
    readonly museumId: string;
    readonly entryId: string;
    readonly source: Source;
    readonly files: MediaFilePort<Source>;
    readonly caption?: string;
  },
): Promise<{ assetId: string; reused: boolean }> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'work') {
    throw new Error('职业篇章不存在或已移入回收站');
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

export async function setWorkEntryTrashed(
  ports: Pick<WorkPorts, 'store' | 'memories'>,
  input: { readonly museumId: string; readonly entryId: string; readonly trashed: boolean },
): Promise<void> {
  await ports.store.transaction(async (tx) => {
    const existing = await ports.memories.findById(input.entryId, true);
    if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'work') {
      throw new Error('职业篇章不存在或不属于当前博物馆');
    }
    await ports.memories.setTrashed(existing.id, input.trashed, tx);
  });
}
