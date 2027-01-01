'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Disc3, Heart, Repeat, Star } from 'lucide-react';
import {
  listMusicEntries,
  saveMusicEntry,
  setMusicEntryTrashed,
  type MusicEntry,
} from '@lifemuseum/application';
import {
  MUSIC_KINDS,
  MUSIC_RELATION_LABELS,
  type MusicKind,
  type MusicRelationState,
  type VinylStyle,
} from '@lifemuseum/domain';
import { HallShell } from '../../src/museum/hall-shell';
import { useMuseum } from '../../src/museum/museum-provider';
import { getWebStore } from '../../src/museum/store-singleton';
import { createWebNovelMusicPorts } from '../../src/museum/novel-music-ports';
import { MUSIC_LIBRARY, type MusicLibraryEntry } from '../../src/museum/music-library';
import { MusicSleeve, VinylTurntableStage } from '../../src/museum/music-sleeve';
import { resolveMusicCover } from '../../src/museum/cover-resolver';
import { VinylSleeveStack } from '../../src/museum/ui/subframe-motion';
import { triggerLightBurst } from '../../src/museum/light-burst';

type MusicTab = 'crate' | 'playlists' | 'live' | 'catalog';

const VINYL_STYLES: readonly { code: VinylStyle; label: string; color: string }[] = [
  { code: 'midnight_gold', label: '午夜黑金', color: '#d8ae5e' },
  { code: 'crimson_jazz', label: '爵士绯红', color: '#c63b48' },
  { code: 'violet_synth', label: '霓虹紫罗兰', color: '#8b5cf6' },
  { code: 'emerald_folk', label: '森林民谣', color: '#389978' },
  { code: 'cobalt_classic', label: '古典深蓝', color: '#3b82c4' },
  { code: 'amber_soul', label: '灵魂暖琥珀', color: '#cf7d36' },
];

const PLAYLIST_PRESETS = ['深夜书房伴读', '公路夜驾歌单', '青春校园循环', '雨天微醺爵士', '旅途原声带', '年度人生单曲'] as const;

function formatMusicDate(ts: number): string {
  if (!ts) return '时间未定';
  try {
    return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(ts));
  } catch {
    return new Date(ts).toISOString().slice(0, 10);
  }
}

