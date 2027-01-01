'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { BookOpen, Check, Heart } from 'lucide-react';
import {
  addNovelExcerpt,
  listNovelEntries,
  removeNovelExcerpt,
  saveNovelEntry,
  setNovelEntryTrashed,
  type NovelEntry,
} from '@lifemuseum/application';
import {
  NOVEL_CATEGORIES,
  NOVEL_RELATION_LABELS,
  type BookSpinePalette,
  type NovelCategory,
  type NovelRelationState,
} from '@lifemuseum/domain';
import { HallShell } from '../../src/museum/hall-shell';
import { useMuseum } from '../../src/museum/museum-provider';
import { getWebStore } from '../../src/museum/store-singleton';
import { createWebNovelMusicPorts } from '../../src/museum/novel-music-ports';
import { NOVEL_LIBRARY, type NovelLibraryEntry } from '../../src/museum/novel-library';
import { getSpineStyle, NovelCover } from '../../src/museum/novel-cover';
import { resolveNovelCover } from '../../src/museum/cover-resolver';
import { triggerLightBurst } from '../../src/museum/light-burst';

type NovelTab = 'shelf' | 'excerpts' | 'catalog';

const SPINE_PALETTES: readonly { code: BookSpinePalette; label: string; color: string }[] = [
  { code: 'burgundy', label: '酒红布面', color: '#6e202c' },
  { code: 'forest', label: '墨绿藏书', color: '#1f493b' },
  { code: 'navy', label: '深夜藏蓝', color: '#1e3558' },
  { code: 'ochre', label: '琥珀牛皮', color: '#845421' },
  { code: 'plum', label: '暮紫烫金', color: '#4c2a58' },
  { code: 'slate', label: '铅灰典藏', color: '#374452' },
  { code: 'parchment', label: '羊皮宣纸', color: '#d8ccb0' },
];

function formatBookDate(ts: number): string {
  if (!ts) return '时间未定';
  try {
    return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(ts));
  } catch {
    return new Date(ts).toISOString().slice(0, 10);
  }
}

