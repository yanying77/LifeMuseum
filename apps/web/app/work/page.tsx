'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  addWorkProject,
  importWorkMedia,
  listWorkEntries,
  removeWorkProject,
  saveWorkEntry,
  setWorkEntryTrashed,
  type WorkEntry,
} from '@lifemuseum/application';
import {
  WORK_INDUSTRIES,
  WORK_STAGES,
  WORK_STAGE_LABELS,
  type WorkBadgePalette,
  type WorkStage,
} from '@lifemuseum/domain';
import { HallShell } from '../../src/museum/hall-shell';
import { useMuseum } from '../../src/museum/museum-provider';
import { getWebStore } from '../../src/museum/store-singleton';
import { createWebHallsV9Ports } from '../../src/museum/halls-v9-ports';
import { WORK_LIBRARY, type CuratedWorkTemplate } from '../../src/museum/work-library';
import { WorkCredentialCard } from '../../src/museum/work-badge';
import { MuseumLightbox, type LightboxItem } from '../../src/museum/museum-lightbox';
import { readMediaBlob, webMediaFiles } from '../../src/storage/web-media-files';
import { triggerLightBurst } from '../../src/museum/light-burst';

const PALETTES: readonly { code: WorkBadgePalette; label: string }[] = [
  { code: 'brass', label: '拉丝黄铜' },
  { code: 'cobalt', label: '深海钴蓝' },
  { code: 'emerald', label: '松石暗绿' },
  { code: 'slate', label: '钛灰岩板' },
  { code: 'burgundy', label: '丝绒酒红' },
  { code: 'ivory', label: '象牙棉纸' },
];

function WorkMediaThumb({ assetId, alt, onOpen }: { assetId: string; alt: string; onOpen: (url: string) => void }) {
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
  if (!url) return <div className="obj-photo-placeholder">读取影像…</div>;
  return (
    <button type="button" className="obj-photo-btn" onClick={() => onOpen(url)}>
      <img src={url} alt={alt} />
    </button>
  );
}

