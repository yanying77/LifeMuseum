'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  addPetMoment,
  importPetMedia,
  listPetEntries,
  removePetMoment,
  savePetEntry,
  setPetEntryTrashed,
  type PetEntry,
} from '@lifemuseum/application';
import {
  PET_SPECIES,
  PET_SPECIES_LABELS,
  PET_STAGE_LABELS,
  type PetCompanionStage,
  type PetMedallionPalette,
  type PetSpecies,
} from '@lifemuseum/domain';
import { HallShell } from '../../src/museum/hall-shell';
import { useMuseum } from '../../src/museum/museum-provider';
import { getWebStore } from '../../src/museum/store-singleton';
import { createWebHallsV9Ports } from '../../src/museum/halls-v9-ports';
import { PETS_LIBRARY, type CuratedPetTemplate } from '../../src/museum/pets-library';
import { PetMedallionCard } from '../../src/museum/pet-medallion';
import { MuseumLightbox, type LightboxItem } from '../../src/museum/museum-lightbox';
import { readMediaBlob, webMediaFiles } from '../../src/storage/web-media-files';
import { triggerLightBurst } from '../../src/museum/light-burst';

function PetMediaThumb({ assetId, alt, onOpen }: { assetId: string; alt: string; onOpen: (url: string) => void }) {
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

export default function PetsHallPage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const [entries, setEntries] = useState<readonly PetEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly PetEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<'companions' | 'moments' | 'catalog' | 'trash'>('companions');
  const [selected, setSelected] = useState<PetEntry | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ items: readonly LightboxItem[]; index: number } | null>(null);

  // Composer state
  const [fName, setFName] = useState('');
  const [fNick, setFNick] = useState('');
  const [fSpecies, setFSpecies] = useState<PetSpecies>('cat');
  const [fBreed, setFBreed] = useState('');
  const [fStage, setFStage] = useState<PetCompanionStage>('together');
  const [fMet, setFMet] = useState(new Date().toISOString().slice(0, 10));
  const [fMemorialDate, setFMemorialDate] = useState('');
  const [fTraits, setFTraits] = useState('');
  const [fFav, setFFav] = useState('');
  const [fPalette, setFPalette] = useState<PetMedallionPalette>('cream_amber');
  const [fStory, setFStory] = useState('');

  // Moment log form
  const [mDate, setMDate] = useState(new Date().toISOString().slice(0, 10));
  const [mKind, setMKind] = useState<'daily' | 'milestone' | 'memorial'>('daily');
  const [mTitle, setMTitle] = useState('');
  const [mNote, setMNote] = useState('');
  const photoInputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createWebHallsV9Ports(await getWebStore());
    const [active, removed] = await Promise.all([
      listPetEntries(ports, museum.id),
      listPetEntries(ports, museum.id, { trashed: true }),
    ]);
    setEntries(active);
    setTrashed(removed);
    setSelected((prev) => (prev ? active.find((e) => e.id === prev.id) ?? null : null));
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取宠物伙伴档案失败');
      setLoading(false);
    });
  }, [museumStatus, museum, refresh]);

  const allMoments = useMemo(
    () => entries
      .flatMap((pet) => pet.metadata.moments.map((m) => ({ pet, m })))
      .sort((a, b) => b.m.dateLabel.localeCompare(a.m.dateLabel)),
    [entries],
  );

  const collectedIds = useMemo(
    () => new Set(entries.map((e) => e.metadata.catalogId).filter(Boolean)),
    [entries],
  );

  async function collectTemplate(item: CuratedPetTemplate) {
    if (!museum || busy) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createWebHallsV9Ports(await getWebStore());
      const saved = await savePetEntry(ports, {
        museumId: museum.id,
        catalogId: item.id,
        name: item.name,
        nickname: item.nickname,
        species: item.species,
        breedOrColor: item.breedOrColor,
        stage: item.stage,
        metDate: item.stage === 'memorial' ? null : new Date().toISOString().slice(0, 10),
        traits: item.traits,
        favoriteThing: item.favoriteThing,
        palette: item.palette,
        story: item.favoriteThing,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      await refresh();
      setSelected(saved);
      setMessage(`已为「${item.name}」建立专属陪伴档案`);
      triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.35, ['#f6cb82', '#f5a5b8', '#7ce2b8']);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '建档失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (!museum || !fName.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createWebHallsV9Ports(await getWebStore());
      const traits = fTraits.split(/[、,，\s]+/).map((s) => s.trim()).filter(Boolean).slice(0, 8);
      const saved = await savePetEntry(ports, {
        museumId: museum.id,
        name: fName.trim(),
        nickname: fNick.trim() || null,
        species: fSpecies,
        breedOrColor: fBreed.trim() || null,
        stage: fStage,
        metDate: fMet || null,
        memorialDate: fStage === 'memorial' ? (fMemorialDate || null) : null,
        traits,
        favoriteThing: fFav.trim() || null,
        palette: fStage === 'memorial' ? 'starlight_gold' : fPalette,
        story: fStory.trim() || null,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      await refresh();
      setComposerOpen(false);
      setTab('companions');
      setSelected(saved);
      setFName('');
      setFNick('');
      setFBreed('');
      setFTraits('');
      setFFav('');
      setFStory('');
      setMessage(`「${saved.name}」的小窝已在纪念馆点亮`);
      triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.34, ['#f6cb82', '#fff4d6', '#f5a5b8']);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存宠物档案失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddMoment(event: FormEvent) {
    event.preventDefault();
    if (!museum || !selected || !mTitle.trim() || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV9Ports(await getWebStore());
      await addPetMoment(ports, {
        museumId: museum.id,
        entryId: selected.id,
        dateLabel: mDate,
        kind: mKind,
        title: mTitle.trim(),
        note: mNote.trim() || null,
      });
      setMTitle('');
      setMNote('');
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveMoment(entryId: string, momentId: string) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV9Ports(await getWebStore());
      await removePetMoment(ports, { museumId: museum.id, entryId, momentId });
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handlePhotoUpload(file: File | undefined) {
    if (!museum || !selected || !file || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV9Ports(await getWebStore());
      await importPetMedia(ports, {
        museumId: museum.id,
        entryId: selected.id,
        source: file,
        files: webMediaFiles,
        caption: selected.name,
      });
      await refresh();
      setMessage('伙伴靓照已珍藏入档');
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
      await setPetEntryTrashed(ports, { museumId: museum.id, entryId, trashed: toTrash });
      if (toTrash && selected?.id === entryId) setSelected(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const facts = [
    { label: '小生命档案', value: entries.length },
    { label: '身边陪伴', value: entries.filter((e) => e.metadata.stage === 'together').length },
    { label: '陪伴瞬间', value: allMoments.length },
    { label: '星光纪念', value: entries.filter((e) => e.metadata.stage === 'memorial').length },
  ];

  return (
    <HallShell
      hall="pets"
      index="18 · PETS & COMPANION SANCTUARY"
      title="宠物陪伴纪念馆"
      lead="陪过你的小生命——它们不会说话，却用全部的体温与眼神陪你走过了一整段岁月。默认仅保存在本机，安静而私密。"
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
            <div className="obj-view-tabs">
              {([
                { id: 'companions', label: `伙伴肖像厅 (${entries.length})` },
                { id: 'moments', label: `陪伴日常与节点 (${allMoments.length})` },
                { id: 'catalog', label: '14 个温情档案模板' },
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
            </div>
            <button type="button" className="btn btn--primary" onClick={() => setComposerOpen(true)}>
              + 为小生命建档
            </button>
          </div>

          {message ? <p className="notice" role="status">{message}</p> : null}
          {error ? <p className="error" role="alert">{error}</p> : null}

          {tab === 'companions' ? (
            loading ? (
              <p className="muted" role="status">正在点亮温暖小窝…</p>
            ) : entries.length === 0 ? (
              <section className="obj-empty-stage">
                <span className="obj-empty-kicker">18 · PAWPRINTS IN TIME</span>
                <h2>这里留给曾温暖过你的每一个小生命</h2>
                <p>无论是正在脚边打呼噜的猫狗、书桌鱼缸里的生灵、校园偶遇的街猫，还是已经回到彩虹星球的童年伙伴，都值得拥有一枚专属肖像章。</p>
                <div className="obj-empty-actions">
                  <button type="button" className="btn btn--primary" onClick={() => setComposerOpen(true)}>
                    + 建立第一份宠物档案
                  </button>
                  <button type="button" className="btn btn--quiet" onClick={() => setTab('catalog')}>
                    看看 14 个温情模板 →
                  </button>
                </div>
              </section>
            ) : (
              <div className="obj-grid">
                {entries.map((pet) => (
                  <article key={pet.id} className="obj-card">
                    <button type="button" className="obj-card-trigger" onClick={() => setSelected(pet)}>
                      <PetMedallionCard
                        name={pet.name}
                        nickname={pet.metadata.nickname}
                        species={pet.metadata.species}
                        breedOrColor={pet.metadata.breedOrColor}
                        stage={pet.metadata.stage}
                        metDate={pet.metadata.metDate}
                        memorialDate={pet.metadata.memorialDate}
                        palette={pet.metadata.palette}
                      />
                      <div className="obj-card-meta">
                        <span className="obj-badge">{PET_STAGE_LABELS[pet.metadata.stage]}</span>
                        {pet.metadata.traits.slice(0, 3).map((tr) => (
                          <span key={tr} className="obj-badge obj-badge--subtle">{tr}</span>
                        ))}
                      </div>
                      {pet.metadata.favoriteThing || pet.story ? (
                        <p className="obj-card-story">{pet.metadata.favoriteThing ?? pet.story}</p>
                      ) : null}
                    </button>
                  </article>
                ))}
              </div>
            )
          ) : null}

          {tab === 'moments' ? (
            <section className="obj-provenance-board">
              <header className="obj-section-head">
                <h2>陪伴日常、重要节点与星光思念</h2>
                <p>初遇那天、第一次学会握手、拆家趣事或纪念日——都在这里按时间串成温柔的脚印。</p>
              </header>
              {allMoments.length === 0 ? (
                <p className="muted">还没有日常瞬间。点开任意伙伴肖像即可记下你们之间的趣事与节点。</p>
              ) : (
                <ol className="obj-timeline-list">
                  {allMoments.map(({ pet, m }) => (
                    <li key={m.id} className="obj-timeline-item">
                      <span className="obj-timeline-date">{m.dateLabel}</span>
                      <div className="obj-timeline-body">
                        <div className="obj-timeline-top">
                          <span className="obj-badge">{pet.name}</span>
                          <span className="obj-badge obj-badge--subtle">
                            {m.kind === 'milestone' ? '重要节点' : m.kind === 'memorial' ? '星光纪念' : '日常趣事'}
                          </span>
                        </div>
                        <strong>{m.title}</strong>
                        {m.note ? <p>{m.note}</p> : null}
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
                <h2>14 个温情伙伴档案模板</h2>
                <p>覆盖猫咪、狗狗、兔兔、仓鼠、飞鸟、水族、爬宠与童年星光纪念伙伴，一键采用后可改名并上传真实照片。</p>
              </header>
              <div className="obj-catalog-grid">
                {PETS_LIBRARY.map((item) => {
                  const collected = collectedIds.has(item.id);
                  return (
                    <article key={item.id} className="obj-catalog-card">
                      <PetMedallionCard
                        name={item.name}
                        nickname={item.nickname}
                        species={item.species}
                        breedOrColor={item.breedOrColor}
                        stage={item.stage}
                        palette={item.palette}
                        compact
                      />
                      <p className="obj-catalog-note">{item.favoriteThing}</p>
                      <div className="obj-catalog-foot">
                        <small>{item.traits.join(' · ')}</small>
                        <button
                          type="button"
                          className={collected ? 'btn btn--quiet' : 'btn btn--primary'}
                          disabled={busy || !museum}
                          onClick={() => { void collectTemplate(item); }}
                        >
                          {collected ? '已建档 · 查看' : '+ 采用建档'}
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
              <h2>伙伴档案回收站</h2>
              {trashed.length === 0 ? (
                <p className="muted">回收站目前为空。</p>
              ) : (
                <ul className="trash-list">
                  {trashed.map((item) => (
                    <li key={item.id}>
                      <span>{PET_SPECIES_LABELS[item.metadata.species]} · {item.name}</span>
                      <button
                        type="button"
                        className="btn btn--quiet"
                        disabled={busy}
                        onClick={() => { void handleTrash(item.id, false); }}
                      >
                        放回纪念馆
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}
        </div>
      )}

      {/* Pet Dossier Modal */}
      {selected ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => { if (e.target === e.currentTarget) setSelected(null); }}
        >
          <section className="modal-sheet obj-detail-modal" role="dialog" aria-modal="true" aria-label={selected.name}>
            <div className="obj-detail-head">
              <div>
                <span className="obj-empty-kicker">18 · COMPANION DOSSIER</span>
                <h2>{selected.name}{selected.metadata.nickname ? `（${selected.metadata.nickname}）` : ''}</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setSelected(null)}>关闭</button>
            </div>

            <div className="obj-detail-grid">
              <div>
                <PetMedallionCard
                  name={selected.name}
                  nickname={selected.metadata.nickname}
                  species={selected.metadata.species}
                  breedOrColor={selected.metadata.breedOrColor}
                  stage={selected.metadata.stage}
                  metDate={selected.metadata.metDate}
                  memorialDate={selected.metadata.memorialDate}
                  palette={selected.metadata.palette}
                />
                <div className="obj-detail-actions">
                  <button
                    type="button"
                    className="btn btn--quiet"
                    disabled={busy}
                    onClick={() => photoInputRef.current?.click()}
                  >
                    + 上传伙伴照片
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
                  <div><dt>物种</dt><dd>{PET_SPECIES_LABELS[selected.metadata.species]}</dd></div>
                  <div><dt>陪伴状态</dt><dd>{PET_STAGE_LABELS[selected.metadata.stage]}</dd></div>
                  {selected.metadata.breedOrColor ? <div><dt>花色 / 品种</dt><dd>{selected.metadata.breedOrColor}</dd></div> : null}
                  {selected.metadata.metDate ? <div><dt>相遇日期</dt><dd>{selected.metadata.metDate}</dd></div> : null}
                </dl>

                {selected.metadata.traits.length > 0 ? (
                  <div className="obj-card-meta" style={{ marginBottom: '0.85rem' }}>
                    {selected.metadata.traits.map((t) => <span key={t} className="obj-badge">{t}</span>)}
                  </div>
                ) : null}

                {selected.metadata.favoriteThing ? (
                  <blockquote className="ev-detail-quote">最喜欢的事：{selected.metadata.favoriteThing}</blockquote>
                ) : null}
                {selected.story && selected.story !== selected.metadata.favoriteThing ? (
                  <p className="obj-detail-story">{selected.story}</p>
                ) : null}

                {selected.media.length > 0 ? (
                  <div className="obj-photo-strip">
                    {selected.media.map((m) => (
                      <PetMediaThumb
                        key={m.assetId}
                        assetId={m.assetId}
                        alt={selected.name}
                        onOpen={(url) => setLightbox({ items: [{ url, title: selected.name }], index: 0 })}
                      />
                    ))}
                  </div>
                ) : null}

                <div className="obj-provenance-box">
                  <h3>陪伴日常与重要节点日记</h3>
                  {selected.metadata.moments.length === 0 ? (
                    <p className="muted">记下第一次见面、小习惯、生日或一段想对它说的话吧。</p>
                  ) : (
                    <ul className="obj-step-list">
                      {selected.metadata.moments.map((m) => (
                        <li key={m.id}>
                          <div>
                            <small>{m.dateLabel} · {m.kind === 'milestone' ? '重要节点' : m.kind === 'memorial' ? '星光思念' : '日常'}</small>
                            <strong>{m.title}</strong>
                            {m.note ? <p>{m.note}</p> : null}
                          </div>
                          <button
                            type="button"
                            className="btn btn--quiet"
                            disabled={busy}
                            onClick={() => { void handleRemoveMoment(selected.id, m.id); }}
                          >
                            删除
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <form className="obj-step-form" onSubmit={(e) => { void handleAddMoment(e); }}>
                    <input type="date" value={mDate} onChange={(e) => setMDate(e.target.value)} aria-label="记录日期" />
                    <select value={mKind} onChange={(e) => setMKind(e.target.value as 'daily' | 'milestone' | 'memorial')}>
                      <option value="daily">日常趣事</option>
                      <option value="milestone">重要节点</option>
                      <option value="memorial">星光纪念</option>
                    </select>
                    <input
                      type="text"
                      value={mTitle}
                      onChange={(e) => setMTitle(e.target.value)}
                      placeholder="例如：第一晚睡在枕头边 / 学会握手"
                      maxLength={100}
                      required
                    />
                    <input
                      type="text"
                      value={mNote}
                      onChange={(e) => setMNote(e.target.value)}
                      placeholder="补充细节（可选）"
                      maxLength={300}
                    />
                    <button type="submit" className="btn btn--primary" disabled={busy || !mTitle.trim()}>
                      + 记下瞬间
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </section>
        </div>
      ) : null}

      {/* Pet Composer Modal */}
      {composerOpen ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => { if (e.target === e.currentTarget) setComposerOpen(false); }}
        >
          <section className="modal-sheet obj-composer-modal" role="dialog" aria-modal="true" aria-label="建立宠物档案">
            <div className="obj-detail-head">
              <div>
                <span className="obj-empty-kicker">NEW COMPANION PROFILE</span>
                <h2>为陪伴过你的小生命建档</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setComposerOpen(false)}>取消</button>
            </div>
            <form className="obj-form" onSubmit={(e) => { void handleCreate(e); }}>
              <div className="obj-form-row">
                <label>
                  它的名字 *
                  <input type="text" value={fName} onChange={(e) => setFName(e.target.value)} placeholder="例如：团子 / 旺财 / 小黄" maxLength={80} required />
                </label>
                <label>
                  日常昵称（可选）
                  <input type="text" value={fNick} onChange={(e) => setFNick(e.target.value)} placeholder="例如：小团大人" maxLength={60} />
                </label>
              </div>
              <div className="obj-form-row obj-form-row--3">
                <label>
                  物种分类
                  <select value={fSpecies} onChange={(e) => setFSpecies(e.target.value as PetSpecies)}>
                    {PET_SPECIES.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}
                  </select>
                </label>
                <label>
                  花色 / 品种
                  <input type="text" value={fBreed} onChange={(e) => setFBreed(e.target.value)} placeholder="例如：橘白长毛" maxLength={80} />
                </label>
                <label>
                  陪伴时期
                  <select value={fStage} onChange={(e) => setFStage(e.target.value as PetCompanionStage)}>
                    {(Object.keys(PET_STAGE_LABELS) as PetCompanionStage[]).map((k) => (
                      <option key={k} value={k}>{PET_STAGE_LABELS[k]}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="obj-form-row">
                <label>
                  相遇日期（可选）
                  <input type="date" value={fMet} onChange={(e) => setFMet(e.target.value)} />
                </label>
                {fStage === 'memorial' ? (
                  <label>
                    前往彩虹星球的日子（可选，不强制填写原因）
                    <input type="date" value={fMemorialDate} onChange={(e) => setFMemorialDate(e.target.value)} />
                  </label>
                ) : (
                  <label>
                    肖像章色调
                    <select value={fPalette} onChange={(e) => setFPalette(e.target.value as PetMedallionPalette)}>
                      <option value="cream_amber">奶油暖琥珀</option>
                      <option value="rose_velvet">玫瑰绒粉</option>
                      <option value="sage_garden">庭院鼠尾草绿</option>
                      <option value="sky_porcelain">晴空青瓷</option>
                    </select>
                  </label>
                )}
              </div>
              <label>
                性格小标签（用顿号或空格分隔）
                <input type="text" value={fTraits} onChange={(e) => setFTraits(e.target.value)} placeholder="例如：粘人精、干饭冠军、呼噜发动机" />
              </label>
              <label>
                它最喜欢做的一件事
                <input type="text" value={fFav} onChange={(e) => setFFav(e.target.value)} maxLength={120} placeholder="例如：每天傍晚趴在窗台看麻雀" />
              </label>
              <label>
                你们之间的故事
                <textarea rows={3} value={fStory} onChange={(e) => setFStory(e.target.value)} maxLength={12000} placeholder="写下相遇那天或最想留住的温暖细节…" />
              </label>
              <div className="obj-form-foot">
                <button type="submit" className="btn btn--primary" disabled={busy || !fName.trim()}>
                  {busy ? '正在建档…' : '点亮伙伴肖像章'}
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