export default function NovelPage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const [entries, setEntries] = useState<readonly NovelEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly NovelEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<NovelTab>('catalog');
  const [shelfStyle, setShelfStyle] = useState<'spines' | 'covers'>('covers');
  const [relFilter, setRelFilter] = useState<'all' | NovelRelationState>('all');
  const [catFilter, setCatFilter] = useState<'all' | NovelCategory>('all');
  const [query, setQuery] = useState('');
  const [trashOpen, setTrashOpen] = useState(false);

  // Active open-book detail sheet
  const [activeBookId, setActiveBookId] = useState<string | null>(null);
  const [quoteText, setQuoteText] = useState('');
  const [quotePage, setQuotePage] = useState('');
  const [quoteNote, setQuoteNote] = useState('');

  // Composer modal (create custom or edit existing)
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<NovelEntry | null>(null);
  const [formCatalogId, setFormCatalogId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formAuthor, setFormAuthor] = useState('');
  const [formCategory, setFormCategory] = useState<NovelCategory>('published');
  const [formRelation, setFormRelation] = useState<NovelRelationState>('read');
  const [formRating, setFormRating] = useState<string>('');
  const [formScene, setFormScene] = useState('');
  const [formReview, setFormReview] = useState('');
  const [formPalette, setFormPalette] = useState<BookSpinePalette>('burgundy');
  const [formFavorite, setFormFavorite] = useState(false);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createWebNovelMusicPorts(await getWebStore());
    const [active, removed] = await Promise.all([
      listNovelEntries(ports, museum.id),
      listNovelEntries(ports, museum.id, { trashed: true }),
    ]);
    setEntries(active);
    setTrashed(removed);
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取藏书阁失败');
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
    const map = new Map<string, NovelEntry>();
    for (const e of entries) {
      if (e.metadata.catalogId) map.set(e.metadata.catalogId, e);
    }
    return map;
  }, [entries]);

  const activeBook = useMemo(
    () => entries.find((e) => e.id === activeBookId) ?? null,
    [entries, activeBookId],
  );

  const allExcerpts = useMemo(() => {
    const list: { book: NovelEntry; id: string; quote: string; pageOrChapter: string | null; note: string | null; createdAt: number }[] = [];
    for (const book of entries) {
      for (const ex of book.metadata.excerpts) {
        list.push({ book, ...ex });
      }
    }
    return list.sort((a, b) => b.createdAt - a.createdAt);
  }, [entries]);

  const filteredShelf = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('zh-CN');
    return entries.filter((item) => {
      if (relFilter !== 'all' && item.metadata.relationState !== relFilter) return false;
      if (!needle) return true;
      const hay = `${item.title} ${item.metadata.author ?? ''} ${item.review ?? ''} ${item.metadata.readingScene ?? ''}`.toLocaleLowerCase('zh-CN');
      return hay.includes(needle);
    });
  }, [entries, relFilter, query]);

  const filteredCatalog = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('zh-CN');
    return NOVEL_LIBRARY.filter((item) => {
      if (catFilter !== 'all' && item.category !== catFilter) return false;
      if (!needle) return true;
      const hay = `${item.title} ${item.author} ${item.region} ${item.tags.join(' ')} ${item.tagline}`.toLocaleLowerCase('zh-CN');
      return hay.includes(needle);
    });
  }, [catFilter, query]);

  const readCount = useMemo(() => entries.filter((e) => e.metadata.relationState === 'read').length, [entries]);
  const favoriteCount = useMemo(() => entries.filter((e) => e.metadata.favorite).length, [entries]);

  function openCreateComposer(preset?: NovelLibraryEntry) {
    setEditingEntry(null);
    setFormCatalogId(preset?.id ?? null);
    setFormTitle(preset?.title ?? '');
    setFormAuthor(preset?.author ?? '');
    setFormCategory(preset?.category ?? 'published');
    setFormRelation('read');
    setFormRating('');
    setFormScene('');
    setFormReview('');
    setFormPalette(preset?.palette ?? 'burgundy');
    setFormFavorite(false);
    setError(null);
    setComposerOpen(true);
  }

  function openEditComposer(entry: NovelEntry) {
    setEditingEntry(entry);
    setFormCatalogId(entry.metadata.catalogId);
    setFormTitle(entry.title);
    setFormAuthor(entry.metadata.author ?? '');
    setFormCategory(entry.metadata.category);
    setFormRelation(entry.metadata.relationState);
    setFormRating(entry.metadata.rating ? String(entry.metadata.rating) : '');
    setFormScene(entry.metadata.readingScene ?? '');
    setFormReview(entry.review ?? '');
    setFormPalette(entry.metadata.spinePalette);
    setFormFavorite(entry.metadata.favorite);
    setError(null);
    setComposerOpen(true);
  }

  async function quickMarkCatalog(book: NovelLibraryEntry, state: NovelRelationState) {
    if (!museum || busy) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createWebNovelMusicPorts(await getWebStore());
      await saveNovelEntry(ports, {
        museumId: museum.id,
        catalogId: book.id,
        title: book.title,
        author: book.author,
        category: book.category,
        relationState: state,
        spinePalette: book.palette,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setNotice(`已将《${book.title}》收入书房 · ${NOVEL_RELATION_LABELS[state]}`);
      if (typeof window !== 'undefined') {
        triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.45, ['#f4d998', '#e8a86b', '#f8efe0']);
      }
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存藏书失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveComposer(event: FormEvent) {
    event.preventDefault();
    if (!museum || busy) return;
    const title = formTitle.trim();
    if (!title) {
      setError('请填写小说书名（仅书名为必填，其余选填）。');
      return;
    }
    const parsedRating = formRating.trim() ? Number(formRating) : null;
    if (parsedRating !== null && (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 10)) {
      setError('评分请填 1 到 10 的整数。');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const ports = createWebNovelMusicPorts(await getWebStore());
      const saved = await saveNovelEntry(ports, {
        museumId: museum.id,
        entryId: editingEntry?.id,
        catalogId: formCatalogId,
        title,
        author: formAuthor.trim() || null,
        category: formCategory,
        relationState: formRelation,
        rating: parsedRating,
        readingScene: formScene.trim() || null,
        review: formReview.trim() || null,
        spinePalette: formPalette,
        favorite: formFavorite,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setComposerOpen(false);
      setNotice(editingEntry ? `已更新《${saved.title}》的书房手记` : `已将《${saved.title}》精装上架至深夜书房`);
      if (!editingEntry && typeof window !== 'undefined') {
        triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.44, ['#f4d998', '#e8a86b', '#f8efe0']);
      }
      await refresh();
      setActiveBookId(saved.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddExcerpt(event: FormEvent) {
    event.preventDefault();
    if (!museum || !activeBook || busy || !quoteText.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createWebNovelMusicPorts(await getWebStore());
      await addNovelExcerpt(ports, {
        museumId: museum.id,
        entryId: activeBook.id,
        quote: quoteText,
        pageOrChapter: quotePage || null,
        note: quoteNote || null,
      });
      setQuoteText('');
      setQuotePage('');
      setQuoteNote('');
      setNotice('已将金句摘录夹入书页');
      if (typeof window !== 'undefined') {
        triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.5, ['#f4d998', '#f9f1de']);
      }
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '添加摘录失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveExcerpt(entryId: string, excerptId: string) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createWebNovelMusicPorts(await getWebStore());
      await removeNovelExcerpt(ports, { museumId: museum.id, entryId, excerptId });
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '移除摘录失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleTrash(entryId: string, toTrash: boolean) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createWebNovelMusicPorts(await getWebStore());
      await setNovelEntryTrashed(ports, { museumId: museum.id, entryId, trashed: toTrash });
      if (toTrash && activeBookId === entryId) setActiveBookId(null);
      setNotice(toTrash ? '已移入书房垃圾箱' : '已将藏书重新请回书架');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '操作失败');
    } finally {
      setBusy(false);
    }
  }

  return (
    <HallShell
      hall="novel"
      index="03 · 小说书房"
      title="深夜书房与藏书阁"
      wide
      compactHead
      onQuickSaved={() => void refresh()}
    >
      {museumStatus === 'onboarding' ? (
        <section className="empty-state">
          <p>请先回到展馆大厅为你的博物馆命名，即可推开深夜书房的门。</p>
          <Link href="/" className="btn btn--primary">回到展馆大厅</Link>
        </section>
      ) : (
        <div className="nv-shell">
          {/* Nocturnal Study Hero */}
          <section className="nv-hero">
            <div className="nv-hero-top">
              <div>
                <span className="nv-kicker">03 · 阅读与藏书</span>
                <h2 className="nv-title">深夜书房与藏书阁</h2>
                <p className="nv-lead">
                  读过的每一本书、夹在书页间的折角金句，与当年合上最后一页时的窗外夜色。支持从 64+ 经典书单直选，也可仅凭书名自由入藏。
                </p>
              </div>
              <div className="nv-hero-actions">
                <div className="nv-metrics">
                  <div>
                    <strong className="lm-numeral">{entries.length}</strong>
                    <span>书架藏书</span>
                  </div>
                  <div>
                    <strong className="lm-numeral">{readCount}</strong>
                    <span>已读完</span>
                  </div>
                  <div>
                    <strong className="lm-numeral">{allExcerpts.length}</strong>
                    <span>金句摘录</span>
                  </div>
                  <div>
                    <strong className="lm-numeral">{favoriteCount}</strong>
                    <span>挚爱典藏</span>
                  </div>
                </div>
                <button type="button" className="btn btn--primary" onClick={() => openCreateComposer()}>
                  + 自建藏书
                </button>
              </div>
            </div>

            <div className="nv-toolbar">
              <div className="nv-tabs" role="tablist" aria-label="书房视图">
                <button type="button" role="tab" aria-selected={tab === 'shelf'} onClick={() => setTab('shelf')}>
                  我的藏书架 ({entries.length})
                </button>
                <button type="button" role="tab" aria-selected={tab === 'excerpts'} onClick={() => setTab('excerpts')}>
                  金句摘录墙 ({allExcerpts.length})
                </button>
                <button type="button" role="tab" aria-selected={tab === 'catalog'} onClick={() => setTab('catalog')}>
                  书房发现库 ({NOVEL_LIBRARY.length})
                </button>
              </div>

              <div className="nv-controls">
                <input
                  type="search"
                  className="nv-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="检索书名、作者、流派或心境…"
                  aria-label="检索小说"
                />
                {tab === 'shelf' ? (
                  <div className="nv-style-switch" role="group" aria-label="陈列方式">
                    <button type="button" aria-pressed={shelfStyle === 'spines'} onClick={() => setShelfStyle('spines')}>
                      实体书脊
                    </button>
                    <button type="button" aria-pressed={shelfStyle === 'covers'} onClick={() => setShelfStyle('covers')}>
                      精装封面
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </section>

          {notice ? <p className="notice" role="status">{notice}</p> : null}
          {error && !composerOpen ? <p className="notice notice--error" role="alert">{error}</p> : null}

          {loading ? (
            <div className="st-loading" role="status">正在点亮书房台灯…</div>
          ) : tab === 'shelf' ? (
            entries.length === 0 ? (
              <section className="nv-empty">
                <svg viewBox="0 0 320 120" className="nv-empty-art" fill="none" aria-hidden="true">
                  <line x1="36" y1="96" x2="284" y2="96" stroke="#d8b26e" strokeOpacity="0.55" strokeWidth="2" />
                  <rect x="64" y="34" width="24" height="62" rx="2" stroke="#d8b26e" strokeOpacity="0.45" />
                  <rect x="92" y="24" width="28" height="72" rx="2" stroke="#f2dcb6" strokeOpacity="0.55" />
                  <rect x="124" y="42" width="22" height="54" rx="2" stroke="#d8b26e" strokeOpacity="0.38" />
                  <path d="M168 96 L186 30 L212 36 L194 96 Z" stroke="#f2dcb6" strokeOpacity="0.5" />
                  <circle cx="246" cy="52" r="18" stroke="#e8be76" strokeOpacity="0.4" strokeDasharray="3 3" />
                </svg>
                <h3>胡桃木书架已亮灯，静候你的第一本藏书</h3>
                <p>从 64+ 中外经典出版小说、科幻奇幻、推理与网文书单中一键上架，或者直接输入任何你想记录的小说名字。</p>
                <div className="st-empty-actions">
                  <button type="button" className="btn btn--primary" onClick={() => setTab('catalog')}>
                    浏览 64+ 经典书单库
                  </button>
                  <button type="button" className="btn" onClick={() => openCreateComposer()}>
                    + 输入书名自由入藏
                  </button>
                </div>
              </section>
            ) : (
              <section className="nv-shelf-section">
                <div className="nv-filter-pills">
                  {(['all', 'reading', 'read', 'want_to_read', 'paused'] as const).map((state) => (
                    <button
                      key={state}
                      type="button"
                      aria-pressed={relFilter === state}
                      onClick={() => setRelFilter(state)}
                    >
                      {state === 'all' ? `全部 (${entries.length})` : NOVEL_RELATION_LABELS[state]}
                    </button>
                  ))}
                </div>

                {shelfStyle === 'spines' ? (
                  <div className="nv-bookshelf-case" aria-label="胡桃木实体书脊书架">
                    <div className="nv-bookshelf-row">
                      {filteredShelf.map((book) => {
                        const { swatch, heightPx, widthPx } = getSpineStyle(book.title, book.metadata.spinePalette);
                        return (
                          <button
                            key={book.id}
                            type="button"
                            className="nv-spine"
                            data-reading={book.metadata.relationState === 'reading' ? 'true' : undefined}
                            style={{
                              height: `${heightPx}px`,
                              width: `${widthPx}px`,
                              background: `linear-gradient(90deg, ${swatch.bg1} 0%, ${swatch.bg0} 26%, ${swatch.bg0} 78%, ${swatch.bg1} 100%)`,
                              color: swatch.text,
                              ['--spine-foil' as string]: swatch.foil,
                              ['--spine-band' as string]: swatch.band,
                            }}
                            onClick={() => setActiveBookId(book.id)}
                          >
                            {book.metadata.favorite || book.metadata.relationState === 'reading' ? (
                              <span className="nv-spine-ribbon" aria-hidden="true" />
                            ) : null}
                            <span className="nv-spine-band nv-spine-band--top" aria-hidden="true" />
                            <span className="nv-spine-title">{book.title}</span>
                            {book.metadata.author ? (
                              <span className="nv-spine-author">{book.metadata.author.slice(0, 6)}</span>
                            ) : null}
                            <span className="nv-spine-band nv-spine-band--bot" aria-hidden="true" />
                          </button>
                        );
                      })}
                    </div>
                    <div className="nv-wood-plank" aria-hidden="true" />
                    <p className="nv-shelf-hint">悬停轻抽书脊 · 点击翻开精装书评与金句手帐</p>
                  </div>
                ) : (
                  <div className="nv-cover-grid">
                    {filteredShelf.map((book) => (
                      <article key={book.id} className="nv-book-card">
                        <button type="button" className="nv-book-hit" onClick={() => setActiveBookId(book.id)}>
                          <NovelCover
                            workId={book.metadata.catalogId ?? book.id}
                            title={book.title}
                            author={book.metadata.author}
                            palette={book.metadata.spinePalette}
                          />
                        </button>
                        <div className="nv-book-meta">
                          <div className="nv-book-badges">
                            <span>{NOVEL_RELATION_LABELS[book.metadata.relationState]}</span>
                            {book.metadata.rating ? <span>★ {book.metadata.rating}/10</span> : null}
                            {book.metadata.excerpts.length > 0 ? <span>{book.metadata.excerpts.length} 摘录</span> : null}
                          </div>
                          <strong>{book.title}</strong>
                          <small>{book.metadata.author ?? '自建藏书'} · {formatBookDate(book.occurredAt)}</small>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )
          ) : tab === 'excerpts' ? (
            allExcerpts.length === 0 ? (
              <section className="nv-empty">
                <h3>还没有夹入书页的金句摘录</h3>
                <p>在「我的藏书架」中翻开任意一本书，即可摘录打动你的句子，它们将汇集成你的宣纸金句墙。</p>
                <button type="button" className="btn btn--primary" onClick={() => setTab(entries.length > 0 ? 'shelf' : 'catalog')}>
                  {entries.length > 0 ? '去翻开一本书' : '先挑选第一本书'}
                </button>
              </section>
            ) : (
              <section className="nv-excerpts-wall" aria-label="金句摘录墙">
                {allExcerpts.map((item) => (
                  <article key={item.id} className="nv-excerpt-card">
                    <span className="nv-excerpt-seal" aria-hidden="true">摘</span>
                    <blockquote>「{item.quote}」</blockquote>
                    {item.note ? <p className="nv-excerpt-note">{item.note}</p> : null}
                    <footer>
                      <button type="button" className="nv-excerpt-source" onClick={() => setActiveBookId(item.book.id)}>
                        ——《{item.book.title}》{item.book.metadata.author ? ` · ${item.book.metadata.author}` : ''}
                        {item.pageOrChapter ? ` (${item.pageOrChapter})` : ''}
                      </button>
                    </footer>
                  </article>
                ))}
              </section>
            )
          ) : (
            <section className="nv-catalog-section">
              <div className="nv-filter-pills ed-pill-ribbon">
                <button type="button" aria-pressed={catFilter === 'all'} onClick={() => setCatFilter('all')}>
                  全部典藏 ({NOVEL_LIBRARY.length})
                </button>
                {NOVEL_CATEGORIES.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    aria-pressed={catFilter === c.code}
                    onClick={() => setCatFilter(c.code)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <div className="nv-catalog-grid">
                {filteredCatalog.map((book) => {
                  const mine = entryByCatalogId.get(book.id);
                  return (
                    <article key={book.id} className="nv-catalog-card ed-catalog-card" data-owned={mine ? 'true' : undefined}>
                      <div className="nv-catalog-cover-stage">
                        <button
                          type="button"
                          className="nv-book-hit"
                          aria-label={`打开《${book.title}》档案`}
                          onClick={() => (mine ? setActiveBookId(mine.id) : openCreateComposer(book))}
                        >
                          <NovelCover workId={book.id} title={book.title} author={book.author} palette={book.palette} />
                        </button>
                      </div>
                      <div className="nv-catalog-info ed-catalog-info">
                        <div className="ed-card-title-row">
                          <strong>{book.title}</strong>
                          {mine ? (
                            <span className="ed-inline-status">{NOVEL_RELATION_LABELS[mine.metadata.relationState]}</span>
                          ) : null}
                        </div>
                        <small>{book.author} · {book.year} · {book.region}</small>
                        <p>{book.tagline}</p>
                        <div className="ed-card-actions" role="group" aria-label={`标记《${book.title}》`}>
                          <button
                            type="button"
                            className="ed-act-btn ed-act-btn--primary"
                            aria-pressed={mine?.metadata.relationState === 'read'}
                            disabled={busy}
                            onClick={() => void quickMarkCatalog(book, 'read')}
                          >
                            <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                            <span>{mine?.metadata.relationState === 'read' ? '已读' : '读过'}</span>
                          </button>
                          <button
                            type="button"
                            className="ed-act-btn"
                            aria-pressed={mine?.metadata.relationState === 'reading'}
                            disabled={busy}
                            onClick={() => void quickMarkCatalog(book, 'reading')}
                          >
                            <BookOpen size={12} aria-hidden="true" />
                            <span>在读</span>
                          </button>
                          <button
                            type="button"
                            className="ed-act-btn ed-act-btn--icon"
                            title="标记想读"
                            aria-label={`标记《${book.title}》为想读`}
                            aria-pressed={mine?.metadata.relationState === 'want_to_read'}
                            disabled={busy}
                            onClick={() => void quickMarkCatalog(book, 'want_to_read')}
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

          {/* Soft Trash */}
          {trashed.length > 0 ? (
            <section className="st-trash-bar">
              <button type="button" className="btn btn--quiet" onClick={() => setTrashOpen((p) => !p)}>
                书房垃圾箱 ({trashed.length}) {trashOpen ? '▲' : '▼'}
              </button>
              {trashOpen ? (
                <ul className="st-trash-list">
                  {trashed.map((item) => (
                    <li key={item.id}>
                      <div>
                        <strong>《{item.title}》</strong>
                        <small>{item.metadata.author ?? '自建藏书'}</small>
                      </div>
                      <button type="button" className="btn" disabled={busy} onClick={() => void handleTrash(item.id, false)}>
                        恢复上架
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}
        </div>
      )}

      {/* Open-Book Reading Dossier & Excerpt Sheet with Blurred Cover Aura */}
      {activeBook ? (() => {
        const activeBookCover = resolveNovelCover(activeBook.metadata.catalogId ?? activeBook.id, activeBook.title);
        return (
          <div
            className="cm-detail-backdrop"
            role="presentation"
            onClick={(event) => { if (event.target === event.currentTarget) setActiveBookId(null); }}
          >
            <section className="nv-dossier-sheet nv-dossier-sheet--editorial" role="dialog" aria-modal="true" aria-labelledby="nv-dossier-title">
              {activeBookCover ? (
                <div className="ed-dossier-backdrop" style={{ backgroundImage: `url(${activeBookCover})` }} aria-hidden="true" />
              ) : null}
              <div className="ed-dossier-scrim" aria-hidden="true" />
              <header className="nv-dossier-head">
                <div>
                  <span className="nv-kicker">03 · 书房档案</span>
                  <h2 id="nv-dossier-title">《{activeBook.title}》</h2>
                </div>
                <div className="nv-dossier-top-actions">
                  <button type="button" className="btn btn--sm" onClick={() => { setActiveBookId(null); openEditComposer(activeBook); }}>
                    编辑书评
                  </button>
                  <button type="button" className="btn btn--quiet" onClick={() => setActiveBookId(null)}>
                    关闭
                  </button>
                </div>
              </header>

              <div className="nv-dossier-grid">
                <div className="nv-dossier-left">
                  <NovelCover
                    workId={activeBook.metadata.catalogId ?? activeBook.id}
                    title={activeBook.title}
                    author={activeBook.metadata.author}
                    palette={activeBook.metadata.spinePalette}
                    size="lg"
                  />
                <div className="nv-dossier-facts">
                  <span>状态：{NOVEL_RELATION_LABELS[activeBook.metadata.relationState]}</span>
                  {activeBook.metadata.rating ? <span>我的评分：{activeBook.metadata.rating} / 10</span> : null}
                  {activeBook.metadata.readingScene ? <span>阅读场景：{activeBook.metadata.readingScene}</span> : null}
                  <span>入藏时间：{formatBookDate(activeBook.occurredAt)}</span>
                </div>
                <button
                  type="button"
                  className="text-link text-link--danger"
                  disabled={busy}
                  onClick={() => void handleTrash(activeBook.id, true)}
                >
                  移入书房垃圾箱
                </button>
              </div>

              <div className="nv-dossier-right">
                {activeBook.review ? (
                  <div className="nv-dossier-review">
                    <h3>我的读后感</h3>
                    <p>{activeBook.review}</p>
                  </div>
                ) : (
                  <p className="nv-dossier-empty-review">暂未写下读后感，点击右上角「编辑书评」记录合上书页时的心境。</p>
                )}

                <div className="nv-dossier-excerpts">
                  <h3>折角金句摘录 ({activeBook.metadata.excerpts.length})</h3>
                  <form className="nv-excerpt-form" onSubmit={(event) => void handleAddExcerpt(event)}>
                    <textarea
                      rows={2}
                      maxLength={1000}
                      disabled={busy}
                      placeholder="摘录一句打动你的原文…"
                      value={quoteText}
                      onChange={(event) => setQuoteText(event.target.value)}
                    />
                    <div className="nv-excerpt-form-row">
                      <input
                        disabled={busy}
                        placeholder="页码或章节（选填）"
                        maxLength={60}
                        value={quotePage}
                        onChange={(event) => setQuotePage(event.target.value)}
                      />
                      <input
                        disabled={busy}
                        placeholder="批注感悟（选填）"
                        maxLength={500}
                        value={quoteNote}
                        onChange={(event) => setQuoteNote(event.target.value)}
                      />
                      <button type="submit" className="btn btn--primary btn--sm" disabled={busy || !quoteText.trim()}>
                        {busy ? '夹入中…' : '+ 夹入摘录'}
                      </button>
                    </div>
                  </form>

                  {activeBook.metadata.excerpts.length > 0 ? (
                    <ul className="nv-dossier-quote-list">
                      {activeBook.metadata.excerpts.map((ex) => (
                        <li key={ex.id}>
                          <blockquote>「{ex.quote}」</blockquote>
                          {ex.note ? <p>{ex.note}</p> : null}
                          <div className="nv-dossier-quote-foot">
                            <span>{ex.pageOrChapter ?? '书页摘录'}</span>
                            <button
                              type="button"
                              className="text-link"
                              disabled={busy}
                              onClick={() => void handleRemoveExcerpt(activeBook.id, ex.id)}
                            >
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

      {/* Create / Edit Novel Composer Sheet */}
      {composerOpen ? (
        <div
          className="cm-detail-backdrop"
          role="presentation"
          onClick={(event) => { if (event.target === event.currentTarget && !busy) setComposerOpen(false); }}
        >
          <section className="st-composer-sheet" role="dialog" aria-modal="true" aria-labelledby="nv-composer-title">
            <header className="st-composer-head">
              <div>
                <span className="nv-kicker">{editingEntry ? 'EDIT BOOK · 编辑藏书' : 'ADD TO STUDY · 精装上架'}</span>
                <h2 id="nv-composer-title">{editingEntry ? `编辑《${editingEntry.title}》` : '收录一本小说入书房'}</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setComposerOpen(false)} disabled={busy}>
                关闭
              </button>
            </header>

            <form className="st-composer-form" onSubmit={(event) => void handleSaveComposer(event)}>
              <div className="st-composer-media-col">
                <div className="nv-composer-preview">
                  <NovelCover workId={formCatalogId} title={formTitle.trim() || '未命名藏书'} author={formAuthor.trim() || null} palette={formPalette} size="lg" />
                </div>
                <div>
                  <span className="st-field-label">精装布面装帧色调</span>
                  <div className="nv-palette-row">
                    {SPINE_PALETTES.map((sw) => (
                      <button
                        key={sw.code}
                        type="button"
                        aria-pressed={formPalette === sw.code}
                        onClick={() => setFormPalette(sw.code)}
                        title={sw.label}
                      >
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
                    <label htmlFor="nv-title-input">小说名称 *</label>
                    <input
                      id="nv-title-input"
                      required
                      maxLength={200}
                      placeholder="仅书名为必填，如：三体、诡秘之主、百年孤独"
                      value={formTitle}
                      onChange={(event) => setFormTitle(event.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="nv-author-input">作者（选填）</label>
                    <input
                      id="nv-author-input"
                      maxLength={100}
                      placeholder="作者姓名或笔名"
                      value={formAuthor}
                      onChange={(event) => setFormAuthor(event.target.value)}
                    />
                  </div>
                </div>

                <div className="field">
                  <span className="st-field-label">阅读状态</span>
                  <div className="st-chip-group">
                    {(['read', 'reading', 'want_to_read', 'paused', 'dropped'] as const).map((state) => (
                      <button
                        key={state}
                        type="button"
                        aria-pressed={formRelation === state}
                        onClick={() => setFormRelation(state)}
                      >
                        {NOVEL_RELATION_LABELS[state]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field">
                  <span className="st-field-label">门类</span>
                  <div className="st-chip-group">
                    {NOVEL_CATEGORIES.map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        aria-pressed={formCategory === c.code}
                        onClick={() => setFormCategory(c.code)}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field-row">
                  <div className="field">
                    <label htmlFor="nv-rating-input">个人评分 1–10（选填）</label>
                    <input
                      id="nv-rating-input"
                      type="number"
                      min={1}
                      max={10}
                      placeholder="1–10"
                      value={formRating}
                      onChange={(event) => setFormRating(event.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="nv-scene-input">阅读场景 / 时期（选填）</label>
                    <input
                      id="nv-scene-input"
                      maxLength={120}
                      placeholder="如：大二秋夜宿舍、长途绿皮火车"
                      value={formScene}
                      onChange={(event) => setFormScene(event.target.value)}
                    />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="nv-review-input">书评与心境（选填）</label>
                  <textarea
                    id="nv-review-input"
                    rows={3}
                    maxLength={20000}
                    placeholder="记下这本书陪你走过的日子，或最难忘的一幕…"
                    value={formReview}
                    onChange={(event) => setFormReview(event.target.value)}
                  />
                </div>

                <label className="st-check-row">
                  <input
                    type="checkbox"
                    checked={formFavorite}
                    onChange={(event) => setFormFavorite(event.target.checked)}
                  />
                  <span>系上鎏金书签带（标记为「人生挚爱典藏」）</span>
                </label>

                {error ? <p className="notice notice--error" role="alert">{error}</p> : null}

                <div className="form-actions">
                  <span className="field-hint">自动归档至人生长河与加密金库</span>
                  <button type="submit" className="btn btn--primary" disabled={busy || !formTitle.trim()}>
                    {busy ? '正在精装上架…' : editingEntry ? '保存修改' : '上架到我的书房'}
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
