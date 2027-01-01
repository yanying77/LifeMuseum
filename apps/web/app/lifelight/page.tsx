'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { Flame, GraduationCap, NotebookPen, Palette, Plus, Zap } from 'lucide-react';
import {
  createUserActivity,
  importActivityMedia,
  listLifeLightBoard,
  listTrashedActivityRecords,
  recordActivity,
  seedLifeLightCatalog,
  setActivityRecordTrashed,
  setActivityRelation,
  type LifeLightBoardItem,
  type TrashedActivityRecordEntry,
} from '@lifemuseum/application';
import {
  LIFELIGHT_CATALOG,
  LIFELIGHT_CATEGORIES,
  computeLifeLight,
  isLifeLightHallCode,
  type ActivityRecordKind,
  type ActivityRelationState,
  type LifeLightHallCode,
} from '@lifemuseum/domain';
import { HallShell } from '../../src/museum/hall-shell';
import { EDITORIAL_HERO_COVERS, resolveLifeLightCover } from '../../src/museum/cover-resolver';
import { ShimmerActionButton } from '../../src/museum/ui/showcase-primitives';
import {
  DualAxisRing,
  LifeLightStarMap,
  type StarMapFilter,
} from '../../src/museum/lifelight-starmap';
import { triggerLightBurst } from '../../src/museum/light-burst';
import { useMuseum } from '../../src/museum/museum-provider';
import { getWebStore } from '../../src/museum/store-singleton';
import { createWebLifeLightPorts } from '../../src/museum/lifelight-ports';
import { readMediaBlob, webMediaFiles } from '../../src/storage/web-media-files';

const HALL_TABS: readonly { readonly id: StarMapFilter; readonly label: string }[] = [
  { id: 'all', label: '全部星域' },
  { id: 'sports', label: '07 运动' },
  { id: 'talent', label: '08 才艺' },
  { id: 'learning', label: '15 学习' },
];

const WING_SPECS: readonly {
  readonly hall: LifeLightHallCode;
  readonly code: string;
  readonly title: string;
  readonly subtitle: string;
  readonly icon: ReactNode;
  readonly accent: string;
  readonly cover: string;
}[] = [
  {
    hall: 'sports',
    code: '07 · 运动',
    title: '运动与山野',
    subtitle: '跑步 · 球类 · 游泳 · 骑行 · 户外徒步',
    icon: <Flame size={15} strokeWidth={2} />,
    accent: '#e8c488',
    cover: EDITORIAL_HERO_COVERS.sports,
  },
  {
    hall: 'talent',
    code: '08 · 才艺',
    title: '音乐与创作',
    subtitle: '乐器 · 声乐 · 舞蹈 · 戏剧 · 陶艺手作',
    icon: <Palette size={15} strokeWidth={2} />,
    accent: '#e5d4c0',
    cover: EDITORIAL_HERO_COVERS.talent,
  },
  {
    hall: 'learning',
    code: '15 · 学习',
    title: '阅读与新知',
    subtitle: '计算机 · 外语 · 历史哲学 · 深度研习',
    icon: <GraduationCap size={15} strokeWidth={2} />,
    accent: '#c8d8cc',
    cover: EDITORIAL_HERO_COVERS.learning,
  },
];

const HALL_NAMES: Record<LifeLightHallCode, string> = {
  sports: '运动',
  talent: '才艺',
  learning: '学习',
};

const RELATION_STATES: readonly { readonly value: ActivityRelationState; readonly label: string }[] = [
  { value: 'interested', label: '感兴趣' },
  { value: 'active', label: '进行中' },
  { value: 'paused', label: '暂停' },
  { value: 'past', label: '过往' },
];

const RECORD_KINDS: readonly { readonly value: ActivityRecordKind; readonly label: string }[] = [
  { value: 'practice', label: '日常练习' },
  { value: 'first_time', label: '第一次参与' },
  { value: 'milestone', label: '阶段节点' },
  { value: 'course', label: '课程与训练' },
  { value: 'performance', label: '演出与展示' },
  { value: 'project', label: '项目与成果' },
  { value: 'note', label: '随记' },
];

const KIND_LABELS: Record<ActivityRecordKind, string> = Object.fromEntries(
  RECORD_KINDS.map((item) => [item.value, item.label]),
) as Record<ActivityRecordKind, string>;

const RELATION_LABELS: Record<ActivityRelationState, string> = Object.fromEntries(
  RELATION_STATES.map((item) => [item.value, item.label]),
) as Record<ActivityRelationState, string>;

const CATEGORY_TITLES = new Map(LIFELIGHT_CATEGORIES.map((category) => [category.code, category.title]));

function todayLocalInput(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatRecordDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium' }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toISOString().slice(0, 10);
  }
}

const INITIAL_UNLIT_LIGHT = computeLifeLight(null, [], 0);
const INITIAL_LIFELIGHT_BOARD: readonly LifeLightBoardItem[] = LIFELIGHT_CATALOG.map((item) => ({
  activity: {
    id: item.id,
    hallCode: item.hallCode,
    categoryCode: item.categoryCode,
    name: item.name,
    iconKey: item.iconKey,
    sourceType: 'system',
    ownerProfileId: null,
  },
  relation: null,
  light: INITIAL_UNLIT_LIGHT,
  records: [],
}));

