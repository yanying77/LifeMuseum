'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  importLifeMedia,
  listLifeEntries,
  saveLifeEntry,
  setLifeEntryTrashed,
  type LifeEntry,
} from '@lifemuseum/application';
import {
  LIFE_ATMOSPHERE_LABELS,
  LIFE_FACETS,
  LIFE_FACET_LABELS,
  type LifeAtmosphere,
  type LifeFacet,
} from '@lifemuseum/domain';
import { HallShell } from '../../src/museum/hall-shell';
import { useMuseum } from '../../src/museum/museum-provider';
import { getWebStore } from '../../src/museum/store-singleton';
import { createWebHallsV9Ports } from '../../src/museum/halls-v9-ports';
import { LIFE_LIBRARY, type CuratedLifePrompt } from '../../src/museum/life-library';
import { LifePolaroidCard } from '../../src/museum/life-polaroid';
import { MuseumLightbox, type LightboxItem } from '../../src/museum/museum-lightbox';
import { readMediaBlob, webMediaFiles } from '../../src/storage/web-media-files';
import { triggerLightBurst } from '../../src/museum/light-burst';

function LifePhotoThumb({ assetId, alt, onOpen }: { assetId: string; alt: string; onOpen: (url: string) => void }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    let u: string | null = null;
    void (async () => {
      const { store } = await getWebStore();
      const row = await store.first<{ local_relative_path: string; mime_type: string }>(
        'SELECT local_relative_path, mime_type FROM media_asset WHERE id = ?',
        [assetId],
      );
      if (!row) return;
      const blob = await readMediaBlob(row.local_relative_path);
      if (!blob || cancelled) return;
      u = URL.createObjectURL(new Blob([blob], { type: row.mime_type }));
      setUrl(u);
    })();
    return () => { cancelled = true; if (u) URL.revokeObjectURL(u); };
  }, [assetId]);
  if (!url) return <div className="obj-photo-placeholder">读取照片…</div>;
  return (
    <button type="button" className="obj-photo-btn" onClick={() => onOpen(url)}>
      <img src={url} alt={alt} />
    </button>
  );
}

