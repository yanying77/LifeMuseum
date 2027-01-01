'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  fulfillWishEntry,
  listProjectedWishes,
  listWishEntries,
  saveWishEntry,
  setWishEntryTrashed,
  type ProjectedWishItem,
  type WishEntry,
} from '@lifemuseum/application';
import {
  WISH_DIMENSIONS,
  WISH_DIMENSION_LABELS,
  WISH_PRIORITY_LABELS,
  WISH_STATUS_LABELS,
  type WishDimension,
  type WishPriority,
} from '@lifemuseum/domain';
import { HallShell } from '../../src/museum/hall-shell';
import { useMuseum } from '../../src/museum/museum-provider';
import { getWebStore } from '../../src/museum/store-singleton';
import { createWebHallsV8Ports, createWebWishProjectionPorts } from '../../src/museum/halls-v8-ports';
import { WISHES_LIBRARY, type CuratedWishInspiration } from '../../src/museum/wishes-library';
import { triggerLightBurst } from '../../src/museum/light-burst';

function formatShortDate(ts: number | null): string | null {
  if (!ts) return null;
  try {
    return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(ts));
  } catch {
    return null;
  }
}

export default function WishesHallPage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const [projected, setProjected] = useState<readonly ProjectedWishItem[]>([]);
  const [nativeEntries, setNativeEntries] = useState<readonly WishEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly WishEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [dimFilter, setDimFilter] = useState<'all' | WishDimension | 'fulfilled'>('all');
  const [tab, setTab] = useState<'beacon' | 'inspirations' | 'trash'>('beacon');
  const [composerOpen, setComposerOpen] = useState(false);
  const [fulfillTarget, setFulfillTarget] = useState<ProjectedWishItem | null>(null);
  const [fulfillNote, setFulfillNote] = useState('');

  // Composer form
  const [fTitle, setFTitle] = useState('');
  const [fDim, setFDim] = useState<WishDimension>('experience');
  const [fPriority, setFPriority] = useState<WishPriority>('north_star');
  const [fYear, setFYear] = useState(String(new Date().getFullYear() + 1));
  const [fWhy, setFWhy] = useState('');
  const [fNote, setFNote] = useState('');

  const refresh = useCallback(async () => {
    if (!museum) return;
    const handle = await getWebStore();
    const ports = createWebHallsV8Ports(handle);
    const projPorts = createWebWishProjectionPorts(handle);
    const [allProjected, nativeActive, nativeRemoved] = await Promise.all([
      listProjectedWishes(projPorts, museum.id),
      listWishEntries(ports, museum.id),
      listWishEntries(ports, museum.id, { trashed: true }),
    ]);
    setProjected(allProjected);
    setNativeEntries(nativeActive);
    setTrashed(nativeRemoved);
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取星愿灯塔失败');
      setLoading(false);
    });
  }, [museumStatus, museum, refresh]);

  const activeWishes = useMemo(
    () => projected.filter((w) => w.status !== 'fulfilled'),
    [projected],
  );
  const fulfilledWishes = useMemo(
    () => projected.filter((w) => w.status === 'fulfilled'),
    [projected],
  );
  const crossHallCount = useMemo(
    () => projected.filter((w) => w.sourceKind !== 'native').length,
    [projected],
  );

  const visibleItems = useMemo(() => {
    if (dimFilter === 'fulfilled') return fulfilledWishes;
    if (dimFilter === 'all') return activeWishes;
    return activeWishes.filter((w) => w.dimension === dimFilter);
  }, [activeWishes, fulfilledWishes, dimFilter]);

  const savedCatalogIds = useMemo(
    () => new Set(nativeEntries.map((e) => e.metadata.catalogId).filter(Boolean)),
    [nativeEntries],
  );

  const totalCount = projected.length;
  const fulfillRatio = totalCount > 0 ? fulfilledWishes.length / totalCount : 0;
  const ringCircumference = 2 * Math.PI * 46;

  async function adoptInspiration(item: CuratedWishInspiration) {
    if (!museum || busy) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = createWebHallsV8Ports(await getWebStore());
      await saveWishEntry(ports, {
        museumId: museum.id,
        catalogId: item.id,
        title: item.title,
        dimension: item.dimension,
        priority: item.priority,
        whyItMatters: item.whyItMatters,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      await refresh();
      setMessage(`已将「${item.title}」点亮为星愿`);
      triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.34, ['#f6d282', '#9fd2ff', '#ffffff']);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存星愿失败');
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
      const yr = Number.parseInt(fYear.trim(), 10);
      const saved = await saveWishEntry(ports, {
        museumId: museum.id,
        title: fTitle.trim(),
        dimension: fDim,
        priority: fPriority,
        targetYear: Number.isInteger(yr) ? yr : null,
        whyItMatters: fWhy.trim() || null,
        note: fNote.trim() || null,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      await refresh();
      setComposerOpen(false);
      setTab('beacon');
      setDimFilter('all');
      setFTitle('');
      setFWhy('');
      setFNote('');
      setMessage(`星愿「${saved.title}」已挂上灯塔`);
      triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.3, ['#f6d282', '#fff7dc', '#9fd2ff']);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '创建星愿失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmFulfill(event: FormEvent) {
    event.preventDefault();
    if (!museum || !fulfillTarget?.nativeEntryId || busy) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createWebHallsV8Ports(await getWebStore());
      await fulfillWishEntry(ports, {
        museumId: museum.id,
        entryId: fulfillTarget.nativeEntryId,
        fulfillmentNote: fulfillNote.trim() || null,
        fulfilled: true,
      });
      setMessage(`恭喜！星愿「${fulfillTarget.title}」已点亮归档，并保留当初许愿的印记`);
      setFulfillTarget(null);
      setFulfillNote('');
      await refresh();
      triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.35, ['#f6d282', '#6be4ba', '#fff5d6']);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '标记实现失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleCycleNativeStatus(item: ProjectedWishItem) {
    if (!museum || !item.nativeEntryId || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV8Ports(await getWebStore());
      if (item.status === 'fulfilled') {
        await fulfillWishEntry(ports, { museumId: museum.id, entryId: item.nativeEntryId, fulfilled: false });
      } else {
        await saveWishEntry(ports, {
          museumId: museum.id,
          entryId: item.nativeEntryId,
          title: item.title,
          status: item.status === 'dreaming' ? 'in_motion' : 'dreaming',
          timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
        });
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleTrash(entryId: string, toTrash: boolean) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV8Ports(await getWebStore());
      await setWishEntryTrashed(ports, { museumId: museum.id, entryId, trashed: toTrash });
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const facts = [
    { label: '待启星愿', value: activeWishes.length },
    { label: '跨馆同步', value: crossHallCount },
    { label: '已点亮实现', value: fulfilledWishes.length },
    { label: '自建人生愿', value: nativeEntries.length },
  ];

  return (
    <HallShell
      hall="wishes"
      index="22 · WISHES & CROSS-HALL BEACON"
      title="星愿灯塔馆"
      lead="所有还没发生、但你想让它发生的事。自动汇聚旅游想去、影视想看、书房想读、黑胶想听、游戏想玩与生命之光兴趣，绝不重复制造数据。"
      facts={facts}
      wide
      onQuickSaved={() => { void refresh(); }}
    >
      {museumStatus === 'onboarding' ? (
        <section className="panel">
          <p className="lead">尚未建馆。请先前往 <Link href="/" className="text-link">展馆大厅</Link> 开启你的人生博物馆。</p>
        </section>
      ) : (
        <div className="ws-layout">
          {/* Starlit Beacon Summary Hero */}
          <section className="ws-beacon-hero">
            <div className="ws-beacon-gauge" aria-hidden="true">
              <svg viewBox="0 0 112 112" width="112" height="112">
                <circle cx="56" cy="56" r="46" fill="none" stroke="rgba(246, 210, 130, 0.16)" strokeWidth="6" />
                <circle
                  cx="56"
                  cy="56"
                  r="46"
                  fill="none"
                  stroke="#f6d282"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringCircumference * (1 - fulfillRatio)}
                  transform="rotate(-90 56 56)"
                />
                <text x="56" y="53" textAnchor="middle" fill="#fff7e6" fontSize="22" fontWeight="600" fontFamily="Georgia, serif">
                  {fulfilledWishes.length}
                </text>
                <text x="56" y="71" textAnchor="middle" fill="rgba(246, 210, 130, 0.78)" fontSize="10">
                  已实现 / {totalCount}
                </text>
              </svg>
            </div>

            <div className="ws-beacon-copy">
              <span className="obj-empty-kicker">CROSS-HALL INTENT PROJECTION</span>
              <h2>全馆心愿在此汇成一条星河</h2>
              <p>
                在任意专馆标记的「想去 / 下一站 / 想看 / 想读 / 想听 / 想玩 / 感兴趣」都会实时投影至此；也可以在这里许下属于自己的「想拥有」与「人生体验」星愿，实现后一键点亮归档并永久保留最初许愿时的心境。
              </p>
              <div className="ws-beacon-actions">
                <button type="button" className="btn btn--primary" onClick={() => setComposerOpen(true)}>
                  + 许下一枚新星愿
                </button>
                <button
                  type="button"
                  className="btn btn--quiet"
                  onClick={() => setTab(tab === 'inspirations' ? 'beacon' : 'inspirations')}
                >
                  {tab === 'inspirations' ? '返回我的星愿灯塔' : '逛逛 24 个生命体验灵感 →'}
                </button>
              </div>
            </div>
          </section>

          <div className="obj-toolbar">
            <div className="obj-wing-pills" role="tablist" aria-label="愿望维度筛选">
              <button
                type="button"
                role="tab"
                aria-selected={dimFilter === 'all' && tab === 'beacon'}
                className={`obj-pill${dimFilter === 'all' && tab === 'beacon' ? ' is-active' : ''}`}
                onClick={() => { setTab('beacon'); setDimFilter('all'); }}
              >
                全部待启 ({activeWishes.length})
              </button>
              {WISH_DIMENSIONS.map((d) => {
                const cnt = activeWishes.filter((w) => w.dimension === d.code).length;
                return (
                  <button
                    key={d.code}
                    type="button"
                    role="tab"
                    aria-selected={dimFilter === d.code && tab === 'beacon'}
                    className={`obj-pill${dimFilter === d.code && tab === 'beacon' ? ' is-active' : ''}`}
                    onClick={() => { setTab('beacon'); setDimFilter(d.code); }}
                  >
                    {WISH_DIMENSION_LABELS[d.code]} ({cnt})
                  </button>
                );
              })}
              <button
                type="button"
                role="tab"
                aria-selected={dimFilter === 'fulfilled' && tab === 'beacon'}
                className={`obj-pill${dimFilter === 'fulfilled' && tab === 'beacon' ? ' is-active' : ''}`}
                onClick={() => { setTab('beacon'); setDimFilter('fulfilled'); }}
              >
                ★ 已实现 ({fulfilledWishes.length})
              </button>
            </div>

            <div className="obj-view-tabs">
              <button
                type="button"
                className={`obj-tab${tab === 'beacon' ? ' is-active' : ''}`}
                onClick={() => setTab('beacon')}
              >
                星愿墙
              </button>
              <button
                type="button"
                className={`obj-tab${tab === 'inspirations' ? ' is-active' : ''}`}
                onClick={() => setTab('inspirations')}
              >
                24 个体验灵感
              </button>
              <button
                type="button"
                className={`obj-tab${tab === 'trash' ? ' is-active' : ''}`}
                onClick={() => setTab('trash')}
              >
                回收站 ({trashed.length})
              </button>
            </div>
          </div>

          {message ? <p className="notice" role="status">{message}</p> : null}
          {error ? <p className="error" role="alert">{error}</p> : null}

          {tab === 'beacon' ? (
            loading ? (
              <p className="muted" role="status">正在汇聚各展厅星愿信号…</p>
            ) : visibleItems.length === 0 ? (
              <section className="obj-empty-stage">
                <span className="obj-empty-kicker">QUIET HORIZON</span>
                <h2>{dimFilter === 'fulfilled' ? '还没有已点亮归档的愿望' : '这一片星池目前还很安静'}</h2>
                <p>
                  {dimFilter === 'fulfilled'
                    ? '当你实现任何一枚人生星愿时，点击「点亮实现」即可将其珍藏进这里。'
                    : '可以在这里写下一件今年最想体验的事，或在旅游 / 影视 / 书房 / 游戏馆标记「想去 / 想看 / 想读 / 想玩」，它们会自动汇聚于此。'}
                </p>
                <div className="obj-empty-actions">
                  <button type="button" className="btn btn--primary" onClick={() => setComposerOpen(true)}>
                    + 许下一枚新星愿
                  </button>
                  <button type="button" className="btn btn--quiet" onClick={() => setTab('inspirations')}>
                    看看 24 个体验灵感 →
                  </button>
                </div>
              </section>
            ) : (
              <div className="ws-grid">
                {visibleItems.map((item) => (
                  <article
                    key={item.id}
                    className={`ws-card ws-card--${item.status}`}
                  >
                    <div className="ws-card-top">
                      <span className="ws-source-pill">{item.sourceBadge}</span>
                      <span className="ws-status-pill">
                        {item.status === 'fulfilled'
                          ? '★ 已实现'
                          : item.priority === 'north_star'
                            ? '✦ 北极星'
                            : WISH_STATUS_LABELS[item.status]}
                      </span>
                    </div>

                    <h3 className="ws-card-title">{item.title}</h3>
                    {item.subtitle ? <p className="ws-card-why">{item.subtitle}</p> : null}
                    {item.note ? <p className="ws-card-note">{item.note}</p> : null}

                    {item.status === 'fulfilled' ? (
                      <div className="ws-fulfilled-seal">
                        <strong>实现于 {formatShortDate(item.fulfilledAt) ?? '难忘的一天'}</strong>
                        {item.fulfillmentNote ? <p>“{item.fulfillmentNote}”</p> : null}
                      </div>
                    ) : null}

                    <div className="ws-card-foot">
                      <small>
                        {item.targetYear ? `目标 ${item.targetYear}` : WISH_DIMENSION_LABELS[item.dimension]}
                        {item.createdAt ? ` · 许于 ${formatShortDate(item.createdAt)}` : ''}
                      </small>

                      {item.sourceKind === 'native' && item.nativeEntryId ? (
                        <div className="ws-card-actions">
                          {item.status !== 'fulfilled' ? (
                            <>
                              <button
                                type="button"
                                className="btn btn--quiet"
                                disabled={busy}
                                onClick={() => { void handleCycleNativeStatus(item); }}
                              >
                                {item.status === 'in_motion' ? '正在奔赴' : '开始奔赴'}
                              </button>
                              <button
                                type="button"
                                className="btn btn--primary"
                                disabled={busy}
                                onClick={() => { setFulfillTarget(item); setFulfillNote(''); }}
                              >
                                ✦ 点亮实现
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="btn btn--quiet"
                              disabled={busy}
                              onClick={() => { void handleCycleNativeStatus(item); }}
                            >
                              重燃愿望
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn--quiet"
                            disabled={busy}
                            onClick={() => { void handleTrash(item.nativeEntryId!, true); }}
                          >
                            移入回收站
                          </button>
                        </div>
                      ) : (
                        <Link href={item.sourceRoute} className="ws-origin-link">
                          前往原展馆完成并点亮 ↗
                        </Link>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )
          ) : null}

          {tab === 'inspirations' ? (
            <section className="obj-catalog-section">
              <header className="obj-section-head">
                <h2>24 个值得放进人生的体验灵感</h2>
                <p>如果一时不知从何写起，可以从中点亮几枚令你心动的人生星愿，再按自己的节奏奔赴。</p>
              </header>
              <div className="ws-grid">
                {WISHES_LIBRARY.map((item) => {
                  const adopted = savedCatalogIds.has(item.id);
                  return (
                    <article key={item.id} className="ws-card ws-card--inspiration">
                      <div className="ws-card-top">
                        <span className="ws-source-pill">{WISH_DIMENSION_LABELS[item.dimension]}</span>
                        <span className="ws-status-pill">{WISH_PRIORITY_LABELS[item.priority]}</span>
                      </div>
                      <h3 className="ws-card-title">{item.title}</h3>
                      <p className="ws-card-why">{item.whyItMatters}</p>
                      <div className="ws-card-foot">
                        <small>愿望灵感</small>
                        <button
                          type="button"
                          className={adopted ? 'btn btn--quiet' : 'btn btn--primary'}
                          disabled={busy || adopted || !museum}
                          onClick={() => { void adoptInspiration(item); }}
                        >
                          {adopted ? '已在星愿灯塔中' : '+ 挂上灯塔'}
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
              <h2>愿望回收站</h2>
              {trashed.length === 0 ? (
                <p className="muted">回收站目前为空。</p>
              ) : (
                <ul className="trash-list">
                  {trashed.map((item) => (
                    <li key={item.id}>
                      <span>{WISH_DIMENSION_LABELS[item.metadata.dimension]} · {item.title}</span>
                      <button
                        type="button"
                        className="btn btn--quiet"
                        disabled={busy}
                        onClick={() => { void handleTrash(item.id, false); }}
                      >
                        恢复星愿
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}
        </div>
      )}

      {/* Fulfill Celebration Modal */}
      {fulfillTarget ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => { if (e.target === e.currentTarget) setFulfillTarget(null); }}
        >
          <section className="modal-sheet obj-composer-modal" role="dialog" aria-modal="true" aria-label="点亮实现愿望">
            <div className="obj-detail-head">
              <div>
                <span className="obj-empty-kicker">WISH REALIZED · PRESERVE HISTORY</span>
                <h2>点亮实现：「{fulfillTarget.title}」</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setFulfillTarget(null)}>取消</button>
            </div>
            <p className="muted">
              愿望点亮后将完整保留你当初许愿时的日期与初心，并记录下梦想成真这一刻的回响。
            </p>
            <form className="obj-form" onSubmit={(e) => { void handleConfirmFulfill(e); }}>
              <label>
                梦想成真时的心情与细节
                <textarea
                  rows={4}
                  value={fulfillNote}
                  onChange={(e) => setFulfillNote(e.target.value)}
                  placeholder="那一刻实际发生时，和你当初想象的一样吗？"
                  maxLength={500}
                />
              </label>
              <div className="obj-form-foot">
                <button type="submit" className="btn btn--primary" disabled={busy}>
                  {busy ? '正在点亮…' : '✦ 确认点亮并归档'}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {/* New Wish Composer */}
      {composerOpen ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => { if (e.target === e.currentTarget) setComposerOpen(false); }}
        >
          <section className="modal-sheet obj-composer-modal" role="dialog" aria-modal="true" aria-label="许下一枚新星愿">
            <div className="obj-detail-head">
              <div>
                <span className="obj-empty-kicker">NEW STAR WISH</span>
                <h2>挂上一枚新的人生星愿</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setComposerOpen(false)}>取消</button>
            </div>

            <form className="obj-form" onSubmit={(e) => { void handleCreate(e); }}>
              <label>
                你的愿望 *
                <input
                  type="text"
                  value={fTitle}
                  onChange={(e) => setFTitle(e.target.value)}
                  placeholder="例如：在京都鸭川边住满一个月 / 出版一本属于自己的摄影小册"
                  maxLength={160}
                  required
                />
              </label>

              <div className="obj-form-row obj-form-row--3">
                <label>
                  愿望维度
                  <select value={fDim} onChange={(e) => setFDim(e.target.value as WishDimension)}>
                    {WISH_DIMENSIONS.map((d) => <option key={d.code} value={d.code}>{d.label}</option>)}
                  </select>
                </label>
                <label>
                  重要程度
                  <select value={fPriority} onChange={(e) => setFPriority(e.target.value as WishPriority)}>
                    {(Object.keys(WISH_PRIORITY_LABELS) as WishPriority[]).map((p) => (
                      <option key={p} value={p}>{WISH_PRIORITY_LABELS[p]}</option>
                    ))}
                  </select>
                </label>
                <label>
                  期望年份（可选）
                  <input type="number" value={fYear} onChange={(e) => setFYear(e.target.value)} min={1900} max={2150} />
                </label>
              </div>

              <label>
                为什么这件事对你重要？
                <input
                  type="text"
                  value={fWhy}
                  onChange={(e) => setFWhy(e.target.value)}
                  placeholder="写下今天许愿时的初心，实现那天再回头读"
                  maxLength={300}
                />
              </label>

              <label>
                实现思路或备注（可选）
                <textarea
                  rows={3}
                  value={fNote}
                  onChange={(e) => setFNote(e.target.value)}
                  placeholder="需要准备什么、想和谁一起、或者第一小步是什么？"
                  maxLength={6000}
                />
              </label>

              <div className="obj-form-foot">
                <button type="submit" className="btn btn--primary" disabled={busy || !fTitle.trim()}>
                  {busy ? '正在点亮…' : '挂上星愿灯塔'}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </HallShell>
  );
}
