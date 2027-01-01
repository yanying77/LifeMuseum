import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  addObjectProvenanceStep,
  bootstrapLocalMuseum,
  fulfillWishEntry,
  listEventEntries,
  listObjectEntries,
  listProjectedWishes,
  listUnifiedTimeline,
  listWishEntries,
  persistGeoFixtures,
  removeObjectProvenanceStep,
  saveEventEntry,
  saveGameEntry,
  saveNovelEntry,
  saveObjectEntry,
  saveWishEntry,
  setEventEntryTrashed,
  setGeoRelation,
  setObjectEntryTrashed,
  setWishEntryTrashed,
  type EventPorts,
  type GamingPorts,
  type NovelPorts,
  type ObjectPorts,
  type TravelPorts,
  type UnifiedTimelinePorts,
  type WishPorts,
  type WishProjectionPorts,
} from '@lifemuseum/application';
import { GEO_FIXTURE } from '@lifemuseum/geo-fixture';
import { createUuidV7 } from '@lifemuseum/local-store';
import type { ContractOptions, StoreHandle } from './contract';
import { nodeRandomFill } from './node-sqlite-driver';

function makePorts(handle: StoreHandle): {
  objects: ObjectPorts;
  events: EventPorts;
  wishes: WishPorts;
  wishProjection: WishProjectionPorts;
  novel: NovelPorts;
  gaming: GamingPorts;
  travel: TravelPorts;
  timeline: UnifiedTimelinePorts;
} {
  let seq = 0;
  let clock = 1_765_000_000_000;
  const newId = () => `v8-id-${++seq}`;
  const now = () => (clock += 1000);
  const base = {
    store: handle.store,
    memories: handle.repositories.cinema.memories,
    mediaAssets: handle.repositories.mediaAssets,
    mediaBindings: handle.repositories.cinema.mediaBindings,
    newId,
    now,
  };
  return {
    objects: base,
    events: base,
    wishes: { store: handle.store, memories: handle.repositories.cinema.memories, newId, now },
    wishProjection: {
      memories: handle.repositories.cinema.memories,
      workRelations: handle.repositories.cinema.relations,
      geoRelations: handle.repositories.geo.relations,
      geoUnits: handle.repositories.geo.units,
      lifelight: handle.repositories.lifelight,
    },
    novel: base,
    gaming: base,
    travel: {
      store: handle.store,
      units: handle.repositories.geo.units,
      relations: handle.repositories.geo.relations,
      newId,
    },
    timeline: {
      memories: handle.repositories.cinema.memories,
      viewingEvents: handle.repositories.cinema.viewingEvents,
      relations: handle.repositories.cinema.relations,
      travelRecords: handle.repositories.travelRecords,
      units: handle.repositories.geo.units,
      mediaBindings: handle.repositories.cinema.mediaBindings,
      lifelight: handle.repositories.lifelight,
    },
  };
}

