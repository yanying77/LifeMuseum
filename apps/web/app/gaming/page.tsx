'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Heart, Play, Trophy } from 'lucide-react';
import {
  addGameMilestone,
  listGameEntries,
  removeGameMilestone,
  saveGameEntry,
  setGameEntryTrashed,
  type GameEntry,
} from '@lifemuseum/application';
import {
  GAME_PLATFORMS,
  GAME_RELATION_LABELS,
  type CartridgeStyle,
  type GamePlatform,
  type GameRelationState,
} from '@lifemuseum/domain';
import { HallShell } from '../../src/museum/hall-shell';
import { useMuseum } from '../../src/museum/museum-provider';
import { getWebStore } from '../../src/museum/store-singleton';
import { createWebHallsV7Ports } from '../../src/museum/halls-v7-ports';
import { GAMING_LIBRARY, type GameLibraryEntry } from '../../src/museum/gaming-library';
import { GameCartridge } from '../../src/museum/game-cartridge';
import { resolveGameCover } from '../../src/museum/cover-resolver';
import { triggerLightBurst } from '../../src/museum/light-burst';

type GamingTab = 'shelf' | 'consoles' | 'trophies' | 'catalog';

const CARTRIDGE_STYLES: readonly { code: CartridgeStyle; label: string; color: string }[] = [
  { code: 'cyber_cyan', label: '霓虹赛博', color: '#54e8ff' },
  { code: 'famicom_gold', label: '红白鎏金', color: '#ffd670' },
  { code: 'crimson_blade', label: '绯红武士', color: '#ff7086' },
  { code: 'emerald_hyrule', label: '海拉鲁绿', color: '#68eab8' },
  { code: 'cobalt_odyssey', label: '深空钴蓝', color: '#7ec8ff' },
  { code: 'obsidian_souls', label: '传火黑曜', color: '#a78bfa' },
];

const PLATFORM_LABEL_MAP = new Map<GamePlatform, string>(GAME_PLATFORMS.map((p) => [p.code, p.label]));

function formatGameDate(ts: number): string {
  if (!ts) return '时间未定';
  try {
    return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(ts));
  } catch {
    return new Date(ts).toISOString().slice(0, 10);
  }
}

