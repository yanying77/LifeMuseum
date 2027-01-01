import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  addGameMilestone,
  addSelfEraMilestone,
  bootstrapLocalMuseum,
  getSelfIdentity,
  listFoodEntries,
  listGameEntries,
  listUnifiedTimeline,
  removeGameMilestone,
  removeSelfEraMilestone,
  saveFoodEntry,
  saveGameEntry,
  saveSelfIdentity,
  setFoodEntryTrashed,
  setGameEntryTrashed,
  type FoodPorts,
  type GamingPorts,
  type SelfPorts,
  type UnifiedTimelinePorts,
} from '@lifemuseum/application';
import { createUuidV7 } from '@lifemuseum/local-store';
import type { ContractOptions, StoreHandle } from './contract';
import { nodeRandomFill } from './node-sqlite-driver';

function makePorts(handle: StoreHandle): {
  gaming: GamingPorts;
  food: FoodPorts;
  self: SelfPorts;
  timeline: UnifiedTimelinePorts;
} {
  let seq = 0;
  let clock = 1_760_000_000_000;
  const newId = () => `v7-id-${++seq}`;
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
    gaming: base,
    food: base,
    self: { store: handle.store, memories: handle.repositories.cinema.memories, newId, now },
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

export function runHallsV7Contract(options: ContractOptions): void {
  test(`${options.name}: gaming, food & self persist metadata, milestones, recipes, timeline projection, reopen & trash`, async () => {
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

      // 1. 05 Gaming: idempotent catalogId upsert + playtime + platinum + milestone add/remove
      const g1 = await saveGameEntry(ports.gaming, {
        museumId,
        catalogId: 'game:zelda-botw',
        title: '塞尔达传说：旷野之息',
        studio: 'Nintendo EPD',
        releaseYear: 2017,
        platform: 'switch',
        genre: '开放世界冒险',
        relationState: 'playing',
        playtimeHours: 42.5,
        cartridgeStyle: 'emerald_hyrule',
        timezoneId: 'Asia/Shanghai',
      });
      const g1Upserted = await saveGameEntry(ports.gaming, {
        museumId,
        catalogId: 'game:zelda-botw',
        title: '塞尔达传说：旷野之息',
        relationState: 'platinum',
        playtimeHours: 168.5,
        rating: 10,
        review: '走出复苏神庙那一刻，整个海拉鲁扑面而来。',
        timezoneId: 'Asia/Shanghai',
      });
      assert.equal(g1Upserted.id, g1.id);
      assert.equal(g1Upserted.metadata.platinum, true);
      assert.equal(g1Upserted.metadata.playtimeHours, 168.5);

      const withMilestone = await addGameMilestone(ports.gaming, {
        museumId,
        entryId: g1.id,
        title: '120 座神庙全制霸',
        achievedOn: '2026-10-01',
        note: '荒野套装到手！',
      });
      assert.equal(withMilestone.metadata.milestones.length, 1);
      const msId = withMilestone.metadata.milestones[0]!.id;

      // 2. 11 Food: restaurant & private recipe with ingredients + steps
      const f1 = await saveFoodEntry(ports.food, {
        museumId,
        catalogId: 'food:tomato-egg',
        title: '深夜焦香番茄炒蛋',
        foodKind: 'home_recipe',
        cuisine: '家常私房',
        cityOrPlace: '自家厨房',
        companion: '和家人',
        flavorTags: ['鲜香', '治愈'],
        relationState: 'signature_recipe',
        rating: 10,
        palette: 'saffron_bistro',
        ingredients: ['沙瓤大番茄 2 个', '土鸡蛋 3 枚', '葱花少许'],
        recipeSteps: ['热油炒蛋至蓬松盛出', '番茄炒出沙汤再回锅合炒'],
        note: '永远百吃不腻的家的味道。',
        timezoneId: 'Asia/Shanghai',
      });
      assert.equal(f1.metadata.ingredients.length, 3);
      assert.equal(f1.metadata.recipeSteps.length, 2);

      // 3. 01 Self Identity: profile + era milestone (excluded from unified timeline!)
      await saveSelfIdentity(ports.self, {
        museumId,
        timezoneId: 'Asia/Shanghai',
        motto: '收集光阴里所有值得回望的瞬间',
        currentChapter: '2026 · 探索与创造之年',
        mbti: 'INFJ',
        zodiac: '天秤座',
        homeCity: '上海',
        lifeKeywords: ['光影', '远行', '游戏'],
      });
      const selfWithEra = await addSelfEraMilestone(ports.self, {
        museumId,
        timezoneId: 'Asia/Shanghai',
        year: 2026,
        title: '建成我的人生博物馆',
        detail: '开始用私人策展的方式收藏生命中的每一束光。',
      });
      assert.equal(selfWithEra.metadata.eraMilestones.length, 1);
      const eraId = selfWithEra.metadata.eraMilestones[0]!.id;

      // 4. Unified timeline projects gaming & food cleanly, and hides self_identity
      const timeline = await listUnifiedTimeline(ports.timeline, museumId);
      assert.ok(timeline.some((t) => t.source === 'gaming' && t.gameMeta?.playtimeHours === 168.5));
      assert.ok(timeline.some((t) => t.source === 'food' && t.foodMeta?.ingredients.length === 3));
      assert.ok(!timeline.some((t) => t.hallCode === 'self'));

      // 5. Remove milestones + soft trash & restore
      const clearedGame = await removeGameMilestone(ports.gaming, { museumId, entryId: g1.id, milestoneId: msId });
      assert.equal(clearedGame.metadata.milestones.length, 0);

      await setGameEntryTrashed(ports.gaming, { museumId, entryId: g1.id, trashed: true });
      await setFoodEntryTrashed(ports.food, { museumId, entryId: f1.id, trashed: true });
      assert.equal((await listGameEntries(ports.gaming, museumId)).length, 0);
      assert.equal((await listGameEntries(ports.gaming, museumId, { trashed: true })).length, 1);
      assert.equal((await listFoodEntries(ports.food, museumId)).length, 0);
      assert.equal((await listFoodEntries(ports.food, museumId, { trashed: true })).length, 1);

      await setGameEntryTrashed(ports.gaming, { museumId, entryId: g1.id, trashed: false });
      await setFoodEntryTrashed(ports.food, { museumId, entryId: f1.id, trashed: false });

      // 6. Reopen persistence verification
      reopened = await handle.reopen();
      const rp = makePorts(reopened);
      const gamesAfter = await listGameEntries(rp.gaming, museumId);
      const foodsAfter = await listFoodEntries(rp.food, museumId);
      const selfAfter = await getSelfIdentity(rp.self, museumId);
      assert.equal(gamesAfter.length, 1);
      assert.equal(foodsAfter.length, 1);
      assert.equal(selfAfter.metadata.mbti, 'INFJ');
      assert.equal(selfAfter.metadata.eraMilestones.length, 1);
      const afterRemove = await removeSelfEraMilestone(rp.self, {
        museumId,
        timezoneId: 'Asia/Shanghai',
        milestoneId: eraId,
      });
      assert.equal(afterRemove.metadata.eraMilestones.length, 0);
    } finally {
      if (reopened) await reopened.dispose();
      else await handle.dispose();
    }
  });
}