export function runHallsV8Contract(options: ContractOptions): void {
  test(`${options.name}: objects (12/13/14), events (17) & cross-hall wish projection (22) persist, project & trash cleanly`, async () => {
    const handle = await options.create();
    let reopened: StoreHandle | null = null;
    try {
      const boot = await bootstrapLocalMuseum({
        store: handle.store,
        profiles: handle.repositories.profiles,
        museums: handle.repositories.museums,
        halls: handle.repositories.halls,
        newId: () => createUuidV7(Date.now(), nodeRandomFill),
        timezoneId: 'Asia/Shanghai',
        locale: 'zh-CN',
      });
      const museumId = boot.museum.id;
      const ports = makePorts(handle);

      // 1. Objects (12 fashion, 13 collection, 14 technology) + provenance steps
      const obj1 = await saveObjectEntry(ports.objects, {
        museumId,
        hallCode: 'collection',
        catalogId: 'obj:col-leica-m6',
        title: '旁轴胶片机 M6',
        category: '相机胶片',
        brandOrMaker: 'Leica',
        modelOrSpec: '35mm Summicron',
        acquiredYear: 2024,
        acquisitionSource: 'travel_souvenir',
        status: 'keeping',
        signaturePiece: true,
        palette: 'obsidian',
        story: '在东京神保町二手相机行遇见的黑漆机身。',
        timezoneId: 'Asia/Shanghai',
      });
      const obj1Step = await addObjectProvenanceStep(ports.objects, {
        museumId,
        entryId: obj1.id,
        dateLabel: '2026-03-18',
        eventLabel: '完成保养校准',
        note: '黄斑对焦重新调校清亮如新',
      });
      assert.equal(obj1Step.metadata.provenance.length, 1);
      const stepId = obj1Step.metadata.provenance[0]!.id;

      const objTech = await saveObjectEntry(ports.objects, {
        museumId,
        hallCode: 'technology',
        title: '客制化 65% 铝坨坨键盘',
        category: 'DIY 与桌搭',
        status: 'daily_driver',
        palette: 'titanium',
        timezoneId: 'Asia/Shanghai',
      });
      assert.equal(objTech.hallCode, 'technology');

      // 2. 17 Events collector ticket stub
      const ev1 = await saveEventEntry(ports.events, {
        museumId,
        catalogId: 'event:shanghai-biennale',
        title: '上海双年展 · 宇宙电影',
        category: 'exhibition',
        venue: '上海当代艺术博物馆 PSA',
        city: '上海',
        seatOrZone: '1F–3F 全馆通票',
        companion: '和好友',
        dateLabel: '2026-11-12',
        highlightMoment: '在巨大的胶片投影装置前驻足了二十分钟。',
        memorable: true,
        foil: 'gold',
        reflection: '每次走进老电厂的展厅，都觉得城市有了呼吸的留白。',
        timezoneId: 'Asia/Shanghai',
      });
      assert.ok(ev1.metadata.ticketSerial && ev1.metadata.ticketSerial.startsWith('LM-'));

      // 3. 22 Wishes + Real Cross-Hall Projection (Travel planned_next + Novel want_to_read + Gaming wishlist + Native wish)
      await persistGeoFixtures(ports.travel, GEO_FIXTURE.slice(0, 3));
      const targetGeo = GEO_FIXTURE[0]!;
      await setGeoRelation(ports.travel, {
        museumId,
        geoUnitId: targetGeo.id,
        state: 'planned_next',
        note: '明年春天一定出发',
      });
      await saveNovelEntry(ports.novel, {
        museumId,
        title: '看不见的城市',
        author: '卡尔维诺',
        relationState: 'want_to_read',
        timezoneId: 'Asia/Shanghai',
      });
      await saveGameEntry(ports.gaming, {
        museumId,
        title: '空洞骑士：丝之歌',
        studio: 'Team Cherry',
        relationState: 'wishlist',
        timezoneId: 'Asia/Shanghai',
      });

      const wish1 = await saveWishEntry(ports.wishes, {
        museumId,
        title: '在冰岛追一次极光',
        dimension: 'experience',
        priority: 'north_star',
        targetYear: 2027,
        whyItMatters: '想站在雪原下亲眼看见绿色的光幕掠过夜空。',
        timezoneId: 'Asia/Shanghai',
      });

      const projectedBefore = await listProjectedWishes(ports.wishProjection, museumId);
      assert.ok(projectedBefore.some((w) => w.sourceKind === 'travel' && w.title === targetGeo.name));
      assert.ok(projectedBefore.some((w) => w.sourceKind === 'novel' && w.title.includes('看不见的城市')));
      assert.ok(projectedBefore.some((w) => w.sourceKind === 'gaming' && w.title === '空洞骑士：丝之歌'));
      assert.ok(projectedBefore.some((w) => w.sourceKind === 'native' && w.nativeEntryId === wish1.id));

      // Fulfill native wish while preserving original intention
      const fulfilled = await fulfillWishEntry(ports.wishes, {
        museumId,
        entryId: wish1.id,
        fulfillmentNote: '终于在雷克雅未克郊外等到漫天舞动的欧若拉！',
      });
      assert.equal(fulfilled.metadata.status, 'fulfilled');
      assert.ok(fulfilled.metadata.fulfilledAt !== null);
      assert.equal(fulfilled.metadata.whyItMatters, '想站在雪原下亲眼看见绿色的光幕掠过夜空。');

      // 4. Unified timeline projects objects, events & wishes
      const timeline = await listUnifiedTimeline(ports.timeline, museumId);
      assert.ok(timeline.some((t) => t.source === 'objects' && t.objectMeta?.brandOrMaker === 'Leica'));
      assert.ok(timeline.some((t) => t.source === 'events' && t.eventMeta?.venue?.includes('PSA')));
      assert.ok(timeline.some((t) => t.source === 'wishes' && t.wishMeta?.status === 'fulfilled'));

      // 5. Remove provenance + Soft trash & restore
      const stripped = await removeObjectProvenanceStep(ports.objects, { museumId, entryId: obj1.id, stepId });
      assert.equal(stripped.metadata.provenance.length, 0);

      await setObjectEntryTrashed(ports.objects, { museumId, entryId: obj1.id, trashed: true });
      await setEventEntryTrashed(ports.events, { museumId, entryId: ev1.id, trashed: true });
      await setWishEntryTrashed(ports.wishes, { museumId, entryId: wish1.id, trashed: true });
      assert.equal((await listObjectEntries(ports.objects, museumId, { hallCode: 'collection' })).length, 0);
      assert.equal((await listEventEntries(ports.events, museumId)).length, 0);
      assert.equal((await listWishEntries(ports.wishes, museumId)).length, 0);

      await setObjectEntryTrashed(ports.objects, { museumId, entryId: obj1.id, trashed: false });
      await setEventEntryTrashed(ports.events, { museumId, entryId: ev1.id, trashed: false });
      await setWishEntryTrashed(ports.wishes, { museumId, entryId: wish1.id, trashed: false });

      // 6. Reopen persistence
      reopened = await handle.reopen();
      const rp = makePorts(reopened);
      assert.equal((await listObjectEntries(rp.objects, museumId)).length, 2);
      assert.equal((await listEventEntries(rp.events, museumId)).length, 1);
      const wishesAfter = await listWishEntries(rp.wishes, museumId);
      assert.equal(wishesAfter.length, 1);
      assert.equal(wishesAfter[0]?.metadata.status, 'fulfilled');
    } finally {
      if (reopened) await reopened.dispose();
      else await handle.dispose();
    }
  });
}
