import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  bootstrapLocalMuseum,
  createStudioWork,
  importStudioWorkMedia,
  listStudioWorks,
  listUnifiedTimeline,
  setStudioWorkTrashed,
  updateStudioWork,
  type StudioPorts,
} from '@lifemuseum/application';
import { createUuidV7 } from '@lifemuseum/local-store';
import type { ContractOptions, StoreHandle } from './contract';
import { createMemoryFilePort } from './cinema-contract';
import { nodeRandomFill } from './node-sqlite-driver';

export type StudioContractOptions = ContractOptions;

export function createStudioPorts(handle: StoreHandle, now = () => Date.now()): StudioPorts {
  return {
    store: handle.store,
    memories: handle.repositories.cinema.memories,
    mediaAssets: handle.repositories.mediaAssets,
    mediaBindings: handle.repositories.cinema.mediaBindings,
    newId: () => createUuidV7(now(), nodeRandomFill),
    now,
  };
}

export function runStudioContract(options: StudioContractOptions): void {
  const scope = options.name;

  test(`${scope}: studio works persist metadata, zero-copy reuse media assets, project to timeline, and survive reopen & trash`, async () => {
    const handle = await options.create();
    let reopened: StoreHandle | null = null;
    try {
      const { museum } = await bootstrapLocalMuseum({
        store: handle.store,
        profiles: handle.repositories.profiles,
        museums: handle.repositories.museums,
        halls: handle.repositories.halls,
        newId: () => createUuidV7(Date.now(), nodeRandomFill),
        timezoneId: 'Asia/Shanghai',
        locale: 'zh-CN',
      });

      const ports = createStudioPorts(handle);
      const { port: files } = createMemoryFilePort();

      const photoWork = await createStudioWork(ports, {
        museumId: museum.id,
        hallCode: 'photography',
        title: '雨后银杏街角',
        story: '傍晚六点刚停雨，街灯在湿漉漉的柏油路上映出暖金反光。',
        timezoneId: 'Asia/Shanghai',
        theme: '街头',
        style: '胶片',
        series: '秋日城市散步',
        gearOrMedium: 'Ricoh GR IIIx · 40mm f/2.8',
        locationLabel: '上海 · 永福路',
        frameStyle: 'film_border',
        featured: true,
      });

      const sampleBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
      const imported = await importStudioWorkMedia(ports, {
        museumId: museum.id,
        workId: photoWork.id,
        source: { kind: 'image', bytes: sampleBytes, mimeType: 'image/png' },
        files,
      });
      assert.equal(imported.reused, false);

      // Zero-copy curation: bind the SAME existing MediaAsset to an Art creation without copying bytes!
      const artWork = await createStudioWork(ports, {
        museumId: museum.id,
        hallCode: 'art',
        title: '雨夜色稿研究',
        story: '由街拍实景转化出的水彩冷暖色阶研究。',
        timezoneId: 'Asia/Shanghai',
        theme: '水彩',
        style: '印象',
        series: '秋日城市散步',
        gearOrMedium: 'Arches 300g 水彩纸',
        frameStyle: 'ivory_mat',
        existingAssetIds: [imported.assetId],
      });
      assert.equal(artWork.media.length, 1);
      assert.equal(artWork.media[0]!.assetId, imported.assetId);

      // Update artwork metadata in place
      const updatedArt = await updateStudioWork(ports, {
        museumId: museum.id,
        workId: artWork.id,
        featured: true,
        frameStyle: 'brass_gallery',
      });
      assert.equal(updatedArt.metadata.featured, true);
      assert.equal(updatedArt.metadata.frameStyle, 'brass_gallery');

      // Reopen database and confirm full persistence
      await handle.store.close();
      reopened = await handle.reopen();
      const reopenedPorts = createStudioPorts(reopened);

      const works = await listStudioWorks(reopenedPorts, museum.id);
      assert.equal(works.length, 2);
      const foundPhoto = works.find((w) => w.id === photoWork.id);
      const foundArt = works.find((w) => w.id === artWork.id);
      assert.equal(foundPhoto?.metadata.gearOrMedium, 'Ricoh GR IIIx · 40mm f/2.8');
      assert.equal(foundPhoto?.metadata.series, '秋日城市散步');
      assert.equal(foundArt?.metadata.frameStyle, 'brass_gallery');
      assert.equal(foundArt?.media[0]?.assetId, imported.assetId);

      // Timeline projection recognizes studio works
      const timeline = await listUnifiedTimeline({
        memories: reopened.repositories.cinema.memories,
        viewingEvents: reopened.repositories.cinema.viewingEvents,
        relations: reopened.repositories.cinema.relations,
        travelRecords: reopened.repositories.travelRecords,
        units: reopened.repositories.geo.units,
        mediaBindings: reopened.repositories.cinema.mediaBindings,
        lifelight: reopened.repositories.lifelight,
      }, museum.id);
      const studioTimeline = timeline.filter((e) => e.source === 'studio');
      assert.equal(studioTimeline.length, 2);
      assert.equal(studioTimeline.some((e) => e.studioMeta?.series === '秋日城市散步'), true);

      // Soft trash & restore
      await setStudioWorkTrashed(reopenedPorts, { museumId: museum.id, workId: artWork.id, trashed: true });
      assert.equal((await listStudioWorks(reopenedPorts, museum.id)).length, 1);
      assert.equal((await listStudioWorks(reopenedPorts, museum.id, { trashed: true })).length, 1);
      await setStudioWorkTrashed(reopenedPorts, { museumId: museum.id, workId: artWork.id, trashed: false });
      assert.equal((await listStudioWorks(reopenedPorts, museum.id)).length, 2);
    } finally {
      if (reopened) await reopened.dispose();
      else await handle.dispose();
    }
  });
}
