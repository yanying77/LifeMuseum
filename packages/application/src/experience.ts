import type {
  LifeLightRepositories,
  LocalStore,
  MediaAssetPort,
  MediaBindingRepository,
  MediaFilePort,
  MediaRole,
  MemoryRepository,
} from '@lifemuseum/contracts';
import {
  normalizeEventMetadata,
  normalizeExperienceMetadata,
  normalizeGameMetadata,
  normalizeSelfIdentityMetadata,
  normalizeWishMetadata,
  normalizeWorkMetadata,
  type Activity,
  type ActivityRecord,
  type ExperienceKind,
  type ExperienceRecordMetadata,
  type Memory,
  type UserActivityRelation,
} from '@lifemuseum/domain';
import { importMedia } from './media';

export interface ExperiencePorts {
  readonly store: LocalStore;
  readonly memories: MemoryRepository;
  readonly mediaAssets: MediaAssetPort;
  readonly mediaBindings: MediaBindingRepository;
  newId(): string;
  now(): number;
}

export interface ExperienceProjectionPorts {
  readonly memories: MemoryRepository;
  readonly mediaBindings: MediaBindingRepository;
  readonly lifelight?: LifeLightRepositories;
}

export interface ExperienceEntry {
  readonly id: string;
  readonly museumId: string;
  readonly title: string;
  readonly story: string | null;
  readonly occurredAt: number;
  readonly metadata: ExperienceRecordMetadata;
  readonly media: readonly { assetId: string; role: MediaRole; caption: string | null }[];
}

export interface ProjectedExperienceItem {
  readonly id: string;
  readonly sourceKind: 'native' | 'self_era' | 'gaming' | 'lifelight' | 'work' | 'events' | 'wishes';
  readonly sourceBadge: string;
  readonly sourceRoute: string;
  readonly experienceKind: ExperienceKind;
  readonly title: string;
  readonly dateOrYearLabel: string;
  readonly subtitle: string | null;
  readonly takeaway: string | null;
  readonly sortYear: number;
  readonly nativeEntryId: string | null;
}

export interface SaveExperienceEntryInput {
  readonly museumId: string;
  readonly entryId?: string;
  readonly catalogId?: string | null;
  readonly title: string;
  readonly story?: string | null;
  readonly experienceKind?: ExperienceKind;
  readonly chapterOrEra?: string | null;
  readonly dateOrYearLabel?: string | null;
  readonly placeLabel?: string | null;
  readonly takeaway?: string | null;
  readonly landmark?: boolean;
  readonly occurredAt?: number;
  readonly timezoneId: string;
}

async function hydrateExperience(
  ports: Pick<ExperiencePorts, 'mediaBindings'>,
  memory: Memory,
): Promise<ExperienceEntry> {
  const bindings = await ports.mediaBindings.listForEntity('memory', memory.id);
  return {
    id: memory.id,
    museumId: memory.museumId,
    title: memory.title ?? '人生节点',
    story: memory.summary,
    occurredAt: memory.occurredAtStart ?? 0,
    metadata: normalizeExperienceMetadata(memory.extension),
    media: bindings.map((b) => ({ assetId: b.assetId, role: b.role, caption: b.caption })),
  };
}

export async function listExperienceEntries(
  ports: Pick<ExperiencePorts, 'memories' | 'mediaBindings'>,
  museumId: string,
  options?: { readonly trashed?: boolean },
): Promise<readonly ExperienceEntry[]> {
  const rows = await ports.memories.listForMuseum(museumId, {
    hallCode: 'experience',
    trashed: options?.trashed ?? false,
  });
  const matching = rows.filter((m) => m.extension?.kind === 'experience_entry');
  const hydrated = await Promise.all(matching.map((m) => hydrateExperience(ports, m)));
  return hydrated.sort((a, b) => b.occurredAt - a.occurredAt);
}

