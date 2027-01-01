'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  importEventMedia,
  listEventEntries,
  saveEventEntry,
  setEventEntryTrashed,
  type EventEntry,
} from '@lifemuseum/application';
import {
  EVENT_CATEGORIES,
  EVENT_CATEGORY_LABELS,
  type EventCategory,
  type TicketFoilPalette,
} from '@lifemuseum/domain';
import { HallShell } from '../../src/museum/hall-shell';
import { useMuseum } from '../../src/museum/museum-provider';
import { getWebStore } from '../../src/museum/store-singleton';
import { createWebHallsV8Ports } from '../../src/museum/halls-v8-ports';
import { EVENTS_LIBRARY, type CuratedEventTemplate } from '../../src/museum/events-library';
import { EventTicketStub } from '../../src/museum/event-ticket';
import { MuseumLightbox, type LightboxItem } from '../../src/museum/museum-lightbox';
import { readMediaBlob, webMediaFiles } from '../../src/storage/web-media-files';
import { triggerLightBurst } from '../../src/museum/light-burst';

const FOILS: readonly { code: TicketFoilPalette; label: string }[] = [
  { code: 'gold', label: '烫金票纸' },
  { code: 'violet', label: '霓虹紫光' },
  { code: 'crimson', label: '丝绒绛红' },
  { code: 'emerald', label: '赛场翠绿' },
  { code: 'cobalt', label: '影展钴蓝' },
  { code: 'ivory', label: '象牙棉纸' },
];

function EventPhoto({
  assetId,
  alt,
  onClick,
}: {
  assetId: string;
  alt: string;
  onClick?: (url: string) => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    void (async () => {
      const { store } = await getWebStore();
      const row = await store.first<{ local_relative_path: string; mime_type: string }>(
        'SELECT local_relative_path, mime_type FROM media_asset WHERE id = ?',
        [assetId],
      );
      if (!row) return;
      const blob = await readMediaBlob(row.local_relative_path);
      if (!blob || cancelled) return;
      objectUrl = URL.createObjectURL(new Blob([blob], { type: row.mime_type }));
      setUrl(objectUrl);
    })();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [assetId]);

  if (!url) return <div className="obj-photo-placeholder">读取现场照片…</div>;
  return (
    <button type="button" className="obj-photo-btn" onClick={() => onClick?.(url)}>
      <img src={url} alt={alt} />
    </button>
  );
}