export default function LifeLightPage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const seedPromiseRef = useRef<Promise<void> | null>(null);
  const [board, setBoard] = useState<readonly LifeLightBoardItem[]>(INITIAL_LIFELIGHT_BOARD);
  const [trashed, setTrashed] = useState<readonly TrashedActivityRecordEntry[]>([]);
  const [hallTab, setHallTab] = useState<StarMapFilter>('all');
  const [showUnlitDust, setShowUnlitDust] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Record participation modal state
  const [recordModalOpen, setRecordModalOpen] = useState(false);
  const [recordDate, setRecordDate] = useState(todayLocalInput);
  const [recordKind, setRecordKind] = useState<ActivityRecordKind>('practice');
  const [recordTitle, setRecordTitle] = useState('');
  const [recordNote, setRecordNote] = useState('');
  const [recordDuration, setRecordDuration] = useState('');
  const [recordLocation, setRecordLocation] = useState('');

  // Custom activity modal state
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customHall, setCustomHall] = useState<LifeLightHallCode>('sports');
  const [customCategory, setCustomCategory] = useState('sports.running');
  const [customName, setCustomName] = useState('');

  const [viewer, setViewer] = useState<{ urls: readonly string[]; index: number } | null>(null);

  // Read optional deep-link query params (?hall=sports|talent|learning&activity=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hallParam = params.get('hall');
    const activityParam = params.get('activity');
    if (hallParam && isLifeLightHallCode(hallParam)) setHallTab(hallParam);
    if (activityParam) setSelectedId(activityParam);
  }, []);

  const ensureCatalogSeeded = useCallback(async (ports: ReturnType<typeof createWebLifeLightPorts>) => {
    if (!seedPromiseRef.current) {
      seedPromiseRef.current = seedLifeLightCatalog(ports).then(() => undefined).catch((err) => {
        seedPromiseRef.current = null;
        throw err;
      });
    }
    await seedPromiseRef.current;
  }, []);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createWebLifeLightPorts(await getWebStore());
    await ensureCatalogSeeded(ports);
    const [items, removed] = await Promise.all([
      listLifeLightBoard(ports, museum.id),
      listTrashedActivityRecords(ports, museum.id),
    ]);
    setBoard(items);
    setTrashed(removed);
    setLoading(false);
  }, [museum, ensureCatalogSeeded]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取生命之光失败');
      setLoading(false);
    });
  }, [museumStatus, museum?.id, refresh]);

  const categoriesForTab = useMemo(
    () => (hallTab === 'all' ? LIFELIGHT_CATEGORIES : LIFELIGHT_CATEGORIES.filter((item) => item.hallCode === hallTab)),
    [hallTab],
  );

  const wingStats = useMemo(() => {
    const stats: Record<LifeLightHallCode, { total: number; lit: number; records: number }> = {
      sports: { total: 0, lit: 0, records: 0 },
      talent: { total: 0, lit: 0, records: 0 },
      learning: { total: 0, lit: 0, records: 0 },
    };
    for (const item of board) {
      const s = stats[item.activity.hallCode];
      s.total += 1;
      if (item.light.recordCount > 0) s.lit += 1;
      s.records += item.light.recordCount;
    }
    return stats;
  }, [board]);

  const filteredBoard = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('zh-CN');
    return board.filter((item) => {
      if (hallTab !== 'all' && item.activity.hallCode !== hallTab) return false;
      if (categoryFilter !== 'all' && item.activity.categoryCode !== categoryFilter) return false;
      if (!needle) return true;
      const categoryName = CATEGORY_TITLES.get(item.activity.categoryCode) ?? '';
      return `${item.activity.name} ${categoryName} ${HALL_NAMES[item.activity.hallCode]}`
        .toLocaleLowerCase('zh-CN')
        .includes(needle);
    });
  }, [board, hallTab, categoryFilter, query]);

  const litItems = useMemo(
    () => filteredBoard.filter((item) => item.light.recordCount > 0)
      .sort((a, b) => b.light.currentVitality - a.light.currentVitality || b.light.recordCount - a.light.recordCount),
    [filteredBoard],
  );

  const groupedByHall = useMemo(() => {
    const groups: { hall: LifeLightHallCode; title: string; code: string; accent: string; items: LifeLightBoardItem[] }[] = [
      { hall: 'sports', title: '运动 · 体魄与山野', code: '07 · 运动', accent: '#e8c488', items: [] },
      { hall: 'talent', title: '才艺 · 音乐与手作', code: '08 · 才艺', accent: '#e5d4c0', items: [] },
      { hall: 'learning', title: '学习 · 阅读与求知', code: '15 · 学习', accent: '#c8d8cc', items: [] },
    ];
    for (const item of filteredBoard) {
      groups.find((g) => g.hall === item.activity.hallCode)?.items.push(item);
    }
    for (const g of groups) {
      g.items.sort((a, b) => {
        if (b.light.recordCount !== a.light.recordCount) return b.light.recordCount - a.light.recordCount;
        const aSpark = a.light.level === 'spark' ? 1 : 0;
        const bSpark = b.light.level === 'spark' ? 1 : 0;
        return bSpark - aSpark;
      });
    }
    return groups.filter((g) => g.items.length > 0);
  }, [filteredBoard]);

  const selected = useMemo(
    () => board.find((item) => item.activity.id === selectedId) ?? null,
    [board, selectedId],
  );

  const litCount = useMemo(
    () => board.filter((item) => item.light.recordCount > 0).length,
    [board],
  );
  const totalRecords = useMemo(
    () => board.reduce((sum, item) => sum + item.light.recordCount, 0),
    [board],
  );

  async function handleRelationState(activityId: string, state: ActivityRelationState) {
    if (!museum) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = createWebLifeLightPorts(await getWebStore());
      await setActivityRelation(ports, { museumId: museum.id, activityId, state });
      setMessage(`已更新为「${RELATION_LABELS[state]}」`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '更新状态失败');
    } finally {
      setBusy(false);
    }
  }

  /** 1-Click Quick Spark Check-In right on any Skill Card! */
  async function handleQuickCheckIn(item: LifeLightBoardItem) {
    if (!museum) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = createWebLifeLightPorts(await getWebStore());
      await ensureCatalogSeeded(ports);
      const isFirst = item.light.recordCount === 0;
      await recordActivity(ports, {
        museumId: museum.id,
        activityId: item.activity.id,
        occurredAt: Date.now(),
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
        note: null,
        metrics: {
          kind: isFirst ? 'first_time' : 'practice',
          title: isFirst ? `点亮「${item.activity.name}」` : `${item.activity.name}打卡`,
          durationMinutes: null,
          location: null,
        },
      });
      setMessage(`⚡ 已点亮「${item.activity.name}」（累计 ${item.light.recordCount + 1} 次参与）`);
      triggerLightBurst(
        window.innerWidth * 0.5,
        window.innerHeight * 0.4,
        item.activity.hallCode === 'sports'
          ? ['#ffc978', '#f58458', '#fff4d4']
          : item.activity.hallCode === 'talent'
            ? ['#f5b2d2', '#b89eff', '#fff4f8']
            : ['#6af0c8', '#62d0ff', '#e4fff7'],
      );
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '快速打卡失败');
    } finally {
      setBusy(false);
    }
  }

  function openRecordModal() {
    setRecordDate(todayLocalInput());
    setRecordKind('practice');
    setRecordTitle('');
    setRecordNote('');
    setRecordDuration('');
    setRecordLocation('');
    setRecordModalOpen(true);
  }

  function requestCloseRecordModal() {
    const hasDraft = Boolean(recordTitle.trim() || recordNote.trim() || recordDuration.trim() || recordLocation.trim());
    if (hasDraft && !window.confirm('当前填写的参与记录尚未保存，确定放弃吗？')) return;
    setRecordModalOpen(false);
  }

  async function handleSubmitRecord(event: FormEvent) {
    event.preventDefault();
    if (!museum || !selected) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const parsedDuration = recordDuration.trim() ? Number(recordDuration.trim()) : null;
      if (parsedDuration !== null && (!Number.isInteger(parsedDuration) || parsedDuration < 1 || parsedDuration > 1440)) {
        throw new Error('时长请填写 1 到 1440 之间的整数分钟');
      }
      const occurredAt = Date.parse(`${recordDate}T12:00:00`);
      if (!Number.isFinite(occurredAt)) throw new Error('请选择有效的日期');
      const ports = createWebLifeLightPorts(await getWebStore());
      await recordActivity(ports, {
        museumId: museum.id,
        activityId: selected.activity.id,
        occurredAt,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
        note: recordNote.trim() || null,
        metrics: {
          kind: recordKind,
          title: recordTitle.trim() || null,
          durationMinutes: parsedDuration,
          location: recordLocation.trim() || null,
        },
      });
      setRecordModalOpen(false);
      setMessage(`已点亮「${selected.activity.name}」的这一次参与`);
      triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.36, ['#ffd573', '#68eab8', '#7ce6ff']);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存参与记录失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleRecordMedia(recordId: string, event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!museum || files.length === 0) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = createWebLifeLightPorts(await getWebStore());
      let added = 0;
      let existing = 0;
      for (const file of files) {
        const result = await importActivityMedia(ports, {
          museumId: museum.id,
          recordId,
          source: file,
          files: webMediaFiles,
        });
        if (result.attached) added += 1;
        else existing += 1;
      }
      setMessage(
        added > 0 && existing > 0
          ? `已添加 ${added} 个附件（${existing} 个已存在）`
          : added > 0
            ? `已添加 ${added} 个附件`
            : '所选文件已在此记录中',
      );
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '添加附件失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleTrashRecord(recordId: string, toTrash: boolean) {
    if (!museum) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = createWebLifeLightPorts(await getWebStore());
      await setActivityRecordTrashed(ports, { museumId: museum.id, recordId, trashed: toTrash });
      setMessage(toTrash ? '已移入垃圾箱' : '已恢复');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '操作失败');
    } finally {
      setBusy(false);
    }
  }

  function openCustomModal() {
    const initialHall: LifeLightHallCode = hallTab === 'all' ? 'sports' : hallTab;
    setCustomHall(initialHall);
    setCustomCategory(LIFELIGHT_CATEGORIES.find((c) => c.hallCode === initialHall)?.code ?? 'sports.running');
    setCustomName(query.trim());
    setCustomModalOpen(true);
  }

  async function handleCreateCustom(event: FormEvent) {
    event.preventDefault();
    if (!museum || !profile) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ports = createWebLifeLightPorts(await getWebStore());
      const created = await createUserActivity(ports, {
        museumId: museum.id,
        ownerProfileId: profile.id,
        hallCode: customHall,
        categoryCode: customCategory,
        name: customName,
        initialState: 'active',
      });
      setCustomModalOpen(false);
      setHallTab(customHall);
      setCategoryFilter('all');
      setSelectedId(created.activity.id);
      setMessage(`已添加自定义星辰「${created.activity.name}」`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '添加自定义活动失败');
    } finally {
      setBusy(false);
    }
  }

  if (museumStatus !== 'ready' || !museum) {
    return (
      <HallShell
        hall="lifelight"
        index="07 · 08 · 15"
        title="生命之光"
        lead="运动、才艺与学习。每一次真实参与，都会在夜空点亮一颗属于你的星。"
        wide
      >
        <section className="hall-section">
          <p className="empty">
            {museumStatus === 'loading' ? '正在打开生命之光' : '还没有博物馆。'}
            {' '}
            <Link href="/" className="text-link">回到展馆</Link>
          </p>
        </section>
      </HallShell>
    );
  }

  return (
    <HallShell
      hall="lifelight"
      index="07 · 08 · 15"
      title="生命之光"
      lead="运动、才艺与学习三大星域。每一次真实参与，都会在星盘天穹点亮一颗属于你的恒星。"
      wide
      compactHead
      onQuickSaved={() => { void refresh(); }}
    >
      {/* Full-Bleed Deep-Space Interactive Constellation Observatory */}
      <section className="ll-starmap-stage" aria-label="生命之光互动星图">
        <LifeLightStarMap
          items={board}
          activeHall={hallTab}
          selectedId={selectedId}
          showUnlitDust={showUnlitDust}
          onSelect={(id) => setSelectedId(id)}
        />

        {/* Top-Left Observatory Telemetry HUD */}
        <div className="ll-hud-left">
          <span className="ll-hud-kicker">07 · 08 · 15 · 热爱与生长</span>
          <h2 className="ll-hud-title">生命之光星图</h2>
          <p className="ll-hud-sub">运动、才艺与学习。每一次真实参与，都会在夜空点亮一颗星。</p>
          <div className="ll-hud-metrics">
            <div>
              <strong>{litCount}</strong>
              <span>已点亮星辰</span>
            </div>
            <div>
              <strong>{totalRecords}</strong>
              <span>真实参与</span>
            </div>
            <div>
              <strong>{board.length}</strong>
              <span>星图坐标</span>
            </div>
          </div>
        </div>

        {/* Top-Right Observatory Controls */}
        <div className="ll-hud-controls">
          <button
            type="button"
            className="tr-hud-btn"
            aria-pressed={showUnlitDust}
            onClick={() => setShowUnlitDust((prev) => !prev)}
          >
            微光星尘：{showUnlitDust ? '显' : '隐'}
          </button>
          <button type="button" className="tr-hud-btn tr-hud-btn--gold" onClick={openCustomModal}>
            + 自定义星辰
          </button>
        </div>

        {/* Bottom Constellation Legend & Hall Focus */}
        <div className="ll-hud-bottom">
          <div className="ll-constellation-tabs" role="tablist" aria-label="星域切换">
            {HALL_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                data-hall={tab.id}
                aria-selected={hallTab === tab.id}
                onClick={() => {
                  setHallTab(tab.id);
                  setCategoryFilter('all');
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="ll-hud-hint">外环光晕 = 历史沉淀 · 内环星芒 = 当下活力 · 点击星辰或下方卡片一键点亮</span>
        </div>
      </section>

      {message ? <p className="notice notice--ok" role="status">{message}</p> : null}
      {error ? <p className="notice notice--error" role="alert">{error}</p> : null}

      {/* Lower Showcase: Tri-Domain Power Wings + Neon Skill & Passion Cards */}
      <section className="ll-codex" aria-label="三大星域与热爱卡片库">
        {/* Tri-Domain Power Wings */}
        <div className="ll-wings-grid" role="group" aria-label="三大星域总览">
          {WING_SPECS.map((wing) => {
            const st = wingStats[wing.hall];
            const pct = st.total > 0 ? Math.round((st.lit / st.total) * 100) : 0;
            const active = hallTab === wing.hall;
            return (
              <button
                key={wing.hall}
                type="button"
                className="ll-wing-card ll-wing-card--photo"
                data-hall={wing.hall}
                style={{ ['--wing-accent' as string]: wing.accent }}
                aria-pressed={active}
                onClick={() => {
                  setHallTab(active ? 'all' : wing.hall);
                  setCategoryFilter('all');
                }}
              >
                <img src={wing.cover} alt="" className="ll-wing-photo" loading="lazy" />
                <span className="ll-wing-scrim" aria-hidden="true" />
                <div className="ll-wing-content">
                  <div className="ll-wing-top">
                    <span className="ll-wing-code">{wing.code}</span>
                    <span className="ll-wing-badge">{st.lit} / {st.total} 点亮</span>
                  </div>
                  <strong className="ll-wing-title">{wing.title}</strong>
                  <p className="ll-wing-sub">{wing.subtitle}</p>
                  <div className="ll-wing-bar">
                    <div style={{ width: `${Math.max(pct, st.lit > 0 ? 6 : 0)}%` }} />
                  </div>
                  <div className="ll-wing-foot">
                    <span>累计 {st.records} 次真实参与</span>
                    <span>{active ? '查看全部 →' : '筛选此域 →'}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Search & Sub-Category Matrix */}
        <div className="ll-codex-bar">
          <div className="tr-toolbar-top">
            <div className="search-wrap ll-codex-search">
              <label className="sr-only" htmlFor="lifelight-query">搜索运动、才艺或学习项目</label>
              <input
                id="lifelight-query"
                type="search"
                value={query}
                placeholder="搜索运动、才艺或学习：跑步、羽毛球、钢琴、摄影、编程、日语…"
                onChange={(event) => setQuery(event.target.value)}
              />
              {query ? (
                <button type="button" className="search-clear" aria-label="清空搜索" onClick={() => setQuery('')}>×</button>
              ) : null}
            </div>
            <ShimmerActionButton
              type="button"
              variant="gold"
              size="sm"
              icon={<Plus size={14} strokeWidth={2.4} />}
              onClick={openCustomModal}
            >
              添加我的专属热爱
            </ShimmerActionButton>
          </div>

          <div className="ll-cat-ribbon" role="group" aria-label="细分门类">
            <button
              type="button"
              className="cm-chip"
              aria-pressed={categoryFilter === 'all'}
              onClick={() => setCategoryFilter('all')}
            >
              全部门类 ({filteredBoard.length})
            </button>
            {categoriesForTab.map((category) => (
              <button
                key={category.code}
                type="button"
                className="cm-chip"
                aria-pressed={categoryFilter === category.code}
                onClick={() => setCategoryFilter(categoryFilter === category.code ? 'all' : category.code)}
              >
                {category.title}
              </button>
            ))}
          </div>
        </div>

        {/* Illuminated Stars Highlight Rail (only rendered when lit stars exist; zero bulky empty box!) */}
        {litItems.length > 0 ? (
          <div className="ll-lit-section">
            <div className="hall-section-head">
              <h3 className="hall-label">✦ 正在闪耀的恒星</h3>
              <span className="hall-count">{litItems.length} 颗已点亮</span>
            </div>
            <div className="ll-lit-rail">
              {litItems.map((item) => {
                const cat = CATEGORY_TITLES.get(item.activity.categoryCode) ?? HALL_NAMES[item.activity.hallCode];
                return (
                  <button
                    key={item.activity.id}
                    type="button"
                    className="ll-lit-card"
                    data-hall={item.activity.hallCode}
                    aria-current={selectedId === item.activity.id ? 'true' : undefined}
                    onClick={() => setSelectedId(item.activity.id)}
                  >
                    <DualAxisRing
                      presence={item.light.historicalPresence}
                      vitality={item.light.currentVitality}
                      hallCode={item.activity.hallCode}
                      size={56}
                    />
                    <div className="ll-lit-card-body">
                      <span className="ll-lit-cat">{HALL_NAMES[item.activity.hallCode]} · {cat}</span>
                      <strong>{item.activity.name}</strong>
                      <small>
                        {item.light.recordCount} 次参与
                        {item.light.lastOccurredAt ? ` · ${formatRecordDate(item.light.lastOccurredAt)}` : ''}
                      </small>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Cyber-Observatory Skill & Passion Cards Grid (Grouped by Domain) */}
        {loading ? (
          <p className="empty" role="status">正在观测星图坐标…</p>
        ) : groupedByHall.length === 0 ? (
          <div className="cm-empty-card">
            <p>星图中没有匹配「{query}」的坐标。</p>
            <button type="button" className="btn btn--primary" onClick={openCustomModal}>
              + 创建自定义星辰「{query.trim() || '新活动'}」
            </button>
          </div>
        ) : (
          <div className="ll-dust-groups">
            {groupedByHall.map((group) => (
              <div
                className="ll-domain-panel"
                key={group.hall}
                data-hall={group.hall}
                style={{ ['--domain-accent' as string]: group.accent }}
              >
                <div className="ll-domain-panel-head">
                  <div>
                    <span className="ll-dust-code">{group.code}</span>
                    <h3>{group.title}</h3>
                  </div>
                  <small>{group.items.length} 项技能与热爱</small>
                </div>

                <div className="ll-skill-grid">
                  {group.items.map((item) => {
                    const isLit = item.light.recordCount > 0;
                    const isSpark = item.light.level === 'spark';
                    const cat = CATEGORY_TITLES.get(item.activity.categoryCode) ?? HALL_NAMES[item.activity.hallCode];
                    const hobbyCover = resolveLifeLightCover(
                      item.activity.id,
                      item.activity.name,
                      item.activity.categoryCode,
                      item.activity.hallCode,
                    );

                    return (
                      <article
                        key={item.activity.id}
                        className="ll-skill-card ll-skill-card--photo"
                        data-hall={item.activity.hallCode}
                        data-lit={isLit ? 'true' : undefined}
                        data-spark={isSpark ? 'true' : undefined}
                      >
                        <button
                          type="button"
                          className="ll-skill-main ll-skill-main--photo"
                          onClick={() => setSelectedId(item.activity.id)}
                        >
                          <div className="ll-skill-cover-wrap">
                            <img
                              src={hobbyCover}
                              alt={`${item.activity.name} 配图`}
                              className="ll-skill-cover-img"
                              loading="lazy"
                            />
                            <span className="ll-skill-cover-scrim" aria-hidden="true" />
                            <span className="ll-skill-cat-pill">{cat}</span>
                            {isLit ? (
                              <span className="ll-skill-lit-pill">已参与 {item.light.recordCount} 次</span>
                            ) : null}
                          </div>
                          <div className="ll-skill-meta-bar">
                            <div className="ll-skill-info">
                              <strong>{item.activity.name}</strong>
                              <small>
                                {isLit
                                  ? `已点亮 · 累计 ${item.light.recordCount} 次记录`
                                  : isSpark
                                    ? '已标记感兴趣'
                                    : '点击下方打卡即可点亮'}
                              </small>
                            </div>
                            <DualAxisRing
                              presence={item.light.historicalPresence}
                              vitality={item.light.currentVitality}
                              hallCode={item.activity.hallCode}
                              size={36}
                            />
                          </div>
                        </button>

                        <div className="ll-skill-actions">
                          <button
                            type="button"
                            className="ll-quick-spark-btn"
                            data-lit={isLit ? 'true' : undefined}
                            disabled={busy}
                            onClick={() => void handleQuickCheckIn(item)}
                          >
                            <Zap size={12} strokeWidth={2.2} aria-hidden="true" />
                            <span>{isLit ? '打卡 +1' : '打卡点亮'}</span>
                          </button>
                          <button
                            type="button"
                            className="ll-detail-open-btn"
                            disabled={busy}
                            onClick={() => setSelectedId(item.activity.id)}
                          >
                            <NotebookPen size={12} strokeWidth={2} aria-hidden="true" />
                            <span>手记</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        <details className="disclosure">
          <summary>参与记录垃圾箱（{trashed.length}）</summary>
          {trashed.length === 0 ? (
            <p className="empty">空</p>
          ) : (
            trashed.map((item) => (
              <div className="row-item" key={item.record.id}>
                <span>
                  {item.activity.name}
                  {item.record.metrics.title ? ` · ${item.record.metrics.title}` : ''}
                  {' · '}
                  {formatRecordDate(item.record.occurredAt)}
                </span>
                <button
                  type="button"
                  className="text-link"
                  disabled={busy}
                  onClick={() => void handleTrashRecord(item.record.id, false)}
                >
                  恢复
                </button>
              </div>
            ))
          )}
        </details>
      </section>

      {/* Immersive Glass Star Detail Sheet / Mobile Bottom Drawer with Real Photographic Banner */}
      {selected ? (
        <div
          className="cm-detail-backdrop"
          role="presentation"
          onClick={(event) => { if (event.target === event.currentTarget) setSelectedId(null); }}
        >
          <aside className="ll-detail-sheet ll-detail-sheet--editorial" role="dialog" aria-modal="true" aria-label={selected.activity.name} data-hall={selected.activity.hallCode}>
            <div className="ll-detail-banner">
              <img
                src={resolveLifeLightCover(
                  selected.activity.id,
                  selected.activity.name,
                  selected.activity.categoryCode,
                  selected.activity.hallCode,
                )}
                alt={`${selected.activity.name} 主题摄影`}
                className="ll-detail-banner-img"
              />
              <span className="ll-detail-banner-scrim" aria-hidden="true" />
              <button
                type="button"
                className="btn btn--sm ll-detail-close"
                onClick={() => setSelectedId(null)}
                aria-label="关闭活动详情"
              >
                关闭 ×
              </button>
              <div className="ll-detail-banner-overlay">
                <DualAxisRing
                  presence={selected.light.historicalPresence}
                  vitality={selected.light.currentVitality}
                  hallCode={selected.activity.hallCode}
                  size={68}
                />
                <div className="ll-detail-banner-copy">
                  <span className="ll-detail-kicker">
                    {HALL_NAMES[selected.activity.hallCode]} · {CATEGORY_TITLES.get(selected.activity.categoryCode) ?? '活动'}
                    {selected.activity.sourceType === 'user' ? ' · 自定义' : ''}
                  </span>
                  <h2>{selected.activity.name}</h2>
                  <p className="panel-meta">
                    {selected.light.recordCount > 0
                      ? `已记录 ${selected.light.recordCount} 次${selected.light.lastOccurredAt ? ` · 最近 ${formatRecordDate(selected.light.lastOccurredAt)}` : ''}`
                      : selected.relation
                        ? '已标记兴趣，等待第一次真实参与点亮'
                        : '点击下方即可点亮这颗星辰'}
                  </p>
                </div>
              </div>
            </div>

            <div className="ll-detail-dual-metrics">
              <div>
                <span>历史沉淀</span>
                <strong>{Math.round(selected.light.historicalPresence * 100)}%</strong>
                <div className="ll-bar">
                  <div className="ll-bar-fill ll-bar-fill--presence" style={{ width: `${Math.round(selected.light.historicalPresence * 100)}%` }} />
                </div>
              </div>
              <div>
                <span>当下活力</span>
                <strong>{Math.round(selected.light.currentVitality * 100)}%</strong>
                <div className="ll-bar">
                  <div className="ll-bar-fill ll-bar-fill--vitality" style={{ width: `${Math.round(selected.light.currentVitality * 100)}%` }} />
                </div>
              </div>
              <p className="ll-detail-poetic">暂停或转为过往不会清零你的历史沉淀，每一次真实参与都算数。</p>
            </div>

            <div className="cm-detail-section">
              <h3>我的状态</h3>
              <div className="chip-row" role="group" aria-label="活动状态">
                {RELATION_STATES.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className="chip"
                    aria-pressed={selected.relation?.relationState === option.value}
                    disabled={busy}
                    onClick={() => void handleRelationState(selected.activity.id, option.value)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="cm-detail-section">
              <div className="cm-detail-section-head">
                <h3>真实参与记录（{selected.records.length}）</h3>
                <button type="button" className="btn btn--primary btn--sm" disabled={busy} onClick={openRecordModal}>
                  ✦ 记录一次参与
                </button>
              </div>
              {selected.records.length === 0 ? (
                <p className="empty">还没有参与记录。点击「✦ 记录一次参与」即可在星空中点亮这颗星。</p>
              ) : (
                <div className="event-list">
                  {selected.records.map((entry) => (
                    <article className="event" key={entry.record.id}>
                      <div className="event-meta">
                        <time>{formatRecordDate(entry.record.occurredAt)}</time>
                        {entry.record.metrics.kind ? (
                          <span className="event-tag">{KIND_LABELS[entry.record.metrics.kind]}</span>
                        ) : null}
                        {entry.record.metrics.durationMinutes ? (
                          <span>{entry.record.metrics.durationMinutes} 分钟</span>
                        ) : null}
                        {entry.record.metrics.location ? (
                          <span>{entry.record.metrics.location}</span>
                        ) : null}
                      </div>
                      {entry.record.metrics.title ? (
                        <strong className="event-title">{entry.record.metrics.title}</strong>
                      ) : null}
                      {entry.record.note ? <p className="event-text">{entry.record.note}</p> : null}
                      {entry.media.length > 0 ? (
                        <div className="user-media-wrap">
                          <span className="media-owner-tag">我的记录</span>
                          <ActivityMediaStrip
                            assetIds={entry.media.map((m) => m.assetId)}
                            onOpen={(urls, index) => setViewer({ urls, index })}
                          />
                        </div>
                      ) : null}
                      <div className="event-actions">
                        <label className="text-link">
                          添加照片
                          <input
                            type="file"
                            accept="image/*,video/*"
                            multiple
                            hidden
                            disabled={busy}
                            onChange={(event) => void handleRecordMedia(entry.record.id, event)}
                          />
                        </label>
                        <details className="more-menu">
                          <summary>更多</summary>
                          <button
                            type="button"
                            className="text-link text-link--danger"
                            disabled={busy}
                            onClick={() => void handleTrashRecord(entry.record.id, true)}
                          >
                            移入垃圾箱
                          </button>
                        </details>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      ) : null}

      {/* Record Participation Modal */}
      {recordModalOpen && selected ? (
        <div
          className="quick-backdrop"
          role="presentation"
          onClick={(event) => { if (event.target === event.currentTarget) requestCloseRecordModal(); }}
        >
          <section className="quick-modal" role="dialog" aria-modal="true" aria-labelledby="ll-record-title">
            <div className="quick-head">
              <div>
                <span className="quick-index">{HALL_NAMES[selected.activity.hallCode]} · {selected.activity.name}</span>
                <h2 id="ll-record-title">记录一次参与</h2>
              </div>
              <button type="button" className="btn btn--sm" onClick={requestCloseRecordModal} aria-label="关闭弹窗">
                ×
              </button>
            </div>
            <form onSubmit={(event) => void handleSubmitRecord(event)}>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="ll-date">日期</label>
                  <input id="ll-date" type="date" value={recordDate} required onChange={(event) => setRecordDate(event.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="ll-kind">参与形式</label>
                  <select id="ll-kind" value={recordKind} onChange={(event) => setRecordKind(event.target.value as ActivityRecordKind)}>
                    {RECORD_KINDS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="field">
                <label htmlFor="ll-title">小标题（可选）</label>
                <input
                  id="ll-title"
                  value={recordTitle}
                  maxLength={120}
                  placeholder="例如：滨江五公里、第一次完整弹完"
                  onChange={(event) => setRecordTitle(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="ll-note">这次的感受或成果</label>
                <textarea
                  id="ll-note"
                  rows={4}
                  value={recordNote}
                  maxLength={20000}
                  placeholder="写下这一次的真实经历、感受或小突破"
                  onChange={(event) => setRecordNote(event.target.value)}
                />
              </div>
              <details className="disclosure disclosure--compact">
                <summary>更多选项（时长、地点）</summary>
                <div className="field-row">
                  <div className="field">
                    <label htmlFor="ll-duration">时长（分钟，可选）</label>
                    <input
                      id="ll-duration"
                      type="number"
                      min={1}
                      max={1440}
                      value={recordDuration}
                      placeholder="例如 45"
                      onChange={(event) => setRecordDuration(event.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="ll-location">地点（可选）</label>
                    <input
                      id="ll-location"
                      value={recordLocation}
                      maxLength={120}
                      placeholder="例如：公园步道、琴房、书桌"
                      onChange={(event) => setRecordLocation(event.target.value)}
                    />
                  </div>
                </div>
              </details>
              <div className="form-actions">
                <button type="button" className="btn" onClick={requestCloseRecordModal}>取消</button>
                <button type="submit" className="btn btn--primary" disabled={busy}>
                  {busy ? '正在保存…' : '保存并点亮'}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {/* Custom Activity Modal */}
      {customModalOpen ? (
        <div
          className="quick-backdrop"
          role="presentation"
          onClick={(event) => { if (event.target === event.currentTarget) setCustomModalOpen(false); }}
        >
          <section className="quick-modal" role="dialog" aria-modal="true" aria-labelledby="ll-custom-title">
            <div className="quick-head">
              <div>
                <span className="quick-index">生命之光</span>
                <h2 id="ll-custom-title">添加自定义星辰</h2>
              </div>
              <button type="button" className="btn btn--sm" onClick={() => setCustomModalOpen(false)} aria-label="关闭弹窗">
                ×
              </button>
            </div>
            <form onSubmit={(event) => void handleCreateCustom(event)}>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="ll-custom-hall">所属星域</label>
                  <select
                    id="ll-custom-hall"
                    value={customHall}
                    onChange={(event) => {
                      const nextHall = event.target.value as LifeLightHallCode;
                      setCustomHall(nextHall);
                      const firstCat = LIFELIGHT_CATEGORIES.find((c) => c.hallCode === nextHall);
                      if (firstCat) setCustomCategory(firstCat.code);
                    }}
                  >
                    <option value="sports">07 运动</option>
                    <option value="talent">08 才艺</option>
                    <option value="learning">15 学习</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="ll-custom-cat">分类</label>
                  <select
                    id="ll-custom-cat"
                    value={customCategory}
                    onChange={(event) => setCustomCategory(event.target.value)}
                  >
                    {LIFELIGHT_CATEGORIES.filter((c) => c.hallCode === customHall).map((c) => (
                      <option key={c.code} value={c.code}>{c.title}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="field">
                <label htmlFor="ll-custom-name">活动名称</label>
                <input
                  id="ll-custom-name"
                  value={customName}
                  maxLength={120}
                  required
                  placeholder="例如：马术、手冲咖啡、篆刻、德语阅读"
                  onChange={(event) => setCustomName(event.target.value)}
                />
              </div>
              <div className="form-actions">
                <button type="button" className="btn" onClick={() => setCustomModalOpen(false)}>取消</button>
                <button type="submit" className="btn btn--primary" disabled={busy || !customName.trim()}>
                  {busy ? '正在添加…' : '加入星图'}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {viewer ? (
        <ActivityLightbox
          urls={viewer.urls}
          index={viewer.index}
          onChange={(index) => setViewer((prev) => prev ? { ...prev, index } : null)}
          onClose={() => setViewer(null)}
        />
      ) : null}
    </HallShell>
  );
}

function ActivityMediaStrip({
  assetIds,
  onOpen,
}: {
  assetIds: readonly string[];
  onOpen(urls: readonly string[], index: number): void;
}) {
  const [items, setItems] = useState<readonly ({ url: string; kind: string } | null)[]>(() => assetIds.map(() => null));
  const key = assetIds.join(',');

  useEffect(() => {
    let cancelled = false;
    const created: string[] = [];
    void (async () => {
      const handle = await getWebStore();
      const loaded = await Promise.all(assetIds.map(async (assetId) => {
        try {
          const row = await handle.store.first<{ local_relative_path: string; asset_kind: string; mime_type: string }>(
            'SELECT local_relative_path, asset_kind, mime_type FROM media_asset WHERE id = ?',
            [assetId],
          );
          if (!row) return null;
          const blob = await readMediaBlob(row.local_relative_path);
          if (!blob) return null;
          const url = URL.createObjectURL(new Blob([blob], { type: row.mime_type }));
          created.push(url);
          return { url, kind: row.asset_kind };
        } catch {
          return null;
        }
      }));
      if (!cancelled) setItems(loaded);
    })();
    return () => {
      cancelled = true;
      for (const url of created) URL.revokeObjectURL(url);
    };
  }, [key]);

  const photoUrls = items.flatMap((item) => (item && item.kind !== 'video' ? [item.url] : []));
  return (
    <div className="media-grid">
      {assetIds.map((assetId, idx) => {
        const media = items[idx];
        if (!media) return <span key={assetId} className="media-thumb"><span>读取中</span></span>;
        if (media.kind === 'video') {
          return <video key={assetId} className="trip-media" controls preload="metadata" src={media.url} aria-label="参与视频" />;
        }
        return (
          <button
            key={assetId}
            type="button"
            className="media-thumb"
            onClick={() => onOpen(photoUrls, Math.max(0, photoUrls.indexOf(media.url)))}
            aria-label="查看图片"
          >
            <img src={media.url} alt="" />
          </button>
        );
      })}
    </div>
  );
}

function ActivityLightbox({
  urls,
  index,
  onChange,
  onClose,
}: {
  urls: readonly string[];
  index: number;
  onChange(index: number): void;
  onClose(): void;
}) {
  const ref = useRef<HTMLDialogElement | null>(null);
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);
  const url = urls[index] ?? urls[0];
  if (!url) return null;
  return (
    <dialog
      ref={ref}
      className="lightbox"
      aria-label="图片查看器"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
    >
      <div className="lightbox-bar">
        <span className="lightbox-count">{urls.length > 1 ? `${index + 1} / ${urls.length}` : ''}</span>
        <div className="lightbox-nav">
          {urls.length > 1 ? (
            <>
              <button type="button" className="btn" disabled={index <= 0} onClick={() => onChange(index - 1)}>上一张</button>
              <button type="button" className="btn" disabled={index >= urls.length - 1} onClick={() => onChange(index + 1)}>下一张</button>
            </>
          ) : null}
          <button type="button" className="btn" onClick={onClose}>关闭</button>
        </div>
      </div>
      <img src={url} alt="" />
    </dialog>
  );
}
