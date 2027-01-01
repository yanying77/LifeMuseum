'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  addSocialSharedMemory,
  importSocialMedia,
  listEventEntries,
  listFoodEntries,
  listSocialEntries,
  removeSocialSharedMemory,
  saveSocialEntry,
  setSocialEntryTrashed,
  type EventEntry,
  type FoodEntry,
  type SocialEntry,
} from '@lifemuseum/application';
import {
  SOCIAL_CIRCLES,
  SOCIAL_CIRCLE_LABELS,
  type SocialCircle,
} from '@lifemuseum/domain';
import { HallShell } from '../../src/museum/hall-shell';
import { useMuseum } from '../../src/museum/museum-provider';
import { getWebStore } from '../../src/museum/store-singleton';
import { createWebHallsV7Ports } from '../../src/museum/halls-v7-ports';
import { createWebHallsV8Ports } from '../../src/museum/halls-v8-ports';
import { createWebHallsV9Ports } from '../../src/museum/halls-v9-ports';
import { SOCIAL_LIBRARY, type CuratedSocialTemplate } from '../../src/museum/social-library';
import { SocialConstellationOrbit } from '../../src/museum/social-orbit';
import { MuseumLightbox, type LightboxItem } from '../../src/museum/museum-lightbox';
import { readMediaBlob, webMediaFiles } from '../../src/storage/web-media-files';
import { triggerLightBurst } from '../../src/museum/light-burst';

function SocialMediaThumb({ assetId, alt, onOpen }: { assetId: string; alt: string; onOpen: (url: string) => void }) {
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
  if (!url) return <div className="obj-photo-placeholder">读取合照…</div>;
  return (
    <button type="button" className="obj-photo-btn" onClick={() => onOpen(url)}>
      <img src={url} alt={alt} />
    </button>
  );
}