export default function WorkHallPage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const [entries, setEntries] = useState<readonly WorkEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly WorkEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<'chapters' | 'projects' | 'catalog' | 'trash'>('chapters');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<WorkEntry | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ items: readonly LightboxItem[]; index: number } | null>(null);

  // Composer form
  const [fTitle, setFTitle] = useState('');
  const [fOrg, setFOrg] = useState('');
  const [fRole, setFRole] = useState('');
  const [fIndustry, setFIndustry] = useState<string>(WORK_INDUSTRIES[0]);
  const [fStage, setFStage] = useState<WorkStage>('full_time');
  const [fCity, setFCity] = useState('');
  const [fStart, setFStart] = useState('2025-01');
  const [fEnd, setFEnd] = useState('');
  const [fCurrent, setFCurrent] = useState(true);
  const [fPalette, setFPalette] = useState<WorkBadgePalette>('brass');
  const [fHighlight, setFHighlight] = useState('');
  const [fReflection, setFReflection] = useState('');

  // Nested project form
  const [pName, setPName] = useState('');
  const [pYear, setPYear] = useState(String(new Date().getFullYear()));
  const [pOutcome, setPOutcome] = useState('');
  const photoInputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createWebHallsV9Ports(await getWebStore());
    const [active, removed] = await Promise.all([
      listWorkEntries(ports, museum.id),
      listWorkEntries(ports, museum.id, { trashed: true }),
    ]);
    setEntries(active);
    setTrashed(removed);
    setSelected((prev) => (prev ? active.find((e) => e.id === prev.id) ?? null : null));
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取职业档案失败');
      setLoading(false);
    });
  }, [museumStatus, museum, refresh]);

  const visibleEntries = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('zh-CN');
    if (!needle) return entries;
    return entries.filter((e) =>
      [
        e.title,
        e.metadata.organization ?? '',
        e.metadata.roleTitle,
        e.metadata.industry,
        e.metadata.highlightAchievement ?? '',
        e.reflection ?? '',
        ...e.metadata.projects.map((p) => p.name),
      ].join(' ').toLocaleLowerCase('zh-CN').includes(needle),
    );
  }, [entries, query]);

  const allProjects = useMemo(
    () => entries.flatMap((entry) => entry.metadata.projects.map((proj) => ({ entry, proj }))),
    [entries],
  );

  const collectedIds = useMemo(
    () => new Set(entries.map((e) => e.metadata.catalogId).filter(Boolean)),
    [entries],
  );

  async function collectTemplate(item: CuratedWorkTemplate) {
    if (!museum || busy) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createWebHallsV9Ports(await getWebStore());
      const saved = await saveWorkEntry(ports, {
        museumId: museum.id,
        catalogId: item.id,
        title: item.title,
        organization: item.organization,
        roleTitle: item.roleTitle,
        industry: item.industry,
        stage: item.stage,
        cityOrMode: item.cityOrMode,
        periodStart: String(new Date().getFullYear()),
        current: item.stage !== 'completed',
        palette: item.palette,
        highlightAchievement: item.highlightAchievement,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      await refresh();
      setSelected(saved);
      setMessage(`已将职业篇章「${item.title}」建档`);
      triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.34, ['#f3cc82', '#84baff', '#6ee4ba']);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '收录失败');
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
      const saved = await saveWorkEntry(ports, {
        museumId: museum.id,
        title: fTitle.trim(),
        organization: fOrg.trim() || null,
        roleTitle: fRole.trim() || fTitle.trim(),
        industry: fIndustry,
        stage: fStage,
        cityOrMode: fCity.trim() || null,
        periodStart: fStart.trim() || null,
        periodEnd: fCurrent ? null : (fEnd.trim() || null),
        current: fCurrent,
        palette: fPalette,
        highlightAchievement: fHighlight.trim() || null,
        reflection: fReflection.trim() || null,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      await refresh();
      setComposerOpen(false);
      setTab('chapters');
      setSelected(saved);
      setFTitle('');
      setFOrg('');
      setFRole('');
      setFHighlight('');
      setFReflection('');
      setMessage(`职业篇章「${saved.title}」已镌刻工牌`);
      triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.32, ['#f3cc82', '#fff2d0', '#84baff']);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddProject(event: FormEvent) {
    event.preventDefault();
    if (!museum || !selected || !pName.trim() || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV9Ports(await getWebStore());
      await addWorkProject(ports, {
        museumId: museum.id,
        entryId: selected.id,
        name: pName.trim(),
        yearOrPeriod: pYear.trim() || null,
        outcome: pOutcome.trim() || null,
      });
      setPName('');
      setPOutcome('');
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveProject(entryId: string, projectId: string) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV9Ports(await getWebStore());
      await removeWorkProject(ports, { museumId: museum.id, entryId, projectId });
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
      await importWorkMedia(ports, {
        museumId: museum.id,
        entryId: selected.id,
        source: file,
        files: webMediaFiles,
        caption: selected.title,
      });
      await refresh();
      setMessage('已绑定工牌 / 项目纪念影像');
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
      await setWorkEntryTrashed(ports, { museumId: museum.id, entryId, trashed: toTrash });
      if (toTrash && selected?.id === entryId) setSelected(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const facts = [
    { label: '职业篇章', value: entries.length },
    { label: '在任阶段', value: entries.filter((e) => e.metadata.current).length },
    { label: '代表项目', value: allProjects.length },
    { label: '涉足行业', value: new Set(entries.map((e) => e.metadata.industry)).size },
  ];

  return (
    <HallShell
      hall="work"
      index="16 · WORK & CRAFT CHRONICLE"
      title="职业编年馆"
      lead="做过的事、正在做的事与倾注过心血的项目——不是写给别人的简历，而是留给自己的造物履迹。"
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
                { id: 'chapters', label: `职业工牌墙 (${entries.length})` },
                { id: 'projects', label: `代表交付项目 (${allProjects.length})` },
                { id: 'catalog', label: '18 个职业篇章灵感' },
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
              + 镌刻新职业篇章
            </button>
          </div>

          <div className="obj-search-row">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="检索组织、职位、行业、代表项目或职业感悟…"
              aria-label="检索职业篇章"
              className="obj-search-input"
            />
          </div>

          {message ? <p className="notice" role="status">{message}</p> : null}
          {error ? <p className="error" role="alert">{error}</p> : null}

          {tab === 'chapters' ? (
            loading ? (
              <p className="muted" role="status">正在整理职业编年档案…</p>
            ) : visibleEntries.length === 0 ? (
              <section className="obj-empty-stage">
                <span className="obj-empty-kicker">16 · CAREER & CRAFT ARCHIVE</span>
                <h2>你的职业工牌架正在静候第一枚铭牌</h2>
                <p>从第一份青涩实习、当前倾力投入的事业，到业余独立创作与间隔充电期，每一段造物时光都算数。</p>
                <div className="obj-empty-actions">
                  <button type="button" className="btn btn--primary" onClick={() => setComposerOpen(true)}>
                    + 镌刻第一段职业篇章
                  </button>
                  <button type="button" className="btn btn--quiet" onClick={() => setTab('catalog')}>
                    浏览 18 个职业篇章模板 →
                  </button>
                </div>
              </section>
            ) : (
              <div className="obj-grid">
                {visibleEntries.map((entry) => {
                  const period = [entry.metadata.periodStart, entry.metadata.current ? '至今' : entry.metadata.periodEnd]
                    .filter(Boolean)
                    .join(' — ');
                  return (
                    <article key={entry.id} className="obj-card">
                      <button type="button" className="obj-card-trigger" onClick={() => setSelected(entry)}>
                        <WorkCredentialCard
                          title={entry.title}
                          organization={entry.metadata.organization}
                          roleTitle={entry.metadata.roleTitle}
                          industry={entry.metadata.industry}
                          stage={entry.metadata.stage}
                          periodLabel={period}
                          cityOrMode={entry.metadata.cityOrMode}
                          projectCount={entry.metadata.projects.length}
                          current={entry.metadata.current}
                          palette={entry.metadata.palette}
                        />
                        {entry.metadata.highlightAchievement ? (
                          <p className="obj-card-story">{entry.metadata.highlightAchievement}</p>
                        ) : null}
                      </button>
                    </article>
                  );
                })}
              </div>
            )
          ) : null}

          {tab === 'projects' ? (
            <section className="obj-provenance-board">
              <header className="obj-section-head">
                <h2>代表项目与关键交付展台</h2>
                <p>点击任意职业工牌即可在其中归档你亲手推进过的代表项目与成果。</p>
              </header>
              {allProjects.length === 0 ? (
                <p className="muted">尚无项目记录。打开任意职业工牌详情即可添加代表交付项目。</p>
              ) : (
                <ol className="obj-timeline-list">
                  {allProjects.map(({ entry, proj }) => (
                    <li key={proj.id} className="obj-timeline-item">
                      <span className="obj-timeline-date">{proj.yearOrPeriod || '项目交付'}</span>
                      <div className="obj-timeline-body">
                        <div className="obj-timeline-top">
                          <span className="obj-badge">{entry.metadata.organization || entry.title}</span>
                          <button type="button" className="text-link" onClick={() => setSelected(entry)}>
                            查看所属篇章
                          </button>
                        </div>
                        <strong>{proj.name}</strong>
                        {proj.outcome ? <p>{proj.outcome}</p> : null}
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
                <h2>18 个职业与造物篇章模板</h2>
                <p>涵盖实习起步、研发设计、科研教育、医疗守护、独立创作与间隔充电期，一键建档后可补充具体单位、起止年月与代表项目。</p>
              </header>
              <div className="obj-catalog-grid">
                {WORK_LIBRARY.map((item) => {
                  const collected = collectedIds.has(item.id);
                  return (
                    <article key={item.id} className="obj-catalog-card">
                      <WorkCredentialCard
                        title={item.title}
                        organization={item.organization}
                        roleTitle={item.roleTitle}
                        industry={item.industry}
                        stage={item.stage}
                        cityOrMode={item.cityOrMode}
                        palette={item.palette}
                        compact
                      />
                      <p className="obj-catalog-note">{item.highlightAchievement}</p>
                      <div className="obj-catalog-foot">
                        <small>{item.industry}</small>
                        <button
                          type="button"
                          className={collected ? 'btn btn--quiet' : 'btn btn--primary'}
                          disabled={busy || !museum}
                          onClick={() => { void collectTemplate(item); }}
                        >
                          {collected ? '已建档 · 查看' : '+ 镌刻工牌'}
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
              <h2>职业篇章回收站</h2>
              {trashed.length === 0 ? (
                <p className="muted">回收站目前为空。</p>
              ) : (
                <ul className="trash-list">
                  {trashed.map((item) => (
                    <li key={item.id}>
                      <span>{WORK_STAGE_LABELS[item.metadata.stage]} · {item.title}</span>
                      <button
                        type="button"
                        className="btn btn--quiet"
                        disabled={busy}
                        onClick={() => { void handleTrash(item.id, false); }}
                      >
                        恢复档案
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
          <section className="modal-sheet obj-detail-modal" role="dialog" aria-modal="true" aria-label={selected.title}>
            <div className="obj-detail-head">
              <div>
                <span className="obj-empty-kicker">16 · CAREER CHAPTER DOSSIER</span>
                <h2>{selected.title}</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setSelected(null)}>关闭</button>
            </div>

            <div className="obj-detail-grid">
              <div>
                <WorkCredentialCard
                  title={selected.title}
                  organization={selected.metadata.organization}
                  roleTitle={selected.metadata.roleTitle}
                  industry={selected.metadata.industry}
                  stage={selected.metadata.stage}
                  periodLabel={[selected.metadata.periodStart, selected.metadata.current ? '至今' : selected.metadata.periodEnd].filter(Boolean).join(' — ')}
                  cityOrMode={selected.metadata.cityOrMode}
                  projectCount={selected.metadata.projects.length}
                  current={selected.metadata.current}
                  palette={selected.metadata.palette}
                />
                <div className="obj-detail-actions">
                  <button
                    type="button"
                    className="btn btn--quiet"
                    disabled={busy}
                    onClick={() => photoInputRef.current?.click()}
                  >
                    + 上传工牌 / 作品照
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
                  <div><dt>组织 / 工作室</dt><dd>{selected.metadata.organization ?? '个人独立'}</dd></div>
                  <div><dt>角色 / 职位</dt><dd>{selected.metadata.roleTitle}</dd></div>
                  <div><dt>所属行业</dt><dd>{selected.metadata.industry}</dd></div>
                  <div><dt>职业阶段</dt><dd>{WORK_STAGE_LABELS[selected.metadata.stage]}</dd></div>
                </dl>

                {selected.metadata.highlightAchievement ? (
                  <blockquote className="ev-detail-quote">{selected.metadata.highlightAchievement}</blockquote>
                ) : null}
                {selected.reflection ? <p className="obj-detail-story">{selected.reflection}</p> : null}

                {selected.media.length > 0 ? (
                  <div className="obj-photo-strip">
                    {selected.media.map((m) => (
                      <WorkMediaThumb
                        key={m.assetId}
                        assetId={m.assetId}
                        alt={selected.title}
                        onOpen={(url) => setLightbox({ items: [{ url, title: selected.title }], index: 0 })}
                      />
                    ))}
                  </div>
                ) : null}

                <div className="obj-provenance-box">
                  <h3>代表项目与关键成果</h3>
                  {selected.metadata.projects.length === 0 ? (
                    <p className="muted">尚无项目条目，记下一件这段时期最让你自豪的交付吧。</p>
                  ) : (
                    <ul className="obj-step-list">
                      {selected.metadata.projects.map((p) => (
                        <li key={p.id}>
                          <div>
                            {p.yearOrPeriod ? <small>{p.yearOrPeriod}</small> : null}
                            <strong>{p.name}</strong>
                            {p.outcome ? <p>{p.outcome}</p> : null}
                          </div>
                          <button
                            type="button"
                            className="btn btn--quiet"
                            disabled={busy}
                            onClick={() => { void handleRemoveProject(selected.id, p.id); }}
                          >
                            删除
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <form className="obj-step-form" onSubmit={(e) => { void handleAddProject(e); }}>
                    <input
                      type="text"
                      value={pYear}
                      onChange={(e) => setPYear(e.target.value)}
                      placeholder="年份或周期"
                      maxLength={40}
                    />
                    <input
                      type="text"
                      value={pName}
                      onChange={(e) => setPName(e.target.value)}
                      placeholder="项目名称 *"
                      maxLength={100}
                      required
                    />
                    <input
                      type="text"
                      value={pOutcome}
                      onChange={(e) => setPOutcome(e.target.value)}
                      placeholder="关键成果或收获（可选）"
                      maxLength={240}
                    />
                    <button type="submit" className="btn btn--primary" disabled={busy || !pName.trim()}>
                      + 添加项目
                    </button>
                  </form>
                </div>
              </div>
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
          <section className="modal-sheet obj-composer-modal" role="dialog" aria-modal="true" aria-label="镌刻新职业篇章">
            <div className="obj-detail-head">
              <div>
                <span className="obj-empty-kicker">NEW CAREER CHAPTER</span>
                <h2>镌刻一段新的职业或造物篇章</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setComposerOpen(false)}>取消</button>
            </div>
            <form className="obj-form" onSubmit={(e) => { void handleCreate(e); }}>
              <label>
                篇章标题 *
                <input
                  type="text"
                  value={fTitle}
                  onChange={(e) => setFTitle(e.target.value)}
                  placeholder="例如：星海工作室 · 独立游戏制作人 / 第一份研发实习"
                  maxLength={160}
                  required
                />
              </label>
              <div className="obj-form-row">
                <label>
                  组织 / 公司 / 工作室
                  <input type="text" value={fOrg} onChange={(e) => setFOrg(e.target.value)} placeholder="可选" maxLength={100} />
                </label>
                <label>
                  职位 / 角色
                  <input type="text" value={fRole} onChange={(e) => setFRole(e.target.value)} placeholder="例如：主创设计师" maxLength={100} />
                </label>
              </div>
              <div className="obj-form-row obj-form-row--3">
                <label>
                  所属行业
                  <select value={fIndustry} onChange={(e) => setFIndustry(e.target.value)}>
                    {WORK_INDUSTRIES.map((ind) => <option key={ind} value={ind}>{ind}</option>)}
                  </select>
                </label>
                <label>
                  职业阶段
                  <select value={fStage} onChange={(e) => setFStage(e.target.value as WorkStage)}>
                    {WORK_STAGES.map((st) => <option key={st.code} value={st.code}>{st.label}</option>)}
                  </select>
                </label>
                <label>
                  城市 / 办公方式
                  <input type="text" value={fCity} onChange={(e) => setFCity(e.target.value)} placeholder="例如：上海 / 远程" maxLength={60} />
                </label>
              </div>
              <div className="obj-form-row obj-form-row--3">
                <label>
                  开始年月
                  <input type="text" value={fStart} onChange={(e) => setFStart(e.target.value)} placeholder="2024-03" maxLength={32} />
                </label>
                <label>
                  结束年月
                  <input type="text" value={fEnd} onChange={(e) => setFEnd(e.target.value)} placeholder="至今则留空" disabled={fCurrent} maxLength={32} />
                </label>
                <label>
                  工牌色调
                  <select value={fPalette} onChange={(e) => setFPalette(e.target.value as WorkBadgePalette)}>
                    {PALETTES.map((p) => <option key={p.code} value={p.code}>{p.label}</option>)}
                  </select>
                </label>
              </div>
              <label className="obj-checkbox-label">
                <input type="checkbox" checked={fCurrent} onChange={(e) => setFCurrent(e.target.checked)} />
                <span>这是我当前正在进行的事业篇章</span>
              </label>
              <label>
                最具代表性的一项突破或收获
                <input type="text" value={fHighlight} onChange={(e) => setFHighlight(e.target.value)} maxLength={240} placeholder="一句话总结这段经历带给你的成长" />
              </label>
              <label>
                详细手记
                <textarea rows={3} value={fReflection} onChange={(e) => setFReflection(e.target.value)} maxLength={12000} placeholder="记下入职第一天、难忘的队友或转折时刻…" />
              </label>
              <div className="obj-form-foot">
                <button type="submit" className="btn btn--primary" disabled={busy || !fTitle.trim()}>
                  {busy ? '正在建档…' : '保存并镌刻工牌'}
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
