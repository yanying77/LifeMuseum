'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  addSelfEraMilestone,
  buildTravelSnapshot,
  getSelfIdentity,
  listCinemaTimeline,
  listEventEntries,
  listFoodEntries,
  listGameEntries,
  listLifeEntries,
  listLifeLightBoard,
  listMusicEntries,
  listNovelEntries,
  listObjectEntries,
  listPetEntries,
  listProjectedExperiences,
  listProjectedWishes,
  listSocialEntries,
  listStudioWorks,
  listTravelTimeline,
  listWorkEntries,
  removeSelfEraMilestone,
  saveSelfIdentity,
  type EventEntry,
  type FoodEntry,
  type GameEntry,
  type LifeEntry,
  type LifeLightBoardItem,
  type MusicEntry,
  type NovelEntry,
  type ObjectEntry,
  type PetEntry,
  type ProjectedExperienceItem,
  type ProjectedWishItem,
  type SelfIdentityRecord,
  type SocialEntry,
  type StudioWorkEntry,
  type TimelineEntry,
  type TravelTimelineEntry,
  type WorkEntry,
} from '@lifemuseum/application';
import { MBTI_OPTIONS, ZODIAC_OPTIONS } from '@lifemuseum/domain';
import {
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Camera,
  Cat,
  Clapperboard,
  Compass,
  Disc3,
  Download,
  Gamepad2,
  Gem,
  Globe2,
  History,
  IdCard,
  MapPin,
  Milestone,
  Plus,
  Sparkles,
  Sun,
  Ticket,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { HallShell } from '../../src/museum/hall-shell';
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
} from '../../src/museum/cover-resolver';
import {
  ShimmerActionButton,
  ShimmerActionLink,
} from '../../src/museum/ui/showcase-primitives';
import { CuratorProjectIndex, type CuratorIndexItem } from '../../src/museum/ui/subframe-motion';
import { useMuseum } from '../../src/museum/museum-provider';
import { getWebStore } from '../../src/museum/store-singleton';
import { createWebCinemaPorts } from '../../src/museum/cinema-ports';
import { createWebTravelPorts } from '../../src/museum/travel-ports';
import { createWebLifeLightPorts } from '../../src/museum/lifelight-ports';
import { createWebStudioPorts } from '../../src/museum/studio-ports';
import { createWebNovelMusicPorts } from '../../src/museum/novel-music-ports';
import { createWebHallsV7Ports } from '../../src/museum/halls-v7-ports';
import { createWebHallsV8Ports, createWebWishProjectionPorts } from '../../src/museum/halls-v8-ports';
import { createWebExperienceProjectionPorts, createWebHallsV9Ports } from '../../src/museum/halls-v9-ports';
import { triggerLightBurst } from '../../src/museum/light-burst';

interface PanoramaData {
  readonly identity: SelfIdentityRecord;
  readonly cinema: readonly TimelineEntry[];
  readonly novel: readonly NovelEntry[];
  readonly music: readonly MusicEntry[];
  readonly gaming: readonly GameEntry[];
  readonly travel: readonly TravelTimelineEntry[];
  readonly litPlacesCount: number;
  readonly lifelight: readonly LifeLightBoardItem[];
  readonly studio: readonly StudioWorkEntry[];
  readonly food: readonly FoodEntry[];
  readonly objects: readonly ObjectEntry[];
  readonly work: readonly WorkEntry[];
  readonly events: readonly EventEntry[];
  readonly pets: readonly PetEntry[];
  readonly social: readonly SocialEntry[];
  readonly life: readonly LifeEntry[];
  readonly experiences: readonly ProjectedExperienceItem[];
  readonly wishes: readonly ProjectedWishItem[];
}

function yearOf(ts: number): number | null {
  if (!ts || !Number.isFinite(ts)) return null;
  const y = new Date(ts).getFullYear();
  return y >= 1900 && y <= 2150 ? y : null;
}