export async function saveExperienceEntry(
  ports: ExperiencePorts,
  input: SaveExperienceEntryInput,
): Promise<ExperienceEntry> {
  const title = input.title.trim();
  if (!title || title.length > 160) {
    throw new RangeError('人生经历标题需在 1 至 160 字以内');
  }
  const story = input.story?.trim() ? input.story.trim().slice(0, 12_000) : null;

  let existing: Memory | null = null;
  if (input.entryId) {
    const found = await ports.memories.findById(input.entryId, true);
    if (found && found.museumId === input.museumId && found.hallCode === 'experience') {
      existing = found;
    }
  } else if (input.catalogId) {
    const all = await ports.memories.listForMuseum(input.museumId, { hallCode: 'experience', trashed: false });
    existing = all.find(
      (m) => m.extension?.kind === 'experience_entry' && m.extension.catalogId === input.catalogId,
    ) ?? null;
  }

  const now = ports.now();
  const prev = existing ? normalizeExperienceMetadata(existing.extension) : null;
  const dateLabel = input.dateOrYearLabel !== undefined
    ? input.dateOrYearLabel
    : (prev?.dateOrYearLabel ?? new Date(input.occurredAt ?? existing?.occurredAtStart ?? now).toISOString().slice(0, 10));
  const yrMatch = dateLabel?.match(/^(\d{4})/);
  const parsedMs = dateLabel && /^\d{4}-\d{2}-\d{2}$/.test(dateLabel.trim())
    ? Date.parse(`${dateLabel.trim()}T12:00:00Z`)
    : yrMatch
      ? Date.parse(`${yrMatch[1]}-06-01T12:00:00Z`)
      : null;

  const metadata = normalizeExperienceMetadata({
    experienceKind: input.experienceKind ?? prev?.experienceKind,
    chapterOrEra: input.chapterOrEra !== undefined ? input.chapterOrEra : prev?.chapterOrEra,
    dateOrYearLabel: dateLabel,
    placeLabel: input.placeLabel !== undefined ? input.placeLabel : prev?.placeLabel,
    takeaway: input.takeaway !== undefined ? input.takeaway : prev?.takeaway,
    landmark: input.landmark !== undefined ? input.landmark : (prev?.landmark ?? true),
    catalogId: input.catalogId !== undefined ? input.catalogId : prev?.catalogId,
  });

  const memory: Memory = {
    id: existing?.id ?? ports.newId(),
    museumId: input.museumId,
    hallCode: 'experience',
    title,
    summary: story !== null ? story : (existing?.summary ?? null),
    occurredAtStart: input.occurredAt ?? (parsedMs && Number.isFinite(parsedMs) ? parsedMs : null) ?? existing?.occurredAtStart ?? now,
    occurredAtEnd: null,
    timezoneId: input.timezoneId.trim() || existing?.timezoneId || 'Asia/Shanghai',
    precision: 'exact',
    visibility: 'private',
    extension: { ...metadata },
  };

  await ports.store.transaction(async (tx) => {
    await ports.memories.save(memory, tx);
  });
  return hydrateExperience(ports, memory);
}

