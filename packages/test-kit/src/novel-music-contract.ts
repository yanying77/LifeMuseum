import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  addNovelExcerpt,
  bootstrapLocalMuseum,
  listMusicEntries,
  listNovelEntries,
  listUnifiedTimeline,
  removeNovelExcerpt,
  saveMusicEntry,
  saveNovelEntry,
  setMusicEntryTrashed,
  setNovelEntryTrashed,
  type MusicPorts,
  type NovelPorts,
} from '@lifemuseum/application';
import { createUuidV7 } from '@lifemuseum/local-store';
import type { ContractOptions, StoreHandle } from './contract';
import { nodeRandomFill } from './node-sqlite-driver';

export function createNovelMusicPorts(handle: StoreHandle, now = () => Date.now()): NovelPorts & MusicPorts {
  return {
    store: handle.store,
    memories: handle.repositories.cinema.memories,
    mediaAssets: handle.repositories.mediaAssets,
    mediaBindings: handle.repositories.cinema.mediaBindings,
    newId: () => createUuidV7(now(), nodeRandomFill),
    now,
  };
}

export function runNovelMusicContract(options: ContractOptions): void {
  const scope = options.name;

  test(`${scope}: novel & music entries persist metadata, excerpts, playlists, timeline projection, reopen & trash`, async () => {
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

      const ports = createNovelMusicPorts(handle);

      // Novel: save + idempotent catalogId upsert + add/remove excerpt
      const book = await saveNovelEntry(ports, {
        museumId: museum.id,
        catalogId: 'novel:three-body',
        title: '三体',
        author: '刘慈欣',
        category: 'scifi_fantasy',
        relationState: 'reading',
        spinePalette: 'navy',
        timezoneId: 'Asia/Shanghai',
      });
      const updatedBook = await saveNovelEntry(ports, {
        museumId: museum.id,
        catalogId: 'novel:three-body',
        title: '三体',
        relationState: 'read',
        rating: 10,
        favorite: true,
        review: '宏大的宇宙社会学想象。',
        timezoneId: 'Asia/Shanghai',
      });
      assert.equal(updatedBook.id, book.id);
      assert.equal(updatedBook.metadata.relationState, 'read');
      assert.equal(updatedBook.metadata.rating, 10);

      const withQuote = await addNovelExcerpt(ports, {
        museumId: museum.id,
        entryId: book.id,
        quote: '给岁月以文明，而不是给文明以岁月。',
        pageOrChapter: '第二部 · 黑暗森林',
        note: '最震撼的一句。',
      });
      assert.equal(withQuote.metadata.excerpts.length, 1);

      // Music: album + live concert
      const vinyl = await saveMusicEntry(ports, {
        museumId: museum.id,
        catalogId: 'music:fantasy-jay',
        title: '范特西',
        artist: '周杰伦',
        albumName: '范特西',
        releaseYear: 2001,
        musicKind: 'album',
        genre: '华语流行 / R&B',
        relationState: 'favorite',
        playlistName: '青春夜车歌单',
        rating: 10,
        vinylStyle: 'crimson_jazz',
        note: '高三晚自习耳机里的整个秋天。',
        timezoneId: 'Asia/Shanghai',
      });

      const live = await saveMusicEntry(ports, {
        museumId: museum.id,
        title: '坂本龙一纪念音乐会',
        artist: '坂本龙一作品室内乐团',
        musicKind: 'live',
        genre: '现代古典',
        relationState: 'listened',
        liveVenue: '上海音乐厅',
        vinylStyle: 'midnight_gold',
        note: '最后一曲 Merry Christmas Mr. Lawrence 全场静默。',
        timezoneId: 'Asia/Shanghai',
      });

      await handle.store.close();
      reopened = await handle.reopen();
      const reopenedPorts = createNovelMusicPorts(reopened);

      const novels = await listNovelEntries(reopenedPorts, museum.id);
      assert.equal(novels.length, 1);
      assert.equal(novels[0]!.metadata.excerpts[0]!.quote, '给岁月以文明，而不是给文明以岁月。');

      const musics = await listMusicEntries(reopenedPorts, museum.id);
      assert.equal(musics.length, 2);
      assert.equal(musics.some((m) => m.id === vinyl.id && m.metadata.playlistName === '青春夜车歌单'), true);
      assert.equal(musics.some((m) => m.id === live.id && m.metadata.liveVenue === '上海音乐厅'), true);

      // Unified timeline projection
      const timeline = await listUnifiedTimeline({
        memories: reopened.repositories.cinema.memories,
        viewingEvents: reopened.repositories.cinema.viewingEvents,
        relations: reopened.repositories.cinema.relations,
        travelRecords: reopened.repositories.travelRecords,
        units: reopened.repositories.geo.units,
        mediaBindings: reopened.repositories.cinema.mediaBindings,
        lifelight: reopened.repositories.lifelight,
      }, museum.id);
      assert.equal(timeline.filter((e) => e.source === 'novel').length, 1);
      assert.equal(timeline.filter((e) => e.source === 'music').length, 2);

      // Excerpt remove + soft trash/restore
      const withoutQuote = await removeNovelExcerpt(reopenedPorts, {
        museumId: museum.id,
        entryId: book.id,
        excerptId: withQuote.metadata.excerpts[0]!.id,
      });
      assert.equal(withoutQuote.metadata.excerpts.length, 0);

      await setNovelEntryTrashed(reopenedPorts, { museumId: museum.id, entryId: book.id, trashed: true });
      await setMusicEntryTrashed(reopenedPorts, { museumId: museum.id, entryId: live.id, trashed: true });
      assert.equal((await listNovelEntries(reopenedPorts, museum.id)).length, 0);
      assert.equal((await listMusicEntries(reopenedPorts, museum.id)).length, 1);
      await setNovelEntryTrashed(reopenedPorts, { museumId: museum.id, entryId: book.id, trashed: false });
      await setMusicEntryTrashed(reopenedPorts, { museumId: museum.id, entryId: live.id, trashed: false });
      assert.equal((await listNovelEntries(reopenedPorts, museum.id)).length, 1);
      assert.equal((await listMusicEntries(reopenedPorts, museum.id)).length, 2);
    } finally {
      if (reopened) await reopened.dispose();
      else await handle.dispose();
    }
  });
}
