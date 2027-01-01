import type {
  ActivityRecordRepository,
  ActivityRepository,
  LocalStore,
  MediaAssetPort,
  MediaBindingRepository,
  MediaFilePort,
  MediaRole,
  MemoryRepository,
  UserActivityRelationRepository,
} from '@lifemuseum/contracts';
import {
  LIFELIGHT_CATALOG,
  computeLifeLight,
  createActivity,
  createActivityRecord,
  createActivityRelation,
  type Activity,
  type ActivityMetrics,
  type ActivityPreset,
  type ActivityRecord,
  type ActivityRelationState,
  type LifeLightHallCode,
  type LifeLightMetrics,
  type Memory,
  type UserActivityRelation,
} from '@lifemuseum/domain';
import { importMedia } from './media';

export interface LifeLightPorts {
  readonly store: LocalStore;
  readonly activities: ActivityRepository;
  readonly relations: UserActivityRelationRepository;
  readonly records: ActivityRecordRepository;
  readonly memories: MemoryRepository;
  readonly mediaAssets: MediaAssetPort;
  readonly mediaBindings: MediaBindingRepository;
  newId(): string;
  now(): number;
}

export interface CreateUserActivityInput {
  readonly museumId: string;
  readonly ownerProfileId: string;
  readonly hallCode: LifeLightHallCode;
  readonly categoryCode: string;
  readonly name: string;
  readonly iconKey?: string | null;
  readonly initialState?: ActivityRelationState;
}

export interface SetActivityRelationInput {
  readonly museumId: string;
  readonly activityId: string;
  readonly state: ActivityRelationState;
  readonly startedOn?: string | null;
  readonly endedOn?: string | null;
  readonly note?: string | null;
}

export interface RecordActivityInput {
  readonly museumId: string;
  readonly activityId: string;
  readonly occurredAt: number;
  readonly timezoneId: string;
  readonly note?: string | null;
  readonly metrics?: ActivityMetrics;
}

export interface ActivityRecordEntry {
  readonly record: ActivityRecord;
  readonly media: readonly { readonly assetId: string; readonly role: MediaRole; readonly caption: string | null }[];
}

export interface LifeLightBoardItem {
  readonly activity: Activity;
  readonly relation: UserActivityRelation | null;
  readonly light: LifeLightMetrics;
  readonly records: readonly ActivityRecordEntry[];
}

export interface TrashedActivityRecordEntry {
  readonly record: ActivityRecord;
  readonly activity: Activity;
}

function isoDateFromMs(timestamp: number, timezoneId: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezoneId,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(timestamp));
    const y = parts.find((part) => part.type === 'year')?.value;
    const m = parts.find((part) => part.type === 'month')?.value;
    const d = parts.find((part) => part.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback to UTC date below.
  }
  return new Date(timestamp).toISOString().slice(0, 10);
}

/** Idempotently seeds the curated system activity catalog for 07 运动 / 08 才艺 / 15 学习. */
export async function seedLifeLightCatalog(
  ports: Pick<LifeLightPorts, 'store' | 'activities'>,
  presets: readonly ActivityPreset[] = LIFELIGHT_CATALOG,
): Promise<number> {
  const existing = await ports.activities.listAll();
  const existingById = new Map(existing.map((a) => [a.id, a]));
  const missingOrChanged = presets.filter((preset) => {
    const current = existingById.get(preset.id);
    return !current || current.name !== preset.name || current.categoryCode !== preset.categoryCode || current.hallCode !== preset.hallCode;
  });
  if (missingOrChanged.length === 0) return presets.length;

  await ports.store.transaction(async (tx) => {
    for (const preset of missingOrChanged) {
      const activity = createActivity({
        id: preset.id,
        hallCode: preset.hallCode,
        categoryCode: preset.categoryCode,
        name: preset.name,
        iconKey: preset.iconKey,
        sourceType: 'system',
        ownerProfileId: null,
      });
      await ports.activities.upsertSystem(activity, tx);
    }
  });
  return presets.length;
}

/** Creates a user-defined activity inside Sports, Talent, or Learning. */
export async function createUserActivity(
  ports: Pick<LifeLightPorts, 'store' | 'activities' | 'relations' | 'newId'>,
  input: CreateUserActivityInput,
): Promise<{ activity: Activity; relation: UserActivityRelation | null }> {
  const activity = createActivity({
    id: ports.newId(),
    hallCode: input.hallCode,
    categoryCode: input.categoryCode,
    name: input.name,
    iconKey: input.iconKey ?? null,
    sourceType: 'user',
    ownerProfileId: input.ownerProfileId,
  });
  let relation: UserActivityRelation | null = null;
  await ports.store.transaction(async (tx) => {
    await ports.activities.createUser(activity, tx);
    if (input.initialState) {
      relation = createActivityRelation({
        id: ports.newId(),
        museumId: input.museumId,
        activityId: activity.id,
        relationState: input.initialState,
        startedOn: null,
        endedOn: null,
        note: null,
      });
      await ports.relations.save(relation, tx);
    }
  });
  return { activity, relation };
}