export default function LifeHallPage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const [entries, setEntries] = useState<readonly LifeEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly LifeEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [facetFilter, setFacetFilter] = useState<'all' | LifeFacet>('all');
  const [tab, setTab] = useState<'polaroids' | 'catalog' | 'trash'>('polaroids');
  const [selected, setSelected] = useState<LifeEntry | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ items: readonly LightboxItem[]; index: number } | null>(null);

  // Composer state
  const [fTitle, setFTitle] = useState('');
  const [fFacet, setFFacet] = useState<LifeFacet>('life_moment');
  const [fPlace, setFPlace] = useState('');
  const [fAtmos, setFAtmos] = useState<LifeAtmosphere>('sunlit_afternoon');
  const [fSeason, setFSeason] = useState('');
  const [fCherished, setFCherished] = useState(false);
  const [fBody, setFBody] = useState('');
  const photoInputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createWebHallsV9Ports(await getWebStore());
    const [active, removed] = await Promise.all([
      listLifeEntries(ports, museum.id),
      listLifeEntries(ports, museum.id, { trashed: true }),
    ]);
    setEntries(active);
    setTrashed(removed);
    setSelected((prev) => (prev ? active.find((e) => e.id === prev.id) ?? null : null));
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取生活手帐失败');
      setLoading(false);
    });
  }, [museumStatus, museum, refresh]);

  const visibleEntries = useMemo(
    () => (facetFilter === 'all' ? entries : entries.filter((e) => e.metadata.facet === facetFilter)),
    [entries, facetFilter],
  );

  const collectedIds = useMemo(
    () => new Set(entries.map((e) => e.metadata.catalogId).filter(Boolean)),
    [entries],
  );

  async function collectPrompt(item: CuratedLifePrompt) {
    if (!museum || busy) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createWebHallsV9Ports(await getWebStore());
      const saved = await saveLifeEntry(ports, {
        museumId: museum.id,
        catalogId: item.id,
        title: item.title,
        facet: item.facet,
        spaceOrPlace: item.spaceOrPlace,
        atmosphere: item.atmosphere,
        seasonOrTime: item.seasonOrTime,
        body: item.note,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      await refresh();
      setSelected(saved);
      setMessage(`已将生活切片「${item.title}」夹入手帐`);
      triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.35, ['#ffd884', '#8ae8c6', '#f6a868']);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存生活切片失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (!museum || !fTitle.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createWebHallsV9Ports(await getWebStore());
      const saved = await saveLifeEntry(ports, {
        museumId: museum.id,
        title: fTitle.trim(),
        facet: fFacet,
        spaceOrPlace: fPlace.trim() || null,
        atmosphere: fAtmos,
        seasonOrTime: fSeason.trim() || null,
        cherished: fCherished,
        body: fBody.trim() || null,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      await refresh();
      setComposerOpen(false);
      setTab('polaroids');
      setSelected(saved);
      setFTitle('');
      setFPlace('');
      setFSeason('');
      setFBody('');
      setFCherished(false);
      setMessage(`生活切片「${saved.title}」已显影装框`);
      triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.34, ['#ffd884', '#fff5d8', '#8ae8c6']);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  async function handlePhotoUpload(file: File | undefined) {
    if (!museum || !selected || !file || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV9Ports(await getWebStore());
      await importLifeMedia(ports, {
        museumId: museum.id,
        entryId: selected.id,
        source: file,
        files: webMediaFiles,
        caption: selected.title,
      });
      await refresh();
      setMessage('日常照片已夹入拍立得相纸');
    } finally {
      setBusy(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  }

  async function handleTrash(entryId: string, toTrash: boolean) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV9Ports(await getWebStore());
      await setLifeEntryTrashed(ports, { museumId: museum.id, entryId, trashed: toTrash });
      if (toTrash && selected?.id === entryId) setSelected(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const facts = [
    { label: '生活切片', value: entries.length },
    { label: '栖居空间', value: entries.filter((e) => e.metadata.facet === 'living_space').length },
    { label: '日常习惯', value: entries.filter((e) => e.metadata.facet === 'daily_ritual').length },
    { label: '珍藏瞬间', value: entries.filter((e) => e.metadata.cherished).length },
  ];

  return (
    <HallShell
      hall="life"
      index="20 · EVERYDAY HABITAT & POLAROIDS"
      title="日常栖居馆"
      lead="居住的房间、书桌的一盏灯、每天坚持的小习惯与下班路上的晚霞——没有宏大叙事的普通日常，恰恰构成了人生的绝大部分。"
      facts={facts}
      wide
      onQuickSaved={() => { void refresh(); }}
    >
      {museumStatus === 'onboarding' ? (
        <section className="panel">
          <p className="lead">尚未建馆。请先前往 <Link href="/" className="text-link">展馆大厅</Link> 开启你的人生博物馆。</p>
        </section>
      ) : (
        <div className="obj-layout">
          <div className="obj-toolbar">
            <div className="obj-wing-pills" role="tablist" aria-label="生活切片门类">
              <button
                type="button"
                role="tab"
                aria-selected={facetFilter === 'all'}
                className={`obj-pill${facetFilter === 'all' ? ' is-active' : ''}`}
                onClick={() => setFacetFilter('all')}
              >
                全部日常 ({entries.length})
              </button>
              {LIFE_FACETS.map((f) => (
                <button
                  key={f.code}
                  type="button"
                  role="tab"
                  aria-selected={facetFilter === f.code}
                  className={`obj-pill${facetFilter === f.code ? ' is-active' : ''}`}
                  onClick={() => setFacetFilter(f.code)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="obj-view-tabs">
              <button type="button" className={`obj-tab${tab === 'polaroids' ? ' is-active' : ''}`} onClick={() => setTab('polaroids')}>
                拍立得墙
              </button>
              <button type="button" className={`obj-tab${tab === 'catalog' ? ' is-active' : ''}`} onClick={() => setTab('catalog')}>
                16 个生活切片灵感
              </button>
              <button type="button" className={`obj-tab${tab === 'trash' ? ' is-active' : ''}`} onClick={() => setTab('trash')}>
                回收站 ({trashed.length})
              </button>
              <button type="button" className="btn btn--primary" onClick={() => setComposerOpen(true)}>
                + 定格日常切片
              </button>
            </div>
          </div>

          {message ? <p className="notice" role="status">{message}</p> : null}
          {error ? <p className="error" role="alert">{error}</p> : null}

          {tab === 'polaroids' ? (
            loading ? (
              <p className="muted" role="status">正在显影日常拍立得…</p>
            ) : visibleEntries.length === 0 ? (
              <section className="obj-empty-stage">
                <span className="obj-empty-kicker">20 · WARM EVERYDAY VIGNETTES</span>
                <h2>这面拍立得墙正在等第一缕日常烟火</h2>
                <p>用顶栏「+ 记录」随手写下的此刻生活也会自动收录在这里；你也可以从 16 个生活切片灵感中采撷属于你的栖居瞬间。</p>
                <div className="obj-empty-actions">
                  <button type="button" className="btn btn--primary" onClick={() => setComposerOpen(true)}>
                    + 定格第一张日常拍立得
                  </button>
                  <button type="button" className="btn btn--quiet" onClick={() => setTab('catalog')}>
                    逛逛 16 个生活切片灵感 →
                  </button>
                </div>
              </section>
            ) : (
              <div className="obj-grid">
                {visibleEntries.map((item) => (
                  <article key={item.id} className="obj-card">
                    <button type="button" className="obj-card-trigger" onClick={() => setSelected(item)}>
                      <LifePolaroidCard
                        title={item.title}
                        facet={item.metadata.facet}
                        atmosphere={item.metadata.atmosphere}
                        spaceOrPlace={item.metadata.spaceOrPlace}
                        seasonOrTime={item.metadata.seasonOrTime}
                        cherished={item.metadata.cherished}
                      />
                      {item.body ? <p className="obj-card-story">{item.body}</p> : null}
                    </button>
                  </article>
                ))}
              </div>
            )
          ) : null}

          {tab === 'catalog' ? (
            <section className="obj-catalog-section">
              <header className="obj-section-head">
                <h2>16 个日常栖居与烟火灵感</h2>
                <p>覆盖居住空间、日常习惯、生活方式、常去角落与微小幸福瞬间。</p>
              </header>
              <div className="obj-catalog-grid">
                {LIFE_LIBRARY.map((item) => {
                  const collected = collectedIds.has(item.id);
                  return (
                    <article key={item.id} className="obj-catalog-card">
                      <LifePolaroidCard
                        title={item.title}
                        facet={item.facet}
                        atmosphere={item.atmosphere}
                        spaceOrPlace={item.spaceOrPlace}
                        seasonOrTime={item.seasonOrTime}
                        compact
                      />
                      <p className="obj-catalog-note">{item.note}</p>
                      <div className="obj-catalog-foot">
                        <small>{LIFE_FACET_LABELS[item.facet]}</small>
                        <button
                          type="button"
                          className={collected ? 'btn btn--quiet' : 'btn btn--primary'}
                          disabled={busy || !museum}
                          onClick={() => { void collectPrompt(item); }}
                        >
                          {collected ? '已收录 · 查看' : '+ 夹入手帐'}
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
              <h2>生活手帐回收站</h2>
              {trashed.length === 0 ? (
                <p className="muted">回收站目前为空。</p>
              ) : (
                <ul className="trash-list">
                  {trashed.map((item) => (
                    <li key={item.id}>
                      <span>{LIFE_FACET_LABELS[item.metadata.facet]} · {item.title}</span>
                      <button
                        type="button"
                        className="btn btn--quiet"
                        disabled={busy}
                        onClick={() => { void handleTrash(item.id, false); }}
                      >
                        放回拍立得墙
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}
        </div>
      )}

      {/* Detail Modal */}
      {selected ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => { if (e.target === e.currentTarget) setSelected(null); }}
        >
          <section className="modal-sheet ev-detail-modal" role="dialog" aria-modal="true" aria-label={selected.title}>
            <div className="obj-detail-head">
              <div>
                <span className="obj-empty-kicker">20 · {LIFE_FACET_LABELS[selected.metadata.facet]}</span>
                <h2>{selected.title}</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setSelected(null)}>关闭</button>
            </div>

            <LifePolaroidCard
              title={selected.title}
              facet={selected.metadata.facet}
              atmosphere={selected.metadata.atmosphere}
              spaceOrPlace={selected.metadata.spaceOrPlace}
              seasonOrTime={selected.metadata.seasonOrTime}
              cherished={selected.metadata.cherished}
            />

            <div className="obj-detail-actions" style={{ margin: '0.9rem 0' }}>
              <button type="button" className="btn btn--quiet" disabled={busy} onClick={() => photoInputRef.current?.click()}>
                + 上传现场实拍图
              </button>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => { void handlePhotoUpload(e.target.files?.[0]); }}
              />
              <button type="button" className="btn btn--quiet" disabled={busy} onClick={() => { void handleTrash(selected.id, true); }}>
                移入回收站
              </button>
            </div>

            {selected.body ? <p className="obj-detail-story">{selected.body}</p> : null}

            {selected.media.length > 0 ? (
              <div className="obj-photo-strip">
                {selected.media.map((m) => (
                  <LifePhotoThumb
                    key={m.assetId}
                    assetId={m.assetId}
                    alt={selected.title}
                    onOpen={(url) => setLightbox({ items: [{ url, title: selected.title }], index: 0 })}
                  />
                ))}
              </div>
            ) : null}
          </section>
        </div>
      ) : null}

      {/* Composer Modal */}
      {composerOpen ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => { if (e.target === e.currentTarget) setComposerOpen(false); }}
        >
          <section className="modal-sheet obj-composer-modal" role="dialog" aria-modal="true" aria-label="定格日常切片">
            <div className="obj-detail-head">
              <div>
                <span className="obj-empty-kicker">NEW EVERYDAY POLAROID</span>
                <h2>定格一张有温度的日常拍立得</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setComposerOpen(false)}>取消</button>
            </div>
            <form className="obj-form" onSubmit={(e) => { void handleCreate(e); }}>
              <label>
                标题 *
                <input type="text" value={fTitle} onChange={(e) => setFTitle(e.target.value)} maxLength={160} placeholder="例如：搬家后重新布置的朝南小书桌" required />
              </label>
              <div className="obj-form-row obj-form-row--3">
                <label>
                  生活门类
                  <select value={fFacet} onChange={(e) => setFFacet(e.target.value as LifeFacet)}>
                    {LIFE_FACETS.map((f) => <option key={f.code} value={f.code}>{f.label}</option>)}
                  </select>
                </label>
                <label>
                  空间 / 角落
                  <input type="text" value={fPlace} onChange={(e) => setFPlace(e.target.value)} maxLength={80} placeholder="例如：阳台 / 街角咖啡店" />
                </label>
                <label>
                  光影氛围
                  <select value={fAtmos} onChange={(e) => setFAtmos(e.target.value as LifeAtmosphere)}>
                    {(Object.keys(LIFE_ATMOSPHERE_LABELS) as LifeAtmosphere[]).map((a) => (
                      <option key={a} value={a}>{LIFE_ATMOSPHERE_LABELS[a]}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                时节 / 时刻（可选）
                <input type="text" value={fSeason} onChange={(e) => setFSeason(e.target.value)} maxLength={40} placeholder="例如：深秋周六午后" />
              </label>
              <label>
                日常随笔
                <textarea rows={3} value={fBody} onChange={(e) => setFBody(e.target.value)} maxLength={12000} placeholder="写下此刻的光线、气味与心情…" />
              </label>
              <label className="obj-checkbox-label">
                <input type="checkbox" checked={fCherished} onChange={(e) => setFCherished(e.target.checked)} />
                <span>标记为「珍藏日常」</span>
              </label>
              <div className="obj-form-foot">
                <button type="submit" className="btn btn--primary" disabled={busy || !fTitle.trim()}>
                  {busy ? '正在显影…' : '装入拍立得墙'}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {lightbox ? (
        <MuseumLightbox items={lightbox.items} initialIndex={lightbox.index} onClose={() => setLightbox(null)} />
      ) : null}
    </HallShell>
  );
}
