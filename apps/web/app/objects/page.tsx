'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  addObjectProvenanceStep,
  importObjectMedia,
  listObjectEntries,
  removeObjectProvenanceStep,
  saveObjectEntry,
  setObjectEntryTrashed,
  type ObjectEntry,
} from '@lifemuseum/application';
import {
  ACQUISITION_LABELS,
  COLLECTION_CATEGORIES,
  FASHION_CATEGORIES,
  OBJECT_HALL_TITLES,
  OBJECT_STATUS_LABELS,
  TECH_CATEGORIES,
  type AcquisitionSource,
  type ObjectHallCode,
  type ObjectPossessionStatus,
  type SpecimenPalette,
} from '@lifemuseum/domain';
import { HallShell } from '../../src/museum/hall-shell';
import { useMuseum } from '../../src/museum/museum-provider';
import { getWebStore } from '../../src/museum/store-singleton';
import { createWebHallsV8Ports } from '../../src/museum/halls-v8-ports';
import { OBJECTS_LIBRARY, type CuratedObjectTemplate } from '../../src/museum/objects-library';
import { ObjectSpecimenCard } from '../../src/museum/object-specimen';
import { MuseumLightbox, type LightboxItem } from '../../src/museum/museum-lightbox';
import { readMediaBlob, webMediaFiles } from '../../src/storage/web-media-files';
import { triggerLightBurst } from '../../src/museum/light-burst';

const PALETTES: readonly { code: SpecimenPalette; label: string }[] = [
  { code: 'obsidian', label: '曜石黑' },
  { code: 'amber', label: '琥珀金' },
  { code: 'emerald', label: '松石绿' },
  { code: 'cobalt', label: '靛蓝釉' },
  { code: 'crimson', label: '绛砂红' },
  { code: 'porcelain', label: '素瓷白' },
  { code: 'titanium', label: '钛金属' },
  { code: 'sandstone', label: '暖砂岩' },
];

function categoriesForHall(hall: ObjectHallCode): readonly string[] {
  if (hall === 'fashion') return FASHION_CATEGORIES;
  if (hall === 'collection') return COLLECTION_CATEGORIES;
  return TECH_CATEGORIES;
}