/** Sets or updates the user's relationship with an activity without altering records. */
export async function setActivityRelation(
  ports: Pick<LifeLightPorts, 'store' | 'activities' | 'relations' | 'newId'>,
  input: SetActivityRelationInput,
): Promise<UserActivityRelation> {
  const activity = await ports.activities.findById(input.activityId);
  if (!activity) throw new Error('活动不存在');
  return ports.store.transaction(async (tx) => {
    const existing = await ports.relations.findByActivity(input.museumId, input.activityId);
    const relation = createActivityRelation({
      id: existing?.id ?? ports.newId(),
      museumId: input.museumId,
      activityId: input.activityId,
      relationState: input.state,
      startedOn: input.startedOn !== undefined ? input.startedOn : (existing?.startedOn ?? null),
      endedOn: input.endedOn !== undefined ? input.endedOn : (existing?.endedOn ?? null),
      note: input.note !== undefined ? input.note : (existing?.note ?? null),
    });
    await ports.relations.save(relation, tx);
    return relation;
  });
}

/**
 * Records a real participation moment. Atomically ensures a relation exists
 * (promoting `interested` -> `active`), writes a unified Memory, and writes the ActivityRecord.
 */
export async function recordActivity(
  ports: Pick<LifeLightPorts, 'store' | 'activities' | 'relations' | 'records' | 'memories' | 'newId'>,
  input: RecordActivityInput,
): Promise<{ record: ActivityRecord; relation: UserActivityRelation; memory: Memory }> {
  const activity = await ports.activities.findById(input.activityId);
  if (!activity) throw new Error('活动不存在');

  const occurredDate = isoDateFromMs(input.occurredAt, input.timezoneId);

  return ports.store.transaction(async (tx) => {
    const existing = await ports.relations.findByActivity(input.museumId, input.activityId);
    const nextState: ActivityRelationState = !existing || existing.relationState === 'interested'
      ? 'active'
      : existing.relationState;
    const earliestStart = existing?.startedOn
      ? (occurredDate < existing.startedOn ? occurredDate : existing.startedOn)
      : occurredDate;
    const relation = createActivityRelation({
      id: existing?.id ?? ports.newId(),
      museumId: input.museumId,
      activityId: input.activityId,
      relationState: nextState,
      startedOn: earliestStart,
      endedOn: existing?.endedOn ?? null,
      note: existing?.note ?? null,
    });
    await ports.relations.save(relation, tx);

    const recordDraft = createActivityRecord({
      id: ports.newId(),
      relationId: relation.id,
      memoryId: ports.newId(),
      occurredAt: input.occurredAt,
      timezoneId: input.timezoneId,
      note: input.note ?? null,
      metrics: input.metrics ?? {},
    });

    const memoryTitle = recordDraft.metrics.title
      ? `${activity.name} · ${recordDraft.metrics.title}`
      : activity.name;

    const memory: Memory = {
      id: recordDraft.memoryId!,
      museumId: input.museumId,
      hallCode: activity.hallCode,
      title: memoryTitle,
      summary: recordDraft.note,
      occurredAtStart: recordDraft.occurredAt,
      occurredAtEnd: null,
      timezoneId: recordDraft.timezoneId,
      precision: 'exact',
      visibility: 'private',
    };
    await ports.memories.save(memory, tx);
    await ports.records.save(recordDraft, tx);

    return { record: recordDraft, relation, memory };
  });
}

/** Imports and attaches media to an activity record with content-hash deduplication. */
export async function importActivityMedia<Source>(
  ports: LifeLightPorts,
  input: {
    readonly museumId: string;
    readonly recordId: string;
    readonly source: Source;
    readonly files: MediaFilePort<Source>;
    readonly role?: MediaRole;
    readonly caption?: string;
  },
): Promise<{ assetId: string; reused: boolean; attached: boolean }> {
  const record = await ports.records.findById(input.recordId);
  if (!record) throw new Error('参与记录不存在或已移入垃圾箱');
  const relation = await ports.relations.findById(record.relationId);
  if (!relation || relation.museumId !== input.museumId) {
    throw new Error('参与记录不属于当前博物馆');
  }
  const { asset, reused } = await importMedia(
    input.museumId,
    input.source,
    input.files,
    ports.mediaAssets,
  );
  let attached = false;
  await ports.store.transaction(async (tx) => {
    const current = await ports.records.findById(input.recordId);
    if (!current) throw new Error('参与记录已移入垃圾箱，媒体未绑定');
    const bindings = await ports.mediaBindings.listForEntity('activity_record', input.recordId);
    if (bindings.some((binding) => binding.assetId === asset.id)) return;
    await ports.mediaBindings.attach({
      id: ports.newId(),
      museumId: input.museumId,
      assetId: asset.id,
      entityType: 'activity_record',
      entityId: input.recordId,
      role: input.role ?? 'attachment',
      sortOrder: bindings.length,
      caption: input.caption,
    }, tx);
    attached = true;
  });
  return { assetId: asset.id, reused, attached };
}

