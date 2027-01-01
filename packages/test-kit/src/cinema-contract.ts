import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import {
  type CinemaPorts,
  buildCinemaSnapshot,
  createUserCinemaWork,
  importViewingMedia,
  listCinemaTimeline,
  persistCatalogResult,
  recordViewing,
  restoreViewing,
  setWorkRating,
  setWorkRelation,
  trashViewing,
} from '@lifemuseum/application';
import type { MediaFilePort, StagedMedia } from '@lifemuseum/contracts';
import { bootstrapLocalMuseum } from '@lifemuseum/application';
import { createUuidV7 } from '@lifemuseum/local-store';
import { FixtureCatalogProvider } from '@lifemuseum/catalog-fixture';
import { nodeRandomFill } from './node-sqlite-driver';
import type { StoreHandle } from './contract';

export interface CinemaTestSource {
  bytes: Uint8Array;
  mimeType: string;
  kind: StagedMedia['kind'];
}

/** Deterministic in-memory file port; mirrors the contract used by Web/Mobile adapters. */
export function createMemoryFilePort() {
  const staged = new Map<string, { media: StagedMedia; bytes: Uint8Array }>();
  const committed = new Map<string, Uint8Array>();
  let sequence = 0;

  const port: MediaFilePort<CinemaTestSource> = {
    async stage(source) {
      const token = `stage-${sequence++}`;
      const sha256 = createHash('sha256').update(source.bytes).digest('hex');
      const media: StagedMedia = {
        token,
        kind: source.kind,
        mimeType: source.mimeType,
        byteSize: source.bytes.length,
        sha256,
      };
      staged.set(token, { media, bytes: source.bytes });
      return media;
    },
    async commit(media, relativePath) {
      const item = staged.get(media.token);
      if (!item) throw new Error('Staged media missing');
      committed.set(relativePath, item.bytes);
      staged.delete(media.token);
    },
    async discard(media) {
      staged.delete(media.token);
    },
    async removeCommitted(relativePath) {
      committed.delete(relativePath);
    },
  };

  return { port, committed, staged };
}

export function createCinemaPorts(handle: StoreHandle): CinemaPorts {
  const repositories = handle.repositories;
  return {
    store: handle.store,
    catalogWorks: repositories.cinema.catalogWorks,
    relations: repositories.cinema.relations,
    memories: repositories.cinema.memories,
    viewingEvents: repositories.cinema.viewingEvents,
    mediaBindings: repositories.cinema.mediaBindings,
    mediaAssets: repositories.mediaAssets,
    newId: () => createUuidV7(Date.now(), nodeRandomFill),
    now: () => Date.now(),
  };
}

export interface CinemaContractOptions {
  readonly name: string;
  create(): Promise<StoreHandle>;
}