function ObjectPhoto({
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

  if (!url) return <div className="obj-photo-placeholder">读取器物照片…</div>;
  return (
    <button type="button" className="obj-photo-btn" onClick={() => onClick?.(url)}>
      <img src={url} alt={alt} />
    </button>
  );
}

export default function ObjectsHallPage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const [entries, setEntries] = useState<readonly ObjectEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly ObjectEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [wing, setWing] = useState<'all' | ObjectHallCode>('all');
  const [tab, setTab] = useState<'gallery' | 'provenance' | 'catalog' | 'trash'>('gallery');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<ObjectEntry | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ items: readonly LightboxItem[]; index: number } | null>(null);

  // Composer form
  const [fHall, setFHall] = useState<ObjectHallCode>('collection');
  const [fTitle, setFTitle] = useState('');
  const [fCategory, setFCategory] = useState<string>(COLLECTION_CATEGORIES[0]);
  const [fBrand, setFBrand] = useState('');
  const [fSpec, setFSpec] = useState('');
  const [fStyle, setFStyle] = useState('');
  const [fSet, setFSet] = useState('');
  const [fYear, setFYear] = useState(String(new Date().getFullYear()));
  const [fSource, setFSource] = useState<AcquisitionSource>('purchased');
  const [fStatus, setFStatus] = useState<ObjectPossessionStatus>('keeping');
  const [fPalette, setFPalette] = useState<SpecimenPalette>('amber');
  const [fSig, setFSig] = useState(false);
  const [fStory, setFStory] = useState('');

  // Provenance step form
  const [stepDate, setStepDate] = useState(new Date().toISOString().slice(0, 10));
  const [stepLabel, setStepLabel] = useState('');
  const [stepNote, setStepNote] = useState('');
  const photoInputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createWebHallsV8Ports(await getWebStore());
    const [active, removed] = await Promise.all([
      listObjectEntries(ports, museum.id),
      listObjectEntries(ports, museum.id, { trashed: true }),
    ]);
    setEntries(active);
    setTrashed(removed);
    setSelected((prev) => (prev ? active.find((e) => e.id === prev.id) ?? null : null));
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取器物档案失败');
      setLoading(false);
    });
  }, [museumStatus, museum, refresh]);

  const countsByHall = useMemo(() => {
    const c = { fashion: 0, collection: 0, technology: 0 };
    for (const item of entries) c[item.hallCode] += 1;
    return c;
  }, [entries]);

  const signatureCount = useMemo(
    () => entries.filter((e) => e.metadata.signaturePiece).length,
    [entries],
  );

  const visibleEntries = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('zh-CN');
    return entries.filter((e) => {
      if (wing !== 'all' && e.hallCode !== wing) return false;
      if (!needle) return true;
      return [
        e.title,
        e.metadata.category,
        e.metadata.brandOrMaker ?? '',
        e.metadata.modelOrSpec ?? '',
        e.metadata.styleOrEra ?? '',
        e.metadata.collectionSet ?? '',
        e.story ?? '',
      ].join(' ').toLocaleLowerCase('zh-CN').includes(needle);
    });
  }, [entries, wing, query]);

  const visibleCatalog = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('zh-CN');
    return OBJECTS_LIBRARY.filter((item) => {
      if (wing !== 'all' && item.hallCode !== wing) return false;
      if (!needle) return true;
      return [item.title, item.category, item.brandOrMaker, item.styleOrEra, item.note]
        .join(' ')
        .toLocaleLowerCase('zh-CN')
        .includes(needle);
    });
  }, [wing, query]);

  const collectedCatalogIds = useMemo(
    () => new Set(entries.map((e) => e.metadata.catalogId).filter(Boolean)),
    [entries],
  );

  const provenanceFeed = useMemo(() => {
    const rows: { entry: ObjectEntry; dateLabel: string; eventLabel: string; note: string | null; key: string }[] = [];
    for (const entry of visibleEntries) {
      for (const step of entry.metadata.provenance) {
        rows.push({
          entry,
          dateLabel: step.dateLabel || (entry.metadata.acquiredYear ? `${entry.metadata.acquiredYear}` : '时间待补'),
          eventLabel: step.eventLabel,
          note: step.note,
          key: `${entry.id}:${step.id}`,
        });
      }
      if (entry.metadata.acquiredYear) {
        rows.push({
          entry,
          dateLabel: String(entry.metadata.acquiredYear),
          eventLabel: `${ACQUISITION_LABELS[entry.metadata.acquisitionSource]} · 收入馆藏`,
          note: entry.story,
          key: `${entry.id}:origin`,
        });
      }
    }
    return rows.sort((a, b) => b.dateLabel.localeCompare(a.dateLabel));
  }, [visibleEntries]);

  async function collectTemplate(item: CuratedObjectTemplate) {
    if (!museum || busy) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = createWebHallsV8Ports(await getWebStore());
      const saved = await saveObjectEntry(ports, {
        museumId: museum.id,
        hallCode: item.hallCode,
        catalogId: item.id,
        title: item.title,
        category: item.category,
        brandOrMaker: item.brandOrMaker,
        modelOrSpec: item.modelOrSpec,
        styleOrEra: item.styleOrEra,
        acquisitionSource: item.acquisitionSource,
        status: item.status,
        palette: item.palette,
        acquiredYear: new Date().getFullYear(),
        story: item.note,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      await refresh();
      setSelected(saved);
      setMessage(`已将「${item.title}」收入 ${OBJECT_HALL_TITLES[item.hallCode]}展翼`);
      triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.35, ['#f3cc82', '#6ce2b8', '#82baff']);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '收录器物失败');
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
      const yearNum = Number.parseInt(fYear.trim(), 10);
      const saved = await saveObjectEntry(ports, {
        museumId: museum.id,
        hallCode: fHall,
        title: fTitle.trim(),
        category: fCategory,
        brandOrMaker: fBrand.trim() || null,
        modelOrSpec: fSpec.trim() || null,
        styleOrEra: fStyle.trim() || null,
        collectionSet: fSet.trim() || null,
        acquiredYear: Number.isInteger(yearNum) ? yearNum : null,
        acquisitionSource: fSource,
        status: fStatus,
        signaturePiece: fSig,
        palette: fPalette,
        story: fStory.trim() || null,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      await refresh();
      setComposerOpen(false);
      setTab('gallery');
      setSelected(saved);
      setFTitle('');
      setFBrand('');
      setFSpec('');
      setFStyle('');
      setFSet('');
      setFStory('');
      setFSig(false);
      setMessage(`「${saved.title}」已装柜建档`);
      triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.32, ['#f3cc82', '#fff1d0', '#82baff']);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存器物失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleStatusChange(entry: ObjectEntry, status: ObjectPossessionStatus) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV8Ports(await getWebStore());
      await saveObjectEntry(ports, {
        museumId: museum.id,
        hallCode: entry.hallCode,
        entryId: entry.id,
        title: entry.title,
        status,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleSignature(entry: ObjectEntry) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV8Ports(await getWebStore());
      await saveObjectEntry(ports, {
        museumId: museum.id,
        hallCode: entry.hallCode,
        entryId: entry.id,
        title: entry.title,
        signaturePiece: !entry.metadata.signaturePiece,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleAddStep(event: FormEvent) {
    event.preventDefault();
    if (!museum || !selected || !stepLabel.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createWebHallsV8Ports(await getWebStore());
      await addObjectProvenanceStep(ports, {
        museumId: museum.id,
        entryId: selected.id,
        dateLabel: stepDate,
        eventLabel: stepLabel.trim(),
        note: stepNote.trim() || null,
      });
      setStepLabel('');
      setStepNote('');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '新增流转记录失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveStep(entryId: string, stepId: string) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV8Ports(await getWebStore());
      await removeObjectProvenanceStep(ports, { museumId: museum.id, entryId, stepId });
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
      await importObjectMedia(ports, {
        museumId: museum.id,
        entryId: selected.id,
        source: file,
        files: webMediaFiles,
        caption: selected.title,
      });
      await refresh();
      setMessage('实物照片已绑定至该器物档案');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '导入照片失败');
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
      await setObjectEntryTrashed(ports, { museumId: museum.id, entryId, trashed: toTrash });
      if (toTrash && selected?.id === entryId) setSelected(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const facts = [
    { label: '穿搭藏品', value: countsByHall.fashion },
    { label: '珍藏标本', value: countsByHall.collection },
    { label: '科技器物', value: countsByHall.technology },
    { label: '馆藏代表', value: signatureCount },
  ];

  return (
    <HallShell
      hall="objects"
      index="12 · 13 · 14 · OBJECTS & ATELIER"
      title="器物美学馆"
      lead="穿搭造型、有故事的珍藏与陪伴你创作的科技器物——记录的是物与人的长久关系，而不是标价签。"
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
          {/* Wing Ribbon + Toolbar */}
          <div className="obj-toolbar">
            <div className="obj-wing-pills" role="tablist" aria-label="器物展翼筛选">
              {([
                { code: 'all', label: `全部三翼 (${entries.length})` },
                { code: 'fashion', label: `12 穿搭 (${countsByHall.fashion})` },
                { code: 'collection', label: `13 收藏 (${countsByHall.collection})` },
                { code: 'technology', label: `14 科技 (${countsByHall.technology})` },
              ] as const).map((item) => (
                <button
                  key={item.code}
                  type="button"
                  role="tab"
                  aria-selected={wing === item.code}
                  className={`obj-pill${wing === item.code ? ' is-active' : ''}`}
                  onClick={() => setWing(item.code)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="obj-view-tabs">
              {([
                { id: 'gallery', label: '器物陈列柜' },
                { id: 'provenance', label: '来源与流转志' },
                { id: 'catalog', label: `45 件灵感目录` },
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
                onClick={() => {
                  const defaultHall: ObjectHallCode = wing === 'all' ? 'collection' : wing;
                  setFHall(defaultHall);
                  setFCategory(categoriesForHall(defaultHall)[0]!);
                  setComposerOpen(true);
                }}
              >
                + 收入新器物
              </button>
            </div>
          </div>

          <div className="obj-search-row">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="检索器物名称、品牌、系列、风格或记忆关键词…"
              aria-label="检索器物"
              className="obj-search-input"
            />
          </div>

          {message ? <p className="notice" role="status">{message}</p> : null}
          {error ? <p className="error" role="alert">{error}</p> : null}

          {tab === 'gallery' ? (
            loading ? (
              <p className="muted" role="status">正在点亮陈列柜射灯…</p>
            ) : visibleEntries.length === 0 ? (
              <section className="obj-empty-stage">
                <span className="obj-empty-kicker">CURATED CABINET OF CURIOSITIES</span>
                <h2>这排展柜正在等待它的第一件藏品</h2>
                <p>
                  可以亲自录入一件陪你很久的外套、一张老唱片或一台主力设备，也可以先逛逛内置的 45 件器物灵感目录一键收录。
                </p>
                <div className="obj-empty-actions">
                  <button type="button" className="btn btn--primary" onClick={() => setComposerOpen(true)}>
                    + 手动录入一件器物
                  </button>
                  <button type="button" className="btn btn--quiet" onClick={() => setTab('catalog')}>
                    浏览 45 件灵感目录 →
                  </button>
                </div>
              </section>
            ) : (
              <div className="obj-grid">
                {visibleEntries.map((entry) => (
                  <article
                    key={entry.id}
                    className={`obj-card${selected?.id === entry.id ? ' is-selected' : ''}`}
                  >
                    <button
                      type="button"
                      className="obj-card-trigger"
                      onClick={() => setSelected(entry)}
                    >
                      <ObjectSpecimenCard
                        hallCode={entry.hallCode}
                        title={entry.title}
                        category={entry.metadata.category}
                        brandOrMaker={entry.metadata.brandOrMaker}
                        year={entry.metadata.acquiredYear}
                        palette={entry.metadata.palette}
                        signaturePiece={entry.metadata.signaturePiece}
                      />
                      <div className="obj-card-meta">
                        <span className="obj-badge">{OBJECT_STATUS_LABELS[entry.metadata.status]}</span>
                        <span className="obj-badge obj-badge--subtle">
                          {ACQUISITION_LABELS[entry.metadata.acquisitionSource]}
                        </span>
                        {entry.media.length > 0 ? (
                          <span className="obj-badge obj-badge--subtle">📷 {entry.media.length}</span>
                        ) : null}
                      </div>
                      {entry.story ? <p className="obj-card-story">{entry.story}</p> : null}
                    </button>
                  </article>
                ))}
              </div>
            )
          ) : null}

          {tab === 'provenance' ? (
            <section className="obj-provenance-board">
              <header className="obj-section-head">
                <h2>来源、陪伴年限与流转编年</h2>
                <p>记录器物从入手、赠予、传承到保养升级的每一次重要节点。</p>
              </header>
              {provenanceFeed.length === 0 ? (
                <p className="muted">还没有流转节点。点击任意藏品详情即可为其添加获得、保养、升级或转赠节点。</p>
              ) : (
                <ol className="obj-timeline-list">
                  {provenanceFeed.map((row) => (
                    <li key={row.key} className="obj-timeline-item">
                      <span className="obj-timeline-date">{row.dateLabel}</span>
                      <div className="obj-timeline-body">
                        <div className="obj-timeline-top">
                          <span className="obj-badge">{OBJECT_HALL_TITLES[row.entry.hallCode]}</span>
                          <button type="button" className="text-link" onClick={() => setSelected(row.entry)}>
                            {row.entry.title}
                          </button>
                        </div>
                        <strong>{row.eventLabel}</strong>
                        {row.note ? <p>{row.note}</p> : null}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          ) : null}

          {tab === 'catalog' ? (
            <section className="obj-catalog-section">
              <header className="obj-section-head">
                <h2>器物灵感目录（{visibleCatalog.length} 件）</h2>
                <p>覆盖 12 穿搭、13 收藏与 14 科技三大展翼，点击「收入馆藏」后可自由修改品牌、年代、实拍图与个人故事。</p>
              </header>
              <div className="obj-catalog-grid">
                {visibleCatalog.map((item) => {
                  const collected = collectedCatalogIds.has(item.id);
                  return (
                    <article key={item.id} className="obj-catalog-card">
                      <ObjectSpecimenCard
                        hallCode={item.hallCode}
                        title={item.title}
                        category={item.category}
                        brandOrMaker={item.brandOrMaker}
                        palette={item.palette}
                        compact
                      />
                      <p className="obj-catalog-note">{item.note}</p>
                      <div className="obj-catalog-foot">
                        <small>{item.styleOrEra}</small>
                        <button
                          type="button"
                          className={collected ? 'btn btn--quiet' : 'btn btn--primary'}
                          disabled={busy || !museum}
                          onClick={() => { void collectTemplate(item); }}
                        >
                          {collected ? '已收录 · 查看' : '+ 收入馆藏'}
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
              <h2>器物回收站</h2>
              {trashed.length === 0 ? (
                <p className="muted">回收站目前为空。</p>
              ) : (
                <ul className="trash-list">
                  {trashed.map((item) => (
                    <li key={item.id}>
                      <span>{OBJECT_HALL_TITLES[item.hallCode]} · {item.title}</span>
                      <button
                        type="button"
                        className="btn btn--quiet"
                        disabled={busy}
                        onClick={() => { void handleTrash(item.id, false); }}
                      >
                        放回陈列柜
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}
        </div>
      )}

      {/* Specimen Detail Modal */}
      {selected ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => { if (e.target === e.currentTarget) setSelected(null); }}
        >
          <section className="modal-sheet obj-detail-modal" role="dialog" aria-modal="true" aria-label={selected.title}>
            <div className="obj-detail-head">
              <div>
                <span className="obj-empty-kicker">
                  {selected.hallCode === 'fashion' ? '12 · FASHION' : selected.hallCode === 'collection' ? '13 · COLLECTION' : '14 · TECHNOLOGY'}
                </span>
                <h2>{selected.title}</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setSelected(null)}>关闭</button>
            </div>

            <div className="obj-detail-grid">
              <div>
                <ObjectSpecimenCard
                  hallCode={selected.hallCode}
                  title={selected.title}
                  category={selected.metadata.category}
                  brandOrMaker={selected.metadata.brandOrMaker}
                  year={selected.metadata.acquiredYear}
                  palette={selected.metadata.palette}
                  signaturePiece={selected.metadata.signaturePiece}
                />

                <div className="obj-status-row">
                  {(Object.keys(OBJECT_STATUS_LABELS) as ObjectPossessionStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`obj-pill${selected.metadata.status === st ? ' is-active' : ''}`}
                      disabled={busy}
                      onClick={() => { void handleStatusChange(selected, st); }}
                    >
                      {OBJECT_STATUS_LABELS[st]}
                    </button>
                  ))}
                </div>

                <div className="obj-detail-actions">
                  <button
                    type="button"
                    className="btn btn--quiet"
                    disabled={busy}
                    onClick={() => { void handleToggleSignature(selected); }}
                  >
                    {selected.metadata.signaturePiece ? '★ 已标记为代表作' : '☆ 设为馆藏代表'}
                  </button>
                  <button
                    type="button"
                    className="btn btn--quiet"
                    disabled={busy}
                    onClick={() => photoInputRef.current?.click()}
                  >
                    + 上传实物照片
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
              </div>

              <div className="obj-detail-info">
                <dl className="obj-spec-list">
                  <div><dt>门类</dt><dd>{selected.metadata.category}</dd></div>
                  <div><dt>来源</dt><dd>{ACQUISITION_LABELS[selected.metadata.acquisitionSource]}</dd></div>
                  {selected.metadata.brandOrMaker ? <div><dt>品牌 / 制作者</dt><dd>{selected.metadata.brandOrMaker}</dd></div> : null}
                  {selected.metadata.modelOrSpec ? <div><dt>规格 / 材质</dt><dd>{selected.metadata.modelOrSpec}</dd></div> : null}
                  {selected.metadata.styleOrEra ? <div><dt>风格 / 时期</dt><dd>{selected.metadata.styleOrEra}</dd></div> : null}
                  {selected.metadata.collectionSet ? <div><dt>所属收藏集</dt><dd>{selected.metadata.collectionSet}</dd></div> : null}
                </dl>

                {selected.story ? <p className="obj-detail-story">{selected.story}</p> : null}

                {selected.media.length > 0 ? (
                  <div className="obj-photo-strip">
                    {selected.media.map((m) => (
                      <ObjectPhoto
                        key={m.assetId}
                        assetId={m.assetId}
                        alt={selected.title}
                        onClick={(url) => setLightbox({
                          items: [{ url, title: selected.title, subtitle: selected.metadata.brandOrMaker ?? selected.metadata.category }],
                          index: 0,
                        })}
                      />
                    ))}
                  </div>
                ) : null}

                <div className="obj-provenance-box">
                  <h3>器物流转与陪伴节点</h3>
                  {selected.metadata.provenance.length === 0 ? (
                    <p className="muted">尚无流转记录，可记下保养、改装、赠予或难忘时刻。</p>
                  ) : (
                    <ul className="obj-step-list">
                      {selected.metadata.provenance.map((step) => (
                        <li key={step.id}>
                          <div>
                            <small>{step.dateLabel}</small>
                            <strong>{step.eventLabel}</strong>
                            {step.note ? <p>{step.note}</p> : null}
                          </div>
                          <button
                            type="button"
                            className="btn btn--quiet"
                            disabled={busy}
                            onClick={() => { void handleRemoveStep(selected.id, step.id); }}
                          >
                            删除
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <form className="obj-step-form" onSubmit={(e) => { void handleAddStep(e); }}>
                    <input type="date" value={stepDate} onChange={(e) => setStepDate(e.target.value)} aria-label="节点日期" />
                    <input
                      type="text"
                      value={stepLabel}
                      onChange={(e) => setStepLabel(e.target.value)}
                      placeholder="例如：首次保养 / 更换轴体 / 带去北海道"
                      maxLength={80}
                      required
                    />
                    <input
                      type="text"
                      value={stepNote}
                      onChange={(e) => setStepNote(e.target.value)}
                      placeholder="补充细节（可选）"
                      maxLength={240}
                    />
                    <button type="submit" className="btn btn--primary" disabled={busy || !stepLabel.trim()}>
                      + 添加节点
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </section>
        </div>
      ) : null}

      {/* Custom Object Composer Modal */}
      {composerOpen ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => { if (e.target === e.currentTarget) setComposerOpen(false); }}
        >
          <section className="modal-sheet obj-composer-modal" role="dialog" aria-modal="true" aria-label="收入新器物">
            <div className="obj-detail-head">
              <div>
                <span className="obj-empty-kicker">NEW OBJECT SPECIMEN</span>
                <h2>收入一件有故事的器物</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setComposerOpen(false)}>取消</button>
            </div>
            <form className="obj-form" onSubmit={(e) => { void handleCreate(e); }}>
              <div className="obj-form-row">
                <label>
                  所属展翼
                  <select
                    value={fHall}
                    onChange={(e) => {
                      const next = e.target.value as ObjectHallCode;
                      setFHall(next);
                      setFCategory(categoriesForHall(next)[0]!);
                    }}
                  >
                    <option value="fashion">12 穿搭</option>
                    <option value="collection">13 收藏</option>
                    <option value="technology">14 科技</option>
                  </select>
                </label>
                <label>
                  二级门类
                  <select value={fCategory} onChange={(e) => setFCategory(e.target.value)}>
                    {categoriesForHall(fHall).map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
              </div>

              <label>
                器物名称 *
                <input
                  type="text"
                  value={fTitle}
                  onChange={(e) => setFTitle(e.target.value)}
                  placeholder="例如：陪我五年的黑胶唱机 / 第一台机械键盘 / 京都淘来的陶杯"
                  maxLength={160}
                  required
                />
              </label>

              <div className="obj-form-row">
                <label>
                  品牌 / 制作者
                  <input type="text" value={fBrand} onChange={(e) => setFBrand(e.target.value)} placeholder="可选" maxLength={80} />
                </label>
                <label>
                  规格 / 材质
                  <input type="text" value={fSpec} onChange={(e) => setFSpec(e.target.value)} placeholder="例如：全粒面植鞣皮 / 35mm f2" maxLength={100} />
                </label>
              </div>

              <div className="obj-form-row">
                <label>
                  风格 / 时期
                  <input type="text" value={fStyle} onChange={(e) => setFStyle(e.target.value)} placeholder="例如：极简通勤 / 大学时代" maxLength={60} />
                </label>
                <label>
                  所属收藏集
                  <input type="text" value={fSet} onChange={(e) => setFSet(e.target.value)} placeholder="例如：书房案头器物" maxLength={80} />
                </label>
              </div>

              <div className="obj-form-row obj-form-row--3">
                <label>
                  获得年份
                  <input type="number" value={fYear} onChange={(e) => setFYear(e.target.value)} min={1900} max={2150} />
                </label>
                <label>
                  获得方式
                  <select value={fSource} onChange={(e) => setFSource(e.target.value as AcquisitionSource)}>
                    {(Object.keys(ACQUISITION_LABELS) as AcquisitionSource[]).map((k) => (
                      <option key={k} value={k}>{ACQUISITION_LABELS[k]}</option>
                    ))}
                  </select>
                </label>
                <label>
                  当前状态
                  <select value={fStatus} onChange={(e) => setFStatus(e.target.value as ObjectPossessionStatus)}>
                    {(Object.keys(OBJECT_STATUS_LABELS) as ObjectPossessionStatus[]).map((k) => (
                      <option key={k} value={k}>{OBJECT_STATUS_LABELS[k]}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="obj-form-row">
                <label>
                  标本卡材质色调
                  <select value={fPalette} onChange={(e) => setFPalette(e.target.value as SpecimenPalette)}>
                    {PALETTES.map((p) => <option key={p.code} value={p.code}>{p.label}</option>)}
                  </select>
                </label>
                <label className="obj-checkbox-label">
                  <input type="checkbox" checked={fSig} onChange={(e) => setFSig(e.target.checked)} />
                  <span>设为本馆代表藏品</span>
                </label>
              </div>

              <label>
                它与你的故事
                <textarea
                  rows={3}
                  value={fStory}
                  onChange={(e) => setFStory(e.target.value)}
                  placeholder="为什么舍不得丢？它陪你度过了怎样的一段时光？"
                  maxLength={12000}
                />
              </label>

              <div className="obj-form-foot">
                <button type="submit" className="btn btn--primary" disabled={busy || !fTitle.trim()}>
                  {busy ? '正在建档…' : '保存并收入展柜'}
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
