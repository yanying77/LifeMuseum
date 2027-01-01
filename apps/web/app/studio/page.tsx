'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react';
import {
  createStudioWork,
  importStudioWorkMedia,
  listStudioWorks,
  setStudioWorkTrashed,
  updateStudioWork,
  type StudioWorkEntry,
} from '@lifemuseum/application';
import {
  ART_MEDIUMS,
  ART_STYLES,
  PHOTOGRAPHY_STYLES,
  PHOTOGRAPHY_THEMES,
  STUDIO_FRAME_STYLES,
  type StudioFrameStyle,
  type StudioHallCode,
} from '@lifemuseum/domain';
import { HallShell } from '../../src/museum/hall-shell';
import { useMuseum } from '../../src/museum/museum-provider';
import { getWebStore } from '../../src/museum/store-singleton';
import { createWebStudioPorts } from '../../src/museum/studio-ports';
import { readMediaBlob, webMediaFiles } from '../../src/storage/web-media-files';
import { MuseumLightbox, type LightboxItem } from '../../src/museum/museum-lightbox';
import { triggerLightBurst } from '../../src/museum/light-burst';

type StudioViewMode = 'gallery' | 'contact' | 'series';

interface MuseumPoolAsset {
  readonly id: string;
  readonly mimeType: string;
  readonly localRelativePath: string;
  readonly url: string;
}

function formatStudioDate(timestamp: number): string {
  if (!timestamp) return '时间未定';
  try {
    return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toISOString().slice(0, 10);
  }
}