export default function GamingPage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const [entries, setEntries] = useState<readonly GameEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly GameEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<GamingTab>('catalog');
  const [platFilter, setPlatFilter] = useState<'all' | GamePlatform>('all');
  const [relFilter, setRelFilter] = useState<'all' | GameRelationState>('all');
  const [query, setQuery] = useState('');
  const [trashOpen, setTrashOpen] = useState(false);

  // Active Cartridge Dossier & Milestone Editor
  const [activeGameId, setActiveGameId] = useState<string | null>(null);
  const [msTitle, setMsTitle] = useState('');
  const [msDate, setMsDate] = useState('');
  const [msNote, setMsNote] = useState('');

  // Composer modal
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<GameEntry | null>(null);
  const [formCatalogId, setFormCatalogId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formStudio, setFormStudio] = useState('');
  const [formYear, setFormYear] = useState('');
  const [formPlatform, setFormPlatform] = useState<GamePlatform>('pc');
  const [formGenre, setFormGenre] = useState('');
  const [formRelation, setFormRelation] = useState<GameRelationState>('completed');
  const [formHours, setFormHours] = useState('');
  const [formRating, setFormRating] = useState('');
  const [formPlatinum, setFormPlatinum] = useState(false);
  const [formReview, setFormReview] = useState('');
  const [formStyle, setFormStyle] = useState<CartridgeStyle>('cyber_cyan');

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createWebHallsV7Ports(await getWebStore());
    const [active, removed] = await Promise.all([
      listGameEntries(ports, museum.id),
      listGameEntries(ports, museum.id, { trashed: true }),
    ]);
    setEntries(active);
    setTrashed(removed);
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取游戏收藏室失败');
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

  const entryByCatalogId = useMemo(() => {
    const map = new Map<string, GameEntry>();
    for (const e of entries) {
      if (e.metadata.catalogId) map.set(e.metadata.catalogId, e);
    }
    return map;
  }, [entries]);

  const activeGame = useMemo(
    () => entries.find((e) => e.id === activeGameId) ?? null,
    [entries, activeGameId],
  );

  const totalHours = useMemo(
    () => Math.round(entries.reduce((sum, e) => sum + (e.metadata.playtimeHours ?? 0), 0) * 10) / 10,
    [entries],
  );
  const completedCount = useMemo(
    () => entries.filter((e) => e.metadata.relationState === 'completed' || e.metadata.relationState === 'platinum').length,
    [entries],
  );
  const platinumCount = useMemo(() => entries.filter((e) => e.metadata.platinum).length, [entries]);

  const allMilestones = useMemo(() => {
    const out: { game: GameEntry; id: string; title: string; achievedOn: string | null; note: string | null; createdAt: number }[] = [];
    for (const game of entries) {
      for (const m of game.metadata.milestones) {
        out.push({ game, ...m });
      }
    }
    return out.sort((a, b) => b.createdAt - a.createdAt);
  }, [entries]);

  const consoleGroups = useMemo(() => {
    const map = new Map<GamePlatform, GameEntry[]>();
    for (const e of entries) {
      const list = map.get(e.metadata.platform) ?? [];
      list.push(e);
      map.set(e.metadata.platform, list);
    }
    return [...map.entries()].map(([platform, items]) => ({
      platform,
      label: PLATFORM_LABEL_MAP.get(platform) ?? platform,
      items,
      hours: Math.round(items.reduce((sum, i) => sum + (i.metadata.playtimeHours ?? 0), 0) * 10) / 10,
    }));
  }, [entries]);

  const filteredShelf = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('zh-CN');
    return entries.filter((e) => {
      if (platFilter !== 'all' && e.metadata.platform !== platFilter) return false;
      if (relFilter !== 'all' && e.metadata.relationState !== relFilter) return false;
      if (!needle) return true;
      const hay = `${e.title} ${e.metadata.studio ?? ''} ${e.metadata.genre ?? ''} ${e.review ?? ''}`.toLocaleLowerCase('zh-CN');
      return hay.includes(needle);
    });
  }, [entries, platFilter, relFilter, query]);

  const filteredCatalog = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('zh-CN');
    return GAMING_LIBRARY.filter((item) => {
      if (platFilter !== 'all' && item.platform !== platFilter) return false;
      if (!needle) return true;
      const hay = `${item.title} ${item.studio} ${item.genre} ${item.tagline}`.toLocaleLowerCase('zh-CN');
      return hay.includes(needle);
    });
  }, [platFilter, query]);

  function openCreateComposer(preset?: GameLibraryEntry) {
    setEditingEntry(null);
    setFormCatalogId(preset?.id ?? null);
    setFormTitle(preset?.title ?? '');
    setFormStudio(preset?.studio ?? '');
    setFormYear(preset?.releaseYear ? String(preset.releaseYear) : '');
    setFormPlatform(preset?.platform ?? (platFilter !== 'all' ? platFilter : 'pc'));
    setFormGenre(preset?.genre ?? '');
    setFormRelation('completed');
    setFormHours('');
    setFormRating('');
    setFormPlatinum(false);
    setFormReview('');
    setFormStyle(preset?.cartridgeStyle ?? 'cyber_cyan');
    setError(null);
    setComposerOpen(true);
  }

  function openEditComposer(entry: GameEntry) {
    setEditingEntry(entry);
    setFormCatalogId(entry.metadata.catalogId);
    setFormTitle(entry.title);
    setFormStudio(entry.metadata.studio ?? '');
    setFormYear(entry.metadata.releaseYear ? String(entry.metadata.releaseYear) : '');
    setFormPlatform(entry.metadata.platform);
    setFormGenre(entry.metadata.genre ?? '');
    setFormRelation(entry.metadata.relationState);
    setFormHours(entry.metadata.playtimeHours !== null ? String(entry.metadata.playtimeHours) : '');
    setFormRating(entry.metadata.rating !== null ? String(entry.metadata.rating) : '');
    setFormPlatinum(entry.metadata.platinum);
    setFormReview(entry.review ?? '');
    setFormStyle(entry.metadata.cartridgeStyle);
    setError(null);
    setComposerOpen(true);
  }

  async function quickMarkCatalog(game: GameLibraryEntry, state: GameRelationState) {
    if (!museum || busy) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createWebHallsV7Ports(await getWebStore());
      await saveGameEntry(ports, {
        museumId: museum.id,
        catalogId: game.id,
        title: game.title,
        studio: game.studio,
        releaseYear: game.releaseYear,
        platform: game.platform,
        genre: game.genre,
        relationState: state,
        platinum: state === 'platinum',
        cartridgeStyle: game.cartridgeStyle,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setNotice(`已将《${game.title}》收入卡带收藏室 · ${GAME_RELATION_LABELS[state]}`);
      if (typeof window !== 'undefined') {
        triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.44, ['#54e8ff', '#ffd670', '#ff6ec7']);
      }
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存游戏卡带失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveComposer(event: FormEvent) {
    event.preventDefault();
    if (!museum || busy) return;
    const title = formTitle.trim();
    if (!title) {
      setError('请填写游戏名称。');
      return;
    }
    const hoursNum = formHours.trim() ? Number(formHours) : null;
    if (hoursNum !== null && (!Number.isFinite(hoursNum) || hoursNum < 0 || hoursNum > 50_000)) {
      setError('游玩时长请填 0 至 50000 之间的数字。');
      return;
    }
    const ratingNum = formRating.trim() ? Number(formRating) : null;
    if (ratingNum !== null && (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 10)) {
      setError('评分请填 1 到 10 的整数。');
      return;
    }
    const yearNum = formYear.trim() ? Number(formYear) : null;
    setBusy(true);
    setError(null);
    try {
      const ports = createWebHallsV7Ports(await getWebStore());
      const saved = await saveGameEntry(ports, {
        museumId: museum.id,
        entryId: editingEntry?.id,
        catalogId: formCatalogId,
        title,
        studio: formStudio.trim() || null,
        releaseYear: yearNum && Number.isInteger(yearNum) ? yearNum : null,
        platform: formPlatform,
        genre: formGenre.trim() || null,
        relationState: formPlatinum && formRelation === 'completed' ? 'platinum' : formRelation,
        playtimeHours: hoursNum,
        platinum: formPlatinum || formRelation === 'platinum',
        rating: ratingNum,
        review: formReview.trim() || null,
        cartridgeStyle: formStyle,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setComposerOpen(false);
      setNotice(editingEntry ? `已更新《${saved.title}》的卡带档案` : `已将《${saved.title}》插入卡带收藏架`);
      if (!editingEntry && typeof window !== 'undefined') {
        triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.44, ['#54e8ff', '#ffd670', '#ff6ec7']);
      }
      await refresh();
      setActiveGameId(saved.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddMilestone(event: FormEvent) {
    event.preventDefault();
    if (!museum || !activeGame || busy || !msTitle.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createWebHallsV7Ports(await getWebStore());
      await addGameMilestone(ports, {
        museumId: museum.id,
        entryId: activeGame.id,
        title: msTitle,
        achievedOn: msDate || null,
        note: msNote || null,
      });
      setMsTitle('');
      setMsDate('');
      setMsNote('');
      setNotice('已点亮一枚新的成就里程碑');
      if (typeof window !== 'undefined') {
        triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.5, ['#ffd670', '#54e8ff']);
      }
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '添加里程碑失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveMilestone(entryId: string, milestoneId: string) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV7Ports(await getWebStore());
      await removeGameMilestone(ports, { museumId: museum.id, entryId, milestoneId });
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '移除里程碑失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleTrash(entryId: string, toTrash: boolean) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV7Ports(await getWebStore());
      await setGameEntryTrashed(ports, { museumId: museum.id, entryId, trashed: toTrash });
      if (toTrash && activeGameId === entryId) setActiveGameId(null);
      setNotice(toTrash ? '已移入游戏室垃圾箱' : '已将卡带恢复至收藏架');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '操作失败');
    } finally {
      setBusy(false);
    }
  }

  return (
    <HallShell
      hall="gaming"
      index="05 · 游戏馆"
      title="街机与卡带收藏室"
      wide
      compactHead
      onQuickSaved={() => void refresh()}
    >
      {museumStatus === 'onboarding' ? (
        <section className="empty-state">
          <p>请先回到展馆大厅为你的博物馆命名，即可点亮街机与卡带收藏室。</p>
          <Link href="/" className="btn btn--primary">回到展馆大厅</Link>
        </section>
      ) : (
        <div className="gm-shell">
          <section className="gm-hero">
            <div className="nv-hero-top">
              <div>
                <span className="gm-kicker">05 · 游戏与玩乐</span>
                <h2 className="gm-title">街机与卡带收藏室</h2>
                <p className="nv-lead">
                  珍藏每一盘陪你通宵达旦的卡带、主机与桌游，记录通关时长、全成就白金时刻与难忘的 Boss 战里程碑。
                </p>
              </div>
              <div className="nv-hero-actions">
                <div className="gm-metrics">
                  <div>
                    <strong className="lm-numeral">{entries.length}</strong>
                    <span>馆藏卡带</span>
                  </div>
                  <div>
                    <strong className="lm-numeral">{totalHours}h</strong>
                    <span>总游玩时长</span>
                  </div>
                  <div>
                    <strong className="lm-numeral">{completedCount}</strong>
                    <span>通关作品</span>
                  </div>
                  <div>
                    <strong className="lm-numeral">{platinumCount}</strong>
                    <span>全成就白金</span>
                  </div>
                </div>
                <button type="button" className="btn btn--primary" onClick={() => openCreateComposer()}>
                  + 收录游戏卡带
                </button>
              </div>
            </div>

            <div className="nv-toolbar">
              <div className="nv-tabs" role="tablist" aria-label="游戏室分区">
                <button type="button" role="tab" aria-selected={tab === 'shelf'} onClick={() => setTab('shelf')}>
                  卡带收藏架 ({entries.length})
                </button>
                <button type="button" role="tab" aria-selected={tab === 'consoles'} onClick={() => setTab('consoles')}>
                  主机陈列柜 ({consoleGroups.length})
                </button>
                <button type="button" role="tab" aria-selected={tab === 'trophies'} onClick={() => setTab('trophies')}>
                  白金与里程碑 ({allMilestones.length + platinumCount})
                </button>
                <button type="button" role="tab" aria-selected={tab === 'catalog'} onClick={() => setTab('catalog')}>
                  经典游戏库 ({GAMING_LIBRARY.length})
                </button>
              </div>

              <input
                type="search"
                className="nv-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="检索游戏名、工作室、平台或类型…"
                aria-label="检索游戏"
              />
            </div>
          </section>

          {notice ? <p className="notice" role="status">{notice}</p> : null}
          {error && !composerOpen ? <p className="notice notice--error" role="alert">{error}</p> : null}

          {loading ? (
            <div className="st-loading" role="status">正在点亮街机荧光屏…</div>
          ) : tab === 'shelf' ? (
            entries.length === 0 ? (
              <section className="nv-empty">
                <h3>卡带陈列槽已通电，静候你的第一盘珍藏游戏</h3>
                <p>从 48+ 开放世界、独立神作、主机独占与经典桌游库中一键上架，或自定义录入任何陪你走过青春的游戏。</p>
                <div className="st-empty-actions">
                  <button type="button" className="btn btn--primary" onClick={() => setTab('catalog')}>
                    浏览 48+ 经典游戏库
                  </button>
                  <button type="button" className="btn" onClick={() => openCreateComposer()}>
                    + 自建游戏卡带
                  </button>
                </div>
              </section>
            ) : (
              <section>
                <div className="nv-filter-pills">
                  <button type="button" aria-pressed={relFilter === 'all'} onClick={() => setRelFilter('all')}>
                    全部状态 ({entries.length})
                  </button>
                  {(['playing', 'completed', 'platinum', 'wishlist', 'shelved'] as const).map((st) => (
                    <button key={st} type="button" aria-pressed={relFilter === st} onClick={() => setRelFilter(st)}>
                      {GAME_RELATION_LABELS[st]}
                    </button>
                  ))}
                </div>
                <div className="nv-filter-pills">
                  <button type="button" aria-pressed={platFilter === 'all'} onClick={() => setPlatFilter('all')}>
                    全部平台
                  </button>
                  {GAME_PLATFORMS.map((p) => (
                    <button key={p.code} type="button" aria-pressed={platFilter === p.code} onClick={() => setPlatFilter(p.code)}>
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="gm-shelf-grid">
                  {filteredShelf.map((game) => (
                    <article key={game.id} className="gm-card" data-platinum={game.metadata.platinum ? 'true' : undefined}>
                      <button type="button" className="gm-card-hit" onClick={() => setActiveGameId(game.id)}>
                        <GameCartridge
                          workId={game.metadata.catalogId ?? game.id}
                          title={game.title}
                          studio={game.metadata.studio}
                          platform={game.metadata.platform}
                          cartridgeStyle={game.metadata.cartridgeStyle}
                          platinum={game.metadata.platinum}
                          playtimeHours={game.metadata.playtimeHours}
                        />
                      </button>
                      <div className="gm-card-meta">
                        <div className="nv-book-badges">
                          <span>{GAME_RELATION_LABELS[game.metadata.relationState]}</span>
                          {game.metadata.playtimeHours !== null ? <span>{game.metadata.playtimeHours}h</span> : null}
                          {game.metadata.rating ? <span>★ {game.metadata.rating}/10</span> : null}
                          {game.metadata.milestones.length > 0 ? <span>{game.metadata.milestones.length} 里程碑</span> : null}
                        </div>
                        <strong>{game.title}</strong>
                        <small>
                          {PLATFORM_LABEL_MAP.get(game.metadata.platform) ?? game.metadata.platform}
                          {game.metadata.genre ? ` · ${game.metadata.genre}` : ''}
                        </small>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )
          ) : tab === 'consoles' ? (
            consoleGroups.length === 0 ? (
              <section className="nv-empty">
                <h3>还没有点亮任何一台主机或平台柜</h3>
                <p>收录游戏卡带后，系统会自动按 PC、Switch、PlayStation、复古掌机或桌游为你整理出专属主机陈列柜。</p>
                <button type="button" className="btn btn--primary" onClick={() => setTab('catalog')}>
                  去挑选游戏卡带
                </button>
              </section>
            ) : (
              <section className="gm-console-grid">
                {consoleGroups.map((grp) => (
                  <button
                    key={grp.platform}
                    type="button"
                    className="gm-console-box"
                    onClick={() => {
                      setPlatFilter(grp.platform);
                      setTab('shelf');
                    }}
                  >
                    <div className="gm-console-stack">
                      {grp.items.slice(0, 3).map((item, idx) => (
                        <div key={item.id} className={`gm-console-slot gm-console-slot--${idx}`}>
                          <GameCartridge
                            workId={item.metadata.catalogId ?? item.id}
                            title={item.title}
                            platform={item.metadata.platform}
                            cartridgeStyle={item.metadata.cartridgeStyle}
                            platinum={item.metadata.platinum}
                            size="sm"
                          />
                        </div>
                      ))}
                    </div>
                    <div className="gm-console-meta">
                      <span className="gm-kicker">PLATFORM RACK</span>
                      <h3>{grp.label}</h3>
                      <small>{grp.items.length} 盘卡带 · 累计 {grp.hours} 小时</small>
                    </div>
                  </button>
                ))}
              </section>
            )
          ) : tab === 'trophies' ? (
            allMilestones.length === 0 && platinumCount === 0 ? (
              <section className="nv-empty">
                <h3>白金奖杯柜正静候你的高光战绩</h3>
                <p>在「卡带收藏架」中点开任意一盘游戏，标记「全成就白金」或记录通关与 Boss 战里程碑，它们将在此熠熠生辉。</p>
                <button type="button" className="btn btn--primary" onClick={() => setTab(entries.length > 0 ? 'shelf' : 'catalog')}>
                  {entries.length > 0 ? '去打开一盘卡带' : '先收录第一盘游戏'}
                </button>
              </section>
            ) : (
              <section className="gm-trophy-wall">
                {entries.filter((e) => e.metadata.platinum).map((game) => (
                  <article key={`plat:${game.id}`} className="gm-trophy-card gm-trophy-card--plat">
                    <span className="gm-trophy-badge">✦ PLATINUM · 全成就白金</span>
                    <h3>{game.title}</h3>
                    <p>
                      {PLATFORM_LABEL_MAP.get(game.metadata.platform)}
                      {game.metadata.playtimeHours ? ` · 耗时 ${game.metadata.playtimeHours} 小时` : ''}
                      {game.metadata.rating ? ` · 评分 ${game.metadata.rating}/10` : ''}
                    </p>
                    <button type="button" className="nv-excerpt-source" onClick={() => setActiveGameId(game.id)}>
                      打开卡带档案 →
                    </button>
                  </article>
                ))}
                {allMilestones.map((ms) => (
                  <article key={ms.id} className="gm-trophy-card">
                    <span className="gm-trophy-badge">◆ MILESTONE · 成就里程碑</span>
                    <h3>{ms.title}</h3>
                    {ms.note ? <p>{ms.note}</p> : null}
                    <footer>
                      <button type="button" className="nv-excerpt-source" onClick={() => setActiveGameId(ms.game.id)}>
                        《{ms.game.title}》{ms.achievedOn ? ` · ${ms.achievedOn}` : ''}
                      </button>
                    </footer>
                  </article>
                ))}
              </section>
            )
          ) : (
            <section>
              <div className="nv-filter-pills ed-pill-ribbon">
                <button type="button" aria-pressed={platFilter === 'all'} onClick={() => setPlatFilter('all')}>
                  全部平台 ({GAMING_LIBRARY.length})
                </button>
                {GAME_PLATFORMS.map((p) => (
                  <button key={p.code} type="button" aria-pressed={platFilter === p.code} onClick={() => setPlatFilter(p.code)}>
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="gm-shelf-grid">
                {filteredCatalog.map((game) => {
                  const mine = entryByCatalogId.get(game.id);
                  return (
                    <article key={game.id} className="gm-card ed-catalog-card" data-owned={mine ? 'true' : undefined}>
                      <div className="nv-catalog-cover-stage">
                        <button
                          type="button"
                          className="gm-card-hit"
                          aria-label={`打开《${game.title}》档案`}
                          onClick={() => (mine ? setActiveGameId(mine.id) : openCreateComposer(game))}
                        >
                          <GameCartridge
                            workId={game.id}
                            title={game.title}
                            studio={game.studio}
                            platform={game.platform}
                            cartridgeStyle={game.cartridgeStyle}
                            platinum={mine?.metadata.platinum ?? false}
                            playtimeHours={mine?.metadata.playtimeHours ?? null}
                          />
                        </button>
                      </div>
                      <div className="gm-card-meta ed-catalog-info">
                        <div className="ed-card-title-row">
                          <strong>{game.title}</strong>
                          {mine ? (
                            <span className="ed-inline-status">{GAME_RELATION_LABELS[mine.metadata.relationState]}</span>
                          ) : null}
                        </div>
                        <small>{game.studio} · {game.releaseYear} · {game.genre}</small>
                        <p className="mu-record-note">{game.tagline}</p>
                        <div className="ed-card-actions" role="group" aria-label={`标记《${game.title}》`}>
                          <button
                            type="button"
                            className="ed-act-btn ed-act-btn--primary"
                            aria-pressed={mine?.metadata.relationState === 'completed' || mine?.metadata.relationState === 'platinum'}
                            disabled={busy}
                            onClick={() => void quickMarkCatalog(game, 'completed')}
                          >
                            <Trophy size={12} aria-hidden="true" />
                            <span>{mine?.metadata.relationState === 'completed' || mine?.metadata.relationState === 'platinum' ? '已通关' : '通关'}</span>
                          </button>
                          <button
                            type="button"
                            className="ed-act-btn"
                            aria-pressed={mine?.metadata.relationState === 'playing'}
                            disabled={busy}
                            onClick={() => void quickMarkCatalog(game, 'playing')}
                          >
                            <Play size={11} aria-hidden="true" />
                            <span>在玩</span>
                          </button>
                          <button
                            type="button"
                            className="ed-act-btn ed-act-btn--icon"
                            title="加入愿望单"
                            aria-label={`将《${game.title}》加入愿望单`}
                            aria-pressed={mine?.metadata.relationState === 'wishlist'}
                            disabled={busy}
                            onClick={() => void quickMarkCatalog(game, 'wishlist')}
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
                游戏室垃圾箱 ({trashed.length}) {trashOpen ? '▲' : '▼'}
              </button>
              {trashOpen ? (
                <ul className="st-trash-list">
                  {trashed.map((item) => (
                    <li key={item.id}>
                      <div>
                        <strong>《{item.title}》</strong>
                        <small>{PLATFORM_LABEL_MAP.get(item.metadata.platform)}</small>
                      </div>
                      <button type="button" className="btn" disabled={busy} onClick={() => void handleTrash(item.id, false)}>
                        恢复卡带
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}
        </div>
      )}

      {/* Cartridge Dossier & Achievement Milestones Modal with Blurred Box Art Aura */}
      {activeGame ? (() => {
        const activeGameCover = resolveGameCover(activeGame.metadata.catalogId ?? activeGame.id, activeGame.title);
        return (
          <div
            className="cm-detail-backdrop"
            role="presentation"
            onClick={(event) => { if (event.target === event.currentTarget) setActiveGameId(null); }}
          >
            <section className="nv-dossier-sheet nv-dossier-sheet--editorial gm-dossier-sheet" role="dialog" aria-modal="true" aria-labelledby="gm-dossier-title">
              {activeGameCover ? (
                <div className="ed-dossier-backdrop" style={{ backgroundImage: `url(${activeGameCover})` }} aria-hidden="true" />
              ) : null}
              <div className="ed-dossier-scrim" aria-hidden="true" />
              <header className="nv-dossier-head">
                <div>
                  <span className="gm-kicker">05 · 游戏卡带档案</span>
                  <h2 id="gm-dossier-title">《{activeGame.title}》</h2>
                </div>
                <div className="nv-dossier-top-actions">
                  <button type="button" className="btn btn--sm" onClick={() => { setActiveGameId(null); openEditComposer(activeGame); }}>
                    编辑档案
                  </button>
                  <button type="button" className="btn btn--quiet" onClick={() => setActiveGameId(null)}>
                    关闭
                  </button>
                </div>
              </header>

              <div className="nv-dossier-grid">
                <div className="nv-dossier-left">
                  <GameCartridge
                    workId={activeGame.metadata.catalogId ?? activeGame.id}
                    title={activeGame.title}
                    studio={activeGame.metadata.studio}
                    platform={activeGame.metadata.platform}
                    cartridgeStyle={activeGame.metadata.cartridgeStyle}
                    platinum={activeGame.metadata.platinum}
                    playtimeHours={activeGame.metadata.playtimeHours}
                    size="lg"
                  />
                <div className="nv-dossier-facts">
                  <span>平台：{PLATFORM_LABEL_MAP.get(activeGame.metadata.platform)}</span>
                  <span>状态：{GAME_RELATION_LABELS[activeGame.metadata.relationState]}</span>
                  {activeGame.metadata.playtimeHours !== null ? <span>游玩时长：{activeGame.metadata.playtimeHours} 小时</span> : null}
                  {activeGame.metadata.rating ? <span>我的评分：{activeGame.metadata.rating} / 10</span> : null}
                  <span>入藏时间：{formatGameDate(activeGame.occurredAt)}</span>
                </div>
                <button type="button" className="text-link text-link--danger" disabled={busy} onClick={() => void handleTrash(activeGame.id, true)}>
                  移入游戏室垃圾箱
                </button>
              </div>

              <div className="nv-dossier-right">
                {activeGame.review ? (
                  <div className="nv-dossier-review">
                    <h3>游玩手记</h3>
                    <p>{activeGame.review}</p>
                  </div>
                ) : (
                  <p className="nv-dossier-empty-review">暂未写下通关感想，点击右上角「编辑档案」补全你的冒险故事。</p>
                )}

                <div className="nv-dossier-excerpts">
                  <h3>通关与成就里程碑 ({activeGame.metadata.milestones.length})</h3>
                  <form className="nv-excerpt-form" onSubmit={(event) => void handleAddMilestone(event)}>
                    <input
                      disabled={busy}
                      maxLength={160}
                      placeholder="输入里程碑，如：无伤击败女武神、120 神庙全收集、白金达成…"
                      value={msTitle}
                      onChange={(event) => setMsTitle(event.target.value)}
                    />
                    <div className="nv-excerpt-form-row">
                      <input
                        disabled={busy}
                        placeholder="达成日期（选填）"
                        maxLength={40}
                        value={msDate}
                        onChange={(event) => setMsDate(event.target.value)}
                      />
                      <input
                        disabled={busy}
                        placeholder="当时的心情备注（选填）"
                        maxLength={500}
                        value={msNote}
                        onChange={(event) => setMsNote(event.target.value)}
                      />
                      <button type="submit" className="btn btn--primary btn--sm" disabled={busy || !msTitle.trim()}>
                        {busy ? '刻录中…' : '+ 点亮里程碑'}
                      </button>
                    </div>
                  </form>

                  {activeGame.metadata.milestones.length > 0 ? (
                    <ul className="nv-dossier-quote-list">
                      {activeGame.metadata.milestones.map((ms) => (
                        <li key={ms.id}>
                          <blockquote>◆ {ms.title}</blockquote>
                          {ms.note ? <p>{ms.note}</p> : null}
                          <div className="nv-dossier-quote-foot">
                            <span>{ms.achievedOn ?? '个人高光时刻'}</span>
                            <button type="button" className="text-link" disabled={busy} onClick={() => void handleRemoveMilestone(activeGame.id, ms.id)}>
                              删除
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            </div>
          </section>
        </div>
        );
      })() : null}

      {/* Create / Edit Cartridge Modal */}
      {composerOpen ? (
        <div
          className="cm-detail-backdrop"
          role="presentation"
          onClick={(event) => { if (event.target === event.currentTarget && !busy) setComposerOpen(false); }}
        >
          <section className="st-composer-sheet" role="dialog" aria-modal="true" aria-labelledby="gm-composer-title">
            <header className="st-composer-head">
              <div>
                <span className="gm-kicker">{editingEntry ? 'EDIT CARTRIDGE · 编辑卡带' : 'NEW CARTRIDGE · 压制卡带入库'}</span>
                <h2 id="gm-composer-title">{editingEntry ? `编辑《${editingEntry.title}》` : '收录一盘游戏卡带'}</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setComposerOpen(false)} disabled={busy}>关闭</button>
            </header>

            <form className="st-composer-form" onSubmit={(event) => void handleSaveComposer(event)}>
              <div className="st-composer-media-col">
                <div className="nv-composer-preview">
                  <GameCartridge
                    workId={formCatalogId}
                    title={formTitle.trim() || '未命名卡带'}
                    studio={formStudio.trim() || null}
                    platform={formPlatform}
                    cartridgeStyle={formStyle}
                    platinum={formPlatinum || formRelation === 'platinum'}
                    playtimeHours={formHours ? Number(formHours) : null}
                    size="lg"
                  />
                </div>
                <div>
                  <span className="st-field-label">卡带外壳配色</span>
                  <div className="nv-palette-row">
                    {CARTRIDGE_STYLES.map((sw) => (
                      <button key={sw.code} type="button" aria-pressed={formStyle === sw.code} onClick={() => setFormStyle(sw.code)}>
                        <span style={{ background: sw.color }} />
                        <small>{sw.label}</small>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="st-composer-fields-col">
                <div className="field-row">
                  <div className="field">
                    <label htmlFor="gm-title-input">游戏名称 *</label>
                    <input
                      id="gm-title-input"
                      required
                      maxLength={200}
                      placeholder="如：旷野之息、黑神话：悟空、卡坦岛"
                      value={formTitle}
                      onChange={(event) => setFormTitle(event.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="gm-studio-input">开发商 / 工作室（选填）</label>
                    <input
                      id="gm-studio-input"
                      maxLength={120}
                      placeholder="如：Nintendo、FromSoftware"
                      value={formStudio}
                      onChange={(event) => setFormStudio(event.target.value)}
                    />
                  </div>
                </div>

                <div className="field">
                  <span className="st-field-label">游玩平台</span>
                  <div className="st-chip-group">
                    {GAME_PLATFORMS.map((p) => (
                      <button key={p.code} type="button" aria-pressed={formPlatform === p.code} onClick={() => setFormPlatform(p.code)}>
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field">
                  <span className="st-field-label">通关进度</span>
                  <div className="st-chip-group">
                    {(['playing', 'completed', 'platinum', 'wishlist', 'shelved'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        aria-pressed={formRelation === st}
                        onClick={() => {
                          setFormRelation(st);
                          if (st === 'platinum') setFormPlatinum(true);
                        }}
                      >
                        {GAME_RELATION_LABELS[st]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field-row">
                  <div className="field">
                    <label htmlFor="gm-hours-input">游玩时长（小时，选填）</label>
                    <input
                      id="gm-hours-input"
                      type="number"
                      step="0.5"
                      min={0}
                      max={50000}
                      placeholder="如：128.5"
                      value={formHours}
                      onChange={(event) => setFormHours(event.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="gm-rating-input">个人评分 1–10（选填）</label>
                    <input
                      id="gm-rating-input"
                      type="number"
                      min={1}
                      max={10}
                      placeholder="1–10"
                      value={formRating}
                      onChange={(event) => setFormRating(event.target.value)}
                    />
                  </div>
                </div>

                <div className="field-row">
                  <div className="field">
                    <label htmlFor="gm-genre-input">游戏类型（选填）</label>
                    <input
                      id="gm-genre-input"
                      maxLength={80}
                      placeholder="如：开放世界 RPG、银河恶魔城"
                      value={formGenre}
                      onChange={(event) => setFormGenre(event.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="gm-year-input">发行年份（选填）</label>
                    <input
                      id="gm-year-input"
                      type="number"
                      min={1970}
                      max={2035}
                      placeholder="如：2024"
                      value={formYear}
                      onChange={(event) => setFormYear(event.target.value)}
                    />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="gm-review-input">冒险手记与评价（选填）</label>
                  <textarea
                    id="gm-review-input"
                    rows={3}
                    maxLength={20000}
                    placeholder="记下最难忘的一场 Boss 战、一段剧情转折或联机通宵的夜晚…"
                    value={formReview}
                    onChange={(event) => setFormReview(event.target.value)}
                  />
                </div>

                <label className="st-check-row">
                  <input type="checkbox" checked={formPlatinum} onChange={(event) => setFormPlatinum(event.target.checked)} />
                  <span>点亮「全成就白金」鎏金徽章</span>
                </label>

                {error ? <p className="notice notice--error" role="alert">{error}</p> : null}

                <div className="form-actions">
                  <span className="field-hint">自动同步至人生长河与加密金库</span>
                  <button type="submit" className="btn btn--primary" disabled={busy || !formTitle.trim()}>
                    {busy ? '正在入库…' : editingEntry ? '保存修改' : '插入卡带收藏架'}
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
