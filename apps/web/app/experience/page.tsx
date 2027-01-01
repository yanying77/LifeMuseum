'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  listExperienceEntries,
  listProjectedExperiences,
  saveExperienceEntry,
  setExperienceEntryTrashed,
  type ExperienceEntry,
  type ProjectedExperienceItem,
} from '@lifemuseum/application';
import {
  EXPERIENCE_KINDS,
  EXPERIENCE_KIND_LABELS,
  type ExperienceKind,
} from '@lifemuseum/domain';
import { HallShell } from '../../src/museum/hall-shell';
import { useMuseum } from '../../src/museum/museum-provider';
import { getWebStore } from '../../src/museum/store-singleton';
import { createWebExperienceProjectionPorts, createWebHallsV9Ports } from '../../src/museum/halls-v9-ports';
import { EXPERIENCE_LIBRARY, type CuratedExperiencePrompt } from '../../src/museum/experience-library';
import { triggerLightBurst } from '../../src/museum/light-burst';

export default function ExperienceHallPage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const [projected, setProjected] = useState<readonly ProjectedExperienceItem[]>([]);
  const [nativeEntries, setNativeEntries] = useState<readonly ExperienceEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly ExperienceEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [kindFilter, setKindFilter] = useState<'all' | ExperienceKind>('all');
  const [tab, setTab] = useState<'monuments' | 'prompts' | 'trash'>('monuments');
  const [composerOpen, setComposerOpen] = useState(false);

  // Composer state
  const [fTitle, setFTitle] = useState('');
  const [fKind, setFKind] = useState<ExperienceKind>('pivotal_node');
  const [fEra, setFEra] = useState('');
  const [fDate, setFDate] = useState(String(new Date().getFullYear()));
  const [fPlace, setFPlace] = useState('');
  const [fTakeaway, setFTakeaway] = useState('');
  const [fStory, setFStory] = useState('');

  const refresh = useCallback(async () => {
    if (!museum) return;
    const handle = await getWebStore();
    const v9 = createWebHallsV9Ports(handle);
    const proj = createWebExperienceProjectionPorts(handle);
    const [allProj, activeNative, removedNative] = await Promise.all([
      listProjectedExperiences(proj, museum.id),
      listExperienceEntries(v9, museum.id),
      listExperienceEntries(v9, museum.id, { trashed: true }),
    ]);
    setProjected(allProj);
    setNativeEntries(activeNative);
    setTrashed(removedNative);
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取人生经历碑文失败');
      setLoading(false);
    });
  }, [museumStatus, museum, refresh]);

  const visibleItems = useMemo(
    () => (kindFilter === 'all' ? projected : projected.filter((p) => p.experienceKind === kindFilter)),
    [projected, kindFilter],
  );

  const crossHallCount = useMemo(
    () => projected.filter((p) => p.sourceKind !== 'native').length,
    [projected],
  );

  const savedCatalogIds = useMemo(
    () => new Set(nativeEntries.map((e) => e.metadata.catalogId).filter(Boolean)),
    [nativeEntries],
  );

  async function adoptPrompt(item: CuratedExperiencePrompt) {
    if (!museum || busy) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createWebHallsV9Ports(await getWebStore());
      await saveExperienceEntry(ports, {
        museumId: museum.id,
        catalogId: item.id,
        title: item.title,
        experienceKind: item.experienceKind,
        chapterOrEra: item.chapterOrEra,
        dateOrYearLabel: String(new Date().getFullYear()),
        takeaway: item.takeaway,
        story: item.takeaway,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      await refresh();
      setTab('monuments');
      setMessage(`已镌刻人生碑文「${item.title}」`);
      triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.34, ['#f3cc82', '#9fd2ff', '#6ee4ba']);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存失败');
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
      const saved = await saveExperienceEntry(ports, {
        museumId: museum.id,
        title: fTitle.trim(),
        experienceKind: fKind,
        chapterOrEra: fEra.trim() || null,
        dateOrYearLabel: fDate.trim() || null,
        placeLabel: fPlace.trim() || null,
        takeaway: fTakeaway.trim() || null,
        story: fStory.trim() || null,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      await refresh();
      setComposerOpen(false);
      setTab('monuments');
      setFTitle('');
      setFEra('');
      setFPlace('');
      setFTakeaway('');
      setFStory('');
      setMessage(`已将「${saved.title}」刻入人生转折碑林`);
      triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.32, ['#f3cc82', '#fff4d4', '#9fd2ff']);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '创建失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleTrash(entryId: string, toTrash: boolean) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV9Ports(await getWebStore());
      await setExperienceEntryTrashed(ports, { museumId: museum.id, entryId, trashed: toTrash });
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const facts = [
    { label: '里程碑总数', value: projected.length },
    { label: '自建转折碑文', value: nativeEntries.length },
    { label: '跨馆自动投影', value: crossHallCount },
    { label: '第一次与突破', value: projected.filter((p) => p.experienceKind === 'first_time' || p.experienceKind === 'breakthrough').length },
  ];

  return (
    <HallShell
      hall="experience"
      index="21 · EXPERIENCES & TURNING POINTS"
      title="人生经历与转折馆"
      lead="改变过你的那些时刻——汇集人生第一次、重要节点、突破、低谷转折与阶段回顾，并与全馆流光时间长河无缝贯通。"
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
          {/* Bridge Banner between Hall 21 Curated Milestones (/experience) & Full Chronological River (/timeline) */}
          <section className="ex-bridge-banner">
            <div>
              <span className="obj-empty-kicker">21 · DUAL CURATION ENGINE · 零重复投影</span>
              <h2>里程碑碑林 × 全馆流光长河</h2>
              <p>
                本馆专事策展「第一次、转折与里程碑」（自动汇总大事记、职业篇章、白金成就、难忘仪式与圆梦时刻，不复制任何底层记录）；若想按年月日回看全部 22 馆的每一条日常明细，可随时切换至全馆时间长河。
              </p>
            </div>
            <div className="ws-beacon-actions">
              <button type="button" className="btn btn--primary" onClick={() => setComposerOpen(true)}>
                + 镌刻人生转折碑文
              </button>
              <Link href="/timeline" className="btn btn--quiet">
                切换至全馆流光时间线 →
              </Link>
            </div>
          </section>

          <div className="obj-toolbar">
            <div className="obj-wing-pills" role="tablist" aria-label="经历节点维度">
              <button
                type="button"
                role="tab"
                aria-selected={kindFilter === 'all' && tab === 'monuments'}
                className={`obj-pill${kindFilter === 'all' && tab === 'monuments' ? ' is-active' : ''}`}
                onClick={() => { setTab('monuments'); setKindFilter('all'); }}
              >
                全部节点 ({projected.length})
              </button>
              {EXPERIENCE_KINDS.map((k) => (
                <button
                  key={k.code}
                  type="button"
                  role="tab"
                  aria-selected={kindFilter === k.code && tab === 'monuments'}
                  className={`obj-pill${kindFilter === k.code && tab === 'monuments' ? ' is-active' : ''}`}
                  onClick={() => { setTab('monuments'); setKindFilter(k.code); }}
                >
                  {k.label}
                </button>
              ))}
            </div>

            <div className="obj-view-tabs">
              <button type="button" className={`obj-tab${tab === 'monuments' ? ' is-active' : ''}`} onClick={() => setTab('monuments')}>
                人生碑林
              </button>
              <button type="button" className={`obj-tab${tab === 'prompts' ? ' is-active' : ''}`} onClick={() => setTab('prompts')}>
                16 个节点策展灵感
              </button>
              <button type="button" className={`obj-tab${tab === 'trash' ? ' is-active' : ''}`} onClick={() => setTab('trash')}>
                回收站 ({trashed.length})
              </button>
            </div>
          </div>

          {message ? <p className="notice" role="status">{message}</p> : null}
          {error ? <p className="error" role="alert">{error}</p> : null}

          {tab === 'monuments' ? (
            loading ? (
              <p className="muted" role="status">正在汇聚人生里程碑投影…</p>
            ) : visibleItems.length === 0 ? (
              <section className="obj-empty-stage">
                <span className="obj-empty-kicker">21 · MONUMENTS OF BECOMING</span>
                <h2>这里将伫立改变过你人生走向的那些时刻</h2>
                <p>可以亲自刻下一段人生第一次或低谷转折，也可以从 16 个节点灵感中挑选；你在我馆、工作馆、游戏馆、活动馆与愿望馆点亮的重大里程碑也会自动汇聚于此。</p>
                <div className="obj-empty-actions">
                  <button type="button" className="btn btn--primary" onClick={() => setComposerOpen(true)}>
                    + 镌刻第一块人生碑文
                  </button>
                  <button type="button" className="btn btn--quiet" onClick={() => setTab('prompts')}>
                    浏览 16 个节点策展灵感 →
                  </button>
                </div>
              </section>
            ) : (
              <div className="ws-grid">
                {visibleItems.map((item) => (
                  <article key={item.id} className="ws-card ex-plaque-card">
                    <div className="ws-card-top">
                      <span className="ws-source-pill">{item.sourceBadge}</span>
                      <span className="ws-status-pill">
                        {EXPERIENCE_KIND_LABELS[item.experienceKind]} · {item.dateOrYearLabel}
                      </span>
                    </div>
                    <h3 className="ws-card-title">{item.title}</h3>
                    {item.subtitle ? <p className="ws-card-note">{item.subtitle}</p> : null}
                    {item.takeaway ? (
                      <div className="ws-fulfilled-seal">
                        <strong>回响与感悟</strong>
                        <p>{item.takeaway}</p>
                      </div>
                    ) : null}
                    <div className="ws-card-foot">
                      <small>{item.sortYear} 年度印记</small>
                      {item.nativeEntryId ? (
                        <button
                          type="button"
                          className="btn btn--quiet"
                          disabled={busy}
                          onClick={() => { void handleTrash(item.nativeEntryId!, true); }}
                        >
                          移入回收站
                        </button>
                      ) : (
                        <Link href={item.sourceRoute} className="ws-origin-link">
                          查看原专馆档案 ↗
                        </Link>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )
          ) : null}

          {tab === 'prompts' ? (
            <section className="obj-catalog-section">
              <header className="obj-section-head">
                <h2>16 个人生节点与转折策展灵感</h2>
                <p>涵盖人生第一次、重要分岔口、厚积薄发的突破、低谷重启与人生阶段回顾。</p>
              </header>
              <div className="ws-grid">
                {EXPERIENCE_LIBRARY.map((item) => {
                  const adopted = savedCatalogIds.has(item.id);
                  return (
                    <article key={item.id} className="ws-card">
                      <div className="ws-card-top">
                        <span className="ws-source-pill">{EXPERIENCE_KIND_LABELS[item.experienceKind]}</span>
                        <span className="ws-status-pill">{item.chapterOrEra}</span>
                      </div>
                      <h3 className="ws-card-title">{item.title}</h3>
                      <p className="ws-card-why">{item.takeaway}</p>
                      <div className="ws-card-foot">
                        <small>节点灵感</small>
                        <button
                          type="button"
                          className={adopted ? 'btn btn--quiet' : 'btn btn--primary'}
                          disabled={busy || adopted || !museum}
                          onClick={() => { void adoptPrompt(item); }}
                        >
                          {adopted ? '已镌刻入馆' : '+ 镌刻碑文'}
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
              <h2>经历碑文回收站</h2>
              {trashed.length === 0 ? (
                <p className="muted">回收站目前为空。</p>
              ) : (
                <ul className="trash-list">
                  {trashed.map((item) => (
                    <li key={item.id}>
                      <span>{EXPERIENCE_KIND_LABELS[item.metadata.experienceKind]} · {item.title}</span>
                      <button
                        type="button"
                        className="btn btn--quiet"
                        disabled={busy}
                        onClick={() => { void handleTrash(item.id, false); }}
                      >
                        恢复碑文
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}
        </div>
      )}

      {/* Composer Modal */}
      {composerOpen ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => { if (e.target === e.currentTarget) setComposerOpen(false); }}
        >
          <section className="modal-sheet obj-composer-modal" role="dialog" aria-modal="true" aria-label="镌刻人生转折碑文">
            <div className="obj-detail-head">
              <div>
                <span className="obj-empty-kicker">NEW LIFE MILESTONE PLAQUE</span>
                <h2>镌刻一块改变过你的人生碑文</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setComposerOpen(false)}>取消</button>
            </div>
            <form className="obj-form" onSubmit={(e) => { void handleCreate(e); }}>
              <label>
                经历标题 *
                <input type="text" value={fTitle} onChange={(e) => setFTitle(e.target.value)} maxLength={160} placeholder="例如：第一次独自搬去新城市定居 / 走过低谷重新出发的一年" required />
              </label>
              <div className="obj-form-row obj-form-row--3">
                <label>
                  节点维度
                  <select value={fKind} onChange={(e) => setFKind(e.target.value as ExperienceKind)}>
                    {EXPERIENCE_KINDS.map((k) => <option key={k.code} value={k.code}>{k.label}</option>)}
                  </select>
                </label>
                <label>
                  发生年份或日期
                  <input type="text" value={fDate} onChange={(e) => setFDate(e.target.value)} maxLength={32} placeholder="2024 或 2024-09-01" />
                </label>
                <label>
                  所属人生阶段
                  <input type="text" value={fEra} onChange={(e) => setFEra(e.target.value)} maxLength={60} placeholder="例如：大学毕业季 / 二十五岁" />
                </label>
              </div>
              <label>
                所在城市或地点（可选）
                <input type="text" value={fPlace} onChange={(e) => setFPlace(e.target.value)} maxLength={60} placeholder="例如：上海 / 川西高原" />
              </label>
              <label>
                这段经历留给你的最大感悟或改变
                <input type="text" value={fTakeaway} onChange={(e) => setFTakeaway(e.target.value)} maxLength={300} placeholder="多年之后回望，它教会了你什么？" />
              </label>
              <label>
                详细叙事（可选）
                <textarea rows={3} value={fStory} onChange={(e) => setFStory(e.target.value)} maxLength={12000} />
              </label>
              <div className="obj-form-foot">
                <button type="submit" className="btn btn--primary" disabled={busy || !fTitle.trim()}>
                  {busy ? '正在镌刻…' : '刻入人生碑林'}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </HallShell>
  );
}