function renderAnnualPosterDataUrl(args: {
  museumName: string;
  year: number;
  chapter: string;
  motto: string;
  badges: readonly string[];
  stats: readonly { label: string; value: string; accent: string }[];
  highlights: readonly { hall: string; title: string; detail: string }[];
}): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1620;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Deep museum obsidian & champagne aura backdrop
  const bg = ctx.createLinearGradient(0, 0, 1080, 1620);
  bg.addColorStop(0, '#101219');
  bg.addColorStop(0.5, '#090b10');
  bg.addColorStop(1, '#120f0c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1620);

  const glow1 = ctx.createRadialGradient(540, 260, 40, 540, 260, 560);
  glow1.addColorStop(0, 'rgba(244, 212, 144, 0.22)');
  glow1.addColorStop(1, 'rgba(244, 212, 144, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, 1080, 900);

  const glow2 = ctx.createRadialGradient(840, 1280, 30, 840, 1280, 460);
  glow2.addColorStop(0, 'rgba(104, 234, 184, 0.14)');
  glow2.addColorStop(1, 'rgba(104, 234, 184, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 760, 1080, 860);

  // Double gold-foil museum poster border
  ctx.strokeStyle = 'rgba(244, 212, 144, 0.52)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, 996, 1536);
  ctx.strokeStyle = 'rgba(244, 212, 144, 0.2)';
  ctx.lineWidth = 1;
  ctx.strokeRect(56, 56, 968, 1508);

  // Header
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(244, 212, 144, 0.85)';
  ctx.font = '600 22px "Microsoft YaHei", "Noto Sans SC", sans-serif';
  ctx.fillText(`LIFEMUSEUM · ${args.year} ANNUAL CURATION`, 540, 132);

  ctx.fillStyle = '#fcf6e8';
  ctx.font = '600 62px "Noto Serif SC", "Songti SC", Georgia, serif';
  ctx.fillText(args.museumName.slice(0, 16), 540, 224);

  ctx.fillStyle = '#f2cf88';
  ctx.font = '500 30px "Noto Serif SC", Georgia, serif';
  ctx.fillText(args.chapter.slice(0, 28), 540, 286);

  if (args.motto) {
    ctx.fillStyle = 'rgba(232, 226, 212, 0.78)';
    ctx.font = '400 24px "Microsoft YaHei", sans-serif';
    ctx.fillText(`「${args.motto.slice(0, 36)}」`, 540, 340);
  }

  if (args.badges.length > 0) {
    ctx.fillStyle = 'rgba(244, 212, 144, 0.72)';
    ctx.font = '500 20px "Microsoft YaHei", sans-serif';
    ctx.fillText(args.badges.join('  ·  '), 540, 392);
  }

  // Divider
  ctx.strokeStyle = 'rgba(244, 212, 144, 0.34)';
  ctx.beginPath();
  ctx.moveTo(140, 434);
  ctx.lineTo(940, 434);
  ctx.stroke();

  // 8-Wing Metrics Grid (4x2)
  const startY = 486;
  const colW = 216;
  const rowH = 150;
  args.stats.slice(0, 8).forEach((st, idx) => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const x = 96 + col * (colW + 12);
    const y = startY + row * (rowH + 14);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(x, y, colW, rowH);
    ctx.strokeStyle = 'rgba(255, 240, 206, 0.16)';
    ctx.strokeRect(x, y, colW, rowH);
    ctx.fillStyle = st.accent;
    ctx.fillRect(x, y, colW, 3);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff9ee';
    ctx.font = '600 44px Georgia, serif';
    ctx.fillText(st.value, x + colW / 2, y + 78);
    ctx.fillStyle = 'rgba(226, 222, 210, 0.72)';
    ctx.font = '400 20px "Microsoft YaHei", sans-serif';
    ctx.fillText(st.label, x + colW / 2, y + 120);
  });

  // Curated Annual Highlights
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(244, 212, 144, 0.85)';
  ctx.font = '600 22px "Microsoft YaHei", sans-serif';
  ctx.fillText(`${args.year} 年度高光展品 · ANNUAL HIGHLIGHTS`, 96, 882);

  const list = args.highlights.length > 0
    ? args.highlights.slice(0, 6)
    : [{ hall: '策展序言', title: '静候你的年度高光入藏', detail: '任选一座专馆点亮记忆，它们会自动汇聚进这张年度展馆海报。' }];

  list.forEach((item, idx) => {
    const y = 918 + idx * 96;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.fillRect(96, y, 888, 82);
    ctx.strokeStyle = 'rgba(244, 212, 144, 0.2)';
    ctx.strokeRect(96, y, 888, 82);

    ctx.fillStyle = '#f2cf88';
    ctx.font = '600 18px "Microsoft YaHei", sans-serif';
    ctx.fillText(item.hall, 122, y + 32);

    ctx.fillStyle = '#fbf7ee';
    ctx.font = '600 26px "Noto Serif SC", Georgia, serif';
    ctx.fillText(item.title.slice(0, 26), 248, y + 34);

    ctx.fillStyle = 'rgba(218, 222, 232, 0.68)';
    ctx.font = '400 18px "Microsoft YaHei", sans-serif';
    ctx.fillText(item.detail.slice(0, 44), 248, y + 65);
  });

  // Footer colophon
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(244, 212, 144, 0.56)';
  ctx.font = '400 19px "Microsoft YaHei", sans-serif';
  ctx.fillText('光 = 记忆 · 一座在夜色里亮起来的私人人生博物馆', 540, 1536);

  return canvas.toDataURL('image/png');
}

export default function SelfPanoramaPage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const [data, setData] = useState<PanoramaData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const currentYear = new Date().getFullYear();
  const [reportYear, setReportYear] = useState<number>(currentYear);
  const [posterUrl, setPosterUrl] = useState<string | null>(null);

  // Identity editor modal
  const [editOpen, setEditOpen] = useState(false);
  const [formChapter, setFormChapter] = useState('');
  const [formMotto, setFormMotto] = useState('');
  const [formMbti, setFormMbti] = useState('');
  const [formZodiac, setFormZodiac] = useState('');
  const [formCity, setFormCity] = useState('');
  const [formKeywords, setFormKeywords] = useState('');

  // Era milestone form
  const [eraYear, setEraYear] = useState(String(currentYear));
  const [eraTitle, setEraTitle] = useState('');
  const [eraDetail, setEraDetail] = useState('');

  const refresh = useCallback(async () => {
    if (!museum) return;
    const handle = await getWebStore();
    const travelPorts = createWebTravelPorts(handle);
    const lifelightPorts = createWebLifeLightPorts(handle);
    const studioPorts = createWebStudioPorts(handle);
    const novelMusicPorts = createWebNovelMusicPorts(handle);
    const v7Ports = createWebHallsV7Ports(handle);
    const v8Ports = createWebHallsV8Ports(handle);
    const wishProjPorts = createWebWishProjectionPorts(handle);
    const v9Ports = createWebHallsV9Ports(handle);
    const expProjPorts = createWebExperienceProjectionPorts(handle);

    const [
      identity,
      cinema,
      novel,
      music,
      gaming,
      travel,
      geo,
      lifelight,
      studio,
      food,
      objects,
      work,
      events,
      pets,
      social,
      life,
      experiences,
      wishes,
    ] = await Promise.all([
      getSelfIdentity(v7Ports, museum.id),
      listCinemaTimeline(createWebCinemaPorts(handle), museum.id),
      listNovelEntries(novelMusicPorts, museum.id),
      listMusicEntries(novelMusicPorts, museum.id),
      listGameEntries(v7Ports, museum.id),
      listTravelTimeline(travelPorts, museum.id),
      buildTravelSnapshot(travelPorts, museum.id),
      listLifeLightBoard(lifelightPorts, museum.id),
      listStudioWorks(studioPorts, museum.id),
      listFoodEntries(v7Ports, museum.id),
      listObjectEntries(v8Ports, museum.id),
      listWorkEntries(v9Ports, museum.id),
      listEventEntries(v8Ports, museum.id),
      listPetEntries(v9Ports, museum.id),
      listSocialEntries(v9Ports, museum.id),
      listLifeEntries(v9Ports, museum.id),
      listProjectedExperiences(expProjPorts, museum.id),
      listProjectedWishes(wishProjPorts, museum.id),
    ]);
    const litPlacesCount = geo.relations.filter((r) => r.relationState === 'visited' || r.relationState === 'lived').length;
    setData({
      identity,
      cinema,
      novel,
      music,
      gaming,
      travel,
      litPlacesCount,
      lifelight,
      studio,
      food,
      objects,
      work,
      events,
      pets,
      social,
      life,
      experiences,
      wishes,
    });
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取人生全景档案失败');
      setLoading(false);
    });
  }, [museumStatus, museum, refresh]);

  const availableYears = useMemo(() => {
    const years = new Set<number>([currentYear]);
    if (!data) return [currentYear];
    for (const c of data.cinema) { const y = yearOf(c.watchedAt); if (y) years.add(y); }
    for (const n of data.novel) { const y = yearOf(n.occurredAt); if (y) years.add(y); }
    for (const m of data.music) { const y = yearOf(m.occurredAt); if (y) years.add(y); }
    for (const g of data.gaming) { const y = yearOf(g.occurredAt); if (y) years.add(y); }
    for (const t of data.travel) { const y = Number(t.event.startedOn.slice(0, 4)); if (y >= 1900 && y <= 2150) years.add(y); }
    for (const s of data.studio) { const y = yearOf(s.occurredAt); if (y) years.add(y); }
    for (const f of data.food) { const y = yearOf(f.occurredAt); if (y) years.add(y); }
    for (const o of data.objects) { const y = o.metadata.acquiredYear ?? yearOf(o.recordedAt); if (y) years.add(y); }
    for (const w of data.work) { const y = yearOf(w.recordedAt); if (y) years.add(y); }
    for (const ev of data.events) { const y = yearOf(ev.occurredAt); if (y) years.add(y); }
    for (const pt of data.pets) { const y = yearOf(pt.recordedAt); if (y) years.add(y); }
    for (const sc of data.social) { const y = yearOf(sc.recordedAt); if (y) years.add(y); }
    for (const lf of data.life) { const y = yearOf(lf.occurredAt); if (y) years.add(y); }
    for (const ex of data.experiences) { if (ex.sortYear >= 1900 && ex.sortYear <= 2150) years.add(ex.sortYear); }
    for (const item of data.lifelight) {
      for (const r of item.records) { const y = yearOf(r.record.occurredAt); if (y) years.add(y); }
    }
    return [...years].sort((a, b) => b - a);
  }, [data, currentYear]);

  // All-time radar axes across 8 open curatorial dimensions
  const radarAxes = useMemo(() => {
    if (!data) return [];
    const litStars = data.lifelight.filter((i) => i.light.level !== 'unlit').length;
    const raw = [
      { key: 'cinema', label: '02 影视', href: '/cinema', count: data.cinema.length, unit: '次观看', accent: '#f4c97a', icon: <Clapperboard size={17} /> },
      { key: 'novel', label: '03 小说', href: '/novel', count: data.novel.length, unit: '本藏书', accent: '#e8be76', icon: <BookOpen size={17} /> },
      { key: 'music', label: '04 音乐', href: '/music', count: data.music.length, unit: '张黑胶', accent: '#c09bff', icon: <Disc3 size={17} /> },
      { key: 'gaming', label: '05 游戏', href: '/gaming', count: data.gaming.length, unit: '盘卡带', accent: '#54e8ff', icon: <Gamepad2 size={17} /> },
      { key: 'travel', label: '06 旅游', href: '/travel', count: data.travel.length + data.litPlacesCount, unit: '足迹', accent: '#68d8ff', icon: <Globe2 size={17} /> },
      { key: 'lifelight', label: '07·08·15 星图', href: '/lifelight', count: litStars, unit: '颗星辰', accent: '#68eab8', icon: <Sparkles size={17} /> },
      { key: 'studio', label: '09·10 画廊', href: '/studio', count: data.studio.length, unit: '幅作品', accent: '#e6edf5', icon: <Camera size={17} /> },
      { key: 'food', label: '11 美食', href: '/food', count: data.food.length, unit: '道风味', accent: '#f29e52', icon: <UtensilsCrossed size={17} /> },
      { key: 'objects', label: '12-14 器物', href: '/objects', count: data.objects.length, unit: '件藏物', accent: '#b7c8dd', icon: <Gem size={17} /> },
      { key: 'work', label: '16 工作', href: '/work', count: data.work.length, unit: '段篇章', accent: '#f3cc82', icon: <Briefcase size={17} /> },
      { key: 'events', label: '17 现场', href: '/events', count: data.events.length, unit: '枚票根', accent: '#f59aa8', icon: <Ticket size={17} /> },
      { key: 'pets', label: '18 宠物', href: '/pets', count: data.pets.length, unit: '位伙伴', accent: '#f6cb82', icon: <Cat size={17} /> },
      { key: 'social', label: '19 社交', href: '/social', count: data.social.length, unit: '颗星辰', accent: '#cca3ff', icon: <Users size={17} /> },
      { key: 'life', label: '20 生活', href: '/life', count: data.life.length, unit: '张日常', accent: '#8ae8c6', icon: <Sun size={17} /> },
      { key: 'experience', label: '21 经历', href: '/experience', count: data.experiences.length, unit: '座里程碑', accent: '#9fd2ff', icon: <Milestone size={17} /> },
      { key: 'wishes', label: '22 愿望', href: '/wishes', count: data.wishes.length, unit: '枚星愿', accent: '#f6d282', icon: <Compass size={17} /> },
    ];
    const max = Math.max(4, ...raw.map((r) => r.count));
    return raw.map((r) => ({ ...r, ratio: r.count === 0 ? 0.08 : Math.min(1, 0.22 + (r.count / max) * 0.78) }));
  }, [data]);

  const totalCollections = useMemo(() => radarAxes.reduce((sum, a) => sum + a.count, 0), [radarAxes]);
  const litHallCount = useMemo(() => radarAxes.filter((a) => a.count > 0).length, [radarAxes]);
  const totalGameHours = useMemo(
    () => (data ? Math.round(data.gaming.reduce((s, g) => s + (g.metadata.playtimeHours ?? 0), 0) * 10) / 10 : 0),
    [data],
  );

  // Annual Curation Report for selected reportYear (strictly from real records!)
  const annual = useMemo(() => {
    if (!data) return null;
    const cinemaY = data.cinema.filter((c) => yearOf(c.watchedAt) === reportYear);
    const novelY = data.novel.filter((n) => yearOf(n.occurredAt) === reportYear);
    const musicY = data.music.filter((m) => yearOf(m.occurredAt) === reportYear);
    const gamingY = data.gaming.filter((g) => yearOf(g.occurredAt) === reportYear);
    const travelY = data.travel.filter((t) => Number(t.event.startedOn.slice(0, 4)) === reportYear);
    const studioY = data.studio.filter((s) => yearOf(s.occurredAt) === reportYear);
    const foodY = data.food.filter((f) => yearOf(f.occurredAt) === reportYear);
    const objectsY = data.objects.filter((o) => (o.metadata.acquiredYear ?? yearOf(o.recordedAt)) === reportYear);
    const workY = data.work.filter((w) => yearOf(w.recordedAt) === reportYear);
    const eventsY = data.events.filter((e) => yearOf(e.occurredAt) === reportYear);
    const petsY = data.pets.filter((p) => yearOf(p.recordedAt) === reportYear);
    const socialY = data.social.filter((s) => yearOf(s.recordedAt) === reportYear);
    const lifeY = data.life.filter((l) => yearOf(l.occurredAt) === reportYear);
    const expNativeY = data.experiences.filter((ex) => ex.sourceKind === 'native' && ex.sortYear === reportYear);
    const wishesFulfilledY = data.wishes.filter((w) => w.status === 'fulfilled' && yearOf(w.fulfilledAt ?? 0) === reportYear);
    const lifelightRecordsY = data.lifelight.reduce(
      (sum, item) => sum + item.records.filter((r) => yearOf(r.record.occurredAt) === reportYear).length,
      0,
    );
    const gameHoursY = Math.round(gamingY.reduce((s, g) => s + (g.metadata.playtimeHours ?? 0), 0) * 10) / 10;

    const highlights: { hall: string; title: string; detail: string; href: string }[] = [];
    const topFilm = [...cinemaY].sort((a, b) => (b.personalRating ?? 0) - (a.personalRating ?? 0))[0];
    if (topFilm) {
      highlights.push({
        hall: '年度银幕',
        title: `《${topFilm.workTitle}》`,
        detail: [topFilm.personalRating ? `个人评分 ${topFilm.personalRating}/10` : null, topFilm.venue].filter(Boolean).join(' · ') || '留存了你的观影时刻',
        href: `/cinema?work=${encodeURIComponent(topFilm.workId)}`,
      });
    }
    const topBook = [...novelY].sort((a, b) => (b.metadata.rating ?? 0) - (a.metadata.rating ?? 0))[0];
    if (topBook) {
      highlights.push({
        hall: '年度好书',
        title: `《${topBook.title}》`,
        detail: [topBook.metadata.author, topBook.metadata.excerpts.length > 0 ? `${topBook.metadata.excerpts.length} 句折角摘录` : null].filter(Boolean).join(' · ') || '深夜书房珍藏',
        href: '/novel',
      });
    }
    const topMusic = [...musicY].sort((a, b) => (b.metadata.rating ?? 0) - (a.metadata.rating ?? 0))[0];
    if (topMusic) {
      highlights.push({
        hall: '年度黑胶',
        title: `《${topMusic.title}》`,
        detail: [topMusic.metadata.artist, topMusic.metadata.playlistName ? `歌单「${topMusic.metadata.playlistName}」` : topMusic.metadata.liveVenue].filter(Boolean).join(' · '),
        href: '/music',
      });
    }
    const topGame = [...gamingY].sort((a, b) => (b.metadata.playtimeHours ?? 0) - (a.metadata.playtimeHours ?? 0))[0];
    if (topGame) {
      highlights.push({
        hall: '年度卡带',
        title: `《${topGame.title}》`,
        detail: [topGame.metadata.playtimeHours ? `游玩 ${topGame.metadata.playtimeHours} 小时` : null, topGame.metadata.platinum ? '全成就白金达成' : topGame.metadata.genre].filter(Boolean).join(' · ') || '街机收藏室珍藏',
        href: '/gaming',
      });
    }
    const topTrip = travelY[0];
    if (topTrip) {
      highlights.push({
        hall: '年度足迹',
        title: topTrip.event.title,
        detail: `${topTrip.event.startedOn} — ${topTrip.event.endedOn} · ${topTrip.visits.map((v) => v.placeName).join(' → ')}`,
        href: '/travel',
      });
    }
    const topFood = [...foodY].sort((a, b) => (b.metadata.rating ?? 0) - (a.metadata.rating ?? 0))[0];
    if (topFood) {
      highlights.push({
        hall: '年度风味',
        title: topFood.title,
        detail: [topFood.metadata.cityOrPlace, topFood.metadata.cuisine, topFood.metadata.companion ? `同桌：${topFood.metadata.companion}` : null].filter(Boolean).join(' · ') || '舌尖难忘记忆',
        href: '/food',
      });
    }
    const topWork = studioY[0];
    if (topWork) {
      highlights.push({
        hall: '年度创作',
        title: `《${topWork.title}》`,
        detail: [topWork.metadata.theme, topWork.metadata.style, topWork.metadata.gearOrMedium].filter(Boolean).join(' · '),
        href: '/studio',
      });
    }
    const topEvent = eventsY[0];
    if (topEvent) {
      highlights.push({
        hall: '年度现场',
        title: topEvent.title,
        detail: [topEvent.metadata.dateLabel, topEvent.metadata.city, topEvent.metadata.venue].filter(Boolean).join(' · ') || '现场票根珍藏',
        href: '/events',
      });
    }
    const topObject = objectsY[0];
    if (topObject) {
      highlights.push({
        hall: '年度器物',
        title: topObject.title,
        detail: [topObject.metadata.category, topObject.metadata.brandOrMaker, topObject.metadata.styleOrEra].filter(Boolean).join(' · ') || '器物美学馆藏',
        href: '/objects',
      });
    }
    const topWish = wishesFulfilledY[0];
    if (topWish) {
      highlights.push({
        hall: '圆梦时刻',
        title: topWish.title,
        detail: topWish.fulfillmentNote ?? '人生星愿已在今年点亮实现',
        href: '/wishes',
      });
    }
    const topWorkChapter = workY[0];
    if (topWorkChapter) {
      highlights.push({
        hall: '职业篇章',
        title: topWorkChapter.title,
        detail: [topWorkChapter.metadata.organization, topWorkChapter.metadata.roleTitle, topWorkChapter.metadata.highlightAchievement].filter(Boolean).join(' · ') || '职业编年入藏',
        href: '/work',
      });
    }
    const topPet = petsY[0];
    if (topPet) {
      highlights.push({
        hall: '温暖伙伴',
        title: topPet.name,
        detail: topPet.metadata.favoriteThing ?? topPet.story ?? '宠物陪伴纪念馆珍藏',
        href: '/pets',
      });
    }
    const topSocial = socialY[0];
    if (topSocial) {
      highlights.push({
        hall: '同行星轨',
        title: topSocial.name,
        detail: topSocial.metadata.gratitudeNote ?? topSocial.metadata.relationLabel,
        href: '/social',
      });
    }
    const topLife = lifeY[0];
    if (topLife) {
      highlights.push({
        hall: '日常拍立得',
        title: topLife.title,
        detail: [topLife.metadata.spaceOrPlace, topLife.metadata.seasonOrTime].filter(Boolean).join(' · ') || '日常栖居烟火',
        href: '/life',
      });
    }
    const topExp = expNativeY[0];
    if (topExp) {
      highlights.push({
        hall: '人生转折',
        title: topExp.title,
        detail: topExp.takeaway ?? topExp.subtitle ?? '人生经历馆碑文',
        href: '/experience',
      });
    }

    const totalY = cinemaY.length + novelY.length + musicY.length + gamingY.length + travelY.length + studioY.length + foodY.length + objectsY.length + workY.length + eventsY.length + petsY.length + socialY.length + lifeY.length + expNativeY.length + wishesFulfilledY.length + lifelightRecordsY;
    return {
      totalY,
      cinemaCount: cinemaY.length,
      novelCount: novelY.length,
      musicCount: musicY.length,
      gamingCount: gamingY.length,
      gameHoursY,
      travelCount: travelY.length,
      lifelightRecordsY,
      studioCount: studioY.length,
      foodCount: foodY.length,
      highlights,
    };
  }, [data, reportYear]);

  function openIdentityEditor() {
    const meta = data?.identity.metadata;
    setFormChapter(meta?.currentChapter ?? `${currentYear} · 私人人生策展`);
    setFormMotto(meta?.motto ?? '');
    setFormMbti(meta?.mbti ?? '');
    setFormZodiac(meta?.zodiac ?? '');
    setFormCity(meta?.homeCity ?? '');
    setFormKeywords(meta?.lifeKeywords.join('、') ?? '');
    setError(null);
    setEditOpen(true);
  }

  async function handleSaveIdentity(event: FormEvent) {
    event.preventDefault();
    if (!museum || busy) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createWebHallsV7Ports(await getWebStore());
      const keywords = formKeywords
        .split(/[、,，\s]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8);
      await saveSelfIdentity(ports, {
        museumId: museum.id,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
        currentChapter: formChapter.trim() || null,
        motto: formMotto.trim() || null,
        mbti: formMbti.trim() || null,
        zodiac: formZodiac.trim() || null,
        homeCity: formCity.trim() || null,
        lifeKeywords: keywords,
      });
      setEditOpen(false);
      setNotice('已更新馆长身份铭牌');
      if (typeof window !== 'undefined') {
        triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.4, ['#ffd88a', '#68eab8', '#68d8ff']);
      }
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存馆长档案失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddEra(event: FormEvent) {
    event.preventDefault();
    if (!museum || busy || !eraTitle.trim()) return;
    const yearNum = Number(eraYear);
    if (!Number.isInteger(yearNum) || yearNum < 1900 || yearNum > 2150) {
      setError('请填写 1900 至 2150 的有效年份。');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const ports = createWebHallsV7Ports(await getWebStore());
      await addSelfEraMilestone(ports, {
        museumId: museum.id,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
        year: yearNum,
        title: eraTitle,
        detail: eraDetail || null,
      });
      setEraTitle('');
      setEraDetail('');
      setNotice('已将人生大事记刻入馆长编年史');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '添加大事记失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveEra(milestoneId: string) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV7Ports(await getWebStore());
      await removeSelfEraMilestone(ports, {
        museumId: museum.id,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
        milestoneId,
      });
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  function handleGeneratePoster() {
    if (!museum || !data || !annual) return;
    const meta = data.identity.metadata;
    const badges = [meta.mbti, meta.zodiac, meta.homeCity, ...meta.lifeKeywords.slice(0, 3)].filter((x): x is string => Boolean(x));
    const url = renderAnnualPosterDataUrl({
      museumName: museum.name,
      year: reportYear,
      chapter: meta.currentChapter ?? `${reportYear} · 年度策展档案`,
      motto: meta.motto ?? '每一段热爱，都在夜色里发着微光',
      badges,
      stats: [
        { label: '影视观看', value: String(annual.cinemaCount), accent: '#f4c97a' },
        { label: '书房藏书', value: String(annual.novelCount), accent: '#e8be76' },
        { label: '黑胶唱片', value: String(annual.musicCount), accent: '#c09bff' },
        { label: '游戏卡带', value: `${annual.gamingCount}`, accent: '#54e8ff' },
        { label: '旅行记录', value: String(annual.travelCount), accent: '#68d8ff' },
        { label: '生命之光', value: String(annual.lifelightRecordsY), accent: '#68eab8' },
        { label: '光影画廊', value: String(annual.studioCount), accent: '#e6edf5' },
        { label: '美食风味', value: String(annual.foodCount), accent: '#f29e52' },
      ],
      highlights: annual.highlights,
    });
    if (url) {
      setPosterUrl(url);
      if (typeof window !== 'undefined') {
        triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.48, ['#ffd88a', '#68eab8', '#c09bff']);
      }
    }
  }

  function downloadPoster() {
    if (!posterUrl || !museum) return;
    const a = document.createElement('a');
    a.href = posterUrl;
    a.download = `lifemuseum-${reportYear}-annual-curation.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  // Compute SVG polygon coordinates for the 16-axis Curator Radar
  const radarGeometry = useMemo(() => {
    const cx = 160;
    const cy = 160;
    const rMax = 106;
    const n = radarAxes.length || 16;
    const pts = radarAxes.map((axis, idx) => {
      const angle = -Math.PI / 2 + (idx / n) * Math.PI * 2;
      const r = axis.ratio * rMax;
      return {
        ...axis,
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r,
        lx: cx + Math.cos(angle) * (rMax + 27),
        ly: cy + Math.sin(angle) * (rMax + 24),
        ex: cx + Math.cos(angle) * rMax,
        ey: cy + Math.sin(angle) * rMax,
      };
    });
    const polygon = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    return { cx, cy, rMax, pts, polygon };
  }, [radarAxes]);

  const meta = data?.identity.metadata;

  // Curated visual shelf: pull up to 6 most recent real logged items with real covers across halls
  const recentExhibits = useMemo(() => {
    if (!data) return [];
    type RecentExhibit = {
      id: string;
      hall: string;
      title: string;
      subtitle: string;
      href: string;
      cover: string;
      ts: number;
    };
    const items: RecentExhibit[] = [];

    for (const c of data.cinema.slice(0, 6)) {
      const cover = resolveCinemaCover(c.workId, c.workTitle) ?? EDITORIAL_HERO_COVERS.self;
      items.push({
        id: `cinema:${c.eventId}`,
        hall: '02 影视',
        title: c.workTitle,
        subtitle: c.personalRating ? `★ ${c.personalRating}/10` : (c.venue ?? '银幕记录'),
        href: `/cinema?work=${encodeURIComponent(c.workId)}`,
        cover,
        ts: c.watchedAt || 0,
      });
    }
    for (const m of data.music.slice(0, 6)) {
      const cover = resolveMusicCover(m.metadata.catalogId ?? m.id, m.title, m.metadata.artist) ?? EDITORIAL_HERO_COVERS.music;
      items.push({
        id: `music:${m.id}`,
        hall: '04 音乐',
        title: m.title,
        subtitle: m.metadata.artist,
        href: '/music',
        cover,
        ts: m.occurredAt || 0,
      });
    }
    for (const n of data.novel.slice(0, 4)) {
      const cover = resolveNovelCover(n.metadata.catalogId ?? n.id, n.title) ?? EDITORIAL_HERO_COVERS.novel;
      items.push({
        id: `novel:${n.id}`,
        hall: '03 小说',
        title: n.title,
        subtitle: n.metadata.author ?? '深夜书房',
        href: '/novel',
        cover,
        ts: n.occurredAt || 0,
      });
    }
    for (const g of data.gaming.slice(0, 4)) {
      const cover = resolveGameCover(g.metadata.catalogId ?? g.id, g.title) ?? EDITORIAL_HERO_COVERS.self;
      items.push({
        id: `game:${g.id}`,
        hall: '05 游戏',
        title: g.title,
        subtitle: g.metadata.playtimeHours ? `${g.metadata.playtimeHours}h` : (g.metadata.platform ?? '卡带收藏'),
        href: '/gaming',
        cover,
        ts: g.occurredAt || 0,
      });
    }
    for (const t of data.travel.slice(0, 4)) {
      const firstPlace = t.visits[0];
      const cover = resolveTravelCityCover(firstPlace?.geoUnitId, firstPlace?.placeName)
        ?? resolveTravelCountryCover('CN')
        ?? EDITORIAL_HERO_COVERS.self;
      items.push({
        id: `travel:${t.event.id}`,
        hall: '06 旅游',
        title: t.event.title,
        subtitle: firstPlace?.placeName ?? t.event.startedOn,
        href: '/travel',
        cover,
        ts: Date.parse(t.event.startedOn) || 0,
      });
    }
    for (const f of data.food.slice(0, 4)) {
      const cover = resolveFoodCover(f.metadata.catalogId ?? f.id, f.title) ?? EDITORIAL_HERO_COVERS.food;
      items.push({
        id: `food:${f.id}`,
        hall: '11 美食',
        title: f.title,
        subtitle: f.metadata.cityOrPlace ?? f.metadata.cuisine ?? '舌尖风味',
        href: '/food',
        cover,
        ts: f.occurredAt || 0,
      });
    }

    return items.sort((a, b) => b.ts - a.ts).slice(0, 6);
  }, [data]);

  const WING_PREVIEW_MAP: Record<string, string | null> = {
    cinema: resolveCinemaCover('lib:movie:interstellar'),
    novel: resolveNovelCover('novel:three-body'),
    music: resolveMusicCover('music:fantasy'),
    gaming: resolveGameCover('game:black-myth'),
    travel: resolveTravelCountryCover('CN'),
    lifelight: resolveLifeLightCover('act:sports:surfing'),
    studio: EDITORIAL_HERO_COVERS.talent,
    food: resolveFoodCover('food:chongqing-hotpot'),
    objects: EDITORIAL_HERO_COVERS.self,
    work: EDITORIAL_HERO_COVERS.learning,
    events: EDITORIAL_HERO_COVERS.music,
    pets: EDITORIAL_HERO_COVERS.sports,
    social: EDITORIAL_HERO_COVERS.food,
    life: EDITORIAL_HERO_COVERS.novel,
    experience: resolveTravelCountryCover('IS'),
    wishes: resolveTravelCountryCover('CH'),
  };

  const wingGroups = useMemo(() => {
    const byKey = new Map(radarAxes.map((a) => [a.key, a]));
    const pick = (keys: readonly string[]) =>
      keys.map((k) => byKey.get(k)).filter((x): x is (typeof radarAxes)[number] => Boolean(x));
    return [
      { id: 'culture', title: '光影、阅读与声音', caption: '观影、藏书、黑胶、游戏与个人创作', items: pick(['cinema', 'novel', 'music', 'gaming', 'studio']) },
      { id: 'explore', title: '远行、热爱与风味', caption: '世界足迹、生命之光、美食与现场记忆', items: pick(['travel', 'lifelight', 'food', 'events', 'wishes']) },
      { id: 'chronicle', title: '器物、陪伴与人生编年', caption: '工作、器物、宠物、同行者与日常档案', items: pick(['objects', 'work', 'pets', 'social', 'life', 'experience']) },
    ];
  }, [radarAxes]);

  const curatorIndexItems: CuratorIndexItem[] = useMemo(() => {
    const byKey = new Map(radarAxes.map((a) => [a.key, a]));
    const defs: readonly { key: string; code: string; title: string; subtitle: string; href: string; cover: string }[] = [
      {
        key: 'cinema',
        code: '02 · CINEMA',
        title: '私人放映厅',
        subtitle: '电影 · 电视剧 · 综艺 · 日漫与国漫海报墙',
        href: '/cinema',
        cover: resolveCinemaCover('lib:movie:interstellar') ?? EDITORIAL_HERO_COVERS.self,
      },
      {
        key: 'novel',
        code: '03 · NOVEL',
        title: '深夜书房',
        subtitle: '精装书脊书架、读后感与折角金句墙',
        href: '/novel',
        cover: resolveNovelCover('novel:three-body') ?? EDITORIAL_HERO_COVERS.novel,
      },
      {
        key: 'music',
        code: '04 · MUSIC',
        title: '午夜黑胶唱片室',
        subtitle: '实景封面唱盘、人生歌单与演出现场票根',
        href: '/music',
        cover: resolveMusicCover('music:ye-huimei') ?? EDITORIAL_HERO_COVERS.music,
      },
      {
        key: 'gaming',
        code: '05 · GAMING',
        title: '街机与卡带收藏室',
        subtitle: '48+ 经典游戏封面、游玩时长与白金奖杯',
        href: '/gaming',
        cover: resolveGameCover('game:black-myth') ?? EDITORIAL_HERO_COVERS.self,
      },
      {
        key: 'travel',
        code: '06 · TRAVEL',
        title: '3D 世界探索地球仪',
        subtitle: '34 个国家地区、85+ 城市与 350+ 热门地标',
        href: '/travel',
        cover: resolveTravelCityCover('geo:cn-bj-city') ?? EDITORIAL_HERO_COVERS.self,
      },
      {
        key: 'lifelight',
        code: '07·08·15',
        title: '生命之光星图',
        subtitle: '运动、才艺与学习 75 项热爱星辰',
        href: '/lifelight',
        cover: resolveLifeLightCover('act:sports:surfing'),
      },
    ];
    return defs.map((d) => {
      const axis = byKey.get(d.key);
      return {
        id: d.key,
        code: d.code,
        title: d.title,
        subtitle: d.subtitle,
        meta: axis && axis.count > 0 ? `已入藏 ${axis.count} ${axis.unit}` : '静候点亮',
        href: d.href,
        cover: d.cover,
      };
    });
  }, [radarAxes]);

  return (
    <HallShell
      hall="self"
      index="01 · 我"
      title="人生全景主页与年度策展报告"
      wide
      compactHead
      onQuickSaved={() => void refresh()}
    >
      {museumStatus === 'onboarding' ? (
        <section className="empty-state">
          <p>请先回到展馆大厅为你的博物馆命名，即可开启 01「我」馆与年度策展报告。</p>
          <Link href="/" className="btn btn--primary">回到展馆大厅</Link>
        </section>
      ) : loading || !data || !annual ? (
        <div className="st-loading" role="status">正在汇聚全馆 22 / 22 座专馆的光影档案…</div>
      ) : (
        <div className="sf-shell sf-shell--editorial">
          {/* Editorial Portfolio Cover Header (Read.cv / Kinfolk Curated Profile) */}
          <header className="sf-profile-hero" aria-label="馆长个人主页头图">
            <div className="sf-cover-band">
              <img
                src={EDITORIAL_HERO_COVERS.self}
                alt="私人书房策展头图"
                className="sf-cover-img"
              />
              <span className="sf-cover-scrim" aria-hidden="true" />
              <div className="sf-cover-top-bar">
                <span className="sf-live-pill">
                  <i aria-hidden="true" />
                  私人策展空间 · 本地加密珍藏
                </span>
                <span className="sf-cover-index">01 · CURATOR PORTFOLIO</span>
              </div>
            </div>

            <div className="sf-profile-body">
              <div className="sf-profile-identity">
                <div className="sf-avatar-orb sf-avatar-orb--overlap" aria-hidden="true">
                  <span>{(museum?.name ?? '我').slice(0, 1)}</span>
                </div>
                <div className="sf-profile-copy">
                  <div className="sf-profile-title-row">
                    <h2 className="sf-title sf-title--gradient">{museum?.name ?? '我的人生博物馆'}</h2>
                    <div className="sf-chips">
                      {meta?.mbti ? <span className="sf-chip sf-chip--gold">{meta.mbti}</span> : null}
                      {meta?.zodiac ? <span className="sf-chip">{meta.zodiac}</span> : null}
                      {meta?.homeCity ? (
                        <span className="sf-chip">
                          <MapPin size={12} aria-hidden="true" /> {meta.homeCity}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <p className="sf-chapter">{meta?.currentChapter ?? `${currentYear} · 私人人生博物馆策展中`}</p>
                  <p className="sf-motto">
                    {meta?.motto ? `「${meta.motto}」` : '在这里汇集全部已开放展厅的真实馆藏，记录性格坐标、人生篇章与年度高光策展报告。'}
                  </p>
                  {meta && meta.lifeKeywords.length > 0 ? (
                    <div className="sf-keywords-row">
                      {meta.lifeKeywords.map((kw) => <span key={kw} className="sf-keyword-tag">#{kw}</span>)}
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="sf-profile-foot">
                <dl className="sf-stat-strip" aria-label="全馆馆藏概览">
                  <div>
                    <dt>全馆真实藏品</dt>
                    <dd className="lm-numeral">{totalCollections}</dd>
                  </div>
                  <div>
                    <dt>已点亮专馆</dt>
                    <dd className="lm-numeral">{litHallCount} <small>/ {radarAxes.length}</small></dd>
                  </div>
                  <div>
                    <dt>点亮世界坐标</dt>
                    <dd className="lm-numeral">{data.litPlacesCount}</dd>
                  </div>
                  <div>
                    <dt>游戏冒险时长</dt>
                    <dd className="lm-numeral">{totalGameHours}h</dd>
                  </div>
                </dl>

                <div className="sf-profile-actions">
                  <ShimmerActionButton
                    type="button"
                    variant="gold"
                    size="sm"
                    icon={<Sparkles size={14} />}
                    onClick={handleGeneratePoster}
                  >
                    生成 {reportYear} 海报
                  </ShimmerActionButton>
                  <ShimmerActionButton
                    type="button"
                    variant="aurora"
                    size="sm"
                    icon={<IdCard size={14} />}
                    onClick={openIdentityEditor}
                  >
                    编辑铭牌
                  </ShimmerActionButton>
                  <ShimmerActionLink href="/timeline" variant="glass" size="sm" icon={<History size={14} />}>
                    人生长河 →
                  </ShimmerActionLink>
                </div>
              </div>
            </div>
          </header>

          {notice ? <p className="notice" role="status">{notice}</p> : null}
          {error && !editOpen ? <p className="notice notice--error" role="alert">{error}</p> : null}

          {/* Asymmetric 7:5 Magazine Workspace */}
          <div className="sf-workspace-grid">
            {/* Primary Curatorial Stream (Left) */}
            <div className="sf-main-col">
              {/* Interactive Curator Exhibition Index (Subframe project-index vertical reel preview) */}
              <section className="sf-panel sf-recent-panel" aria-label="核心策展索引与实景橱窗">
                <header className="sf-section-head">
                  <div>
                    <span className="sf-kicker">EXHIBITION INDEX · 悬停实景预览</span>
                    <h3>{recentExhibits.length > 0 ? '近期入藏与核心专馆' : '核心专馆实景策展索引'}</h3>
                  </div>
                  <Link href="/timeline" className="text-link">查看全部时间线 →</Link>
                </header>

                {recentExhibits.length > 0 ? (
                  <div className="sf-recent-grid">
                    {recentExhibits.map((item) => (
                      <Link key={item.id} href={item.href} className="sf-recent-card">
                        <div className="sf-recent-thumb">
                          <img src={item.cover} alt={item.title} loading="lazy" />
                          <span className="sf-recent-badge">{item.hall}</span>
                        </div>
                        <div className="sf-recent-meta">
                          <strong>{item.title}</strong>
                          <small>{item.subtitle}</small>
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <CuratorProjectIndex items={curatorIndexItems} />
                )}
              </section>

              {/* Grouped 16-Wing Visual Magazine Index */}
              <section className="sf-panel sf-wings-panel" aria-label="已开放专馆全景">
                <header className="sf-section-head">
                  <div>
                    <span className="sf-kicker">COLLECTION INDEX · 16 WINGS</span>
                    <h3>私人博物馆全馆展厅</h3>
                  </div>
                  <span className="hall-count">已点亮 {litHallCount} / {radarAxes.length} 座</span>
                </header>

                <div className="sf-wing-chapters">
                  {wingGroups.map((group) => (
                    <div key={group.id} className="sf-wing-chapter">
                      <div className="sf-wing-chapter-head">
                        <h4>{group.title}</h4>
                        <span>{group.caption}</span>
                      </div>
                      <div className="sf-wings-grid sf-wings-grid--compact">
                        {group.items.map((axis) => {
                          const wingCover = WING_PREVIEW_MAP[axis.key] ?? null;
                          return (
                            <Link
                              key={axis.key}
                              href={axis.href}
                              className="sf-wing-card sf-wing-card--bento sf-wing-card--photo sf-wing-card--compact"
                              data-lit={axis.count > 0 ? 'true' : undefined}
                            >
                              {wingCover ? (
                                <div className="sf-wing-thumb-wrap" aria-hidden="true">
                                  <img src={wingCover} alt="" className="sf-wing-thumb" loading="lazy" />
                                  <span className="sf-wing-thumb-scrim" />
                                </div>
                              ) : null}
                              <div className="sf-wing-top">
                                <span className="sf-wing-icon-box" aria-hidden="true">
                                  {axis.icon}
                                </span>
                                <span className="sf-wing-label">{axis.label}</span>
                                <ArrowUpRight size={14} className="sf-wing-arrow" aria-hidden="true" />
                              </div>
                              <div className="sf-wing-bottom-row">
                                <strong className="lm-numeral">{axis.count}</strong>
                                <small>{axis.count > 0 ? axis.unit : '待点亮'}</small>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Sticky Curatorial Dossier Rail (Right) */}
            <aside className="sf-side-rail" aria-label="馆藏雷达、年度回顾与编年史">
              {/* 16-Axis Curator Radar */}
              <section className="sf-panel sf-radar-panel" aria-label="全馆馆藏光影雷达图">
                <header className="sf-side-head">
                  <span className="sf-kicker">CURATOR RADAR</span>
                  <h3>多维馆藏星盘</h3>
                </header>
                <div className="sf-radar-card sf-radar-card--embedded">
                  <svg viewBox="0 0 320 320" className="sf-radar-svg">
                    <defs>
                      <radialGradient id="sf-radar-glow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#ffd88a" stopOpacity="0.45" />
                        <stop offset="65%" stopColor="#68eab8" stopOpacity="0.18" />
                        <stop offset="100%" stopColor="#68d8ff" stopOpacity="0.04" />
                      </radialGradient>
                    </defs>
                    {[0.33, 0.66, 1].map((scale) => (
                      <circle
                        key={scale}
                        cx={radarGeometry.cx}
                        cy={radarGeometry.cy}
                        r={radarGeometry.rMax * scale}
                        fill="none"
                        stroke="rgba(244, 214, 151, 0.18)"
                        strokeDasharray={scale < 1 ? '3 4' : undefined}
                      />
                    ))}
                    {radarGeometry.pts.map((p) => (
                      <line
                        key={p.key}
                        x1={radarGeometry.cx}
                        y1={radarGeometry.cy}
                        x2={p.ex}
                        y2={p.ey}
                        stroke="rgba(255, 255, 255, 0.08)"
                      />
                    ))}
                    <polygon
                      points={radarGeometry.polygon}
                      fill="url(#sf-radar-glow)"
                      stroke="#ffd88a"
                      strokeWidth="2"
                    />
                    {radarGeometry.pts.map((p) => (
                      <g key={`dot-${p.key}`}>
                        <circle cx={p.x} cy={p.y} r={p.count > 0 ? 5.5 : 3} fill={p.accent} />
                        <text
                          x={p.lx}
                          y={p.ly}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fill="rgba(242, 236, 224, 0.86)"
                          fontSize="10"
                        >
                          {p.label.split(' ')[1] ?? p.label}
                        </text>
                      </g>
                    ))}
                  </svg>
                  <span className="sf-radar-caption">严格由真实本地记录点亮</span>
                </div>
              </section>

              {/* Annual Curation Digest */}
              <section className="sf-panel sf-annual-card" aria-label="年度策展报告">
                <header className="sf-side-head sf-side-head--row">
                  <div>
                    <span className="sf-kicker">ANNUAL CURATION</span>
                    <h3>{reportYear} 年度回顾</h3>
                  </div>
                  <div className="sf-year-pills" role="group" aria-label="切换年度报告年份">
                    {availableYears.map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        aria-pressed={reportYear === yr}
                        onClick={() => setReportYear(yr)}
                      >
                        {yr}
                      </button>
                    ))}
                  </div>
                </header>

                <div className="sf-annual-ledger">
                  <div><span>总入藏</span><strong className="lm-numeral">{annual.totalY}</strong></div>
                  <div><span>影视</span><strong className="lm-numeral">{annual.cinemaCount}</strong></div>
                  <div><span>书房</span><strong className="lm-numeral">{annual.novelCount}</strong></div>
                  <div><span>黑胶</span><strong className="lm-numeral">{annual.musicCount}</strong></div>
                  <div><span>旅途</span><strong className="lm-numeral">{annual.travelCount}</strong></div>
                  <div><span>星光</span><strong className="lm-numeral">{annual.lifelightRecordsY}</strong></div>
                </div>

                {annual.highlights.length === 0 ? (
                  <p className="sf-side-empty">
                    {reportYear} 年还没有入藏年度高光。在任意专馆记下真实瞬间，这里会自动汇编成年度展报。
                  </p>
                ) : (
                  <div className="sf-highlights-stack">
                    {annual.highlights.slice(0, 5).map((hl) => (
                      <Link key={hl.hall} href={hl.href} className="sf-highlight-row">
                        <span className="sf-highlight-tag">{hl.hall}</span>
                        <div className="sf-highlight-copy">
                          <strong>{hl.title}</strong>
                          <small>{hl.detail}</small>
                        </div>
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </Link>
                    ))}
                  </div>
                )}

                <button type="button" className="btn btn--primary sf-poster-trigger" onClick={handleGeneratePoster}>
                  <Download size={14} aria-hidden="true" />
                  <span>生成 {reportYear} 年度策展海报 PNG</span>
                </button>
              </section>

              {/* Personal Era Milestones */}
              <section className="sf-panel sf-era-panel" aria-label="人生大事记">
                <header className="sf-side-head">
                  <span className="sf-kicker">LIFE CHRONICLE</span>
                  <h3>人生大事记</h3>
                </header>

                <form className="sf-era-form sf-era-form--compact" onSubmit={(event) => void handleAddEra(event)}>
                  <div className="sf-era-top-inputs">
                    <input
                      type="number"
                      min={1900}
                      max={2150}
                      disabled={busy}
                      value={eraYear}
                      onChange={(e) => setEraYear(e.target.value)}
                      aria-label="大事记年份"
                      placeholder="年份"
                    />
                    <input
                      disabled={busy}
                      maxLength={140}
                      value={eraTitle}
                      onChange={(e) => setEraTitle(e.target.value)}
                      placeholder="这一年的标志性事件…"
                    />
                  </div>
                  <div className="sf-era-bottom-inputs">
                    <input
                      disabled={busy}
                      maxLength={400}
                      value={eraDetail}
                      onChange={(e) => setEraDetail(e.target.value)}
                      placeholder="补充一句当时的心境（选填）"
                    />
                    <button type="submit" className="btn btn--primary btn--sm" disabled={busy || !eraTitle.trim()}>
                      <Plus size={14} aria-hidden="true" /> 刻入
                    </button>
                  </div>
                </form>

                {meta && meta.eraMilestones.length > 0 ? (
                  <ol className="sf-era-list sf-era-list--rail">
                    {meta.eraMilestones.map((item) => (
                      <li key={item.id}>
                        <span className="sf-era-year lm-numeral">{item.year}</span>
                        <div className="sf-era-body">
                          <strong>{item.title}</strong>
                          {item.detail ? <p>{item.detail}</p> : null}
                        </div>
                        <button type="button" className="text-link" disabled={busy} onClick={() => void handleRemoveEra(item.id)}>
                          删
                        </button>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="sf-side-empty">可以从毕业、搬家、第一次远行或转折年份开始刻录。</p>
                )}
              </section>
            </aside>
          </div>
        </div>
      )}

      {/* Identity Editor Modal */}
      {editOpen ? (
        <div
          className="cm-detail-backdrop"
          role="presentation"
          onClick={(event) => { if (event.target === event.currentTarget && !busy) setEditOpen(false); }}
        >
          <section className="st-composer-sheet sf-editor-sheet" role="dialog" aria-modal="true" aria-labelledby="sf-edit-title">
            <header className="st-composer-head">
              <div>
                <span className="sf-kicker">CURATOR IDENTITY · 馆长身份铭牌</span>
                <h2 id="sf-edit-title">编辑「01 我」馆档案</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setEditOpen(false)} disabled={busy}>关闭</button>
            </header>

            <form className="sf-edit-form" onSubmit={(event) => void handleSaveIdentity(event)}>
              <div className="field">
                <label htmlFor="sf-chapter-input">当下人生篇章</label>
                <input
                  id="sf-chapter-input"
                  maxLength={80}
                  placeholder="如：2026 · 探索与创造之年"
                  value={formChapter}
                  onChange={(e) => setFormChapter(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="sf-motto-input">博物馆策展寄语 / 人生铭文</label>
                <textarea
                  id="sf-motto-input"
                  rows={2}
                  maxLength={240}
                  placeholder="写下一句送给未来自己的话…"
                  value={formMotto}
                  onChange={(e) => setFormMotto(e.target.value)}
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="sf-mbti-select">MBTI（选填）</label>
                  <select id="sf-mbti-select" value={formMbti} onChange={(e) => setFormMbti(e.target.value)}>
                    <option value="">不展示</option>
                    {MBTI_OPTIONS.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="sf-zodiac-select">星座（选填）</label>
                  <select id="sf-zodiac-select" value={formZodiac} onChange={(e) => setFormZodiac(e.target.value)}>
                    <option value="">不展示</option>
                    {ZODIAC_OPTIONS.map((z) => <option key={z} value={z}>{z}</option>)}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="sf-city-input">常驻城市（选填）</label>
                  <input
                    id="sf-city-input"
                    maxLength={60}
                    placeholder="如：上海、成都、东京"
                    value={formCity}
                    onChange={(e) => setFormCity(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="sf-kw-input">个人关键词（顿号或空格分隔，最多 8 个）</label>
                  <input
                    id="sf-kw-input"
                    maxLength={140}
                    placeholder="光影、远行、独立游戏、爵士、手冲咖啡"
                    value={formKeywords}
                    onChange={(e) => setFormKeywords(e.target.value)}
                  />
                </div>
              </div>

              {error ? <p className="notice notice--error" role="alert">{error}</p> : null}

              <div className="form-actions">
                <span className="field-hint">本地保存，随加密金库一并备份</span>
                <button type="submit" className="btn btn--primary" disabled={busy}>
                  {busy ? '正在铭刻…' : '保存馆长档案'}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {/* Annual Curation Poster Preview & Download Modal */}
      {posterUrl ? (
        <div
          className="cm-detail-backdrop"
          role="presentation"
          onClick={(event) => { if (event.target === event.currentTarget) setPosterUrl(null); }}
        >
          <section className="sf-poster-modal" role="dialog" aria-modal="true" aria-label="年度策展纪念海报">
            <header className="st-composer-head">
              <div>
                <span className="sf-kicker">ANNUAL EXHIBITION POSTER · 1080×1620</span>
                <h2>{reportYear} 年度策展纪念海报</h2>
              </div>
              <div className="nv-dossier-top-actions">
                <ShimmerActionButton type="button" variant="gold" size="sm" icon={<Download size={14} />} onClick={downloadPoster}>
                  下载高清 PNG
                </ShimmerActionButton>
                <button type="button" className="btn btn--quiet" onClick={() => setPosterUrl(null)}>关闭</button>
              </div>
            </header>
            <div className="sf-poster-stage">
              <img src={posterUrl} alt={`${reportYear} 年度策展纪念海报`} />
            </div>
          </section>
        </div>
      ) : null}
    </HallShell>
  );
}