export async function importExperienceMedia<Source>(
  ports: ExperiencePorts,
  input: {
    readonly museumId: string;
    readonly entryId: string;
    readonly source: Source;
    readonly files: MediaFilePort<Source>;
    readonly caption?: string;
  },
): Promise<{ assetId: string; reused: boolean }> {
  const existing = await ports.memories.findById(input.entryId);
  if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'experience') {
    throw new Error('经历节点不存在或已移入回收站');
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

export async function setExperienceEntryTrashed(
  ports: Pick<ExperiencePorts, 'store' | 'memories'>,
  input: { readonly museumId: string; readonly entryId: string; readonly trashed: boolean },
): Promise<void> {
  await ports.store.transaction(async (tx) => {
    const existing = await ports.memories.findById(input.entryId, true);
    if (!existing || existing.museumId !== input.museumId || existing.hallCode !== 'experience') {
      throw new Error('经历节点不存在或不属于当前博物馆');
    }
    await ports.memories.setTrashed(existing.id, input.trashed, tx);
  });
}

function inferYear(label: string | null | undefined, fallbackMs: number): number {
  const m = label?.match(/(\d{4})/);
  if (m) return Number(m[1]);
  if (fallbackMs > 0) return new Date(fallbackMs).getFullYear();
  return new Date().getFullYear();
}

/**
 * Cross-Hall Milestone Projection (V1.1 §4.21 & §5.3):
 * Projects landmark life nodes, firsts, breakthroughs & fulfilled wishes from across the
 * museum alongside native Hall 21 turning-point plaques with ZERO database duplication.
 */
export async function listProjectedExperiences(
  ports: ExperienceProjectionPorts,
  museumId: string,
): Promise<readonly ProjectedExperienceItem[]> {
  const [allMemories, activities, actRelations, actRecords] = await Promise.all([
    ports.memories.listForMuseum(museumId, { trashed: false }),
    ports.lifelight ? ports.lifelight.activities.listAll() : Promise.resolve([] as readonly Activity[]),
    ports.lifelight ? ports.lifelight.relations.listForMuseum(museumId) : Promise.resolve([] as readonly UserActivityRelation[]),
    ports.lifelight ? ports.lifelight.records.listForMuseum(museumId, false) : Promise.resolve([] as readonly ActivityRecord[]),
  ]);

  const items: ProjectedExperienceItem[] = [];

  for (const row of allMemories) {
    const kind = row.extension?.kind;
    if (row.hallCode === 'experience' && kind === 'experience_entry') {
      const meta = normalizeExperienceMetadata(row.extension);
      const yr = inferYear(meta.dateOrYearLabel, row.occurredAtStart ?? 0);
      items.push({
        id: `native:${row.id}`,
        sourceKind: 'native',
        sourceBadge: '21 人生经历',
        sourceRoute: '/experience',
        experienceKind: meta.experienceKind,
        title: row.title ?? '人生节点',
        dateOrYearLabel: meta.dateOrYearLabel ?? String(yr),
        subtitle: [meta.chapterOrEra, meta.placeLabel].filter(Boolean).join(' · ') || row.summary,
        takeaway: meta.takeaway ?? row.summary,
        sortYear: yr,
        nativeEntryId: row.id,
      });
    } else if (row.hallCode === 'self' && kind === 'self_identity') {
      const selfMeta = normalizeSelfIdentityMetadata(row.extension);
      for (const era of selfMeta.eraMilestones) {
        items.push({
          id: `self_era:${era.id}`,
          sourceKind: 'self_era',
          sourceBadge: '01 馆长大事记',
          sourceRoute: '/self',
          experienceKind: 'pivotal_node',
          title: era.title,
          dateOrYearLabel: String(era.year),
          subtitle: era.detail,
          takeaway: null,
          sortYear: era.year,
          nativeEntryId: null,
        });
      }
    } else if (row.hallCode === 'work' && kind === 'work_entry') {
      const workMeta = normalizeWorkMetadata(row.extension);
      const yr = inferYear(workMeta.periodStart, row.occurredAtStart ?? 0);
      items.push({
        id: `work:${row.id}`,
        sourceKind: 'work',
        sourceBadge: '16 职业篇章',
        sourceRoute: '/work',
        experienceKind: 'era_review',
        title: [workMeta.organization, workMeta.roleTitle].filter(Boolean).join(' · ') || (row.title ?? '职业经历'),
        dateOrYearLabel: [workMeta.periodStart, workMeta.current ? '至今' : workMeta.periodEnd].filter(Boolean).join(' — ') || String(yr),
        subtitle: workMeta.highlightAchievement ?? row.summary,
        takeaway: null,
        sortYear: yr,
        nativeEntryId: null,
      });
    } else if (row.hallCode === 'events' && kind === 'event_entry') {
      const evMeta = normalizeEventMetadata(row.extension);
      if (evMeta.category === 'ceremony' || evMeta.memorable) {
        const yr = inferYear(evMeta.dateLabel, row.occurredAtStart ?? 0);
        items.push({
          id: `events:${row.id}`,
          sourceKind: 'events',
          sourceBadge: evMeta.category === 'ceremony' ? '17 人生仪式' : '17 难忘现场',
          sourceRoute: '/events',
          experienceKind: evMeta.category === 'ceremony' ? 'pivotal_node' : 'first_time',
          title: row.title ?? '重要现场',
          dateOrYearLabel: evMeta.dateLabel ?? String(yr),
          subtitle: [evMeta.city, evMeta.venue].filter(Boolean).join(' · ') || null,
          takeaway: evMeta.highlightMoment ?? row.summary,
          sortYear: yr,
          nativeEntryId: null,
        });
      }
    } else if (row.hallCode === 'gaming' && kind === 'game_entry') {
      const gmMeta = normalizeGameMetadata(row.extension);
      if (gmMeta.platinum) {
        const yr = inferYear(null, row.occurredAtStart ?? 0);
        items.push({
          id: `gaming:${row.id}`,
          sourceKind: 'gaming',
          sourceBadge: '05 白金达成',
          sourceRoute: '/gaming',
          experienceKind: 'breakthrough',
          title: `《${row.title ?? '游戏'}》全成就白金`,
          dateOrYearLabel: String(yr),
          subtitle: gmMeta.playtimeHours ? `累计投入 ${gmMeta.playtimeHours} 小时` : '游戏里程碑',
          takeaway: row.summary,
          sortYear: yr,
          nativeEntryId: null,
        });
      }
    } else if (row.hallCode === 'wishes' && kind === 'wish_entry') {
      const wsMeta = normalizeWishMetadata(row.extension);
      if (wsMeta.status === 'fulfilled') {
        const yr = inferYear(null, wsMeta.fulfilledAt ?? row.occurredAtStart ?? 0);
        items.push({
          id: `wishes:${row.id}`,
          sourceKind: 'wishes',
          sourceBadge: '22 圆梦时刻',
          sourceRoute: '/wishes',
          experienceKind: 'breakthrough',
          title: row.title ?? '心愿达成',
          dateOrYearLabel: String(yr),
          subtitle: wsMeta.whyItMatters,
          takeaway: wsMeta.fulfillmentNote ?? row.summary,
          sortYear: yr,
          nativeEntryId: null,
        });
      }
    }
  }

  // LifeLight "first_time" & "milestone" records
  const actById = new Map(activities.map((a) => [a.id, a]));
  const relById = new Map(actRelations.map((r) => [r.id, r]));
  for (const rec of actRecords) {
    if (rec.metrics.kind !== 'first_time' && rec.metrics.kind !== 'milestone') continue;
    const rel = relById.get(rec.relationId);
    const act = rel ? actById.get(rel.activityId) : undefined;
    const yr = inferYear(null, rec.occurredAt);
    items.push({
      id: `lifelight:${rec.id}`,
      sourceKind: 'lifelight',
      sourceBadge: rec.metrics.kind === 'first_time' ? '生命之光 · 第一次' : '生命之光 · 突破',
      sourceRoute: '/lifelight',
      experienceKind: rec.metrics.kind === 'first_time' ? 'first_time' : 'breakthrough',
      title: rec.metrics.title ? `${act?.name ?? '热爱'} · ${rec.metrics.title}` : `${act?.name ?? '热爱'}里程碑`,
      dateOrYearLabel: new Date(rec.occurredAt).toISOString().slice(0, 10),
      subtitle: rec.metrics.location ?? null,
      takeaway: rec.note,
      sortYear: yr,
      nativeEntryId: null,
    });
  }

  return items.sort((a, b) => b.sortYear - a.sortYear || Number(Boolean(b.nativeEntryId)) - Number(Boolean(a.nativeEntryId)));
}
