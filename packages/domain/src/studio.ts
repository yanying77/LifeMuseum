export type StudioHallCode = 'photography' | 'art';

export const STUDIO_HALL_CODES: readonly StudioHallCode[] = ['photography', 'art'];

export function isStudioHallCode(code: string): code is StudioHallCode {
  return code === 'photography' || code === 'art';
}

export type StudioFrameStyle = 'ivory_mat' | 'darkroom' | 'film_border' | 'brass_gallery';

export const STUDIO_FRAME_STYLES: readonly {
  readonly code: StudioFrameStyle;
  readonly label: string;
  readonly note: string;
}[] = [
  { code: 'ivory_mat', label: '象牙卡纸装裱', note: '美术馆酸纸留白画框' },
  { code: 'darkroom', label: '暗房无框浸润', note: '纯黑微光边缘聚焦主体' },
  { code: 'film_border', label: '35mm 胶片黑边', note: '复古底片画幅与编号感' },
  { code: 'brass_gallery', label: '黄铜典藏框', note: '暖金细线博物馆陈列框' },
];

export const PHOTOGRAPHY_THEMES: readonly string[] = [
  '风光', '街头', '城市', '建筑', '人像', '旅行', '夜景', '星空', '静物', '美食', '纪实', '微距', '宠物', '日常光影',
];

export const PHOTOGRAPHY_STYLES: readonly string[] = [
  '自然色', '胶片', '黑白', '电影感', '极简', '复古', '纪实', '实验',
];

export const ART_MEDIUMS: readonly string[] = [
  '绘画', '水彩', '油画', '素描速写', '国画书法', '插画漫画', '数字艺术', '设计作品', '手作陶艺', '雕塑装置', '综合创作',
];

export const ART_STYLES: readonly string[] = [
  '写实', '极简', '印象', '构成', '东方美学', '复古插画', '抽象', '概念实验',
];

export interface StudioWorkMetadata {
  readonly kind: 'studio_work';
  readonly theme: string;
  readonly style: string;
  readonly series: string | null;
  readonly gearOrMedium: string | null;
  readonly locationLabel: string | null;
  readonly frameStyle: StudioFrameStyle;
  readonly featured: boolean;
}

export function normalizeStudioMetadata(
  hallCode: StudioHallCode,
  raw?: Partial<StudioWorkMetadata> | Record<string, unknown> | null,
): StudioWorkMetadata {
  const rec = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const defaultTheme = hallCode === 'photography' ? '日常光影' : '绘画';
  const defaultStyle = hallCode === 'photography' ? '自然色' : '写实';

  const cleanText = (value: unknown, maxLen: number): string | null => {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    if (!trimmed) return null;
    return trimmed.slice(0, maxLen);
  };

  const frameCandidate = rec.frameStyle;
  const frameStyle: StudioFrameStyle =
    frameCandidate === 'ivory_mat' ||
    frameCandidate === 'darkroom' ||
    frameCandidate === 'film_border' ||
    frameCandidate === 'brass_gallery'
      ? frameCandidate
      : hallCode === 'photography'
        ? 'ivory_mat'
        : 'brass_gallery';

  return {
    kind: 'studio_work',
    theme: cleanText(rec.theme, 40) ?? defaultTheme,
    style: cleanText(rec.style, 40) ?? defaultStyle,
    series: cleanText(rec.series, 80),
    gearOrMedium: cleanText(rec.gearOrMedium, 120),
    locationLabel: cleanText(rec.locationLabel, 80),
    frameStyle,
    featured: rec.featured === true,
  };
}
