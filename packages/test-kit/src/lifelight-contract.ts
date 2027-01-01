import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  bootstrapLocalMuseum,
  createUserActivity,
  importActivityMedia,
  listLifeLightBoard,
  listTrashedActivityRecords,
  listTrashedQuickMemories,
  listUnifiedTimeline,
  recordActivity,
  seedLifeLightCatalog,
  setActivityRecordTrashed,
  setActivityRelation,
  type LifeLightPorts,
} from '@lifemuseum/application';
import { LIFELIGHT_CATALOG, computeLifeLight } from '@lifemuseum/domain';
import { createUuidV7 } from '@lifemuseum/local-store';
import { createMemoryFilePort } from './cinema-contract';
import type { StoreHandle } from './contract';
import { nodeRandomFill } from './node-sqlite-driver';

export interface LifeLightContractOptions {
  readonly name: string;
  create(): Promise<StoreHandle>;
}

const newId = () => createUuidV7(Date.now(), nodeRandomFill);

export function createLifeLightPorts(handle: StoreHandle, now: () => number = () => Date.now()): LifeLightPorts {
  return {
    store: handle.store,
    activities: handle.repositories.lifelight.activities,
    relations: handle.repositories.lifelight.relations,
    records: handle.repositories.lifelight.records,
    memories: handle.repositories.cinema.memories,
    mediaAssets: handle.repositories.mediaAssets,
    mediaBindings: handle.repositories.cinema.mediaBindings,
    newId,
    now,
  };
}

async function seeded(handle: StoreHandle) {
  return bootstrapLocalMuseum({
    store: handle.store,
    profiles: handle.repositories.profiles,
    museums: handle.repositories.museums,
    halls: handle.repositories.halls,
    newId,
    timezoneId: 'Asia/Shanghai',
    locale: 'zh-CN',
  });
}

