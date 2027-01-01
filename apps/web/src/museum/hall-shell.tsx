'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Camera,
  Cat,
  ChevronDown,
  Clapperboard,
  Compass,
  Disc3,
  Gamepad2,
  Gem,
  Globe2,
  History,
  Landmark,
  LayoutGrid,
  Milestone,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Ticket,
  User,
  Users,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useMuseum } from './museum-provider';
import { QuickRecordModal } from './quick-record-modal';
import { AmbientCanvas } from './ambient-canvas';
import { CommandPalette } from './command-palette';
import { GlobalAuroraSpotlight, ShimmerActionButton } from './ui/showcase-primitives';
import {
  EDITORIAL_HERO_COVERS,
  resolveCinemaCover,
  resolveFoodCover,
  resolveGameCover,
  resolveLifeLightCover,
  resolveMusicCover,
  resolveNovelCover,
  resolveTravelCityCover,
  resolveTravelCountryCover,
} from './cover-resolver';
import { getTactileSoundEnabled, playTactileClick, setTactileSoundEnabled } from './ui/tactile-sound';

export type HallKey =
  | 'self'
  | 'cinema'
  | 'novel'
  | 'music'
  | 'gaming'
  | 'travel'
  | 'lifelight'
  | 'studio'
  | 'food'
  | 'objects'
  | 'work'
  | 'events'
  | 'pets'
  | 'social'
  | 'life'
  | 'experience'
  | 'wishes'
  | 'timeline'
  | 'backup';

interface NavItem {
  readonly key: Exclude<HallKey, 'backup'> | 'lobby';
  readonly href: string;
  readonly label: string;
  readonly icon: ReactNode;
}

const DESKTOP_NAV: readonly NavItem[] = [
  { key: 'lobby', href: '/', label: '展馆', icon: <Landmark size={15} strokeWidth={1.85} /> },
  { key: 'self', href: '/self', label: '我', icon: <User size={15} strokeWidth={1.85} /> },
  { key: 'cinema', href: '/cinema', label: '影视', icon: <Clapperboard size={15} strokeWidth={1.85} /> },
  { key: 'novel', href: '/novel', label: '小说', icon: <BookOpen size={15} strokeWidth={1.85} /> },
  { key: 'music', href: '/music', label: '音乐', icon: <Disc3 size={15} strokeWidth={1.85} /> },
  { key: 'gaming', href: '/gaming', label: '游戏', icon: <Gamepad2 size={15} strokeWidth={1.85} /> },
  { key: 'travel', href: '/travel', label: '旅游', icon: <Globe2 size={15} strokeWidth={1.85} /> },
  { key: 'lifelight', href: '/lifelight', label: '生命之光', icon: <Sparkles size={15} strokeWidth={1.85} /> },
];

const MOBILE_PRIMARY_NAV: readonly NavItem[] = [
  { key: 'lobby', href: '/', label: '展馆', icon: <Landmark size={18} strokeWidth={1.8} /> },
  { key: 'self', href: '/self', label: '我', icon: <User size={18} strokeWidth={1.8} /> },
  { key: 'cinema', href: '/cinema', label: '影视', icon: <Clapperboard size={18} strokeWidth={1.8} /> },
  { key: 'travel', href: '/travel', label: '旅游', icon: <Globe2 size={18} strokeWidth={1.8} /> },
  { key: 'timeline', href: '/timeline', label: '时间线', icon: <History size={18} strokeWidth={1.8} /> },
];