export default function MusicPage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const [entries, setEntries] = useState<readonly MusicEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly MusicEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<MusicTab>('catalog');
  const [spinning, setSpinning] = useState(false);
  const [turntableId, setTurntableId] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<MusicLibraryEntry | null>(null);
  const [crateIdx, setCrateIdx] = useState(0);
  const [kindFilter, setKindFilter] = useState<'all' | MusicKind>('all');
  const [playlistFilter, setPlaylistFilter] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [trashOpen, setTrashOpen] = useState(false);

  // Composer Modal
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<MusicEntry | null>(null);
  const [formCatalogId, setFormCatalogId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formArtist, setFormArtist] = useState('');
  const [formAlbum, setFormAlbum] = useState('');
  const [formYear, setFormYear] = useState('');
  const [formKind, setFormKind] = useState<MusicKind>('album');
  const [formGenre, setFormGenre] = useState('');
  const [formRelation, setFormRelation] = useState<MusicRelationState>('favorite');
  const [formPlaylist, setFormPlaylist] = useState('');
  const [formVenue, setFormVenue] = useState('');
  const [formMood, setFormMood] = useState('');
  const [formRating, setFormRating] = useState('');
  const [formNote, setFormNote] = useState('');
  const [formStyle, setFormStyle] = useState<VinylStyle>('midnight_gold');

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createWebNovelMusicPorts(await getWebStore());
    const [active, removed] = await Promise.all([
      listMusicEntries(ports, museum.id),
      listMusicEntries(ports, museum.id, { trashed: true }),
    ]);
    setEntries(active);
    setTrashed(removed);
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取黑胶唱片室失败');
      setLoading(false);
    });
  }, [museumStatus, museum, refresh]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q');
    if (q) {
      setQuery(q);
      setTab('catalog');
    }
    if (params.get('new') === '1') openCreateComposer();
  }, []);

  const activeDisc = useMemo(() => {
    if (turntableId) {
      const found = entries.find((e) => e.id === turntableId);
      if (found) return found;
    }
    return entries[0] ?? null;
  }, [entries, turntableId]);

  const turntableDisplay = useMemo(() => {
    if (previewItem) {
      return {
        isPreview: true as const,
        workId: previewItem.id,
        title: previewItem.title,
        artist: previewItem.artist,
        releaseYear: previewItem.releaseYear,
        genre: previewItem.genre,
        playlistName: null as string | null,
        note: previewItem.note,
        vinylStyle: previewItem.vinylStyle,
        catalogItem: previewItem,
        savedEntry: entries.find((e) => e.metadata.catalogId === previewItem.id) ?? null,
      };
    }
    if (activeDisc) {
      return {
        isPreview: false as const,
        workId: activeDisc.metadata.catalogId ?? activeDisc.id,
        title: activeDisc.title,
        artist: activeDisc.metadata.artist,
        releaseYear: activeDisc.metadata.releaseYear,
        genre: activeDisc.metadata.genre,
        playlistName: activeDisc.metadata.playlistName,
        note: activeDisc.note,
        vinylStyle: activeDisc.metadata.vinylStyle,
        catalogItem: null as MusicLibraryEntry | null,
        savedEntry: activeDisc,
      };
    }
    return null;
  }, [previewItem, activeDisc, entries]);

  const entryByCatalogId = useMemo(() => {
    const map = new Map<string, MusicEntry>();
    for (const e of entries) {
      if (e.metadata.catalogId) map.set(e.metadata.catalogId, e);
    }
    return map;
  }, [entries]);

  const playlists = useMemo(() => {
    const map = new Map<string, MusicEntry[]>();
    for (const e of entries) {
      const name = e.metadata.playlistName || '未归类珍藏';
      const list = map.get(name) ?? [];
      list.push(e);
      map.set(name, list);
    }
    return [...map.entries()].map(([name, items]) => ({ name, items }));
  }, [entries]);

  const liveEntries = useMemo(() => entries.filter((e) => e.metadata.musicKind === 'live' || Boolean(e.metadata.liveVenue)), [entries]);

  const filteredCrate = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('zh-CN');
    return entries.filter((e) => {
      if (kindFilter !== 'all' && e.metadata.musicKind !== kindFilter) return false;
      if (playlistFilter && (e.metadata.playlistName || '未归类珍藏') !== playlistFilter) return false;
      if (!needle) return true;
      const hay = `${e.title} ${e.metadata.artist} ${e.metadata.albumName ?? ''} ${e.metadata.genre ?? ''} ${e.metadata.playlistName ?? ''} ${e.note ?? ''}`.toLocaleLowerCase('zh-CN');
      return hay.includes(needle);
    });
  }, [entries, kindFilter, playlistFilter, query]);

  const filteredCatalog = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('zh-CN');
    return MUSIC_LIBRARY.filter((item) => {
      if (kindFilter !== 'all' && item.musicKind !== kindFilter) return false;
      if (!needle) return true;
      const hay = `${item.title} ${item.artist} ${item.albumName} ${item.region} ${item.genre} ${item.moodTag} ${item.note}`.toLocaleLowerCase('zh-CN');
      return hay.includes(needle);
    });
  }, [kindFilter, query]);

  const featuredCrateRecords = useMemo(() => {
    const picks = ['music:fantasy', 'music:ye-huimei', 'music:abbey-road']
      .map((id) => MUSIC_LIBRARY.find((m) => m.id === id))
      .filter((x): x is MusicLibraryEntry => Boolean(x));
    return picks.length >= 3 ? picks : MUSIC_LIBRARY.slice(0, 3);
  }, []);

  const repeatCount = useMemo(() => entries.filter((e) => e.metadata.relationState === 'on_repeat' || e.metadata.relationState === 'favorite').length, [entries]);
  const namedPlaylistCount = useMemo(() => new Set(entries.map((e) => e.metadata.playlistName).filter(Boolean)).size, [entries]);

  function openCreateComposer(preset?: MusicLibraryEntry, defaultKind?: MusicKind) {
    setEditingEntry(null);
    setFormCatalogId(preset?.id ?? null);
    setFormTitle(preset?.title ?? '');
    setFormArtist(preset?.artist ?? '');
    setFormAlbum(preset?.albumName ?? '');
    setFormYear(preset?.releaseYear ? String(preset.releaseYear) : '');
    setFormKind(defaultKind ?? preset?.musicKind ?? 'album');
    setFormGenre(preset?.genre ?? '');
    setFormRelation('favorite');
    setFormPlaylist(playlistFilter && playlistFilter !== '未归类珍藏' ? playlistFilter : '');
    setFormVenue('');
    setFormMood(preset?.moodTag ?? '');
    setFormRating('');
    setFormNote('');
    setFormStyle(preset?.vinylStyle ?? 'midnight_gold');
    setError(null);
    setComposerOpen(true);
  }

  function openEditComposer(entry: MusicEntry) {
    setEditingEntry(entry);
    setFormCatalogId(entry.metadata.catalogId);
    setFormTitle(entry.title);
    setFormArtist(entry.metadata.artist);
    setFormAlbum(entry.metadata.albumName ?? '');
    setFormYear(entry.metadata.releaseYear ? String(entry.metadata.releaseYear) : '');
    setFormKind(entry.metadata.musicKind);
    setFormGenre(entry.metadata.genre ?? '');
    setFormRelation(entry.metadata.relationState);
    setFormPlaylist(entry.metadata.playlistName ?? '');
    setFormVenue(entry.metadata.liveVenue ?? '');
    setFormMood(entry.metadata.moodTag ?? '');
    setFormRating(entry.metadata.rating ? String(entry.metadata.rating) : '');
    setFormNote(entry.note ?? '');
    setFormStyle(entry.metadata.vinylStyle);
    setError(null);
    setComposerOpen(true);
  }

  async function quickMarkCatalog(item: MusicLibraryEntry, state: MusicRelationState) {
    if (!museum || busy) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createWebNovelMusicPorts(await getWebStore());
      const saved = await saveMusicEntry(ports, {
        museumId: museum.id,
        catalogId: item.id,
        title: item.title,
        artist: item.artist,
        albumName: item.albumName,
        releaseYear: item.releaseYear,
        musicKind: item.musicKind,
        genre: item.genre,
        relationState: state,
        moodTag: item.moodTag,
        vinylStyle: item.vinylStyle,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setPreviewItem(null);
      setTurntableId(saved.id);
      setSpinning(true);
      setNotice(`已将《${item.title}》放上黑胶唱机 · ${MUSIC_RELATION_LABELS[state]}`);
      if (typeof window !== 'undefined') {
        triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.42, ['#c09bff', '#f2cf88', '#7ce8be']);
      }
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '收录唱片失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveComposer(event: FormEvent) {
    event.preventDefault();
    if (!museum || busy) return;
    const title = formTitle.trim();
    if (!title) {
      setError('请填写曲目、专辑或演出的名称。');
      return;
    }
    const yearNum = formYear.trim() ? Number(formYear) : null;
    const ratingNum = formRating.trim() ? Number(formRating) : null;
    if (ratingNum !== null && (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 10)) {
      setError('评分请填 1 到 10 的整数。');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const ports = createWebNovelMusicPorts(await getWebStore());
      const saved = await saveMusicEntry(ports, {
        museumId: museum.id,
        entryId: editingEntry?.id,
        catalogId: formCatalogId,
        title,
        artist: formArtist.trim() || '佚名音乐人',
        albumName: formAlbum.trim() || null,
        releaseYear: yearNum && Number.isInteger(yearNum) ? yearNum : null,
        musicKind: formKind,
        genre: formGenre.trim() || null,
        relationState: formRelation,
        playlistName: formPlaylist.trim() || null,
        liveVenue: formVenue.trim() || null,
        moodTag: formMood.trim() || null,
        rating: ratingNum,
        note: formNote.trim() || null,
        vinylStyle: formStyle,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setComposerOpen(false);
      setPreviewItem(null);
      setTurntableId(saved.id);
      setSpinning(true);
      setNotice(editingEntry ? `已更新《${saved.title}》的唱片档案` : `已将《${saved.title}》压制收入黑胶唱片室`);
      if (!editingEntry && typeof window !== 'undefined') {
        triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.42, ['#c09bff', '#f2cf88', '#7ce8be']);
      }
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleTrash(entryId: string, toTrash: boolean) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createWebNovelMusicPorts(await getWebStore());
      await setMusicEntryTrashed(ports, { museumId: museum.id, entryId, trashed: toTrash });
      if (toTrash && turntableId === entryId) setTurntableId(null);
      setNotice(toTrash ? '已移入唱片室垃圾箱' : '已将唱片恢复到唱片架');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '操作失败');
    } finally {
      setBusy(false);
    }
  }

  return (
    <HallShell
      hall="music"
      index="04 · 音乐唱片室"
      title="午夜黑胶唱片室"
      wide
      compactHead
      onQuickSaved={() => void refresh()}
    >
      {museumStatus === 'onboarding' ? (
        <section className="empty-state">
          <p>请先回到展馆大厅为你的博物馆命名，即可点亮午夜黑胶唱片室。</p>
          <Link href="/" className="btn btn--primary">回到展馆大厅</Link>
        </section>
      ) : (
        <div className="mu-shell">
          {/* Interactive Midnight Vinyl Listening Stage */}
          <section className="mu-hero">
            <div className="mu-stage-grid">
              <div className="mu-stage-left">
                <VinylTurntableStage
                  workId={turntableDisplay?.workId ?? null}
                  title={turntableDisplay ? turntableDisplay.title : '静候第一张黑胶'}
                  artist={turntableDisplay ? turntableDisplay.artist : 'LIFEMUSEUM · 04'}
                  vinylStyle={turntableDisplay?.vinylStyle ?? 'midnight_gold'}
                  spinning={spinning}
                  onToggleSpin={() => setSpinning((prev) => !prev)}
                />
                <span className="mu-honest-note">
                  {turntableDisplay?.isPreview
                    ? '试播唱盘展台 · 点击右侧按钮即可收入私人唱片架'
                    : '视觉唱盘律动展台 · 专注记录你的聆听记忆、人生歌单与现场票根'}
                </span>
              </div>

              <div className="mu-stage-right">
                <span className="mu-kicker">
                  {turntableDisplay?.isPreview ? '04 · 正在试播唱片库黑胶' : '04 · 音乐与黑胶馆藏'}
                </span>
                <h2 className="mu-title">
                  {turntableDisplay ? `《${turntableDisplay.title}》` : '午夜黑胶唱片室'}
                </h2>
                <p className="mu-subtitle">
                  {turntableDisplay ? (
                    <>
                      {turntableDisplay.artist}
                      {turntableDisplay.releaseYear ? ` · ${turntableDisplay.releaseYear}` : ''}
                      {turntableDisplay.genre ? ` · ${turntableDisplay.genre}` : ''}
                      {turntableDisplay.playlistName ? ` · 歌单「${turntableDisplay.playlistName}」` : ''}
                    </>
                  ) : (
                    '反复循环的旋律、耳机里陪你度过某个季节的专辑，以及荧光棒亮起的演出现场。'
                  )}
                </p>
                {turntableDisplay?.note ? <p className="mu-active-note">“{turntableDisplay.note}”</p> : null}

                <div className="mu-metrics">
                  <div>
                    <strong className="lm-numeral">{entries.length}</strong>
                    <span>黑胶藏品</span>
                  </div>
                  <div>
                    <strong className="lm-numeral">{repeatCount}</strong>
                    <span>循环珍藏</span>
                  </div>
                  <div>
                    <strong className="lm-numeral">{namedPlaylistCount}</strong>
                    <span>人生歌单</span>
                  </div>
                  <div>
                    <strong className="lm-numeral">{liveEntries.length}</strong>
                    <span>现场票根</span>
                  </div>
                </div>

                <div className="mu-hero-btns">
                  {turntableDisplay?.isPreview && turntableDisplay.catalogItem ? (
                    <>
                      <button
                        type="button"
                        className="btn btn--primary"
                        disabled={busy}
                        onClick={() => void quickMarkCatalog(turntableDisplay.catalogItem!, 'favorite')}
                      >
                        ★ 珍藏《{turntableDisplay.title}》
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={busy}
                        onClick={() => void quickMarkCatalog(turntableDisplay.catalogItem!, 'on_repeat')}
                      >
                        ♫ 标记循环
                      </button>
                    </>
                  ) : (
                    <>
                      <button type="button" className="btn btn--primary" onClick={() => openCreateComposer()}>
                        + 收录唱片 / 单曲
                      </button>
                      <button type="button" className="btn" onClick={() => openCreateComposer(undefined, 'live')}>
                        + 收藏现场票根
                      </button>
                    </>
                  )}
                  {turntableDisplay?.savedEntry ? (
                    <button type="button" className="btn btn--quiet" onClick={() => openEditComposer(turntableDisplay.savedEntry!)}>
                      编辑当前唱片
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="mu-stage-crate">
                <VinylSleeveStack
                  items={featuredCrateRecords.map((r) => ({
                    id: r.id,
                    title: r.title,
                    artist: r.artist,
                    year: r.releaseYear,
                    coverUrl: resolveMusicCover(r.id, r.title, r.artist),
                  }))}
                  selectedIndex={crateIdx}
                  onSelect={(nextIdx) => {
                    setCrateIdx(nextIdx);
                    const picked = featuredCrateRecords[nextIdx];
                    if (picked) {
                      setPreviewItem(picked);
                      setSpinning(true);
                    }
                  }}
                />
              </div>
            </div>

            <div className="mu-toolbar">
              <div className="nv-tabs" role="tablist" aria-label="唱片室分区">
                <button type="button" role="tab" aria-selected={tab === 'crate'} onClick={() => setTab('crate')}>
                  我的唱片架 ({entries.length})
                </button>
                <button type="button" role="tab" aria-selected={tab === 'playlists'} onClick={() => setTab('playlists')}>
                  人生歌单 ({playlists.length})
                </button>
                <button type="button" role="tab" aria-selected={tab === 'live'} onClick={() => setTab('live')}>
                  现场票根 ({liveEntries.length})
                </button>
                <button type="button" role="tab" aria-selected={tab === 'catalog'} onClick={() => setTab('catalog')}>
                  发现唱片库 ({MUSIC_LIBRARY.length})
                </button>
              </div>
              <input
                type="search"
                className="nv-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="检索歌名、专辑、歌手、风格或歌单…"
                aria-label="检索音乐"
              />
            </div>

            {playlistFilter ? (
              <div className="st-active-series">
                <span>正在翻阅人生歌单：<strong>「{playlistFilter}」</strong></span>
                <button type="button" className="btn btn--quiet" onClick={() => setPlaylistFilter(null)}>
                  显示全部唱片
                </button>
              </div>
            ) : null}
          </section>

          {notice ? <p className="notice" role="status">{notice}</p> : null}
          {error && !composerOpen ? <p className="notice notice--error" role="alert">{error}</p> : null}

          {loading ? (
            <div className="st-loading" role="status">正在预热真空管唱放…</div>
          ) : tab === 'crate' ? (
            entries.length === 0 ? (
              <section className="nv-empty">
                <h3>唱盘正静候你的第一张人生黑胶</h3>
                <p>从 64+ 华语经典、欧美摇滚、爵士、City Pop、影视原声与古典名盘中挑选，或亲手录入陪伴过你某段岁月的单曲与演唱会现场。</p>
                <div className="st-empty-actions">
                  <button type="button" className="btn btn--primary" onClick={() => setTab('catalog')}>
                    浏览 64+ 经典黑胶曲库
                  </button>
                  <button type="button" className="btn" onClick={() => openCreateComposer()}>
                    + 收录我的第一首歌
                  </button>
                </div>
              </section>
            ) : (
              <section className="mu-crate-section">
                <div className="nv-filter-pills">
                  <button type="button" aria-pressed={kindFilter === 'all'} onClick={() => setKindFilter('all')}>
                    全部 ({entries.length})
                  </button>
                  {MUSIC_KINDS.map((k) => (
                    <button key={k.code} type="button" aria-pressed={kindFilter === k.code} onClick={() => setKindFilter(k.code)}>
                      {k.label}
                    </button>
                  ))}
                </div>

                <div className="mu-crate-grid">
                  {filteredCrate.map((entry) => {
                    const onDeck = !previewItem && activeDisc?.id === entry.id;
                    return (
                      <article key={entry.id} className="mu-record-card" data-ondeck={onDeck ? 'true' : undefined}>
                        <button
                          type="button"
                          className="mu-record-hit"
                          onClick={() => {
                            setPreviewItem(null);
                            setTurntableId(entry.id);
                            setSpinning(true);
                          }}
                        >
                          <MusicSleeve
                            workId={entry.metadata.catalogId ?? entry.id}
                            title={entry.title}
                            artist={entry.metadata.artist}
                            year={entry.metadata.releaseYear}
                            vinylStyle={entry.metadata.vinylStyle}
                          />
                        </button>
                        <div className="mu-record-meta">
                          <div className="mu-record-badges">
                            <span>{MUSIC_RELATION_LABELS[entry.metadata.relationState]}</span>
                            {entry.metadata.rating ? <span>★ {entry.metadata.rating}/10</span> : null}
                            {onDeck ? <span className="mu-ondeck-tag">唱盘上</span> : null}
                          </div>
                          <strong>{entry.title}</strong>
                          <small>{entry.metadata.artist}{entry.metadata.playlistName ? ` · ${entry.metadata.playlistName}` : ''}</small>
                          {entry.note ? <p className="mu-record-note">{entry.note}</p> : null}
                          <div className="st-plaque-actions">
                            <button type="button" onClick={() => openEditComposer(entry)}>编辑</button>
                            <button type="button" onClick={() => void handleTrash(entry.id, true)} disabled={busy}>移入垃圾箱</button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )
          ) : tab === 'playlists' ? (
            playlists.length === 0 ? (
              <section className="nv-empty">
                <h3>还没有建立人生歌单</h3>
                <p>在收录或编辑任意一张唱片时填写「所属人生歌单」（如「青春夜车歌单」「雨天书房」），即可自动装订成专属唱片盒。</p>
                <button type="button" className="btn btn--primary" onClick={() => openCreateComposer()}>
                  + 创建第一张歌单唱片
                </button>
              </section>
            ) : (
              <section className="mu-playlist-grid">
                {playlists.map((group) => (
                  <button
                    key={group.name}
                    type="button"
                    className="mu-playlist-box"
                    onClick={() => {
                      setPlaylistFilter(group.name);
                      setTab('crate');
                    }}
                  >
                    <div className="mu-playlist-fan">
                      {group.items.slice(0, 3).map((item, idx) => (
                        <div key={item.id} className={`mu-playlist-slot mu-playlist-slot--${idx}`}>
                          <MusicSleeve
                            title={item.title}
                            artist={item.metadata.artist}
                            vinylStyle={item.metadata.vinylStyle}
                            size="sm"
                            showDiscPeek={false}
                          />
                        </div>
                      ))}
                    </div>
                    <div className="mu-playlist-meta">
                      <span className="mu-kicker">LIFE PLAYLIST · 人生歌单</span>
                      <h3>{group.name}</h3>
                      <small>{group.items.length} 张黑胶 · {group.items.slice(0, 2).map((i) => i.title).join(' / ')}</small>
                    </div>
                  </button>
                ))}
              </section>
            )
          ) : tab === 'live' ? (
            liveEntries.length === 0 ? (
              <section className="nv-empty">
                <h3>还没有收藏演出现场票根</h3>
                <p>记下你去过的演唱会、音乐节、LiveHouse 或室内音乐会，系统会为你印制复古烫金现场票根。</p>
                <button type="button" className="btn btn--primary" onClick={() => openCreateComposer(undefined, 'live')}>
                  + 收藏第一张现场票根
                </button>
              </section>
            ) : (
              <section className="mu-live-list">
                {liveEntries.map((item) => (
                  <article key={item.id} className="mu-live-ticket">
                    <div className="mu-live-stub">
                      <span>ADMIT ONE</span>
                      <strong>LIVE</strong>
                      <small>{formatMusicDate(item.occurredAt)}</small>
                    </div>
                    <div className="mu-live-perf" aria-hidden="true" />
                    <div className="mu-live-body">
                      <span className="mu-kicker">{item.metadata.liveVenue ?? '现场音乐记忆'}</span>
                      <h3>{item.title}</h3>
                      <p className="mu-live-artist">{item.metadata.artist}{item.metadata.moodTag ? ` · ${item.metadata.moodTag}` : ''}</p>
                      {item.note ? <p className="mu-live-note">{item.note}</p> : null}
                      <div className="st-plaque-actions">
                        <button type="button" onClick={() => openEditComposer(item)}>编辑票根</button>
                        <button type="button" onClick={() => void handleTrash(item.id, true)} disabled={busy}>移入垃圾箱</button>
                      </div>
                    </div>
                  </article>
                ))}
              </section>
            )
          ) : (
            <section className="mu-catalog-section">
              <div className="nv-filter-pills">
                <button type="button" aria-pressed={kindFilter === 'all'} onClick={() => setKindFilter('all')}>
                  全部唱片 ({MUSIC_LIBRARY.length})
                </button>
                {MUSIC_KINDS.map((k) => (
                  <button key={k.code} type="button" aria-pressed={kindFilter === k.code} onClick={() => setKindFilter(k.code)}>
                    {k.label}
                  </button>
                ))}
              </div>

              <div className="mu-crate-grid">
                {filteredCatalog.map((item) => {
                  const mine = entryByCatalogId.get(item.id);
                  const isSpinningThis = turntableDisplay?.workId === item.id;
                  return (
                    <article
                      key={item.id}
                      className="mu-record-card mu-record-card--clean"
                      data-owned={mine ? 'true' : undefined}
                      data-ondeck={isSpinningThis ? 'true' : undefined}
                    >
                      <div className="mu-catalog-sleeve-stage">
                        <button
                          type="button"
                          className="mu-record-hit"
                          aria-label={`点击查看或试播《${item.title}》`}
                          onClick={() => {
                            setPreviewItem(item);
                            setSpinning(true);
                          }}
                        >
                          <MusicSleeve
                            workId={item.id}
                            title={item.title}
                            artist={item.artist}
                            year={item.releaseYear}
                            vinylStyle={item.vinylStyle}
                          />
                        </button>
                      </div>
                      <div className="mu-record-meta">
                        <div className="mu-record-title-row">
                          <strong>{item.title}</strong>
                          {mine ? (
                            <span className="mu-inline-status">{MUSIC_RELATION_LABELS[mine.metadata.relationState]}</span>
                          ) : isSpinningThis ? (
                            <span className="mu-ondeck-tag">唱盘上</span>
                          ) : null}
                        </div>
                        <small>{item.artist} · {item.releaseYear} · {item.genre}</small>
                        <p className="mu-record-note">{item.note}</p>
                        <div className="mu-card-actions" role="group" aria-label={`操作《${item.title}》`}>
                          <button
                            type="button"
                            className="mu-card-btn mu-card-btn--spin"
                            aria-pressed={isSpinningThis}
                            onClick={() => {
                              setPreviewItem(item);
                              setSpinning(true);
                              if (typeof window !== 'undefined' && window.scrollY > 360) {
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }
                            }}
                          >
                            <Disc3 size={12} aria-hidden="true" />
                            <span>{isSpinningThis ? '唱盘中' : '上唱盘'}</span>
                          </button>
                          <button
                            type="button"
                            className="mu-card-btn"
                            aria-pressed={mine?.metadata.relationState === 'on_repeat'}
                            disabled={busy}
                            onClick={() => void quickMarkCatalog(item, 'on_repeat')}
                          >
                            <Repeat size={12} aria-hidden="true" />
                            <span>循环</span>
                          </button>
                          <button
                            type="button"
                            className="mu-card-btn"
                            aria-pressed={mine?.metadata.relationState === 'favorite'}
                            disabled={busy}
                            onClick={() => void quickMarkCatalog(item, 'favorite')}
                          >
                            <Star size={12} aria-hidden="true" />
                            <span>珍藏</span>
                          </button>
                          <button
                            type="button"
                            className="mu-card-btn mu-card-btn--icon"
                            title="标记想听"
                            aria-label={`标记《${item.title}》为想听`}
                            aria-pressed={mine?.metadata.relationState === 'want_to_listen'}
                            disabled={busy}
                            onClick={() => void quickMarkCatalog(item, 'want_to_listen')}
                          >
                            <Heart size={12} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {trashed.length > 0 ? (
            <section className="st-trash-bar">
              <button type="button" className="btn btn--quiet" onClick={() => setTrashOpen((p) => !p)}>
                唱片室垃圾箱 ({trashed.length}) {trashOpen ? '▲' : '▼'}
              </button>
              {trashOpen ? (
                <ul className="st-trash-list">
                  {trashed.map((item) => (
                    <li key={item.id}>
                      <div>
                        <strong>《{item.title}》</strong>
                        <small>{item.metadata.artist}</small>
                      </div>
                      <button type="button" className="btn" disabled={busy} onClick={() => void handleTrash(item.id, false)}>
                        恢复到唱片架
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}
        </div>
      )}

      {/* Vinyl / Live Concert Composer Modal */}
      {composerOpen ? (
        <div
          className="cm-detail-backdrop"
          role="presentation"
          onClick={(event) => { if (event.target === event.currentTarget && !busy) setComposerOpen(false); }}
        >
          <section className="st-composer-sheet" role="dialog" aria-modal="true" aria-labelledby="mu-composer-title">
            <header className="st-composer-head">
              <div>
                <span className="mu-kicker">{editingEntry ? 'EDIT VINYL · 编辑唱片档案' : 'PRESS VINYL · 压制黑胶档案'}</span>
                <h2 id="mu-composer-title">{editingEntry ? `编辑《${editingEntry.title}》` : '收录唱片、单曲或现场票根'}</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setComposerOpen(false)} disabled={busy}>
                关闭
              </button>
            </header>

            <form className="st-composer-form" onSubmit={(event) => void handleSaveComposer(event)}>
              <div className="st-composer-media-col">
                <div className="mu-composer-preview">
                  <MusicSleeve
                    title={formTitle.trim() || '未命名黑胶'}
                    artist={formArtist.trim() || '音乐人'}
                    year={formYear ? Number(formYear) : null}
                    vinylStyle={formStyle}
                    size="lg"
                  />
                </div>
                <div>
                  <span className="st-field-label">唱片艺术封套色调</span>
                  <div className="nv-palette-row">
                    {VINYL_STYLES.map((sw) => (
                      <button
                        key={sw.code}
                        type="button"
                        aria-pressed={formStyle === sw.code}
                        onClick={() => setFormStyle(sw.code)}
                      >
                        <span style={{ background: sw.color }} />
                        <small>{sw.label}</small>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="st-composer-fields-col">
                <div className="field">
                  <span className="st-field-label">形态</span>
                  <div className="st-chip-group">
                    {MUSIC_KINDS.map((k) => (
                      <button key={k.code} type="button" aria-pressed={formKind === k.code} onClick={() => setFormKind(k.code)}>
                        {k.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field-row">
                  <div className="field">
                    <label htmlFor="mu-title-input">{formKind === 'live' ? '演出 / 演唱会名称 *' : '歌曲或专辑名称 *'}</label>
                    <input
                      id="mu-title-input"
                      required
                      maxLength={200}
                      placeholder={formKind === 'live' ? '如：坂本龙一纪念音乐会、草莓音乐节' : '如：范特西、Kind of Blue、晴天'}
                      value={formTitle}
                      onChange={(event) => setFormTitle(event.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="mu-artist-input">歌手 / 乐队 / 作曲家</label>
                    <input
                      id="mu-artist-input"
                      maxLength={120}
                      placeholder="如：周杰伦、Miles Davis、久石让"
                      value={formArtist}
                      onChange={(event) => setFormArtist(event.target.value)}
                    />
                  </div>
                </div>

                <div className="field">
                  <span className="st-field-label">聆听关系</span>
                  <div className="st-chip-group">
                    {(['favorite', 'on_repeat', 'listened', 'want_to_listen'] as const).map((state) => (
                      <button key={state} type="button" aria-pressed={formRelation === state} onClick={() => setFormRelation(state)}>
                        {MUSIC_RELATION_LABELS[state]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field-row">
                  <div className="field">
                    <label htmlFor="mu-playlist-input">归入人生歌单（选填）</label>
                    <input
                      id="mu-playlist-input"
                      maxLength={80}
                      placeholder="如：青春夜车歌单、深夜书房伴读"
                      value={formPlaylist}
                      onChange={(event) => setFormPlaylist(event.target.value)}
                    />
                    <div className="st-series-suggest">
                      {PLAYLIST_PRESETS.slice(0, 4).map((p) => (
                        <button key={p} type="button" onClick={() => setFormPlaylist(p)}>{p}</button>
                      ))}
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="mu-genre-input">风格 / 年代（选填）</label>
                    <input
                      id="mu-genre-input"
                      maxLength={60}
                      placeholder="如：City Pop、爵士、独立摇滚"
                      value={formGenre}
                      onChange={(event) => setFormGenre(event.target.value)}
                    />
                  </div>
                </div>

                <div className="field-row">
                  <div className="field">
                    <label htmlFor="mu-venue-input">{formKind === 'live' ? '演出场馆 / 城市' : '听歌情绪 / 场景（选填）'}</label>
                    {formKind === 'live' ? (
                      <input
                        id="mu-venue-input"
                        maxLength={120}
                        placeholder="如：上海音乐厅、东京武道馆、南京欧拉艺术空间"
                        value={formVenue}
                        onChange={(event) => setFormVenue(event.target.value)}
                      />
                    ) : (
                      <input
                        id="mu-venue-input"
                        maxLength={60}
                        placeholder="如：雨夜独处、海边落日、深夜敲代码"
                        value={formMood}
                        onChange={(event) => setFormMood(event.target.value)}
                      />
                    )}
                  </div>
                  <div className="field">
                    <label htmlFor="mu-rating-input">个人评分 1–10（选填）</label>
                    <input
                      id="mu-rating-input"
                      type="number"
                      min={1}
                      max={10}
                      placeholder="1–10"
                      value={formRating}
                      onChange={(event) => setFormRating(event.target.value)}
                    />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="mu-note-input">这首歌陪你走过的记忆（选填）</label>
                  <textarea
                    id="mu-note-input"
                    rows={3}
                    maxLength={20000}
                    placeholder="写下第一次听到它时的地点、同行的人，或者每次前奏响起时浮现的画面…"
                    value={formNote}
                    onChange={(event) => setFormNote(event.target.value)}
                  />
                </div>

                {error ? <p className="notice notice--error" role="alert">{error}</p> : null}

                <div className="form-actions">
                  <span className="field-hint">自动同步至人生长河与加密金库</span>
                  <button type="submit" className="btn btn--primary" disabled={busy || !formTitle.trim()}>
                    {busy ? '正在压制入库…' : editingEntry ? '保存修改' : '放上黑胶唱片架'}
                  </button>
                </div>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </HallShell>
  );
}