function localDateInputValue(timestamp?: number): string {
  const date = timestamp ? new Date(timestamp) : new Date();
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function StudioArtworkImage({
  assetId,
  cachedUrl,
  alt,
  className,
}: {
  assetId: string;
  cachedUrl?: string | null;
  alt: string;
  className?: string;
}) {
  const [url, setUrl] = useState<string | null>(cachedUrl ?? null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (cachedUrl) {
      setUrl(cachedUrl);
      setFailed(false);
      return;
    }
    let cancelled = false;
    let objectUrl: string | null = null;
    void (async () => {
      const { store } = await getWebStore();
      const row = await store.first<{ local_relative_path: string; mime_type: string }>(
        'SELECT local_relative_path, mime_type FROM media_asset WHERE id = ?',
        [assetId],
      );
      if (!row) throw new Error('missing');
      const blob = await readMediaBlob(row.local_relative_path);
      if (!blob) throw new Error('missing blob');
      if (cancelled) return;
      objectUrl = URL.createObjectURL(new Blob([blob], { type: row.mime_type }));
      setUrl(objectUrl);
    })().catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [assetId, cachedUrl]);

  const resolvedUrl = cachedUrl ?? url;
  if (failed && !resolvedUrl) {
    return <div className="st-art-placeholder"><span>原片暂不可用</span></div>;
  }
  if (!resolvedUrl) {
    return <div className="st-art-placeholder st-art-placeholder--loading" aria-hidden="true" />;
  }
  return <img src={resolvedUrl} alt={alt} className={className} loading="lazy" />;
}

export default function StudioPage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const [works, setWorks] = useState<readonly StudioWorkEntry[]>([]);
  const [trashedWorks, setTrashedWorks] = useState<readonly StudioWorkEntry[]>([]);
  const [poolAssets, setPoolAssets] = useState<readonly MuseumPoolAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Browsing & View State
  const [hallFilter, setHallFilter] = useState<'all' | StudioHallCode>('all');
  const [viewMode, setViewMode] = useState<StudioViewMode>('gallery');
  const [seriesFilter, setSeriesFilter] = useState<string | null>(null);
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [trashOpen, setTrashOpen] = useState(false);

  // Composer Modal State
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingWork, setEditingWork] = useState<StudioWorkEntry | null>(null);
  const [sourceTab, setSourceTab] = useState<'upload' | 'pool'>('upload');
  const [formHall, setFormHall] = useState<StudioHallCode>('photography');
  const [formTitle, setFormTitle] = useState('');
  const [formStory, setFormStory] = useState('');
  const [formTheme, setFormTheme] = useState(PHOTOGRAPHY_THEMES[0]!);
  const [formStyle, setFormStyle] = useState(PHOTOGRAPHY_STYLES[0]!);
  const [formSeries, setFormSeries] = useState('');
  const [formGear, setFormGear] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formFrame, setFormFrame] = useState<StudioFrameStyle>('ivory_mat');
  const [formDate, setFormDate] = useState(() => localDateInputValue());
  const [formFeatured, setFormFeatured] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [selectedPoolId, setSelectedPoolId] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Lightbox State
  const [lightbox, setLightbox] = useState<{ items: readonly LightboxItem[]; index: number; framed: boolean; revokeUrls: readonly string[] } | null>(null);

  const poolUrlsRef = useRef<string[]>([]);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const handle = await getWebStore();
    const ports = createWebStudioPorts(handle);
    const [active, removed, rawAssets] = await Promise.all([
      listStudioWorks(ports, museum.id),
      listStudioWorks(ports, museum.id, { trashed: true }),
      handle.store.all<{ id: string; mime_type: string; local_relative_path: string }>(
        `SELECT id, mime_type, local_relative_path FROM media_asset
         WHERE museum_id = ? AND asset_kind = 'image' AND lifecycle_state = 'active' AND deleted_at IS NULL
         ORDER BY created_at DESC LIMIT 200`,
        [museum.id],
      ),
    ]);

    const nextPool: MuseumPoolAsset[] = [];
    const nextUrls: string[] = [];
    for (const row of rawAssets) {
      try {
        const blob = await readMediaBlob(row.local_relative_path);
        if (!blob) continue;
        const url = URL.createObjectURL(new Blob([blob], { type: row.mime_type }));
        nextUrls.push(url);
        nextPool.push({
          id: row.id,
          mimeType: row.mime_type,
          localRelativePath: row.local_relative_path,
          url,
        });
      } catch {
        // skip unreadable blob
      }
    }
    for (const old of poolUrlsRef.current) URL.revokeObjectURL(old);
    poolUrlsRef.current = nextUrls;

    setWorks(active);
    setTrashedWorks(removed);
    setPoolAssets(nextPool);
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    return () => {
      for (const old of poolUrlsRef.current) URL.revokeObjectURL(old);
    };
  }, []);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取光影画廊失败');
      setLoading(false);
    });
  }, [museumStatus, museum, refresh]);

  // URL deep link support: /studio?hall=art or /studio?new=1
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const hall = params.get('hall');
    if (hall === 'photography' || hall === 'art') setHallFilter(hall);
    if (params.get('new') === '1') {
      openCreateComposer(hall === 'art' ? 'art' : 'photography');
    }
  }, []);

  useEffect(() => {
    if (!selectedFile) {
      setFilePreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setFilePreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const assetUrlById = useMemo(
    () => new Map(poolAssets.map((asset) => [asset.id, asset.url])),
    [poolAssets],
  );

  const seriesSummaries = useMemo(() => {
    const groups = new Map<string, StudioWorkEntry[]>();
    for (const work of works) {
      if (hallFilter !== 'all' && work.hallCode !== hallFilter) continue;
      const key = work.metadata.series || '独立单幅策展';
      const list = groups.get(key) ?? [];
      list.push(work);
      groups.set(key, list);
    }
    return [...groups.entries()].map(([name, items]) => ({ name, items }));
  }, [works, hallFilter]);

  const existingSeriesNames = useMemo(() => {
    const names = new Set<string>();
    for (const w of works) if (w.metadata.series) names.add(w.metadata.series);
    return [...names];
  }, [works]);

  const filteredWorks = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('zh-CN');
    return works.filter((work) => {
      if (hallFilter !== 'all' && work.hallCode !== hallFilter) return false;
      if (featuredOnly && !work.metadata.featured) return false;
      if (seriesFilter) {
        const key = work.metadata.series || '独立单幅策展';
        if (key !== seriesFilter) return false;
      }
      if (!needle) return true;
      const hay = [
        work.title,
        work.story ?? '',
        work.metadata.theme,
        work.metadata.style,
        work.metadata.series ?? '',
        work.metadata.gearOrMedium ?? '',
        work.metadata.locationLabel ?? '',
      ].join(' ').toLocaleLowerCase('zh-CN');
      return hay.includes(needle);
    });
  }, [works, hallFilter, featuredOnly, seriesFilter, query]);

  const photoCount = useMemo(() => works.filter((w) => w.hallCode === 'photography').length, [works]);
  const artCount = useMemo(() => works.filter((w) => w.hallCode === 'art').length, [works]);
  const featuredCount = useMemo(() => works.filter((w) => w.metadata.featured).length, [works]);
  const namedSeriesCount = useMemo(
    () => new Set(works.map((w) => w.metadata.series).filter(Boolean)).size,
    [works],
  );

  function openCreateComposer(hall: StudioHallCode = hallFilter === 'art' ? 'art' : 'photography', initialTab: 'upload' | 'pool' = 'upload') {
    setEditingWork(null);
    setSourceTab(initialTab);
    setFormHall(hall);
    setFormTitle('');
    setFormStory('');
    setFormTheme(hall === 'photography' ? PHOTOGRAPHY_THEMES[0]! : ART_MEDIUMS[0]!);
    setFormStyle(hall === 'photography' ? PHOTOGRAPHY_STYLES[0]! : ART_STYLES[0]!);
    setFormSeries(seriesFilter && seriesFilter !== '独立单幅策展' ? seriesFilter : '');
    setFormGear('');
    setFormLocation('');
    setFormFrame(hall === 'photography' ? 'ivory_mat' : 'brass_gallery');
    setFormDate(localDateInputValue());
    setFormFeatured(false);
    setSelectedFile(null);
    setSelectedPoolId(null);
    setError(null);
    setComposerOpen(true);
  }

  function openEditComposer(work: StudioWorkEntry) {
    setEditingWork(work);
    setSourceTab('upload');
    setFormHall(work.hallCode);
    setFormTitle(work.title);
    setFormStory(work.story ?? '');
    setFormTheme(work.metadata.theme);
    setFormStyle(work.metadata.style);
    setFormSeries(work.metadata.series ?? '');
    setFormGear(work.metadata.gearOrMedium ?? '');
    setFormLocation(work.metadata.locationLabel ?? '');
    setFormFrame(work.metadata.frameStyle);
    setFormDate(localDateInputValue(work.occurredAt || undefined));
    setFormFeatured(work.metadata.featured);
    setSelectedFile(null);
    setSelectedPoolId(null);
    setError(null);
    setComposerOpen(true);
  }

  function switchComposerHall(nextHall: StudioHallCode) {
    setFormHall(nextHall);
    const themes = nextHall === 'photography' ? PHOTOGRAPHY_THEMES : ART_MEDIUMS;
    const styles = nextHall === 'photography' ? PHOTOGRAPHY_STYLES : ART_STYLES;
    if (!themes.includes(formTheme)) setFormTheme(themes[0]!);
    if (!styles.includes(formStyle)) setFormStyle(styles[0]!);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragActive(false);
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('请选择图片格式的作品文件（JPG / PNG / WebP）。');
      return;
    }
    setSelectedFile(file);
    setSelectedPoolId(null);
    setSourceTab('upload');
    setError(null);
  }

  async function handleSubmitComposer(event: FormEvent) {
    event.preventDefault();
    if (!museum || busy) return;
    const title = formTitle.trim();
    if (!title) {
      setError('请填写作品名称。');
      return;
    }
    const occurredAt = formDate ? Date.parse(`${formDate}T12:00:00`) : Date.now();
    setBusy(true);
    setError(null);
    try {
      const ports = createWebStudioPorts(await getWebStore());
      if (editingWork) {
        await updateStudioWork(ports, {
          museumId: museum.id,
          workId: editingWork.id,
          hallCode: formHall,
          title,
          story: formStory,
          occurredAt: Number.isFinite(occurredAt) ? occurredAt : undefined,
          theme: formTheme,
          style: formStyle,
          series: formSeries.trim() || null,
          gearOrMedium: formGear.trim() || null,
          locationLabel: formLocation.trim() || null,
          frameStyle: formFrame,
          featured: formFeatured,
        });
        if (selectedFile) {
          await importStudioWorkMedia(ports, {
            museumId: museum.id,
            workId: editingWork.id,
            source: selectedFile,
            files: webMediaFiles,
            role: 'cover',
          });
        }
        setNotice(`已更新馆藏作品「${title}」`);
      } else {
        const created = await createStudioWork(ports, {
          museumId: museum.id,
          hallCode: formHall,
          title,
          story: formStory,
          occurredAt: Number.isFinite(occurredAt) ? occurredAt : Date.now(),
          timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
          theme: formTheme,
          style: formStyle,
          series: formSeries.trim() || null,
          gearOrMedium: formGear.trim() || null,
          locationLabel: formLocation.trim() || null,
          frameStyle: formFrame,
          featured: formFeatured,
          existingAssetIds: sourceTab === 'pool' && selectedPoolId ? [selectedPoolId] : [],
        });
        if (sourceTab === 'upload' && selectedFile) {
          const imported = await importStudioWorkMedia(ports, {
            museumId: museum.id,
            workId: created.id,
            source: selectedFile,
            files: webMediaFiles,
            role: 'cover',
          });
          setNotice(
            imported.reused
              ? `已将「${title}」收入画廊（自动复用馆内相同原片，零冗余存储）`
              : `已将「${title}」装裱收入光影画廊`,
          );
        } else if (sourceTab === 'pool' && selectedPoolId) {
          setNotice(`已将馆内原片策展为「${title}」（零重复文件存储）`);
        } else {
          setNotice(`已将「${title}」收入光影画廊`);
        }
        if (typeof window !== 'undefined') {
          triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.42, ['#f4f7fb', '#f0d399', '#c6d6ea']);
        }
      }
      setComposerOpen(false);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存作品失败');
    } finally {
      setBusy(false);
    }
  }

  async function toggleFeatured(work: StudioWorkEntry) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createWebStudioPorts(await getWebStore());
      await updateStudioWork(ports, {
        museumId: museum.id,
        workId: work.id,
        featured: !work.metadata.featured,
      });
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '更新精选状态失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleTrashToggle(workId: string, trashed: boolean) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createWebStudioPorts(await getWebStore());
      await setStudioWorkTrashed(ports, { museumId: museum.id, workId, trashed });
      setNotice(trashed ? '已移入画廊垃圾箱，可随时还原' : '已将作品重新挂回画廊');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '操作失败');
    } finally {
      setBusy(false);
    }
  }

  async function openLightboxForWork(startWork: StudioWorkEntry) {
    const worksWithMedia = filteredWorks.filter((w) => w.media.length > 0);
    if (worksWithMedia.length === 0) return;

    const { store } = await getWebStore();
    const items: LightboxItem[] = [];
    const revokeUrls: string[] = [];
    let startIndex = 0;

    for (const work of worksWithMedia) {
      const lead = work.media[0];
      if (!lead) continue;
      const row = await store.first<{ local_relative_path: string; mime_type: string }>(
        'SELECT local_relative_path, mime_type FROM media_asset WHERE id = ?',
        [lead.assetId],
      );
      if (!row) continue;
      const blob = await readMediaBlob(row.local_relative_path);
      if (!blob) continue;
      const url = URL.createObjectURL(new Blob([blob], { type: row.mime_type }));
      revokeUrls.push(url);
      if (work.id === startWork.id) startIndex = items.length;
      const parts = [
        work.hallCode === 'photography' ? '10 摄影' : '09 艺术',
        work.metadata.theme,
        work.metadata.style,
        work.metadata.gearOrMedium,
        work.metadata.locationLabel,
        formatStudioDate(work.occurredAt),
      ].filter(Boolean);
      items.push({
        url,
        kind: 'image',
        title: work.title,
        subtitle: parts.join(' · '),
        caption: work.story,
        badge: work.metadata.series ?? (work.hallCode === 'photography' ? '摄影暗房' : '艺术创作'),
      });
    }

    if (items.length === 0) return;
    setLightbox({
      items,
      index: startIndex,
      framed: startWork.metadata.frameStyle === 'ivory_mat' || startWork.metadata.frameStyle === 'brass_gallery',
      revokeUrls,
    });
  }

  function closeLightbox() {
    if (lightbox) {
      for (const u of lightbox.revokeUrls) URL.revokeObjectURL(u);
    }
    setLightbox(null);
  }

  const previewImageSrc = useMemo(() => {
    if (sourceTab === 'upload' && filePreviewUrl) return filePreviewUrl;
    if (sourceTab === 'pool' && selectedPoolId) {
      return poolAssets.find((a) => a.id === selectedPoolId)?.url ?? null;
    }
    if (editingWork && editingWork.media[0]) {
      return poolAssets.find((a) => a.id === editingWork.media[0]!.assetId)?.url ?? null;
    }
    return null;
  }, [sourceTab, filePreviewUrl, selectedPoolId, poolAssets, editingWork]);

  const themeOptions = formHall === 'photography' ? PHOTOGRAPHY_THEMES : ART_MEDIUMS;
  const styleOptions = formHall === 'photography' ? PHOTOGRAPHY_STYLES : ART_STYLES;

  return (
    <HallShell
      hall="studio"
      index="09 · 10 · 摄影与艺术创作"
      title="光影暗房与创作画廊"
      wide
      compactHead
      onQuickSaved={() => void refresh()}
    >
      {museumStatus === 'onboarding' ? (
        <section className="empty-state">
          <p>请先回到展馆大厅为你的博物馆命名，即可开启光影暗房与创作画廊。</p>
          <Link href="/" className="btn btn--primary">回到展馆大厅</Link>
        </section>
      ) : (
        <div className="st-shell">
          {/* Curatorial Hero Banner */}
          <section className="st-hero">
            <div className="st-hero-top">
              <div>
                <span className="st-kicker">09 ART · 10 PHOTOGRAPHY · DARKROOM & GALLERY</span>
                <h2 className="st-title">光影暗房与创作画廊</h2>
                <p className="st-lead">
                  按下快门的瞬间、画纸上的色阶与手里的作品。将散落的照片与创作装裱入框，串联成属于你自己的个人画册。
                </p>
              </div>
              <div className="st-hero-actions">
                <div className="st-metrics">
                  <div>
                    <strong className="lm-numeral">{works.length}</strong>
                    <span>馆藏作品</span>
                  </div>
                  <div>
                    <strong className="lm-numeral">{namedSeriesCount}</strong>
                    <span>策展系列</span>
                  </div>
                  <div>
                    <strong className="lm-numeral">{featuredCount}</strong>
                    <span>代表作</span>
                  </div>
                  <div>
                    <strong className="lm-numeral">{poolAssets.length}</strong>
                    <span>馆内原片</span>
                  </div>
                </div>
                <button type="button" className="btn btn--primary" onClick={() => openCreateComposer()}>
                  + 策展新作品
                </button>
              </div>
            </div>

            <div className="st-toolbar">
              <div className="st-hall-pills" role="tablist" aria-label="展厅筛选">
                <button type="button" role="tab" aria-selected={hallFilter === 'all'} onClick={() => setHallFilter('all')}>
                  全部馆藏 ({works.length})
                </button>
                <button type="button" role="tab" aria-selected={hallFilter === 'photography'} onClick={() => setHallFilter('photography')}>
                  10 摄影 ({photoCount})
                </button>
                <button type="button" role="tab" aria-selected={hallFilter === 'art'} onClick={() => setHallFilter('art')}>
                  09 艺术 ({artCount})
                </button>
                <button
                  type="button"
                  className="st-featured-pill"
                  aria-pressed={featuredOnly}
                  onClick={() => setFeaturedOnly((prev) => !prev)}
                >
                  ★ 仅看代表作
                </button>
              </div>

              <div className="st-view-controls">
                <div className="st-search">
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="检索作品名、系列、器材、媒介、地点…"
                    aria-label="检索光影画廊"
                  />
                </div>
                <div className="st-view-switch" role="group" aria-label="展陈模式">
                  <button type="button" aria-pressed={viewMode === 'gallery'} onClick={() => setViewMode('gallery')}>
                    画廊装裱墙
                  </button>
                  <button type="button" aria-pressed={viewMode === 'contact'} onClick={() => setViewMode('contact')}>
                    35mm 接触印相
                  </button>
                  <button type="button" aria-pressed={viewMode === 'series'} onClick={() => setViewMode('series')}>
                    系列画册
                  </button>
                </div>
              </div>
            </div>

            {seriesFilter ? (
              <div className="st-active-series">
                <span>当前正在浏览系列画册：<strong>「{seriesFilter}」</strong></span>
                <button type="button" className="btn btn--quiet" onClick={() => setSeriesFilter(null)}>
                  返回全部作品
                </button>
              </div>
            ) : null}
          </section>

          {notice ? <p className="notice" role="status">{notice}</p> : null}
          {error && !composerOpen ? <p className="notice notice--error" role="alert">{error}</p> : null}

          {loading ? (
            <div className="st-loading" role="status">正在开启暗房漫射灯箱…</div>
          ) : works.length === 0 ? (
            <section className="st-empty-stage">
              <svg className="st-empty-art" viewBox="0 0 360 156" fill="none" aria-hidden="true">
                <rect x="44" y="18" width="92" height="118" rx="4" stroke="rgba(240,211,153,0.34)" strokeWidth="1.2" />
                <rect x="56" y="30" width="68" height="82" stroke="rgba(232,238,247,0.22)" strokeWidth="1" />
                <circle cx="180" cy="78" r="42" stroke="rgba(232,238,247,0.35)" strokeWidth="1.2" strokeDasharray="4 4" />
                <circle cx="180" cy="78" r="24" stroke="#f0d399" strokeWidth="1.4" />
                <path d="M180 54 L196 78 L180 102 L164 78 Z" stroke="rgba(232,238,247,0.45)" strokeWidth="1" />
                <rect x="224" y="26" width="92" height="106" rx="4" stroke="rgba(232,238,247,0.24)" strokeWidth="1.2" />
                <line x1="236" y1="112" x2="290" y2="112" stroke="rgba(240,211,153,0.38)" strokeWidth="1.2" />
              </svg>
              <h3>暗房灯光已亮起，静候第一幅馆藏作品</h3>
              <p>
                普通随手拍留在记忆里，经你亲手装裱、命名并写下手记的，才成为博物馆墙上的作品。
                你可以上传新照片或艺术手稿，也可以直接从馆内已有的旅行或影评原片中精选策展（共享同一份原文件，绝不重复占用空间）。
              </p>
              <div className="st-empty-actions">
                <button type="button" className="btn btn--primary" onClick={() => openCreateComposer('photography', 'upload')}>
                  上传第一幅摄影 / 作品
                </button>
                <button type="button" className="btn" onClick={() => openCreateComposer('art', 'upload')}>
                  记录一件艺术创作
                </button>
                {poolAssets.length > 0 ? (
                  <button type="button" className="btn" onClick={() => openCreateComposer('photography', 'pool')}>
                    从馆内 {poolAssets.length} 张原片直接策展
                  </button>
                ) : null}
              </div>
            </section>
          ) : viewMode === 'series' ? (
            <section className="st-series-grid" aria-label="系列画册">
              {seriesSummaries.map((group) => (
                <button
                  key={group.name}
                  type="button"
                  className="st-series-folio"
                  onClick={() => {
                    setSeriesFilter(group.name);
                    setViewMode('gallery');
                  }}
                >
                  <div className="st-series-stack">
                    {group.items.slice(0, 3).map((item, idx) => (
                      <div key={item.id} className={`st-series-thumb st-series-thumb--${idx}`}>
                        {item.media[0] ? (
                          <StudioArtworkImage assetId={item.media[0].assetId} cachedUrl={assetUrlById.get(item.media[0].assetId)} alt={item.title} />
                        ) : (
                          <div className="st-series-text-cover"><span>{item.title}</span></div>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="st-series-meta">
                    <span className="st-series-kicker">CURATED FOLIO · 系列画册</span>
                    <h3>{group.name}</h3>
                    <small>{group.items.length} 幅作品 · 最近更新 {formatStudioDate(group.items[0]?.occurredAt ?? 0)}</small>
                  </div>
                </button>
              ))}
            </section>
          ) : viewMode === 'contact' ? (
            <section className="st-contact-sheet" aria-label="35mm 暗房接触印相带">
              <div className="st-film-rebate">
                <span>LIFEMUSEUM DARKROOM · 400TX</span>
                <span>{filteredWorks.length} FRAMES EXPOSED</span>
              </div>
              <div className="st-contact-grid">
                {filteredWorks.map((work, idx) => (
                  <article key={work.id} className="st-contact-frame">
                    <div className="st-contact-num">
                      <span>{String(idx + 1).padStart(2, '0')}A</span>
                      <span>{work.hallCode === 'photography' ? 'PHOTO' : 'ART'}</span>
                    </div>
                    <button
                      type="button"
                      className="st-contact-window"
                      onClick={() => {
                        if (work.media.length > 0) void openLightboxForWork(work);
                        else openEditComposer(work);
                      }}
                    >
                      {work.media[0] ? (
                        <StudioArtworkImage assetId={work.media[0].assetId} cachedUrl={assetUrlById.get(work.media[0].assetId)} alt={work.title} />
                      ) : (
                        <div className="st-contact-note-card">
                          <strong>{work.title}</strong>
                          <p>{work.story?.slice(0, 72) ?? '纯文字创作档案'}</p>
                        </div>
                      )}
                    </button>
                    <div className="st-contact-caption">
                      <strong>{work.title}</strong>
                      <small>{work.metadata.gearOrMedium ?? `${work.metadata.theme} · ${work.metadata.style}`}</small>
                    </div>
                  </article>
                ))}
              </div>
              <div className="st-film-rebate st-film-rebate--bottom">
                <span>SAFETY FILM · ARCHIVE LOCAL</span>
                <span>CLICK FRAME FOR LOUPE LIGHTBOX</span>
              </div>
            </section>
          ) : filteredWorks.length === 0 ? (
            <section className="st-empty-stage">
              <h3>当前筛选条件下还没有作品</h3>
              <p>可以清空搜索词或切换展厅标签继续浏览。</p>
              <button
                type="button"
                className="btn"
                onClick={() => { setHallFilter('all'); setSeriesFilter(null); setFeaturedOnly(false); setQuery(''); }}
              >
                重置全部筛选
              </button>
            </section>
          ) : (
            <section className="st-gallery-wall" aria-label="画廊装裱墙">
              {filteredWorks.map((work) => (
                <article key={work.id} className="st-exhibit" data-frame={work.metadata.frameStyle} data-hall={work.hallCode}>
                  <div className="st-exhibit-spotlight" aria-hidden="true" />
                  <div
                    className="st-exhibit-frame"
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (work.media.length > 0) void openLightboxForWork(work);
                      else openEditComposer(work);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        if (work.media.length > 0) void openLightboxForWork(work);
                        else openEditComposer(work);
                      }
                    }}
                  >
                    {work.media[0] ? (
                      <StudioArtworkImage assetId={work.media[0].assetId} cachedUrl={assetUrlById.get(work.media[0].assetId)} alt={work.title} className="st-exhibit-img" />
                    ) : (
                      <div className="st-exhibit-text-canvas">
                        <span className="st-exhibit-text-tag">{work.metadata.theme}</span>
                        <h4>{work.title}</h4>
                        {work.story ? <p>{work.story.slice(0, 120)}</p> : null}
                      </div>
                    )}
                    {work.metadata.featured ? <span className="st-featured-ribbon">★ 代表作</span> : null}
                  </div>

                  <div className="st-plaque">
                    <div className="st-plaque-head">
                      <span className="st-plaque-hall" data-hall={work.hallCode}>
                        {work.hallCode === 'photography' ? '10 摄影' : '09 艺术'}
                      </span>
                      <time>{formatStudioDate(work.occurredAt)}</time>
                    </div>
                    <h3>{work.title}</h3>
                    <div className="st-plaque-tags">
                      <span>{work.metadata.theme}</span>
                      <span>{work.metadata.style}</span>
                      {work.metadata.series ? (
                        <button
                          type="button"
                          className="st-series-chip"
                          onClick={() => setSeriesFilter(work.metadata.series!)}
                        >
                          系列 · {work.metadata.series}
                        </button>
                      ) : null}
                    </div>
                    {work.metadata.gearOrMedium || work.metadata.locationLabel ? (
                      <p className="st-plaque-spec">
                        {[work.metadata.gearOrMedium, work.metadata.locationLabel].filter(Boolean).join(' · ')}
                      </p>
                    ) : null}
                    {work.story ? <p className="st-plaque-story">{work.story}</p> : null}
                    <div className="st-plaque-actions">
                      <button type="button" onClick={() => void toggleFeatured(work)} disabled={busy}>
                        {work.metadata.featured ? '★ 已选代表作' : '☆ 设为代表作'}
                      </button>
                      <button type="button" onClick={() => openEditComposer(work)} disabled={busy}>
                        编辑装裱
                      </button>
                      <button type="button" onClick={() => void handleTrashToggle(work.id, true)} disabled={busy}>
                        移入垃圾箱
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </section>
          )}

          {/* Soft Trash Drawer */}
          {trashedWorks.length > 0 ? (
            <section className="st-trash-bar">
              <button type="button" className="btn btn--quiet" onClick={() => setTrashOpen((prev) => !prev)}>
                画廊垃圾箱 ({trashedWorks.length}) {trashOpen ? '▲' : '▼'}
              </button>
              {trashOpen ? (
                <ul className="st-trash-list">
                  {trashedWorks.map((item) => (
                    <li key={item.id}>
                      <div>
                        <strong>{item.title}</strong>
                        <small>{item.hallCode === 'photography' ? '10 摄影' : '09 艺术'} · {formatStudioDate(item.occurredAt)}</small>
                      </div>
                      <button type="button" className="btn" disabled={busy} onClick={() => void handleTrashToggle(item.id, false)}>
                        恢复到画廊
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}
        </div>
      )}

      {/* Darkroom Curatorial Composer Modal / Bottom Drawer */}
      {composerOpen ? (
        <div
          className="cm-detail-backdrop"
          role="presentation"
          onClick={(event) => { if (event.target === event.currentTarget && !busy) setComposerOpen(false); }}
        >
          <section className="st-composer-sheet" role="dialog" aria-modal="true" aria-labelledby="st-composer-title">
            <header className="st-composer-head">
              <div>
                <span className="st-kicker">{editingWork ? 'CURATION EDIT · 装裱编辑' : 'DARKROOM CURATION · 作品装裱'}</span>
                <h2 id="st-composer-title">{editingWork ? `编辑「${editingWork.title}」` : '装裱一幅新作品'}</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setComposerOpen(false)} disabled={busy}>
                关闭
              </button>
            </header>

            <form className="st-composer-form" onSubmit={(event) => void handleSubmitComposer(event)}>
              {/* Live Frame Preview + Media Picker */}
              <div className="st-composer-media-col">
                <div className="st-preview-stage" data-frame={formFrame}>
                  {previewImageSrc ? (
                    <img src={previewImageSrc} alt="作品装裱实时预览" />
                  ) : (
                    <div className="st-preview-empty">
                      <span>实时装裱预览</span>
                      <small>支持拖拽图片，或从馆内相册零重复挑选</small>
                    </div>
                  )}
                </div>

                {!editingWork ? (
                  <div className="st-source-tabs" role="tablist">
                    <button type="button" role="tab" aria-selected={sourceTab === 'upload'} onClick={() => setSourceTab('upload')}>
                      上传新原片
                    </button>
                    <button type="button" role="tab" aria-selected={sourceTab === 'pool'} onClick={() => setSourceTab('pool')}>
                      从馆内原片策展 ({poolAssets.length})
                    </button>
                  </div>
                ) : null}

                {sourceTab === 'upload' ? (
                  <div
                    className={`st-dropzone${dragActive ? ' st-dropzone--active' : ''}`}
                    onDragOver={(event) => { event.preventDefault(); setDragActive(true); }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') fileInputRef.current?.click(); }}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(event) => {
                        const f = event.target.files?.[0] ?? null;
                        if (f) {
                          setSelectedFile(f);
                          setSelectedPoolId(null);
                        }
                      }}
                    />
                    <strong>{selectedFile ? selectedFile.name : editingWork ? '点击或拖拽以更换封面图' : '点击选择或拖拽作品图片到此'}</strong>
                    <small>原文件本地去重保存，默认仅自己可见</small>
                  </div>
                ) : (
                  <div className="st-pool-grid">
                    {poolAssets.length === 0 ? (
                      <p className="st-pool-empty">馆内还没有已导入照片，请先在左侧上传新原片，或在旅游/影视馆添加照片后再回来策展。</p>
                    ) : (
                      poolAssets.map((asset) => (
                        <button
                          key={asset.id}
                          type="button"
                          className="st-pool-item"
                          aria-pressed={selectedPoolId === asset.id}
                          onClick={() => { setSelectedPoolId(asset.id); setSelectedFile(null); }}
                        >
                          <img src={asset.url} alt="馆内可选原片" loading="lazy" />
                        </button>
                      ))
                    )}
                  </div>
                )}

                <div className="st-frame-picker">
                  <span className="st-field-label">装裱画框材质</span>
                  <div className="st-frame-chips">
                    {STUDIO_FRAME_STYLES.map((style) => (
                      <button
                        key={style.code}
                        type="button"
                        aria-pressed={formFrame === style.code}
                        onClick={() => setFormFrame(style.code)}
                      >
                        <strong>{style.label}</strong>
                        <small>{style.note}</small>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Metadata & Story Column */}
              <div className="st-composer-fields-col">
                <div className="st-hall-toggle">
                  <button
                    type="button"
                    aria-pressed={formHall === 'photography'}
                    onClick={() => switchComposerHall('photography')}
                  >
                    10 摄影作品
                  </button>
                  <button
                    type="button"
                    aria-pressed={formHall === 'art'}
                    onClick={() => switchComposerHall('art')}
                  >
                    09 艺术创作
                  </button>
                </div>

                <div className="field">
                  <label htmlFor="st-title-input">作品名称 *</label>
                  <input
                    id="st-title-input"
                    required
                    maxLength={200}
                    placeholder={formHall === 'photography' ? '例如：雨后西湖断桥、东京涉谷夜色' : '例如：冬日水彩小景、青瓷手作杯'}
                    value={formTitle}
                    onChange={(event) => setFormTitle(event.target.value)}
                  />
                </div>

                <div className="field">
                  <span className="st-field-label">{formHall === 'photography' ? '摄影主题' : '艺术媒介'}</span>
                  <div className="st-chip-group">
                    {themeOptions.map((item) => (
                      <button
                        key={item}
                        type="button"
                        aria-pressed={formTheme === item}
                        onClick={() => setFormTheme(item)}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field">
                  <span className="st-field-label">风格气质</span>
                  <div className="st-chip-group">
                    {styleOptions.map((item) => (
                      <button
                        key={item}
                        type="button"
                        aria-pressed={formStyle === item}
                        onClick={() => setFormStyle(item)}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field-row">
                  <div className="field">
                    <label htmlFor="st-series-input">所属系列画册（选填）</label>
                    <input
                      id="st-series-input"
                      maxLength={80}
                      placeholder="例如：秋日城市散步、江南水彩集"
                      value={formSeries}
                      onChange={(event) => setFormSeries(event.target.value)}
                    />
                    {existingSeriesNames.length > 0 ? (
                      <div className="st-series-suggest">
                        {existingSeriesNames.slice(0, 5).map((name) => (
                          <button key={name} type="button" onClick={() => setFormSeries(name)}>
                            {name}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <div className="field">
                    <label htmlFor="st-date-input">{formHall === 'photography' ? '拍摄日期' : '创作日期'}</label>
                    <input
                      id="st-date-input"
                      type="date"
                      value={formDate}
                      onChange={(event) => setFormDate(event.target.value)}
                    />
                  </div>
                </div>

                <div className="field-row">
                  <div className="field">
                    <label htmlFor="st-gear-input">{formHall === 'photography' ? '器材 / 镜头参数（选填）' : '纸张 / 尺寸 / 工具（选填）'}</label>
                    <input
                      id="st-gear-input"
                      maxLength={120}
                      placeholder={formHall === 'photography' ? '例如：Leica Q3 · 28mm f/1.7' : '例如：300g 棉浆水彩纸 · 26×36cm'}
                      value={formGear}
                      onChange={(event) => setFormGear(event.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="st-loc-input">拍摄 / 创作地点（选填）</label>
                    <input
                      id="st-loc-input"
                      maxLength={80}
                      placeholder="例如：杭州 · 西湖、京都 · 鸭川"
                      value={formLocation}
                      onChange={(event) => setFormLocation(event.target.value)}
                    />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="st-story-input">创作手记与背后的光阴（选填）</label>
                  <textarea
                    id="st-story-input"
                    rows={3}
                    maxLength={20000}
                    placeholder="记下当时光线的方向、心境，或完成这件作品的过程…"
                    value={formStory}
                    onChange={(event) => setFormStory(event.target.value)}
                  />
                </div>

                <label className="st-check-row">
                  <input
                    type="checkbox"
                    checked={formFeatured}
                    onChange={(event) => setFormFeatured(event.target.checked)}
                  />
                  <span>标记为画廊「★ 个人代表作」（优先展示在首页 3D 光影画廊展壁）</span>
                </label>

                {error ? <p className="notice notice--error" role="alert">{error}</p> : null}

                <div className="form-actions">
                  <span className="field-hint">自动同步至人生长河时间线与加密备份</span>
                  <button type="submit" className="btn btn--primary" disabled={busy || !formTitle.trim()}>
                    {busy ? '正在装裱入馆…' : editingWork ? '保存装裱修改' : '装裱并展出'}
                  </button>
                </div>
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {lightbox ? (
        <MuseumLightbox
          items={lightbox.items}
          initialIndex={lightbox.index}
          initialFramed={lightbox.framed}
          onClose={closeLightbox}
        />
      ) : null}
    </HallShell>
  );
}
