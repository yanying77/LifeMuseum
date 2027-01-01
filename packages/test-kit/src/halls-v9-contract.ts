import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  addPetMoment,
  addSelfEraMilestone,
  addSocialSharedMemory,
  addWorkProject,
  bootstrapLocalMuseum,
  fulfillWishEntry,
  listExperienceEntries,
  listLifeEntries,
  listPetEntries,
  listProjectedExperiences,
  listSocialEntries,
  listUnifiedTimeline,
  listWorkEntries,
  recordQuickMemory,
  removePetMoment,
  removeSocialSharedMemory,
  removeWorkProject,
  saveExperienceEntry,
  saveLifeEntry,
  savePetEntry,
  saveSocialEntry,
  saveWishEntry,
  saveWorkEntry,
  setExperienceEntryTrashed,
  setLifeEntryTrashed,
  setPetEntryTrashed,
  setSocialEntryTrashed,
  setWorkEntryTrashed,
  type ExperiencePorts,
  type ExperienceProjectionPorts,
  type LifePorts,
  type PetPorts,
  type QuickMemoryPorts,
  type SelfPorts,
  type SocialPorts,
  type UnifiedTimelinePorts,
  type WishPorts,
  type WorkPorts,
} from '@lifemuseum/application';
import { createUuidV7 } from '@lifemuseum/local-store';
import type { ContractOptions, StoreHandle } from './contract';
import { nodeRandomFill } from './node-sqlite-driver';