const MORE_DRAWER_HALLS: readonly {
  key: HallKey;
  href: string;
  num: string;
  title: string;
  sub: string;
  accent: string;
  cover?: string | null;
  icon: ReactNode;
}[] = [
  { key: 'self', href: '/self', num: '01 · SELF', title: '我 · 策展主页', sub: '人生全景与年度海报', accent: '#ffd88a', cover: EDITORIAL_HERO_COVERS.self, icon: <User size={15} /> },
  { key: 'cinema', href: '/cinema', num: '02 · CINEMA', title: '影视博物馆', sub: '六大板块 · 228+ 片库', accent: '#f4c97a', cover: resolveCinemaCover('lib:movie:interstellar'), icon: <Clapperboard size={15} /> },
  { key: 'novel', href: '/novel', num: '03 · NOVEL', title: '深夜书房', sub: '书脊藏书与金句墙', accent: '#e8be76', cover: resolveNovelCover('novel:three-body'), icon: <BookOpen size={15} /> },
  { key: 'music', href: '/music', num: '04 · MUSIC', title: '黑胶唱片室', sub: '唱机 · 歌单 · 现场票根', accent: '#c09bff', cover: resolveMusicCover('music:ye-huimei'), icon: <Disc3 size={15} /> },
  { key: 'gaming', href: '/gaming', num: '05 · GAMING', title: '街机卡带室', sub: '48+ 游戏 · 时长与白金', accent: '#54e8ff', cover: resolveGameCover('game:black-myth'), icon: <Gamepad2 size={15} /> },
  { key: 'travel', href: '/travel', num: '06 · TRAVEL', title: '3D 地球仪', sub: '国家 · 城市 · 热门景点', accent: '#68d8ff', cover: resolveTravelCityCover('geo:cn-bj-city'), icon: <Globe2 size={15} /> },
  { key: 'lifelight', href: '/lifelight', num: '07·08·15', title: '生命之光', sub: '运动 · 才艺 · 学习星盘', accent: '#68eab8', cover: resolveLifeLightCover('act:sports:surfing'), icon: <Sparkles size={15} /> },
  { key: 'studio', href: '/studio', num: '09·10 · STUDIO', title: '光影画廊', sub: '摄影暗房与艺术装裱', accent: '#e6edf5', cover: EDITORIAL_HERO_COVERS.talent, icon: <Camera size={15} /> },
  { key: 'food', href: '/food', num: '11 · FOOD', title: '风味手帐', sub: '探店 · 私房食谱 · 寻味', accent: '#f29e52', cover: resolveFoodCover('food:chongqing-hotpot'), icon: <UtensilsCrossed size={15} /> },
  { key: 'objects', href: '/objects', num: '12·13·14', title: '器物美学馆', sub: '穿搭 · 收藏 · 科技器物', accent: '#b7c8dd', cover: EDITORIAL_HERO_COVERS.novel, icon: <Gem size={15} /> },
  { key: 'work', href: '/work', num: '16 · WORK', title: '职业编年馆', sub: '工牌 · 行业与代表交付', accent: '#f3cc82', cover: EDITORIAL_HERO_COVERS.learning, icon: <Briefcase size={15} /> },
  { key: 'events', href: '/events', num: '17 · EVENTS', title: '现场票根馆', sub: '演唱会 · 展览 · 赛事票根', accent: '#f59aa8', cover: EDITORIAL_HERO_COVERS.music, icon: <Ticket size={15} /> },
  { key: 'pets', href: '/pets', num: '18 · PETS', title: '宠物陪伴馆', sub: '伙伴肖像与日常节点', accent: '#f6cb82', cover: EDITORIAL_HERO_COVERS.sports, icon: <Cat size={15} /> },
  { key: 'social', href: '/social', num: '19 · SOCIAL', title: '同行者人物志', sub: '私密羁绊星轨与共同经历', accent: '#cca3ff', cover: EDITORIAL_HERO_COVERS.food, icon: <Users size={15} /> },
  { key: 'life', href: '/life', num: '20 · LIFE', title: '日常栖居馆', sub: '拍立得墙与日常烟火', accent: '#8ae8c6', cover: resolveTravelCityCover('geo:cn-zj-hz'), icon: <Sun size={15} /> },
  { key: 'experience', href: '/experience', num: '21 · EXPERIENCE', title: '人生经历馆', sub: '第一次 · 转折里程碑林', accent: '#9fd2ff', cover: resolveTravelCountryCover('IS'), icon: <Milestone size={15} /> },
  { key: 'wishes', href: '/wishes', num: '22 · WISHES', title: '星愿灯塔', sub: '跨馆愿望投影与人生清单', accent: '#f6d282', cover: resolveTravelCountryCover('CH'), icon: <Compass size={15} /> },
  { key: 'timeline', href: '/timeline', num: '21 · RIVER', title: '人生长河', sub: '全馆流光时间线', accent: '#f5d38e', cover: resolveTravelCityCover('geo:cn-sh-city'), icon: <History size={15} /> },
  { key: 'backup', href: '/backup', num: 'VAULT', title: '档案金库', sub: '本地加密备份与恢复', accent: '#e8c37d', cover: EDITORIAL_HERO_COVERS.self, icon: <ShieldCheck size={15} /> },
];

