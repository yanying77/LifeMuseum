import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  bootstrapLocalMuseum,
  buildTravelSnapshot,
  clearGeoRelation,
  persistGeoFixtures,
  setGeoRelation,
  type TravelPorts,
  type TravelRecordPorts,
  recordTravel, addTravelVisit, listTravelTimeline, setTravelTrashed,
} from '@lifemuseum/application';
import { GEO_FIXTURE } from '@lifemuseum/geo-fixture';
import { createUuidV7 } from '@lifemuseum/local-store';
import type { StoreHandle } from './contract';
import { nodeRandomFill } from './node-sqlite-driver';

export interface GeoContractOptions {
  readonly name: string;
  create(): Promise<StoreHandle>;
}

const newId = () => createUuidV7(Date.now(), nodeRandomFill);

function portsFor(handle: StoreHandle): TravelPorts {
  return {
    store: handle.store,
    units: handle.repositories.geo.units,
    relations: handle.repositories.geo.relations,
    newId,
  };
}

export function createTravelPorts(handle: StoreHandle): TravelRecordPorts {
  return { ...portsFor(handle), records: handle.repositories.travelRecords, memories: handle.repositories.cinema.memories,
    mediaAssets: handle.repositories.mediaAssets, mediaBindings: handle.repositories.cinema.mediaBindings };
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

export function runGeoContract(options: GeoContractOptions): void {
  const scope = options.name;

  test(`${scope}: legacy V0 museum upgrades to travel schema without losing records`, async () => {
    const handle = await options.create();
    try {
      const { museum } = await seeded(handle);
      await handle.store.run('DROP TABLE place_visit');
      await handle.store.run('DROP TABLE travel_event');
      await handle.store.run('DELETE FROM schema_migration WHERE version = 2');
      if (handle.store.dialect === 'sqlite') await handle.store.run('PRAGMA user_version = 1');
      await handle.store.migrate();
      await handle.store.migrate();
      assert.equal((await handle.repositories.museums.findById(museum.id))?.name, museum.name);
      assert.equal((await handle.repositories.travelRecords.listForMuseum(museum.id)).length, 0);
      assert.equal((await handle.store.integrityCheck()).valid, true);
    } finally { await handle.dispose(); }
  });

  test(`${scope}: travel and visits commit atomically; invalid dates roll back all memories`, async () => {
    const handle = await options.create();
    try {
      const { museum } = await seeded(handle);
      const ports = createTravelPorts(handle);
      await persistGeoFixtures(ports, GEO_FIXTURE);
      const input = { museumId: museum.id, title: '秋日的杭州', startedOn: '2026-10-01', endedOn: '2026-10-03',
        timezoneId: 'Asia/Shanghai', note: '旅行正文', visits: [{ geoUnitId: 'geo:cn-zj-hz', visitedOn: '2026-10-02', note: '西湖散步' }] };
      await assert.rejects(recordTravel(ports, { ...input, visits: [...input.visits, { geoUnitId: 'missing', visitedOn: '2026-10-03' }] }), /有效到访地点/);
      assert.equal(Number((await handle.store.first<{ n: number }>('SELECT COUNT(*) AS n FROM memory'))?.n), 0);
      await assert.rejects(recordTravel(ports, { ...input, startedOn: '2026-02-30' }), /真实/);
      await assert.rejects(recordTravel(ports, { ...input, visits: [{ geoUnitId: 'geo:cn-zj-hz', visitedOn: '2026-10-04' }] }), /范围/);
      const event = await recordTravel(ports, input);
      await addTravelVisit(ports, { museumId: museum.id, eventId: event.id, geoUnitId: 'geo:cn-sh-city', visitedOn: '2026-10-03' });
      const timeline = await listTravelTimeline(ports, museum.id);
      assert.equal(timeline[0]?.event.note, '旅行正文');
      assert.equal(timeline[0]?.visits.length, 2);
      assert.equal(timeline[0]?.visits[0]?.placeName, '杭州市');
      assert.equal(Number((await handle.store.first<{ n: number }>('SELECT COUNT(*) AS n FROM memory'))?.n), 3);
    } finally { await handle.dispose(); }
  });

  test(`${scope}: travel trash/restore preserves visits and memories across reopen`, async () => {
    const handle = await options.create();
    let reopened: StoreHandle | null = null;
    try {
      const { museum } = await seeded(handle);
      const ports = createTravelPorts(handle);
      await persistGeoFixtures(ports, GEO_FIXTURE);
      const event = await recordTravel(ports, { museumId: museum.id, title: '冬日北京', startedOn: '2026-12-01', endedOn: '2026-12-02',
        timezoneId: 'Asia/Shanghai', visits: [{ geoUnitId: 'geo:cn-bj-city', visitedOn: '2026-12-01' }] });
      const original = await listTravelTimeline(ports, museum.id);
      await setTravelTrashed(ports, { museumId: museum.id, eventId: event.id, trashed: true });
      assert.equal((await listTravelTimeline(ports, museum.id)).length, 0);
      assert.deepEqual(await listTravelTimeline(ports, museum.id, true), original);
      assert.equal(await ports.memories.findById(event.memoryId), null);
      await assert.rejects(addTravelVisit(ports, { museumId: museum.id, eventId: event.id, geoUnitId: 'geo:cn-sh', visitedOn: '2026-12-02' }), /不存在/);
      await handle.store.close();
      reopened = await handle.reopen();
      const next = createTravelPorts(reopened);
      await setTravelTrashed(next, { museumId: museum.id, eventId: event.id, trashed: false });
      assert.deepEqual(await listTravelTimeline(next, museum.id), original);
      assert.equal((await next.memories.findById(event.memoryId))?.title, '冬日北京');
      await assert.rejects(setTravelTrashed(next, { museumId: 'other', eventId: event.id, trashed: true }), /不属于/);
    } finally { if (reopened) await reopened.dispose(); else await handle.dispose(); }
  });

  test(`${scope}: geo fixtures persist once and remain searchable`, async () => {
    const handle = await options.create();
    try {
      const ports = portsFor(handle);
      assert.equal(await persistGeoFixtures(ports, GEO_FIXTURE), GEO_FIXTURE.length);
      assert.equal(await persistGeoFixtures(ports, GEO_FIXTURE), GEO_FIXTURE.length);
      assert.equal((await ports.units.listAll()).length, GEO_FIXTURE.length);
      assert.equal((await ports.units.searchLocal('chengdu'))[0]?.id, 'geo:cn-sc-cd');
      assert.deepEqual((await ports.units.listChildren('geo:cn-gd')).map((unit) => unit.id), [
        'geo:cn-gd-gz',
        'geo:cn-gd-sz',
      ]);
    } finally {
      await handle.dispose();
    }
  });

  test(`${scope}: geo relation states are independent but next stop is exclusive`, async () => {
    const handle = await options.create();
    try {
      const { museum } = await seeded(handle);
      const ports = portsFor(handle);
      await persistGeoFixtures(ports, GEO_FIXTURE);
      await setGeoRelation(ports, {
        museumId: museum.id,
        geoUnitId: 'geo:cn-bj',
        state: 'visited',
        firstDate: '2025-04-03',
        visitCount: 2,
      });
      await setGeoRelation(ports, {
        museumId: museum.id,
        geoUnitId: 'geo:cn-bj',
        state: 'lived',
        firstDate: '2023-09-01',
        lastDate: '2024-06-30',
      });
      await setGeoRelation(ports, {
        museumId: museum.id,
        geoUnitId: 'geo:cn-sh',
        state: 'planned_next',
        note: '下一站',
      });
      await setGeoRelation(ports, {
        museumId: museum.id,
        geoUnitId: 'geo:cn-sc',
        state: 'planned_next',
      });

      const snapshot = await buildTravelSnapshot(ports, museum.id);
      const beijing = snapshot.relations.filter((relation) => relation.geoUnitId === 'geo:cn-bj');
      assert.deepEqual(beijing.map((relation) => relation.relationState).sort(), ['lived', 'visited']);
      assert.equal(beijing.find((relation) => relation.relationState === 'visited')?.visitCount, 2);
      assert.equal(snapshot.relations.filter((relation) => relation.relationState === 'planned_next').length, 1);
      assert.equal(snapshot.relations.find((relation) => relation.relationState === 'planned_next')?.geoUnitId, 'geo:cn-sc');
    } finally {
      await handle.dispose();
    }
  });

  test(`${scope}: geo relations survive reopen and clear stays soft`, async () => {
    const handle = await options.create();
    let reopened: StoreHandle | null = null;
    try {
      const { museum } = await seeded(handle);
      const ports = portsFor(handle);
      await persistGeoFixtures(ports, GEO_FIXTURE);
      const relation = await setGeoRelation(ports, {
        museumId: museum.id,
        geoUnitId: 'geo:cn-zj-hz',
        state: 'want_to_go',
        note: '想在秋天去',
      });
      await handle.store.close();
      reopened = await handle.reopen();
      const reopenedPorts = portsFor(reopened);
      const before = await buildTravelSnapshot(reopenedPorts, museum.id);
      assert.equal(before.relations.find((item) => item.id === relation.id)?.note, '想在秋天去');

      await clearGeoRelation(reopenedPorts, { museumId: museum.id, relationId: relation.id });
      const after = await buildTravelSnapshot(reopenedPorts, museum.id);
      assert.equal(after.relations.some((item) => item.id === relation.id), false);
      const raw = await reopened.store.first<{ total: number | string }>(
        'SELECT COUNT(*) AS total FROM user_geo_relation WHERE id = ? AND deleted_at IS NOT NULL',
        [relation.id],
      );
      assert.equal(Number(raw?.total), 1);
    } finally {
      if (reopened) await reopened.dispose();
      else await handle.dispose();
    }
  });
}