function makePorts(handle: StoreHandle): {
  work: WorkPorts;
  pets: PetPorts;
  social: SocialPorts;
  life: LifePorts;
  experience: ExperiencePorts;
  expProjection: ExperienceProjectionPorts;
  self: SelfPorts;
  wishes: WishPorts;
  quick: QuickMemoryPorts;
  timeline: UnifiedTimelinePorts;
} {
  let seq = 0;
  let clock = 1_770_000_000_000;
  const newId = () => `v9-id-${++seq}`;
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
    work: base,
    pets: base,
    social: base,
    life: base,
    experience: base,
    expProjection: {
      memories: handle.repositories.cinema.memories,
      mediaBindings: handle.repositories.cinema.mediaBindings,
      lifelight: handle.repositories.lifelight,
    },
    self: { store: handle.store, memories: handle.repositories.cinema.memories, newId, now },
    wishes: { store: handle.store, memories: handle.repositories.cinema.memories, newId, now },
    quick: base,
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

export function runHallsV9Contract(options: ContractOptions): void {
  test(`${options.name}: work (16), pets (18), social (19), life (20) & experience (21) persist, project & trash cleanly`, async () => {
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

      // 1. 16 Work + nested project milestone
      const w1 = await saveWorkEntry(ports.work, {
        museumId,
        title: '光年实验室 · 主创产品设计师',
        organization: '光年实验室',
        roleTitle: '主创产品设计师',
        industry: '设计与创意',
        stage: 'full_time',
        periodStart: '2024-03',
        current: true,
        highlightAchievement: '独立主导数字人生博物馆体验设计',
        timezoneId: 'Asia/Shanghai',
      });
      const w1Proj = await addWorkProject(ports.work, {
        museumId,
        entryId: w1.id,
        name: 'LifeMuseum 22 馆策展体系',
        yearOrPeriod: '2026',
        outcome: '实现 22 座专馆全馆点亮',
      });
      assert.equal(w1Proj.metadata.projects.length, 1);
      const projId = w1Proj.metadata.projects[0]!.id;

      // 2. 18 Pets + daily/milestone moment
      const p1 = await savePetEntry(ports.pets, {
        museumId,
        name: '团子',
        nickname: '小团大人',
        species: 'cat',
        breedOrColor: '橘白长毛',
        stage: 'together',
        metDate: '2022-10-15',
        traits: ['粘人精', '呼噜发动机'],
        favoriteThing: '趴在键盘旁晒午后太阳',
        timezoneId: 'Asia/Shanghai',
      });
      const p1Mom = await addPetMoment(ports.pets, {
        museumId,
        entryId: p1.id,
        dateLabel: '2022-10-15',
        kind: 'milestone',
        title: '雨夜纸箱初遇带回家',
        note: '第一晚就睡在枕头边打呼噜',
      });
      assert.equal(p1Mom.metadata.moments.length, 1);
      const momId = p1Mom.metadata.moments[0]!.id;

      // 3. 19 Social + shared memory
      const s1 = await saveSocialEntry(ports.social, {
        museumId,
        name: '阿川',
        circle: 'close_friend',
        relationLabel: '十年挚友',
        metEraOrYear: '2016 大学时代',
        cityOrBond: '上海 · 徒步与摄影搭档',
        gratitudeNote: '每次低谷时都能聊到凌晨三点的知己。',
        starredBond: true,
        timezoneId: 'Asia/Shanghai',
      });
      const s1Mem = await addSocialSharedMemory(ports.social, {
        museumId,
        entryId: s1.id,
        dateLabel: '2025-05-02',
        title: '一起雨中徒步四明山',
        hallHint: '06 旅游',
      });
      assert.equal(s1Mem.metadata.sharedMemories.length, 1);
      const sharedId = s1Mem.metadata.sharedMemories[0]!.id;

      // 4. 20 Life + seamless adoption of standalone quick memory (hallCode = 'life')
      const l1 = await saveLifeEntry(ports.life, {
        museumId,
        title: '朝南阳台的周末手冲角落',
        facet: 'living_space',
        spaceOrPlace: '自家阳台小桌',
        atmosphere: 'sunlit_afternoon',
        seasonOrTime: '深秋周六',
        cherished: true,
        body: '阳光穿过绿植叶缝落在木桌上，整个人都慢了下来。',
        timezoneId: 'Asia/Shanghai',
      });
      await recordQuickMemory(ports.quick, {
        museumId,
        hallCode: 'life',
        title: '下班路上的橘色晚霞',
        summary: '随手记下今天抬头看见的好天气。',
        timezoneId: 'Asia/Shanghai',
      });
      const allLife = await listLifeEntries(ports.life, museumId);
      assert.equal(allLife.length, 2, 'Should include structured life_entry AND standalone life quick memory');

      // 5. 21 Experience + Cross-Hall Milestone Projection (Self Era + Work + Fulfilled Wish + Native Experience)
      await addSelfEraMilestone(ports.self, {
        museumId,
        timezoneId: 'Asia/Shanghai',
        year: 2024,
        title: '搬进属于自己的第一间小书房',
      });
      const wish = await saveWishEntry(ports.wishes, {
        museumId,
        title: '出版个人摄影画册',
        dimension: 'experience',
        timezoneId: 'Asia/Shanghai',
      });
      await fulfillWishEntry(ports.wishes, {
        museumId,
        entryId: wish.id,
        fulfillmentNote: '拿到实体样书的那一刻热泪盈眶',
      });
      const ex1 = await saveExperienceEntry(ports.experience, {
        museumId,
        title: '第一次独自背包远行两千公里',
        experienceKind: 'first_time',
        chapterOrEra: '二十二岁盛夏',
        dateOrYearLabel: '2021-07-18',
        placeLabel: '川西高原',
        takeaway: '学会与孤独坦然相处，世界从此变得辽阔。',
        timezoneId: 'Asia/Shanghai',
      });

      const projectedExp = await listProjectedExperiences(ports.expProjection, museumId);
      assert.ok(projectedExp.some((e) => e.sourceKind === 'native' && e.nativeEntryId === ex1.id));
      assert.ok(projectedExp.some((e) => e.sourceKind === 'self_era' && e.title.includes('小书房')));
      assert.ok(projectedExp.some((e) => e.sourceKind === 'work' && e.title.includes('光年实验室')));
      assert.ok(projectedExp.some((e) => e.sourceKind === 'wishes' && e.title.includes('摄影画册')));

      // 6. Unified Timeline projection check across all 5 new halls
      const timeline = await listUnifiedTimeline(ports.timeline, museumId);
      assert.ok(timeline.some((t) => t.source === 'work' && t.workMeta?.organization === '光年实验室'));
      assert.ok(timeline.some((t) => t.source === 'pets' && t.petMeta?.nickname === '小团大人'));
      assert.ok(timeline.some((t) => t.source === 'social' && t.socialMeta?.relationLabel === '十年挚友'));
      assert.ok(timeline.some((t) => t.source === 'life' && t.lifeMeta?.facet === 'living_space'));
      assert.ok(timeline.some((t) => t.source === 'experience' && t.experienceMeta?.experienceKind === 'first_time'));

      // 7. Nested item removal + Soft trash & restore + Reopen persistence
      assert.equal((await removeWorkProject(ports.work, { museumId, entryId: w1.id, projectId: projId })).metadata.projects.length, 0);
      assert.equal((await removePetMoment(ports.pets, { museumId, entryId: p1.id, momentId: momId })).metadata.moments.length, 0);
      assert.equal((await removeSocialSharedMemory(ports.social, { museumId, entryId: s1.id, sharedId })).metadata.sharedMemories.length, 0);

      await setWorkEntryTrashed(ports.work, { museumId, entryId: w1.id, trashed: true });
      await setPetEntryTrashed(ports.pets, { museumId, entryId: p1.id, trashed: true });
      await setSocialEntryTrashed(ports.social, { museumId, entryId: s1.id, trashed: true });
      await setLifeEntryTrashed(ports.life, { museumId, entryId: l1.id, trashed: true });
      await setExperienceEntryTrashed(ports.experience, { museumId, entryId: ex1.id, trashed: true });

      assert.equal((await listWorkEntries(ports.work, museumId)).length, 0);
      assert.equal((await listPetEntries(ports.pets, museumId)).length, 0);
      assert.equal((await listSocialEntries(ports.social, museumId)).length, 0);
      assert.equal((await listExperienceEntries(ports.experience, museumId)).length, 0);

      await setWorkEntryTrashed(ports.work, { museumId, entryId: w1.id, trashed: false });
      await setPetEntryTrashed(ports.pets, { museumId, entryId: p1.id, trashed: false });
      await setSocialEntryTrashed(ports.social, { museumId, entryId: s1.id, trashed: false });
      await setLifeEntryTrashed(ports.life, { museumId, entryId: l1.id, trashed: false });
      await setExperienceEntryTrashed(ports.experience, { museumId, entryId: ex1.id, trashed: false });

      reopened = await handle.reopen();
      const rp = makePorts(reopened);
      assert.equal((await listWorkEntries(rp.work, museumId)).length, 1);
      assert.equal((await listPetEntries(rp.pets, museumId)).length, 1);
      assert.equal((await listSocialEntries(rp.social, museumId)).length, 1);
      assert.equal((await listLifeEntries(rp.life, museumId)).length, 2);
      assert.equal((await listExperienceEntries(rp.experience, museumId)).length, 1);
    } finally {
      if (reopened) await reopened.dispose();
      else await handle.dispose();
    }
  });
}