export function HallShell({
  hall,
  index,
  title,
  lead,
  facts,
  wide = false,
  compactHead = false,
  onQuickSaved,
  children,
}: {
  hall: HallKey;
  index: string;
  title: string;
  lead?: string;
  facts?: readonly { label: string; value: string | number }[];
  wide?: boolean;
  compactHead?: boolean;
  onQuickSaved?: (memoryId: string) => void;
  children: ReactNode;
}) {
  const { status, museum, profile } = useMuseum();
  const [quickOpen, setQuickOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const inDesktopMore =
    hall === 'studio'
    || hall === 'food'
    || hall === 'objects'
    || hall === 'work'
    || hall === 'events'
    || hall === 'pets'
    || hall === 'social'
    || hall === 'life'
    || hall === 'experience'
    || hall === 'wishes';
  const inMoreDrawer =
    hall === 'novel'
    || hall === 'music'
    || hall === 'gaming'
    || hall === 'lifelight'
    || hall === 'studio'
    || hall === 'food'
    || hall === 'objects'
    || hall === 'work'
    || hall === 'events'
    || hall === 'pets'
    || hall === 'social'
    || hall === 'life'
    || hall === 'experience'
    || hall === 'wishes'
    || hall === 'backup';

  useEffect(() => {
    setSoundOn(getTactileSoundEnabled());
  }, []);

  // GPU-friendly scroll progress hairline (signature craft from top editorial personal sites)
  useEffect(() => {
    let rafId = 0;
    const update = () => {
      rafId = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      setScrollProgress(max > 24 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0);
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  // Opt-in subtle tactile click audio on interactive buttons when enabled
  useEffect(() => {
    if (!soundOn) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('button, a, [role="tab"]')) {
        playTactileClick('tick');
      }
    };
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [soundOn]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function toggleTactileSound() {
    const next = !soundOn;
    setSoundOn(next);
    setTactileSoundEnabled(next);
    if (next) playTactileClick('chime');
  }

  return (
    <div className="hall-stage" data-hall={hall}>
      <div className="hall-scroll-track" aria-hidden="true">
        <div
          className="hall-scroll-fill"
          style={{ transform: `scaleX(${scrollProgress.toFixed(4)})` }}
        />
      </div>
      <GlobalAuroraSpotlight variant="hall" />
      <AmbientCanvas hall={hall} />
      <div className="hall-grain" aria-hidden="true" />
      <a className="hall-skip" href="#hall-main">跳到主要内容</a>

      <header className="hall-header">
        <Link href="/" className="hall-brand">
          <span className="hall-brand-prism" aria-hidden="true">
            <span className="hall-brand-mark" />
          </span>
          <span className="hall-brand-name">{status === 'ready' && museum ? museum.name : 'LifeMuseum'}</span>
        </Link>

        <nav className="hall-nav-pill" aria-label="主导航">
          {DESKTOP_NAV.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              data-hall-key={item.key}
              aria-current={item.key === hall ? 'page' : undefined}
            >
              <span className="hall-nav-icon" aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ))}
          <button
            type="button"
            className="hall-nav-more-btn"
            aria-current={inDesktopMore ? 'page' : undefined}
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen(true)}
          >
            <LayoutGrid size={14} strokeWidth={1.9} aria-hidden="true" />
            <span>更多</span>
            <ChevronDown size={13} strokeWidth={2} aria-hidden="true" />
          </button>
        </nav>

        <div className="hall-header-right">
          <button
            type="button"
            className="hall-sound-btn"
            aria-pressed={soundOn}
            aria-label={soundOn ? '关闭微触感音效' : '开启微触感音效'}
            title={soundOn ? '触感音效：开' : '触感音效：关'}
            onClick={toggleTactileSound}
          >
            {soundOn ? <Volume2 size={14} strokeWidth={1.9} aria-hidden="true" /> : <VolumeX size={14} strokeWidth={1.9} aria-hidden="true" />}
          </button>
          <button
            type="button"
            className="hall-cmd-trigger"
            onClick={() => setCmdOpen(true)}
            aria-label="全馆检索 (Ctrl+K)"
          >
            <Search size={14} strokeWidth={2} aria-hidden="true" />
            <span className="hall-cmd-label">检索</span>
            <kbd>⌘K</kbd>
          </button>
          <span className="hall-nav-sep" aria-hidden="true" />
          <Link href="/timeline" className="hall-secondary-link" aria-current={hall === 'timeline' ? 'page' : undefined}>
            <History size={14} strokeWidth={1.85} aria-hidden="true" />
            <span>时间线</span>
          </Link>
          <Link href="/backup" className="hall-secondary-link" aria-current={hall === 'backup' ? 'page' : undefined}>
            <ShieldCheck size={14} strokeWidth={1.85} aria-hidden="true" />
            <span>金库</span>
          </Link>
          {status === 'ready' && museum ? (
            <ShimmerActionButton
              type="button"
              variant="gold"
              size="sm"
              icon={<Plus size={14} strokeWidth={2.4} />}
              className="hall-quick-uiverse"
              onClick={() => setQuickOpen(true)}
            >
              记录
            </ShimmerActionButton>
          ) : null}
        </div>
      </header>

      <main id="hall-main" className={`hall-main${wide ? ' hall-main--wide' : ''}`}>
        {!compactHead ? (
          <div className="hall-head hall-head--aurora">
            <div className="hall-head-badge-row">
              <span className="hall-index-capsule">
                <span className="hall-index">{index}</span>
              </span>
            </div>
            <h1 className="hall-title">{title}</h1>
            {lead ? <p className="hall-lead">{lead}</p> : null}
            {facts && facts.length > 0 ? (
              <ul className="hall-facts">
                {facts.map((fact) => (
                  <li key={fact.label}>
                    <strong>{fact.value}</strong>
                    <span>{fact.label}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : (
          <h1 className="sr-only">{title}</h1>
        )}
        {children}
      </main>

      <nav className="hall-mobile-dock" aria-label="移动端展厅导航">
        {MOBILE_PRIMARY_NAV.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            className="hall-dock-item"
            data-hall-key={item.key}
            aria-current={item.key === hall ? 'page' : undefined}
          >
            {item.icon}
            <span>{item.label}</span>
          </Link>
        ))}
        <button
          type="button"
          className="hall-dock-item hall-dock-item--btn"
          aria-current={inMoreDrawer ? 'page' : undefined}
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen(true)}
        >
          <LayoutGrid size={18} strokeWidth={1.8} aria-hidden="true" />
          <span>全部展厅</span>
        </button>
      </nav>

      {moreOpen ? (
        <div
          className="hall-more-backdrop"
          role="presentation"
          onClick={(event) => { if (event.target === event.currentTarget) setMoreOpen(false); }}
        >
          <section className="hall-more-sheet" role="dialog" aria-modal="true" aria-label="全部已开放展厅">
            <div className="hall-more-handle" aria-hidden="true" />
            <div className="hall-more-head">
              <div>
                <span>全馆导览</span>
                <h2>全部 22 座展厅与档案</h2>
              </div>
              <button type="button" className="btn btn--quiet btn--sm" onClick={() => setMoreOpen(false)}>
                <X size={14} aria-hidden="true" /> 关闭
              </button>
            </div>
            <div className="hall-more-grid hall-more-grid--editorial">
              {MORE_DRAWER_HALLS.map((tile) => (
                <Link
                  key={tile.key}
                  href={tile.href}
                  className="hall-more-tile hall-more-tile--photo"
                  style={{ ['--tile-accent' as string]: tile.accent }}
                  aria-current={tile.key === hall ? 'page' : undefined}
                  onClick={() => setMoreOpen(false)}
                >
                  {tile.cover ? (
                    <img src={tile.cover} alt="" className="hall-more-tile-bg" loading="lazy" />
                  ) : null}
                  <span className="hall-more-tile-scrim" aria-hidden="true" />
                  <div className="hall-more-tile-inner">
                    <div className="hall-more-tile-top">
                      <span className="hall-more-tile-icon" aria-hidden="true">{tile.icon}</span>
                      <span className="hall-more-tile-num">{tile.num}</span>
                      <ArrowUpRight size={13} className="hall-more-tile-arrow" aria-hidden="true" />
                    </div>
                    <strong>{tile.title}</strong>
                    <small>{tile.sub}</small>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {cmdOpen ? (
        <CommandPalette
          open={cmdOpen}
          onClose={() => setCmdOpen(false)}
          onOpenQuickRecord={status === 'ready' && museum ? () => setQuickOpen(true) : undefined}
        />
      ) : null}

      {status === 'ready' && museum ? (
        <QuickRecordModal
          open={quickOpen}
          museumId={museum.id}
          timezoneId={profile?.timezoneId ?? 'Asia/Shanghai'}
          defaultHallCode={
            hall === 'cinema'
            || hall === 'novel'
            || hall === 'music'
            || hall === 'gaming'
            || hall === 'travel'
            || hall === 'food'
            || hall === 'work'
            || hall === 'events'
            || hall === 'pets'
            || hall === 'social'
            || hall === 'life'
            || hall === 'experience'
            || hall === 'wishes'
              ? hall
              : hall === 'objects'
                ? 'collection'
                : hall === 'lifelight'
                  ? 'sports'
                  : hall === 'studio'
                    ? 'photography'
                    : 'life'
          }
          onClose={() => setQuickOpen(false)}
          onSaved={onQuickSaved}
        />
      ) : null}
    </div>
  );
}
