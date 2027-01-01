'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { LIFELIGHT_CATALOG, type LifeLightHallCode } from '@lifemuseum/domain';
import { CINEMA_LIBRARY } from './cinema-library';
import { NOVEL_LIBRARY } from './novel-library';
import { MUSIC_LIBRARY } from './music-library';
import { GAMING_LIBRARY } from './gaming-library';
import { FOOD_LIBRARY } from './food-library';
import { OBJECTS_LIBRARY } from './objects-library';
import { WORK_LIBRARY } from './work-library';
import { EVENTS_LIBRARY } from './events-library';
import { PETS_LIBRARY } from './pets-library';
import { SOCIAL_LIBRARY } from './social-library';
import { LIFE_LIBRARY } from './life-library';
import { EXPERIENCE_LIBRARY } from './experience-library';
import { WISHES_LIBRARY } from './wishes-library';
import { ATLAS_META_MAP, WORLD_ATLAS_UNITS } from './world-atlas';

interface CommandItem {
  readonly id: string;
  readonly group:
    | '展厅导航'
    | '影视片库'
    | '小说书房'
    | '音乐唱片'
    | '游戏卡带'
    | '美食风味'
    | '器物美学'
    | '职业编年'
    | '现场票根'
    | '宠物伙伴'
    | '同行人物'
    | '日常栖居'
    | '人生转折'
    | '星愿灯塔'
    | '世界坐标'
    | '生命之光';
  readonly title: string;
  readonly subtitle: string;
  readonly accent:
    | 'gold'
    | 'cinema'
    | 'novel'
    | 'music'
    | 'gaming'
    | 'food'
    | 'travel'
    | 'lifelight'
    | 'studio';
  readonly href?: string;
  readonly action?: 'quick-record';
}

const HALL_LABEL: Record<LifeLightHallCode, string> = {
  sports: '07 运动',
  talent: '08 才艺',
  learning: '15 学习',
};

const NAV_COMMANDS: readonly CommandItem[] = [
  { id: 'nav:home', group: '展厅导航', title: '3D 展馆大厅', subtitle: '回到全景人生博物馆大厅', accent: 'gold', href: '/' },
  { id: 'nav:self', group: '展厅导航', title: '01 我 · 人生全景与年度策展', subtitle: '馆长铭牌 · 多维雷达 · 可下载年度纪念海报', accent: 'gold', href: '/self' },
  { id: 'nav:cinema', group: '展厅导航', title: '02 影视博物馆', subtitle: '128+ 经典片库 · 艺术海报墙 · 观影票根', accent: 'cinema', href: '/cinema' },
  { id: 'nav:novel', group: '展厅导航', title: '03 深夜书房与藏书阁', subtitle: '64+ 书单 · 实体书脊书架 · 宣纸金句墙', accent: 'novel', href: '/novel' },
  { id: 'nav:music', group: '展厅导航', title: '04 午夜黑胶唱片室', subtitle: '64+ 经典黑胶 · 交互唱盘 · 人生歌单与现场票根', accent: 'music', href: '/music' },
  { id: 'nav:gaming', group: '展厅导航', title: '05 街机与卡带收藏室', subtitle: '48+ 经典游戏 · 主机柜 · 通关时长与白金里程碑', accent: 'gaming', href: '/gaming' },
  { id: 'nav:travel', group: '展厅导航', title: '06 旅游与 3D 地球仪', subtitle: '点亮星球 · 3D 照片光柱投影 · 世界护照', accent: 'travel', href: '/travel' },
  { id: 'nav:lifelight', group: '展厅导航', title: '07·08·15 生命之光星图', subtitle: '运动 · 才艺 · 学习 双轴人生星座', accent: 'lifelight', href: '/lifelight' },
  { id: 'nav:studio', group: '展厅导航', title: '09·10 光影暗房与创作画廊', subtitle: '摄影暗房与艺术装裱 · 35mm 接触印相 · 系列画册', accent: 'studio', href: '/studio' },
  { id: 'nav:food', group: '展厅导航', title: '11 风味手帐与私房食谱', subtitle: '48+ 环球风味 · 私房食谱步骤卡 · 城市寻味', accent: 'food', href: '/food' },
  { id: 'nav:objects', group: '展厅导航', title: '12·13·14 器物美学馆', subtitle: '穿搭造型 · 珍藏标本 · 科技器物与流转志', accent: 'studio', href: '/objects' },
  { id: 'nav:work', group: '展厅导航', title: '16 职业编年馆', subtitle: '黄铜工牌 · 行业篇章 · 代表交付与造物履迹', accent: 'gold', href: '/work' },
  { id: 'nav:events', group: '展厅导航', title: '17 现场票根馆', subtitle: '演唱会 · 展览 · 赛事 · 撕裂票根收藏册', accent: 'music', href: '/events' },
  { id: 'nav:pets', group: '展厅导航', title: '18 宠物陪伴纪念馆', subtitle: '小生命肖像章 · 陪伴天数 · 趣事与彩虹星球思念', accent: 'gold', href: '/pets' },
  { id: 'nav:social', group: '展厅导航', title: '19 同行者人物志', subtitle: '本机私密羁绊星轨 · 共同经历与跨馆同行共鸣', accent: 'music', href: '/social' },
  { id: 'nav:life', group: '展厅导航', title: '20 日常栖居馆', subtitle: '阳光拍立得墙 · 居住角落 · 日常习惯与烟火瞬间', accent: 'food', href: '/life' },
  { id: 'nav:experience', group: '展厅导航', title: '21 人生经历与转折馆', subtitle: '第一次 · 重要分岔口 · 跨馆里程碑零重复碑林', accent: 'gold', href: '/experience' },
  { id: 'nav:wishes', group: '展厅导航', title: '22 星愿灯塔馆', subtitle: '全馆跨展厅心愿聚合与点亮实现仪式', accent: 'gold', href: '/wishes' },
  { id: 'nav:timeline', group: '展厅导航', title: '21 人生长河时间线', subtitle: '按时间回看全部展厅的流光记忆', accent: 'gold', href: '/timeline' },
  { id: 'nav:backup', group: '展厅导航', title: '档案金库与备份', subtitle: '导出或恢复加密 .lifemuseum 档案', accent: 'gold', href: '/backup' },
  { id: 'nav:quick', group: '展厅导航', title: '快速记录此刻', subtitle: '随时记下一段想法、瞬间或生活切片', accent: 'gold', action: 'quick-record' },
];