/** Soft-trashes or restores an activity record together with its linked Memory. */
export async function setActivityRecordTrashed(
  ports: Pick<LifeLightPorts, 'store' | 'relations' | 'records'>,
  input: { readonly museumId: string; readonly recordId: string; readonly trashed: boolean },
): Promise<void> {
  await ports.store.transaction(async (tx) => {
    const record = await ports.records.findById(input.recordId, true);
    if (!record) throw new Error('参与记录不存在');
    const relation = await ports.relations.findById(record.relationId);
    if (!relation || relation.museumId !== input.museumId) {
      throw new Error('参与记录不属于当前博物馆');
    }
    await ports.records.setTrashed(record.id, input.trashed, tx);
  });
}

const LEVEL_RANK = { radiant: 0, glow: 1, spark: 2, unlit: 3 } as const;

/** Builds the LifeLight board across Sports, Talent, and Learning with dual-axis light metrics. */
export async function listLifeLightBoard(
  ports: Pick<LifeLightPorts, 'activities' | 'relations' | 'records' | 'mediaBindings' | 'now'>,
  museumId: string,
  options?: { readonly hallCode?: LifeLightHallCode; readonly now?: number },
): Promise<readonly LifeLightBoardItem[]> {
  const now = options?.now ?? ports.now();
  const [activities, relations, records] = await Promise.all([
    ports.activities.listAll(options?.hallCode),
    ports.relations.listForMuseum(museumId),
    ports.records.listForMuseum(museumId, false),
  ]);

  const relationByActivity = new Map(relations.map((rel) => [rel.activityId, rel]));
  const recordsByRelation = new Map<string, ActivityRecord[]>();
  for (const record of records) {
    const list = recordsByRelation.get(record.relationId) ?? [];
    list.push(record);
    recordsByRelation.set(record.relationId, list);
  }

  const items: LifeLightBoardItem[] = [];
  for (const activity of activities) {
    const relation = relationByActivity.get(activity.id) ?? null;
    const rawRecords = relation ? (recordsByRelation.get(relation.id) ?? []) : [];
    const recordEntries = await Promise.all(
      rawRecords.map(async (record) => {
        const bindings = await ports.mediaBindings.listForEntity('activity_record', record.id);
        return {
          record,
          media: bindings.map((binding) => ({
            assetId: binding.assetId,
            role: binding.role,
            caption: binding.caption,
          })),
        };
      }),
    );
    const light = computeLifeLight(relation, rawRecords, now);
    items.push({ activity, relation, light, records: recordEntries });
  }

  return items.sort((left, right) => {
    const rankDiff = LEVEL_RANK[left.light.level] - LEVEL_RANK[right.light.level];
    if (rankDiff !== 0) return rankDiff;
    if (right.light.currentVitality !== left.light.currentVitality) {
      return right.light.currentVitality - left.light.currentVitality;
    }
    if (right.light.historicalPresence !== left.light.historicalPresence) {
      return right.light.historicalPresence - left.light.historicalPresence;
    }
    return left.activity.name.localeCompare(right.activity.name, 'zh-CN');
  });
}

export async function listTrashedActivityRecords(
  ports: Pick<LifeLightPorts, 'activities' | 'relations' | 'records'>,
  museumId: string,
): Promise<readonly TrashedActivityRecordEntry[]> {
  const [activities, relations, trashed] = await Promise.all([
    ports.activities.listAll(),
    ports.relations.listForMuseum(museumId),
    ports.records.listForMuseum(museumId, true),
  ]);
  const activityById = new Map(activities.map((activity) => [activity.id, activity]));
  const relationById = new Map(relations.map((relation) => [relation.id, relation]));
  const result: TrashedActivityRecordEntry[] = [];
  for (const record of trashed) {
    const relation = relationById.get(record.relationId);
    const activity = relation ? activityById.get(relation.activityId) : undefined;
    if (activity) result.push({ record, activity });
  }
  return result;
}