export function runCinemaContract(options: CinemaContractOptions): void {
  const scope = options.name;

  test(`${scope}: fixture search results can be persisted as catalog works`, async () => {
    const handle = await options.create();
    try {
      const ports = createCinemaPorts(handle);
      const provider = new FixtureCatalogProvider();
      const page = await provider.search({ query: '海边', limit: 10 });
      assert.equal(page.items.length, 2);
      const id = await persistCatalogResult(ports, page.items[0]!);
      const stored = await ports.catalogWorks.findById(id);
      assert.equal(stored?.title, '海边的放映机');
      assert.equal(stored?.releaseYear, 2024);
      assert.equal(stored?.sourceType, 'fixture');
      assert.equal(stored?.providerExternalId, 'movie-001');
    } finally {
      await handle.dispose();
    }
  });

  test(`${scope}: a user can create a work that is not in the public catalog`, async () => {
    const handle = await options.create();
    try {
      const ports = createCinemaPorts(handle);
      const { profile } = await bootstrapLocalMuseum({
        store: handle.store,
        profiles: handle.repositories.profiles,
        museums: handle.repositories.museums,
        halls: handle.repositories.halls,
        newId: ports.newId,
        timezoneId: 'Asia/Shanghai',
        locale: 'zh-CN',
      });
      const work = await createUserCinemaWork(ports, {
        title: '我的无名电影',
        workType: 'movie',
        ownerProfileId: profile.id,
      });
      assert.equal(work.sourceType, 'user');
      const found = await ports.catalogWorks.findById(work.id);
      assert.equal(found?.title, '我的无名电影');
      const local = await ports.catalogWorks.searchLocal('无名', 10);
      assert.equal(local.length, 1);
      // The shelf must show a created work before any relation exists.
      const created = await ports.catalogWorks.listCreated(profile.id);
      assert.deepEqual(created.map((item) => item.id), [work.id]);
    } finally {
      await handle.dispose();
    }
  });

  test(`${scope}: relation buttons are idempotent and one museum work is one row`, async () => {
    const handle = await options.create();
    try {
      const ports = createCinemaPorts(handle);
      const { museum } = await bootstrapLocalMuseum({
        store: handle.store,
        profiles: handle.repositories.profiles,
        museums: handle.repositories.museums,
        halls: handle.repositories.halls,
        newId: ports.newId,
        timezoneId: 'Asia/Shanghai',
        locale: 'zh-CN',
      });
      const work = await createUserCinemaWork(ports, {
        title: '重复点击测试',
        workType: 'movie',
        ownerProfileId: museum.profileId,
      });
      const first = await setWorkRelation(ports, { museumId: museum.id, catalogWorkId: work.id, state: 'watched' });
      const second = await setWorkRelation(ports, { museumId: museum.id, catalogWorkId: work.id, state: 'watched' });
      assert.equal(second.id, first.id);
      const rated = await setWorkRating(ports, { museumId: museum.id, catalogWorkId: work.id, rating: 9 });
      assert.equal(rated.personalRating, 9);
      await assert.rejects(
        () => setWorkRating(ports, { museumId: museum.id, catalogWorkId: work.id, rating: 11 }),
        /between 1 and 10/i,
      );
      const cleared = await setWorkRating(ports, { museumId: museum.id, catalogWorkId: work.id, rating: null });
      assert.equal(cleared.personalRating, null);
      const mine = await ports.relations.listMuseumWorks(museum.id);
      assert.equal(mine.length, 1);
    } finally {
      await handle.dispose();
    }
  });

  test(`${scope}: a viewing record writes event and memory in one transaction`, async () => {
    const handle = await options.create();
    try {
      const ports = createCinemaPorts(handle);
      const { museum } = await bootstrapLocalMuseum({
        store: handle.store,
        profiles: handle.repositories.profiles,
        museums: handle.repositories.museums,
        halls: handle.repositories.halls,
        newId: ports.newId,
        timezoneId: 'Asia/Shanghai',
        locale: 'zh-CN',
      });
      const work = await createUserCinemaWork(ports, {
        title: '同事务记录',
        workType: 'movie',
        ownerProfileId: museum.profileId,
      });
      const relation = await setWorkRelation(ports, { museumId: museum.id, catalogWorkId: work.id, state: 'want_to_watch' });
      const recorded = await recordViewing(ports, {
        relationId: relation.id,
        museumId: museum.id,
        workTitle: work.title,
        watchedAt: Date.parse('2024-06-01T12:00:00Z'),
        timezoneId: 'Asia/Shanghai',
        reviewText: '雨天看完，喜欢。',
        spoilerLevel: 'none',
      });
      assert.ok(recorded.event.id);
      assert.ok(recorded.memoryId);
      assert.equal((await ports.memories.findById(recorded.memoryId))?.hallCode, 'cinema');
      assert.equal((await ports.relations.findById(relation.id))?.relationState, 'watched');

      const timeline = await listCinemaTimeline(ports, museum.id);
      assert.equal(timeline.length, 1);
      assert.equal(timeline[0]?.reviewText, '雨天看完，喜欢。');
      assert.equal(timeline[0]?.memoryId, recorded.memoryId);
    } finally {
      await handle.dispose();
    }
  });

  test(`${scope}: media import deduplicates bytes and binds one asset to two records`, async () => {
    const handle = await options.create();
    try {
      const ports = createCinemaPorts(handle);
      const { museum } = await bootstrapLocalMuseum({
        store: handle.store,
        profiles: handle.repositories.profiles,
        museums: handle.repositories.museums,
        halls: handle.repositories.halls,
        newId: ports.newId,
        timezoneId: 'Asia/Shanghai',
        locale: 'zh-CN',
      });
      const work = await createUserCinemaWork(ports, {
        title: '两次观看',
        workType: 'movie',
        ownerProfileId: museum.profileId,
      });
      const relation = await setWorkRelation(ports, { museumId: museum.id, catalogWorkId: work.id, state: 'watched' });
      const first = await recordViewing(ports, {
        relationId: relation.id,
        museumId: museum.id,
        workTitle: work.title,
        watchedAt: Date.parse('2024-06-01T12:00:00Z'),
        timezoneId: 'Asia/Shanghai',
      });
      const second = await recordViewing(ports, {
        relationId: relation.id,
        museumId: museum.id,
        workTitle: work.title,
        watchedAt: Date.parse('2024-06-02T12:00:00Z'),
        timezoneId: 'Asia/Shanghai',
      });
      const { port, committed } = createMemoryFilePort();
      const source: CinemaTestSource = {
        bytes: new TextEncoder().encode('同一张截图'),
        mimeType: 'image/png',
        kind: 'image',
      };
      const a = await importViewingMedia(ports, { museumId: museum.id, eventId: first.event.id, source, files: port });
      const b = await importViewingMedia(ports, { museumId: museum.id, eventId: second.event.id, source, files: port });

      assert.equal(a.reused, false);
      assert.equal(b.reused, true);
      assert.equal(b.assetId, a.assetId);
      assert.notEqual(b.bindingId, a.bindingId);
      assert.equal(committed.size, 1);

      const bindings = await ports.mediaBindings.listForEntity('viewing_event', first.event.id);
      assert.equal(bindings.length, 1);
      assert.equal(bindings[0]?.assetId, a.assetId);
      assert.equal((await ports.mediaBindings.listByMuseum(museum.id)).length, 2);
    } finally {
      await handle.dispose();
    }
  });

  test(`${scope}: trash and restore keep ids, time and bindings unchanged`, async () => {
    const handle = await options.create();
    try {
      const ports = createCinemaPorts(handle);
      const { museum } = await bootstrapLocalMuseum({
        store: handle.store,
        profiles: handle.repositories.profiles,
        museums: handle.repositories.museums,
        halls: handle.repositories.halls,
        newId: ports.newId,
        timezoneId: 'Asia/Shanghai',
        locale: 'zh-CN',
      });
      const work = await createUserCinemaWork(ports, {
        title: '垃圾箱测试',
        workType: 'movie',
        ownerProfileId: museum.profileId,
      });
      const relation = await setWorkRelation(ports, { museumId: museum.id, catalogWorkId: work.id, state: 'watched' });
      const { event } = await recordViewing(ports, {
        relationId: relation.id,
        museumId: museum.id,
        workTitle: work.title,
        watchedAt: Date.parse('2024-01-02T10:00:00Z'),
        timezoneId: 'Asia/Shanghai',
      });
      const before = await buildCinemaSnapshot(ports, museum.id);

      await trashViewing(ports, event.id);
      assert.equal((await listCinemaTimeline(ports, museum.id)).length, 0);
      assert.equal((await ports.viewingEvents.listTrashed(museum.id)).length, 1);

      await restoreViewing(ports, event.id);
      const after = await buildCinemaSnapshot(ports, museum.id);
      assert.deepEqual(after, before);
      const restored = await ports.viewingEvents.findById(event.id);
      assert.equal(restored?.watchedAt, Date.parse('2024-01-02T10:00:00Z'));
    } finally {
      await handle.dispose();
    }
  });

  test(`${scope}: the cinema snapshot survives closing and reopening`, async () => {
    const handle = await options.create();
    let reopened: StoreHandle | null = null;
    try {
      const ports = createCinemaPorts(handle);
      const { museum } = await bootstrapLocalMuseum({
        store: handle.store,
        profiles: handle.repositories.profiles,
        museums: handle.repositories.museums,
        halls: handle.repositories.halls,
        newId: ports.newId,
        timezoneId: 'Asia/Shanghai',
        locale: 'zh-CN',
      });
      const work = await createUserCinemaWork(ports, {
        title: '重开持久',
        workType: 'movie',
        ownerProfileId: museum.profileId,
      });
      const relation = await setWorkRelation(ports, { museumId: museum.id, catalogWorkId: work.id, state: 'watched' });
      await recordViewing(ports, {
        relationId: relation.id,
        museumId: museum.id,
        workTitle: work.title,
        watchedAt: Date.parse('2025-03-03T08:00:00Z'),
        timezoneId: 'Asia/Shanghai',
        reviewText: 'unicode 🌧 与长文本。',
      });
      const before = await buildCinemaSnapshot(ports, museum.id);

      await handle.store.close();
      reopened = await handle.reopen();
      const after = await buildCinemaSnapshot(createCinemaPorts(reopened), museum.id);
      assert.deepEqual(after, before);
    } finally {
      if (reopened) await reopened.dispose();
      else await handle.dispose();
    }
  });
}