export default function SocialHallPage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const [entries, setEntries] = useState<readonly SocialEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly SocialEntry[]>([]);
  const [foods, setFoods] = useState<readonly FoodEntry[]>([]);
  const [events, setEvents] = useState<readonly EventEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [circleFilter, setCircleFilter] = useState<'all' | SocialCircle>('all');
  const [tab, setTab] = useState<'constellation' | 'catalog' | 'trash'>('constellation');
  const [selected, setSelected] = useState<SocialEntry | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ items: readonly LightboxItem[]; index: number } | null>(null);

  // Composer state
  const [fName, setFName] = useState('');
  const [fCircle, setFCircle] = useState<SocialCircle>('close_friend');
  const [fRelLabel, setFRelLabel] = useState('挚友知己');
  const [fEra, setFEra] = useState('');
  const [fBond, setFBond] = useState('');
  const [fGratitude, setFGratitude] = useState('');
  const [fStarred, setFStarred] = useState(true);
  const [fStory, setFStory] = useState('');

  // Shared memory form
  const [smDate, setSmDate] = useState(new Date().toISOString().slice(0, 10));
  const [smTitle, setSmTitle] = useState('');
  const [smHall, setSmHall] = useState('');
  const [smNote, setSmNote] = useState('');
  const photoInputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const handle = await getWebStore();
    const v9 = createWebHallsV9Ports(handle);
    const v7 = createWebHallsV7Ports(handle);
    const v8 = createWebHallsV8Ports(handle);
    const [active, removed, foodRows, eventRows] = await Promise.all([
      listSocialEntries(v9, museum.id),
      listSocialEntries(v9, museum.id, { trashed: true }),
      listFoodEntries(v7, museum.id),
      listEventEntries(v8, museum.id),
    ]);
    setEntries(active);
    setTrashed(removed);
    setFoods(foodRows);
    setEvents(eventRows);
    setSelected((prev) => (prev ? active.find((e) => e.id === prev.id) ?? null : null));
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取同行者人物志失败');
      setLoading(false);
    });
  }, [museumStatus, museum, refresh]);

  const visibleEntries = useMemo(
    () => (circleFilter === 'all' ? entries : entries.filter((e) => e.metadata.circle === circleFilter)),
    [entries, circleFilter],
  );

  // Cross-hall shared companion resonance (matches companion name in Food 11 & Events 17!)
  const crossHallSharedForSelected = useMemo(() => {
    if (!selected) return [];
    const target = selected.name.trim().toLocaleLowerCase('zh-CN');
    if (!target) return [];
    const matches: { id: string; hall: string; title: string; href: string }[] = [];
    for (const f of foods) {
      if (f.metadata.companion?.toLocaleLowerCase('zh-CN').includes(target)) {
        matches.push({ id: `food:${f.id}`, hall: '11 美食同桌', title: f.title, href: '/food' });
      }
    }
    for (const ev of events) {
      if (ev.metadata.companion?.toLocaleLowerCase('zh-CN').includes(target)) {
        matches.push({ id: `ev:${ev.id}`, hall: '17 活动同行', title: ev.title, href: '/events' });
      }
    }
    return matches;
  }, [selected, foods, events]);

  const collectedIds = useMemo(
    () => new Set(entries.map((e) => e.metadata.catalogId).filter(Boolean)),
    [entries],
  );

  const totalSharedCount = useMemo(
    () => entries.reduce((sum, e) => sum + e.metadata.sharedMemories.length, 0),
    [entries],
  );

  async function collectTemplate(item: CuratedSocialTemplate) {
    if (!museum || busy) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createWebHallsV9Ports(await getWebStore());
      const saved = await saveSocialEntry(ports, {
        museumId: museum.id,
        catalogId: item.id,
        name: item.name,
        circle: item.circle,
        relationLabel: item.relationLabel,
        metEraOrYear: item.metEraOrYear,
        cityOrBond: item.cityOrBond,
        gratitudeNote: item.gratitudeNote,
        starredBond: item.circle === 'family' || item.circle === 'close_friend',
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      await refresh();
      setSelected(saved);
      setMessage(`已将「${item.name}」请入星轨人物志`);
      triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.34, ['#f6cb82', '#f59aa8', '#84baff']);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存失败');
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
      const saved = await saveSocialEntry(ports, {
        museumId: museum.id,
        name: fName.trim(),
        circle: fCircle,
        relationLabel: fRelLabel.trim() || SOCIAL_CIRCLE_LABELS[fCircle],
        metEraOrYear: fEra.trim() || null,
        cityOrBond: fBond.trim() || null,
        gratitudeNote: fGratitude.trim() || null,
        starredBond: fStarred,
        story: fStory.trim() || null,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      await refresh();
      setComposerOpen(false);
      setTab('constellation');
      setSelected(saved);
      setFName('');
      setFEra('');
      setFBond('');
      setFGratitude('');
      setFStory('');
      setMessage(`「${saved.name}」已在羁绊星轨中点亮`);
      triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.34, ['#f6cb82', '#f59aa8', '#6ee4ba']);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存人物失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddShared(event: FormEvent) {
    event.preventDefault();
    if (!museum || !selected || !smTitle.trim() || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV9Ports(await getWebStore());
      await addSocialSharedMemory(ports, {
        museumId: museum.id,
        entryId: selected.id,
        dateLabel: smDate,
        title: smTitle.trim(),
        hallHint: smHall.trim() || null,
        note: smNote.trim() || null,
      });
      setSmTitle('');
      setSmHall('');
      setSmNote('');
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveShared(entryId: string, sharedId: string) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV9Ports(await getWebStore());
      await removeSocialSharedMemory(ports, { museumId: museum.id, entryId, sharedId });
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
      await importSocialMedia(ports, {
        museumId: museum.id,
        entryId: selected.id,
        source: file,
        files: webMediaFiles,
        caption: selected.name,
      });
      await refresh();
      setMessage('珍贵合照已封存入档');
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
      await setSocialEntryTrashed(ports, { museumId: museum.id, entryId, trashed: toTrash });
      if (toTrash && selected?.id === entryId) setSelected(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const facts = [
    { label: '同行人物', value: entries.length },
    { label: '核心羁绊', value: entries.filter((e) => e.metadata.starredBond).length },
    { label: '共同经历', value: totalSharedCount },
    { label: '隐私边界', value: '仅本机私密' },
  ];

  return (
    <HallShell
      hall="social"
      index="19 · COMPANIONS & CONSTELLATION"
      title="同行者人物志"
      lead="重要的人，和你们一起做过的事。这里没有陌生人信息流与热度排行，只有保存在你本机的私人羁绊星轨与感谢信笺。"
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
            <div className="obj-wing-pills" role="tablist" aria-label="人物圈层筛选">
              <button
                type="button"
                role="tab"
                aria-selected={circleFilter === 'all'}
                className={`obj-pill${circleFilter === 'all' ? ' is-active' : ''}`}
                onClick={() => setCircleFilter('all')}
              >
                全部星轨 ({entries.length})
              </button>
              {SOCIAL_CIRCLES.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  role="tab"
                  aria-selected={circleFilter === c.code}
                  className={`obj-pill${circleFilter === c.code ? ' is-active' : ''}`}
                  onClick={() => setCircleFilter(c.code)}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="obj-view-tabs">
              <button type="button" className={`obj-tab${tab === 'constellation' ? ' is-active' : ''}`} onClick={() => setTab('constellation')}>
                羁绊星轨与席卡
              </button>
              <button type="button" className={`obj-tab${tab === 'catalog' ? ' is-active' : ''}`} onClick={() => setTab('catalog')}>
                15 个同行角色灵感
              </button>
              <button type="button" className={`obj-tab${tab === 'trash' ? ' is-active' : ''}`} onClick={() => setTab('trash')}>
                回收站 ({trashed.length})
              </button>
              <button type="button" className="btn btn--primary" onClick={() => setComposerOpen(true)}>
                + 记录重要的人
              </button>
            </div>
          </div>

          {message ? <p className="notice" role="status">{message}</p> : null}
          {error ? <p className="error" role="alert">{error}</p> : null}

          {tab === 'constellation' ? (
            loading ? (
              <p className="muted" role="status">正在展开人物羁绊星轨…</p>
            ) : entries.length === 0 ? (
              <section className="obj-empty-stage">
                <span className="obj-empty-kicker">19 · PRIVATE BOND CONSTELLATION</span>
                <h2>你的生命星轨正等待点亮第一颗同行星辰</h2>
                <p>记下家人、十年老友、点醒过你的良师或陪你看世界的旅伴。所有人物与共同经历仅保存在这台设备上。</p>
                <div className="obj-empty-actions">
                  <button type="button" className="btn btn--primary" onClick={() => setComposerOpen(true)}>
                    + 写下第一位重要的人
                  </button>
                  <button type="button" className="btn btn--quiet" onClick={() => setTab('catalog')}>
                    浏览 15 个同行角色灵感 →
                  </button>
                </div>
              </section>
            ) : (
              <div className="sc-stage-grid">
                <SocialConstellationOrbit
                  entries={entries}
                  selectedId={selected?.id ?? null}
                  onSelect={(entry) => setSelected(entry)}
                />
                <div className="sc-cards-col">
                  {visibleEntries.map((person) => (
                    <article key={person.id} className="ws-card">
                      <div className="ws-card-top">
                        <span className="ws-source-pill">{SOCIAL_CIRCLE_LABELS[person.metadata.circle]}</span>
                        <span className="ws-status-pill">
                          {person.metadata.starredBond ? '✦ 核心羁绊' : person.metadata.relationLabel}
                        </span>
                      </div>
                      <h3 className="ws-card-title">{person.name}</h3>
                      {person.metadata.cityOrBond ? <p className="ws-card-note">{person.metadata.cityOrBond}</p> : null}
                      {person.metadata.gratitudeNote ? (
                        <p className="ws-card-why">“{person.metadata.gratitudeNote}”</p>
                      ) : null}
                      <div className="ws-card-foot">
                        <small>
                          {person.metadata.metEraOrYear || person.metadata.relationLabel}
                          {person.metadata.sharedMemories.length > 0 ? ` · ${person.metadata.sharedMemories.length} 段共同经历` : ''}
                        </small>
                        <button type="button" className="btn btn--quiet" onClick={() => setSelected(person)}>
                          打开人物席卡 →
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )
          ) : null}

          {tab === 'catalog' ? (
            <section className="obj-catalog-section">
              <header className="obj-section-head">
                <h2>15 个生命同行角色灵感</h2>
                <p>从家人至亲、十年挚友、恩师同僚到旅伴球友，一键采用后可改为你生命中那个具体的人。</p>
              </header>
              <div className="ws-grid">
                {SOCIAL_LIBRARY.map((item) => {
                  const collected = collectedIds.has(item.id);
                  return (
                    <article key={item.id} className="ws-card">
                      <div className="ws-card-top">
                        <span className="ws-source-pill">{SOCIAL_CIRCLE_LABELS[item.circle]}</span>
                        <span className="ws-status-pill">{item.relationLabel}</span>
                      </div>
                      <h3 className="ws-card-title">{item.name}</h3>
                      <p className="ws-card-why">{item.gratitudeNote}</p>
                      <div className="ws-card-foot">
                        <small>{item.cityOrBond}</small>
                        <button
                          type="button"
                          className={collected ? 'btn btn--quiet' : 'btn btn--primary'}
                          disabled={busy || !museum}
                          onClick={() => { void collectTemplate(item); }}
                        >
                          {collected ? '已在星轨中 · 查看' : '+ 请入星轨'}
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
              <h2>人物席卡回收站</h2>
              {trashed.length === 0 ? (
                <p className="muted">回收站目前为空。</p>
              ) : (
                <ul className="trash-list">
                  {trashed.map((item) => (
                    <li key={item.id}>
                      <span>{SOCIAL_CIRCLE_LABELS[item.metadata.circle]} · {item.name}</span>
                      <button
                        type="button"
                        className="btn btn--quiet"
                        disabled={busy}
                        onClick={() => { void handleTrash(item.id, false); }}
                      >
                        恢复席卡
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}
        </div>
      )}

      {/* Person Detail Modal */}
      {selected ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => { if (e.target === e.currentTarget) setSelected(null); }}
        >
          <section className="modal-sheet ev-detail-modal" role="dialog" aria-modal="true" aria-label={selected.name}>
            <div className="obj-detail-head">
              <div>
                <span className="obj-empty-kicker">
                  19 · {SOCIAL_CIRCLE_LABELS[selected.metadata.circle]} · {selected.metadata.relationLabel}
                </span>
                <h2>{selected.name}</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setSelected(null)}>关闭</button>
            </div>

            <dl className="obj-spec-list">
              <div><dt>相识时期</dt><dd>{selected.metadata.metEraOrYear ?? '珍贵岁月'}</dd></div>
              <div><dt>共同纽带</dt><dd>{selected.metadata.cityOrBond ?? selected.metadata.relationLabel}</dd></div>
            </dl>

            {selected.metadata.gratitudeNote ? (
              <blockquote className="ev-detail-quote">「{selected.metadata.gratitudeNote}」</blockquote>
            ) : null}
            {selected.story ? <p className="obj-detail-story">{selected.story}</p> : null}

            <div className="obj-detail-actions" style={{ marginBottom: '1rem' }}>
              <button type="button" className="btn btn--quiet" disabled={busy} onClick={() => photoInputRef.current?.click()}>
                + 上传珍贵合照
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

            {selected.media.length > 0 ? (
              <div className="obj-photo-strip">
                {selected.media.map((m) => (
                  <SocialMediaThumb
                    key={m.assetId}
                    assetId={m.assetId}
                    alt={selected.name}
                    onOpen={(url) => setLightbox({ items: [{ url, title: selected.name }], index: 0 })}
                  />
                ))}
              </div>
            ) : null}

            {crossHallSharedForSelected.length > 0 ? (
              <div className="obj-provenance-box" style={{ marginBottom: '1rem' }}>
                <h3>跨馆自动共鸣记录（零重复引用）</h3>
                <ul className="obj-step-list">
                  {crossHallSharedForSelected.map((m) => (
                    <li key={m.id}>
                      <div>
                        <small>{m.hall}</small>
                        <strong>{m.title}</strong>
                      </div>
                      <Link href={m.href} className="text-link">前往查看 ↗</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="obj-provenance-box">
              <h3>我们一起做过的事（共同经历）</h3>
              {selected.metadata.sharedMemories.length === 0 ? (
                <p className="muted">记下一起去过的远方、吃过的宵夜或并肩度过的重要时刻。</p>
              ) : (
                <ul className="obj-step-list">
                  {selected.metadata.sharedMemories.map((sm) => (
                    <li key={sm.id}>
                      <div>
                        <small>{sm.dateLabel}{sm.hallHint ? ` · ${sm.hallHint}` : ''}</small>
                        <strong>{sm.title}</strong>
                        {sm.note ? <p>{sm.note}</p> : null}
                      </div>
                      <button
                        type="button"
                        className="btn btn--quiet"
                        disabled={busy}
                        onClick={() => { void handleRemoveShared(selected.id, sm.id); }}
                      >
                        删除
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <form className="obj-step-form" onSubmit={(e) => { void handleAddShared(e); }}>
                <input type="date" value={smDate} onChange={(e) => setSmDate(e.target.value)} aria-label="共同经历日期" />
                <input
                  type="text"
                  value={smTitle}
                  onChange={(e) => setSmTitle(e.target.value)}
                  placeholder="例如：一起跨年看烟花 / 雨中徒步"
                  maxLength={120}
                  required
                />
                <input
                  type="text"
                  value={smHall}
                  onChange={(e) => setSmHall(e.target.value)}
                  placeholder="关联领域（如：旅游 / 音乐现场，可选）"
                  maxLength={32}
                />
                <button type="submit" className="btn btn--primary" disabled={busy || !smTitle.trim()}>
                  + 记录共同经历
                </button>
              </form>
            </div>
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
          <section className="modal-sheet obj-composer-modal" role="dialog" aria-modal="true" aria-label="记录重要的人">
            <div className="obj-detail-head">
              <div>
                <span className="obj-empty-kicker">NEW COMPANION CARD</span>
                <h2>把一位重要的人写进人物志</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setComposerOpen(false)}>取消</button>
            </div>
            <form className="obj-form" onSubmit={(e) => { void handleCreate(e); }}>
              <div className="obj-form-row">
                <label>
                  称呼或姓名 *
                  <input type="text" value={fName} onChange={(e) => setFName(e.target.value)} placeholder="例如：阿川 / 外婆 / 林老师" maxLength={80} required />
                </label>
                <label>
                  关系圈层
                  <select
                    value={fCircle}
                    onChange={(e) => {
                      const next = e.target.value as SocialCircle;
                      setFCircle(next);
                      setFRelLabel(SOCIAL_CIRCLE_LABELS[next]);
                    }}
                  >
                    {SOCIAL_CIRCLES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                  </select>
                </label>
              </div>
              <div className="obj-form-row obj-form-row--3">
                <label>
                  具体关系标签
                  <input type="text" value={fRelLabel} onChange={(e) => setFRelLabel(e.target.value)} placeholder="例如：十年挚友" maxLength={40} />
                </label>
                <label>
                  相识年代 / 年份
                  <input type="text" value={fEra} onChange={(e) => setFEra(e.target.value)} placeholder="例如：2016 大学" maxLength={40} />
                </label>
                <label>
                  城市或共同纽带
                  <input type="text" value={fBond} onChange={(e) => setFBond(e.target.value)} placeholder="例如：徒步与摄影搭档" maxLength={60} />
                </label>
              </div>
              <label>
                想对 TA 留存的一句感谢或印记
                <input type="text" value={fGratitude} onChange={(e) => setFGratitude(e.target.value)} maxLength={300} placeholder="是什么让这段关系在你的生命里不可替代？" />
              </label>
              <label>
                相识与相处的故事（可选）
                <textarea rows={3} value={fStory} onChange={(e) => setFStory(e.target.value)} maxLength={12000} />
              </label>
              <label className="obj-checkbox-label">
                <input type="checkbox" checked={fStarred} onChange={(e) => setFStarred(e.target.checked)} />
                <span>设为「核心羁绊」（在星轨图中与中心连线点亮）</span>
              </label>
              <div className="obj-form-foot">
                <button type="submit" className="btn btn--primary" disabled={busy || !fName.trim()}>
                  {busy ? '正在建档…' : '点亮星轨席卡'}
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