export function runLifeLightContract(options: LifeLightContractOptions): void {
  const scope = options.name;

  test(`${scope}: LifeLight catalog seeds idempotently across sports, talent and learning`, async () => {
    const handle = await options.create();
    try {
      const ports = createLifeLightPorts(handle);
      assert.equal(await seedLifeLightCatalog(ports), LIFELIGHT_CATALOG.length);
      assert.equal(await seedLifeLightCatalog(ports), LIFELIGHT_CATALOG.length);
      const all = await ports.activities.listAll();
      assert.equal(all.length, LIFELIGHT_CATALOG.length);
      const sports = await ports.activities.listAll('sports');
      const talent = await ports.activities.listAll('talent');
      const learning = await ports.activities.listAll('learning');
      assert.ok(sports.length > 10 && talent.length > 10 && learning.length > 10);
      assert.equal(sports.length + talent.length + learning.length, LIFELIGHT_CATALOG.length);
    } finally {
      await handle.dispose();
    }
  });

  test(`${scope}: dual-axis light grows from real records, preserves history on pause, and never fabricates lights`, async () => {
    const handle = await options.create();
    let reopened: StoreHandle | null = null;
    try {
      const { museum, profile } = await seeded(handle);
      const fixedNow = Date.parse('2026-10-20T08:00:00Z');
      const ports = createLifeLightPorts(handle, () => fixedNow);
      await seedLifeLightCatalog(ports);

      // Clean museum has zero lit activities.
      const emptyBoard = await listLifeLightBoard(ports, museum.id, { now: fixedNow });
      assert.equal(emptyBoard.filter((item) => item.light.level !== 'unlit').length, 0);

      // Interest lights only a gentle spark with 0 historical presence.
      await setActivityRelation(ports, {
        museumId: museum.id,
        activityId: 'act:sports:running',
        state: 'interested',
        note: '秋天想慢慢恢复晨跑',
      });
      const sparkBoard = await listLifeLightBoard(ports, museum.id, { hallCode: 'sports', now: fixedNow });
      const runningSpark = sparkBoard.find((item) => item.activity.id === 'act:sports:running')!;
      assert.equal(runningSpark.light.level, 'spark');
      assert.equal(runningSpark.light.historicalPresence, 0);
      assert.ok(runningSpark.light.currentVitality > 0);

      // Recording real participation promotes interested -> active, writes linked Memory, and raises both axes.
      const first = await recordActivity(ports, {
        museumId: museum.id,
        activityId: 'act:sports:running',
        occurredAt: Date.parse('2026-10-18T00:00:00Z'),
        timezoneId: 'Asia/Shanghai',
        note: '沿河慢跑五公里，天刚亮。',
        metrics: { kind: 'practice', durationMinutes: 35, location: '滨江步道' },
      });
      assert.equal(first.relation.relationState, 'active');
      assert.equal(first.memory.hallCode, 'sports');

      const { port: files } = createMemoryFilePort();
      const mediaResult = await importActivityMedia(ports, {
        museumId: museum.id,
        recordId: first.record.id,
        source: { bytes: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), mimeType: 'image/png', kind: 'image' },
        files,
      });
      assert.equal(mediaResult.attached, true);
      const duplicateMedia = await importActivityMedia(ports, {
        museumId: museum.id,
        recordId: first.record.id,
        source: { bytes: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), mimeType: 'image/png', kind: 'image' },
        files,
      });
      assert.equal(duplicateMedia.reused, true);
      assert.equal(duplicateMedia.attached, false);

      // Add a custom user activity in Talent and record it too.
      const custom = await createUserActivity(ports, {
        museumId: museum.id,
        ownerProfileId: profile.id,
        hallCode: 'talent',
        categoryCode: 'talent.instrument',
        name: '手碟',
        initialState: 'active',
      });
      await recordActivity(ports, {
        museumId: museum.id,
        activityId: custom.activity.id,
        occurredAt: Date.parse('2026-10-19T11:00:00Z'),
        timezoneId: 'Asia/Shanghai',
        note: '第一次顺完 D 小调旋律。',
        metrics: { kind: 'first_time', title: '第一次完整演奏' },
      });

      // Pause running: historicalPresence must stay intact while currentVitality dims calmly.
      const activeMetrics = computeLifeLight(first.relation, [first.record], fixedNow);
      const paused = await setActivityRelation(ports, {
        museumId: museum.id,
        activityId: 'act:sports:running',
        state: 'paused',
      });
      const pausedMetrics = computeLifeLight(paused, [first.record], fixedNow);
      assert.equal(pausedMetrics.historicalPresence, activeMetrics.historicalPresence);
      assert.ok(pausedMetrics.historicalPresence > 0);
      assert.ok(pausedMetrics.currentVitality < activeMetrics.currentVitality);

      // Unified timeline projects LifeLight records cleanly with media and zero duplication.
      const timelinePorts = {
        memories: handle.repositories.cinema.memories,
        viewingEvents: handle.repositories.cinema.viewingEvents,
        relations: handle.repositories.cinema.relations,
        travelRecords: handle.repositories.travelRecords,
        units: handle.repositories.geo.units,
        mediaBindings: handle.repositories.cinema.mediaBindings,
        lifelight: handle.repositories.lifelight,
      };
      const timeline = await listUnifiedTimeline(timelinePorts, museum.id);
      assert.equal(timeline.length, 2);
      assert.equal(timeline[0]?.source, 'lifelight');
      assert.equal(timeline[0]?.hallCode, 'talent');
      assert.equal(timeline[1]?.activityId, 'act:sports:running');
      assert.equal(timeline[1]?.media.length, 1);

      // Trashing an activity record hides both record and linked Memory; restoring brings it back after reopen.
      await setActivityRecordTrashed(ports, { museumId: museum.id, recordId: first.record.id, trashed: true });
      assert.equal((await listUnifiedTimeline(timelinePorts, museum.id)).length, 1);
      assert.equal((await listTrashedQuickMemories(timelinePorts, museum.id)).length, 0);
      assert.equal((await listTrashedActivityRecords(ports, museum.id)).length, 1);

      await handle.store.close();
      reopened = await handle.reopen();
      const nextPorts = createLifeLightPorts(reopened, () => fixedNow);
      await setActivityRecordTrashed(nextPorts, { museumId: museum.id, recordId: first.record.id, trashed: false });
      const reopenedBoard = await listLifeLightBoard(nextPorts, museum.id, { hallCode: 'sports', now: fixedNow });
      const restoredRunning = reopenedBoard.find((item) => item.activity.id === 'act:sports:running')!;
      assert.equal(restoredRunning.records.length, 1);
      assert.equal(restoredRunning.records[0]?.media.length, 1);
      assert.equal(restoredRunning.relation?.relationState, 'paused');
    } finally {
      if (reopened) await reopened.dispose();
      else await handle.dispose();
    }
  });
}