export function CommandPalette({
  open,
  onClose,
  onOpenQuickRecord,
}: {
  open: boolean;
  onClose: () => void;
  onOpenQuickRecord?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const allItems = useMemo<readonly CommandItem[]>(() => {
    const cinema: CommandItem[] = CINEMA_LIBRARY.map((w) => ({
      id: `cmd:${w.id}`,
      group: '影视片库',
      title: w.title,
      subtitle: `${w.releaseYear} · ${w.region} · ${w.director} · ${w.genres.slice(0, 2).join('/')}`,
      accent: 'cinema',
      href: `/cinema?q=${encodeURIComponent(w.title)}`,
    }));
    const places: CommandItem[] = WORLD_ATLAS_UNITS
      .filter((u) => u.coordinates && u.level !== 'world' && u.level !== 'country')
      .map((u) => {
        const meta = ATLAS_META_MAP.get(u.id);
        return {
          id: `cmd:${u.id}`,
          group: '世界坐标',
          title: u.name,
          subtitle: meta ? `${meta.countryLabel} · ${meta.region} · ${meta.flavor}` : '世界坐标',
          accent: 'travel',
          href: `/travel?place=${encodeURIComponent(u.id)}`,
        };
      });
    const novels: CommandItem[] = NOVEL_LIBRARY.map((b) => ({
      id: `cmd:${b.id}`,
      group: '小说书房',
      title: `《${b.title}》`,
      subtitle: `${b.author} · ${b.year} · ${b.region} · ${b.tags.slice(0, 2).join('/')}`,
      accent: 'novel',
      href: `/novel?q=${encodeURIComponent(b.title)}`,
    }));
    const music: CommandItem[] = MUSIC_LIBRARY.map((m) => ({
      id: `cmd:${m.id}`,
      group: '音乐唱片',
      title: `《${m.title}》`,
      subtitle: `${m.artist} · ${m.releaseYear} · ${m.genre} · ${m.moodTag}`,
      accent: 'music',
      href: `/music?q=${encodeURIComponent(m.title)}`,
    }));
    const games: CommandItem[] = GAMING_LIBRARY.map((g) => ({
      id: `cmd:${g.id}`,
      group: '游戏卡带',
      title: `《${g.title}》`,
      subtitle: `${g.studio} · ${g.releaseYear} · ${g.genre}`,
      accent: 'gaming',
      href: `/gaming?q=${encodeURIComponent(g.title)}`,
    }));
    const foods: CommandItem[] = FOOD_LIBRARY.map((f) => ({
      id: `cmd:${f.id}`,
      group: '美食风味',
      title: f.title,
      subtitle: `${f.cityOrPlace} · ${f.cuisine} · ${f.flavorTags.join('/')}`,
      accent: 'food',
      href: `/food?q=${encodeURIComponent(f.title)}`,
    }));
    const objects: CommandItem[] = OBJECTS_LIBRARY.map((o) => ({
      id: `cmd:${o.id}`,
      group: '器物美学',
      title: o.title,
      subtitle: `${o.category} · ${o.brandOrMaker} · ${o.styleOrEra}`,
      accent: 'studio',
      href: '/objects',
    }));
    const work: CommandItem[] = WORK_LIBRARY.map((w) => ({
      id: `cmd:${w.id}`,
      group: '职业编年',
      title: w.title,
      subtitle: `${w.industry} · ${w.roleTitle} · ${w.cityOrMode}`,
      accent: 'gold',
      href: '/work',
    }));
    const events: CommandItem[] = EVENTS_LIBRARY.map((e) => ({
      id: `cmd:${e.id}`,
      group: '现场票根',
      title: e.title,
      subtitle: `${e.city} · ${e.venue} · ${e.eventSeries}`,
      accent: 'music',
      href: '/events',
    }));
    const pets: CommandItem[] = PETS_LIBRARY.map((p) => ({
      id: `cmd:${p.id}`,
      group: '宠物伙伴',
      title: p.name,
      subtitle: `${p.breedOrColor} · ${p.favoriteThing}`,
      accent: 'gold',
      href: '/pets',
    }));
    const social: CommandItem[] = SOCIAL_LIBRARY.map((s) => ({
      id: `cmd:${s.id}`,
      group: '同行人物',
      title: s.name,
      subtitle: `${s.relationLabel} · ${s.cityOrBond}`,
      accent: 'music',
      href: '/social',
    }));
    const life: CommandItem[] = LIFE_LIBRARY.map((l) => ({
      id: `cmd:${l.id}`,
      group: '日常栖居',
      title: l.title,
      subtitle: `${l.spaceOrPlace} · ${l.seasonOrTime}`,
      accent: 'food',
      href: '/life',
    }));
    const experiences: CommandItem[] = EXPERIENCE_LIBRARY.map((ex) => ({
      id: `cmd:${ex.id}`,
      group: '人生转折',
      title: ex.title,
      subtitle: `${ex.chapterOrEra} · ${ex.takeaway}`,
      accent: 'gold',
      href: '/experience',
    }));
    const wishes: CommandItem[] = WISHES_LIBRARY.map((w) => ({
      id: `cmd:${w.id}`,
      group: '星愿灯塔',
      title: w.title,
      subtitle: w.whyItMatters,
      accent: 'gold',
      href: '/wishes',
    }));
    const activities: CommandItem[] = LIFELIGHT_CATALOG.map((a) => ({
      id: `cmd:${a.id}`,
      group: '生命之光',
      title: a.name,
      subtitle: `${HALL_LABEL[a.hallCode]} · 点亮这颗星辰`,
      accent: 'lifelight',
      href: `/lifelight?hall=${encodeURIComponent(a.hallCode)}&activity=${encodeURIComponent(a.id)}`,
    }));
    return [
      ...NAV_COMMANDS,
      ...cinema,
      ...novels,
      ...music,
      ...games,
      ...foods,
      ...objects,
      ...work,
      ...events,
      ...pets,
      ...social,
      ...life,
      ...experiences,
      ...wishes,
      ...places,
      ...activities,
    ];
  }, []);

  const results = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('zh-CN');
    if (!needle) {
      return [
        ...NAV_COMMANDS,
        ...allItems.filter((i) => i.group === '影视片库').slice(0, 2),
        ...allItems.filter((i) => i.group === '小说书房').slice(0, 2),
        ...allItems.filter((i) => i.group === '音乐唱片').slice(0, 2),
        ...allItems.filter((i) => i.group === '世界坐标').slice(0, 2),
      ];
    }
    const matched: CommandItem[] = [];
    for (const item of allItems) {
      const hay = `${item.title} ${item.subtitle} ${item.group}`.toLocaleLowerCase('zh-CN');
      if (hay.includes(needle)) {
        matched.push(item);
        if (matched.length >= 24) break;
      }
    }
    return matched;
  }, [allItems, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  function runItem(item: CommandItem) {
    onClose();
    if (item.action === 'quick-record') {
      onOpenQuickRecord?.();
      return;
    }
    if (item.href && typeof window !== 'undefined') window.location.assign(item.href);
  }

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveIndex((idx) => (results.length ? (idx + 1) % results.length : 0));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveIndex((idx) => (results.length ? (idx - 1 + results.length) % results.length : 0));
      } else if (event.key === 'Enter' && results[activeIndex]) {
        event.preventDefault();
        runItem(results[activeIndex]!);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!open) return null;

  return (
    <div
      className="cmd-backdrop"
      role="presentation"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <section className="cmd-palette" role="dialog" aria-modal="true" aria-label="全馆星际检索面板">
        <div className="cmd-input-row">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="检索全馆：影视、小说、唱片、游戏、美食、城市或直达展厅…"
            aria-label="全馆检索"
          />
          <kbd className="cmd-kbd">ESC</kbd>
        </div>

        <div className="cmd-results" role="listbox">
          {results.length === 0 ? (
            <p className="cmd-empty">未找到与「{query}」匹配的馆藏坐标或展厅。</p>
          ) : (
            results.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={idx === activeIndex}
                className="cmd-item"
                data-accent={item.accent}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => runItem(item)}
              >
                <span className="cmd-item-dot" aria-hidden="true" />
                <span className="cmd-item-text">
                  <strong>{item.title}</strong>
                  <small>{item.subtitle}</small>
                </span>
                <span className="cmd-item-group">{item.group}</span>
              </button>
            ))
          )}
        </div>

        <div className="cmd-foot">
          <span>↑↓ 选择 · Enter 直达</span>
          <span>22 / 22 座专馆全馆大满贯开放 · 检索全馆典藏或直达任意展厅</span>
        </div>
      </section>
    </div>
  );
}