export default function EventsHallPage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const [entries, setEntries] = useState<readonly EventEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly EventEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<'all' | EventCategory>('all');
  const [tab, setTab] = useState<'binder' | 'venues' | 'catalog' | 'trash'>('binder');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<EventEntry | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ items: readonly LightboxItem[]; index: number } | null>(null);

  // Composer state
  const [fTitle, setFTitle] = useState('');
  const [fCat, setFCat] = useState<EventCategory>('music_live');
  const [fSeries, setFSeries] = useState('');
  const [fDate, setFDate] = useState(new Date().toISOString().slice(0, 10));
  const [fCity, setFCity] = useState('');
  const [fVenue, setFVenue] = useState('');
  const [fSeat, setFSeat] = useState('');
  const [fSerial, setFSerial] = useState('');
  const [fCompanion, setFCompanion] = useState('');
  const [fHighlight, setFHighlight] = useState('');
  const [fReflection, setFReflection] = useState('');
  const [fFoil, setFFoil] = useState<TicketFoilPalette>('gold');
  const [fMemorable, setFMemorable] = useState(false);

  const photoInputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createWebHallsV8Ports(await getWebStore());
    const [active, removed] = await Promise.all([
      listEventEntries(ports, museum.id),
      listEventEntries(ports, museum.id, { trashed: true }),
    ]);
    setEntries(active);
    setTrashed(removed);
    setSelected((prev) => (prev ? active.find((e) => e.id === prev.id) ?? null : null));
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取现场票根失败');
      setLoading(false);
    });
  }, [museumStatus, museum, refresh]);

  const visibleEntries = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('zh-CN');
    return entries.filter((e) => {
      if (categoryFilter !== 'all' && e.metadata.category !== categoryFilter) return false;
      if (!needle) return true;
      return [
        e.title,
        e.metadata.venue ?? '',
        e.metadata.city ?? '',
        e.metadata.eventSeries ?? '',
        e.metadata.companion ?? '',
        e.metadata.highlightMoment ?? '',
        e.reflection ?? '',
      ].join(' ').toLocaleLowerCase('zh-CN').includes(needle);
    });
  }, [entries, categoryFilter, query]);

  const visibleCatalog = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('zh-CN');
    return EVENTS_LIBRARY.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!needle) return true;
      return [item.title, item.venue, item.city, item.eventSeries, item.highlightMoment]
        .join(' ')
        .toLocaleLowerCase('zh-CN')
        .includes(needle);
    });
  }, [categoryFilter, query]);

  const venueGroups = useMemo(() => {
    const map = new Map<string, EventEntry[]>();
    for (const entry of visibleEntries) {
      const label = [entry.metadata.city, entry.metadata.venue].filter(Boolean).join(' · ') || '未记场馆';
      const list = map.get(label) ?? [];
      list.push(entry);
      map.set(label, list);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [visibleEntries]);

  const collectedIds = useMemo(
    () => new Set(entries.map((e) => e.metadata.catalogId).filter(Boolean)),
    [entries],
  );

  const cityCount = useMemo(
    () => new Set(entries.map((e) => e.metadata.city).filter(Boolean)).size,
    [entries],
  );
  const memorableCount = useMemo(
    () => entries.filter((e) => e.metadata.memorable).length,
    [entries],
  );

  async function collectTemplate(item: CuratedEventTemplate) {
    if (!museum || busy) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = createWebHallsV8Ports(await getWebStore());
      const saved = await saveEventEntry(ports, {
        museumId: museum.id,
        catalogId: item.id,
        title: item.title,
        category: item.category,
        eventSeries: item.eventSeries,
        venue: item.venue,
        city: item.city,
        seatOrZone: item.seatOrZone,
        foil: item.foil,
        dateLabel: new Date().toISOString().slice(0, 10),
        highlightMoment: item.highlightMoment,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      await refresh();
      setSelected(saved);
      setMessage(`票根「${item.title}」已收入现场票根册`);
      triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.36, ['#f3cf85', '#cca3ff', '#f59aa8']);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '收录现场票根失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (!museum || !fTitle.trim() || busy) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = createWebHallsV8Ports(await getWebStore());
      const saved = await saveEventEntry(ports, {
        museumId: museum.id,
        title: fTitle.trim(),
        category: fCat,
        eventSeries: fSeries.trim() || null,
        dateLabel: fDate || null,
        city: fCity.trim() || null,
        venue: fVenue.trim() || null,
        seatOrZone: fSeat.trim() || null,
        ticketSerial: fSerial.trim() || null,
        companion: fCompanion.trim() || null,
        highlightMoment: fHighlight.trim() || null,
        reflection: fReflection.trim() || null,
        foil: fFoil,
        memorable: fMemorable,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      await refresh();
      setComposerOpen(false);
      setTab('binder');
      setSelected(saved);
      setFTitle('');
      setFSeries('');
      setFCity('');
      setFVenue('');
      setFSeat('');
      setFSerial('');
      setFCompanion('');
      setFHighlight('');
      setFReflection('');
      setFMemorable(false);
      setMessage(`已签发专属票根「${saved.title}」`);
      triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.34, ['#f3cf85', '#f59aa8', '#6be4ba']);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存票根失败');
    } finally {
      setBusy(false);
    }
  }

  async function toggleMemorable(entry: EventEntry) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV8Ports(await getWebStore());
      await saveEventEntry(ports, {
        museumId: museum.id,
        entryId: entry.id,
        title: entry.title,
        memorable: !entry.metadata.memorable,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handlePhotoUpload(file: File | undefined) {
    if (!museum || !selected || !file || busy) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createWebHallsV8Ports(await getWebStore());
      await importEventMedia(ports, {
        museumId: museum.id,
        entryId: selected.id,
        source: file,
        files: webMediaFiles,
        caption: selected.title,
      });
      await refresh();
      setMessage('现场照片已夹入这张票根');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '上传现场照片失败');
    } finally {
      setBusy(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  }

  async function handleTrash(entryId: string, toTrash: boolean) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV8Ports(await getWebStore());
      await setEventEntryTrashed(ports, { museumId: museum.id, entryId, trashed: toTrash });
      if (toTrash && selected?.id === entryId) setSelected(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const facts = [
    { label: '收藏票根', value: entries.length },
    { label: '难忘现场', value: memorableCount },
    { label: '抵达城市', value: cityCount },
    { label: '现场场馆', value: venueGroups.length },
  ];

  return (
    <HallShell
      hall="events"
      index="17 · EVENTS & TICKET ARCHIVE"
      title="现场票根馆"
      lead="演唱会、美术展、马拉松、电影节与人生庆典——那些必须亲自到场的夜晚，都在这里留下一枚锯齿撕裂票根。"
      facts={facts}
      wide
      onQuickSaved={() => { void refresh(); }}
    >
      {museumStatus === 'onboarding' ? (
        <section className="panel">
          <p className="lead">尚未建馆。请先前往 <Link href="/" className="text-link">展馆大厅</Link> 开启你的人生博物馆。</p>
        </section>
      ) : (
        <div className="ev-layout">
          <div className="obj-toolbar">
            <div className="obj-wing-pills" role="tablist" aria-label="现场活动分类">
              <button
                type="button"
                role="tab"
                aria-selected={categoryFilter === 'all'}
                className={`obj-pill${categoryFilter === 'all' ? ' is-active' : ''}`}
                onClick={() => setCategoryFilter('all')}
              >
                全部现场 ({entries.length})
              </button>
              {EVENT_CATEGORIES.map((cat) => (
                <button
                  key={cat.code}
                  type="button"
                  role="tab"
                  aria-selected={categoryFilter === cat.code}
                  className={`obj-pill${categoryFilter === cat.code ? ' is-active' : ''}`}
                  onClick={() => setCategoryFilter(cat.code)}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="obj-view-tabs">
              {([
                { id: 'binder', label: '票根收藏册' },
                { id: 'venues', label: '场馆足迹' },
                { id: 'catalog', label: '28 场经典模板' },
                { id: 'trash', label: `回收站 (${trashed.length})` },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`obj-tab${tab === t.id ? ' is-active' : ''}`}
                  onClick={() => setTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => setComposerOpen(true)}
              >
                + 签发新票根
              </button>
            </div>
          </div>

          <div className="obj-search-row">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="检索活动名称、场馆、城市、同行者或高光瞬间…"
              aria-label="检索现场票根"
              className="obj-search-input"
            />
          </div>

          {message ? <p className="notice" role="status">{message}</p> : null}
          {error ? <p className="error" role="alert">{error}</p> : null}

          {tab === 'binder' ? (
            loading ? (
              <p className="muted" role="status">正在翻开票根收藏册…</p>
            ) : visibleEntries.length === 0 ? (
              <section className="obj-empty-stage">
                <span className="obj-empty-kicker">ADMIT ONE · LIVE MEMORY BINDER</span>
                <h2>你的票根收藏册还没有第一张入场券</h2>
                <p>
                  记下一场震撼的演唱会、一座难忘的博物馆特展或一场挥汗如雨的赛事，也可以先从 28 场经典现场模板一键签发。
                </p>
                <div className="obj-empty-actions">
                  <button type="button" className="btn btn--primary" onClick={() => setComposerOpen(true)}>
                    + 签发第一张票根
                  </button>
                  <button type="button" className="btn btn--quiet" onClick={() => setTab('catalog')}>
                    浏览 28 场经典现场模板 →
                  </button>
                </div>
              </section>
            ) : (
              <div className="ev-ticket-grid">
                {visibleEntries.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    className={`ev-ticket-card-btn${selected?.id === entry.id ? ' is-selected' : ''}`}
                    onClick={() => setSelected(entry)}
                  >
                    <EventTicketStub
                      title={entry.title}
                      category={entry.metadata.category}
                      dateLabel={entry.metadata.dateLabel}
                      venue={entry.metadata.venue}
                      city={entry.metadata.city}
                      seatOrZone={entry.metadata.seatOrZone}
                      ticketSerial={entry.metadata.ticketSerial}
                      companion={entry.metadata.companion}
                      foil={entry.metadata.foil}
                      memorable={entry.metadata.memorable}
                    />
                    {entry.metadata.highlightMoment ? (
                      <p className="ev-ticket-moment">“{entry.metadata.highlightMoment}”</p>
                    ) : null}
                  </button>
                ))}
              </div>
            )
          ) : null}

          {tab === 'venues' ? (
            <section className="obj-provenance-board">
              <header className="obj-section-head">
                <h2>抵达过的剧场、展馆与赛场</h2>
                <p>按真实到访过的场馆与城市自动聚合你的现场足迹。</p>
              </header>
              {venueGroups.length === 0 ? (
                <p className="muted">还没有场馆足迹。录入活动票根后，这里会自动亮起每一座去过的现场。</p>
              ) : (
                <div className="ev-venue-grid">
                  {venueGroups.map(([venueName, list]) => (
                    <article key={venueName} className="ev-venue-card">
                      <div className="ev-venue-top">
                        <strong>{venueName}</strong>
                        <span className="obj-badge">{list.length} 场</span>
                      </div>
                      <ul>
                        {list.map((ev) => (
                          <li key={ev.id}>
                            <button type="button" className="text-link" onClick={() => setSelected(ev)}>
                              {ev.metadata.dateLabel ? `${ev.metadata.dateLabel} · ` : ''}{ev.title}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ) : null}

          {tab === 'catalog' ? (
            <section className="obj-catalog-section">
              <header className="obj-section-head">
                <h2>经典现场活动模板库（{visibleCatalog.length} 场）</h2>
                <p>涵盖音乐现场、展览文化、体育赛事、主题漫展、讲座工坊、社群公益与人生仪式，一键签发成你的私人票根。</p>
              </header>
              <div className="ev-ticket-grid">
                {visibleCatalog.map((item) => {
                  const collected = collectedIds.has(item.id);
                  return (
                    <article key={item.id} className="ev-catalog-wrap">
                      <EventTicketStub
                        title={item.title}
                        category={item.category}
                        venue={item.venue}
                        city={item.city}
                        seatOrZone={item.seatOrZone}
                        foil={item.foil}
                        compact
                      />
                      <div className="obj-catalog-foot">
                        <small>{item.highlightMoment}</small>
                        <button
                          type="button"
                          className={collected ? 'btn btn--quiet' : 'btn btn--primary'}
                          disabled={busy || !museum}
                          onClick={() => { void collectTemplate(item); }}
                        >
                          {collected ? '已收录 · 查看' : '+ 签发票根'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ) : null}

          {tab === 'trash' ? (
            <section className="panel">
              <h2>票根回收站</h2>
              {trashed.length === 0 ? (
                <p className="muted">回收站目前为空。</p>
              ) : (
                <ul className="trash-list">
                  {trashed.map((item) => (
                    <li key={item.id}>
                      <span>{EVENT_CATEGORY_LABELS[item.metadata.category]} · {item.title}</span>
                      <button
                        type="button"
                        className="btn btn--quiet"
                        disabled={busy}
                        onClick={() => { void handleTrash(item.id, false); }}
                      >
                        放回票根册
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}
        </div>
      )}

      {/* Ticket Detail Modal */}
      {selected ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => { if (e.target === e.currentTarget) setSelected(null); }}
        >
          <section className="modal-sheet ev-detail-modal" role="dialog" aria-modal="true" aria-label={selected.title}>
            <div className="obj-detail-head">
              <div>
                <span className="obj-empty-kicker">17 · LIVE TICKET ARCHIVE</span>
                <h2>{selected.title}</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setSelected(null)}>关闭</button>
            </div>

            <EventTicketStub
              title={selected.title}
              category={selected.metadata.category}
              dateLabel={selected.metadata.dateLabel}
              venue={selected.metadata.venue}
              city={selected.metadata.city}
              seatOrZone={selected.metadata.seatOrZone}
              ticketSerial={selected.metadata.ticketSerial}
              companion={selected.metadata.companion}
              foil={selected.metadata.foil}
              memorable={selected.metadata.memorable}
            />

            <div className="obj-detail-actions">
              <button
                type="button"
                className="btn btn--quiet"
                disabled={busy}
                onClick={() => { void toggleMemorable(selected); }}
              >
                {selected.metadata.memorable ? '★ 已标为难忘现场' : '☆ 标为难忘现场'}
              </button>
              <button
                type="button"
                className="btn btn--quiet"
                disabled={busy}
                onClick={() => photoInputRef.current?.click()}
              >
                + 夹入现场照片
              </button>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => { void handlePhotoUpload(e.target.files?.[0]); }}
              />
              <button
                type="button"
                className="btn btn--quiet"
                disabled={busy}
                onClick={() => { void handleTrash(selected.id, true); }}
              >
                移入回收站
              </button>
            </div>

            {selected.metadata.highlightMoment ? (
              <blockquote className="ev-detail-quote">「{selected.metadata.highlightMoment}」</blockquote>
            ) : null}
            {selected.reflection ? <p className="obj-detail-story">{selected.reflection}</p> : null}

            {selected.media.length > 0 ? (
              <div className="obj-photo-strip">
                {selected.media.map((m) => (
                  <EventPhoto
                    key={m.assetId}
                    assetId={m.assetId}
                    alt={selected.title}
                    onClick={(url) => setLightbox({
                      items: [{ url, title: selected.title, subtitle: [selected.metadata.dateLabel, selected.metadata.venue].filter(Boolean).join(' · ') }],
                      index: 0,
                    })}
                  />
                ))}
              </div>
            ) : null}
          </section>
        </div>
      ) : null}

      {/* Ticket Composer Modal */}
      {composerOpen ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => { if (e.target === e.currentTarget) setComposerOpen(false); }}
        >
          <section className="modal-sheet obj-composer-modal" role="dialog" aria-modal="true" aria-label="签发新现场票根">
            <div className="obj-detail-head">
              <div>
                <span className="obj-empty-kicker">ISSUE COLLECTOR TICKET STUB</span>
                <h2>签发一枚新的现场票根</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setComposerOpen(false)}>取消</button>
            </div>

            <form className="obj-form" onSubmit={(e) => { void handleCreate(e); }}>
              <label>
                活动名称 *
                <input
                  type="text"
                  value={fTitle}
                  onChange={(e) => setFTitle(e.target.value)}
                  placeholder="例如：坂本龙一声音艺术回顾展 / 2026 杭州马拉松"
                  maxLength={160}
                  required
                />
              </label>

              <div className="obj-form-row">
                <label>
                  活动分类
                  <select value={fCat} onChange={(e) => setFCat(e.target.value as EventCategory)}>
                    {EVENT_CATEGORIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                  </select>
                </label>
                <label>
                  发生日期
                  <input type="date" value={fDate} onChange={(e) => setFDate(e.target.value)} />
                </label>
              </div>

              <div className="obj-form-row">
                <label>
                  城市
                  <input type="text" value={fCity} onChange={(e) => setFCity(e.target.value)} placeholder="例如：上海" maxLength={60} />
                </label>
                <label>
                  场馆 / 现场地点
                  <input type="text" value={fVenue} onChange={(e) => setFVenue(e.target.value)} placeholder="例如：梅赛德斯奔驰文化中心" maxLength={100} />
                </label>
              </div>

              <div className="obj-form-row obj-form-row--3">
                <label>
                  座位 / 区域
                  <input type="text" value={fSeat} onChange={(e) => setFSeat(e.target.value)} placeholder="例如：A 区 5 排 8 座" maxLength={60} />
                </label>
                <label>
                  同行者
                  <input type="text" value={fCompanion} onChange={(e) => setFCompanion(e.target.value)} placeholder="例如：独自 / 与老友" maxLength={80} />
                </label>
                <label>
                  活动系列
                  <input type="text" value={fSeries} onChange={(e) => setFSeries(e.target.value)} placeholder="可选" maxLength={80} />
                </label>
              </div>

              <div className="obj-form-row">
                <label>
                  票纸烫金色调
                  <select value={fFoil} onChange={(e) => setFFoil(e.target.value as TicketFoilPalette)}>
                    {FOILS.map((f) => <option key={f.code} value={f.code}>{f.label}</option>)}
                  </select>
                </label>
                <label>
                  票面编号（留空自动签发）
                  <input type="text" value={fSerial} onChange={(e) => setFSerial(e.target.value)} placeholder="自动生成 LM-2026-XXXXX" maxLength={40} />
                </label>
              </div>

              <label>
                最难忘的一个瞬间
                <input
                  type="text"
                  value={fHighlight}
                  onChange={(e) => setFHighlight(e.target.value)}
                  placeholder="一句话定格灯光亮起或谢幕那一刻"
                  maxLength={240}
                />
              </label>

              <label>
                完整现场手记
                <textarea
                  rows={3}
                  value={fReflection}
                  onChange={(e) => setFReflection(e.target.value)}
                  placeholder="写下那天的空气、曲目、展品或散场后的夜风…"
                  maxLength={12000}
                />
              </label>

              <label className="obj-checkbox-label">
                <input type="checkbox" checked={fMemorable} onChange={(e) => setFMemorable(e.target.checked)} />
                <span>标记为「难忘现场」</span>
              </label>

              <div className="obj-form-foot">
                <button type="submit" className="btn btn--primary" disabled={busy || !fTitle.trim()}>
                  {busy ? '正在签发…' : '签发并收入票根册'}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {lightbox ? (
        <MuseumLightbox
          items={lightbox.items}
          initialIndex={lightbox.index}
          onClose={() => setLightbox(null)}
        />
      ) : null}
    </HallShell>
  );
}
