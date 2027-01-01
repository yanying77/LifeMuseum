/**
 * 01 Self Hall ("我 · 人生全景主页与年度策展档案") domain model.
 * Persisted cleanly inside a single updatable `memory` row (`hallCode = 'self'`, `extension.kind = 'self_identity'`).
 */

export interface SelfEraMilestone {
  readonly id: string;
  readonly year: number;
  readonly title: string;
  readonly detail: string | null;
  readonly createdAt: number;
}

export interface SelfIdentityMetadata {
  readonly kind: 'self_identity';
  readonly motto: string | null;
  readonly currentChapter: string | null;
  readonly mbti: string | null;
  readonly zodiac: string | null;
  readonly homeCity: string | null;
  readonly lifeKeywords: readonly string[];
  readonly eraMilestones: readonly SelfEraMilestone[];
}

export const MBTI_OPTIONS = [
  'INTJ', 'INTP', 'ENTJ', 'ENTP',
  'INFJ', 'INFP', 'ENFJ', 'ENFP',
  'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ',
  'ISTP', 'ISFP', 'ESTP', 'ESFP',
] as const;

export const ZODIAC_OPTIONS = [
  '白羊座', '金牛座', '双子座', '巨蟹座', '狮子座', '处女座',
  '天秤座', '天蝎座', '射手座', '摩羯座', '水瓶座', '双鱼座',
] as const;

function trimOpt(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
}

function normalizeMilestones(raw: unknown): readonly SelfEraMilestone[] {
  if (!Array.isArray(raw)) return [];
  const out: SelfEraMilestone[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const id = trimOpt(rec.id, 80);
    const title = trimOpt(rec.title, 140);
    const year = typeof rec.year === 'number' && Number.isInteger(rec.year) && rec.year >= 1900 && rec.year <= 2150
      ? rec.year
      : null;
    if (!id || !title || year === null) continue;
    out.push({
      id,
      year,
      title,
      detail: trimOpt(rec.detail, 400),
      createdAt: typeof rec.createdAt === 'number' && Number.isFinite(rec.createdAt) ? rec.createdAt : 0,
    });
  }
  return out.sort((a, b) => b.year - a.year || b.createdAt - a.createdAt);
}

export function normalizeSelfIdentityMetadata(raw?: Record<string, unknown> | null): SelfIdentityMetadata {
  const rec = raw ?? {};
  const keywords: string[] = [];
  if (Array.isArray(rec.lifeKeywords)) {
    for (const k of rec.lifeKeywords) {
      const cleaned = trimOpt(k, 24);
      if (cleaned && !keywords.includes(cleaned)) {
        keywords.push(cleaned);
        if (keywords.length >= 8) break;
      }
    }
  }
  return {
    kind: 'self_identity',
    motto: trimOpt(rec.motto, 240),
    currentChapter: trimOpt(rec.currentChapter, 80),
    mbti: trimOpt(rec.mbti, 12),
    zodiac: trimOpt(rec.zodiac, 20),
    homeCity: trimOpt(rec.homeCity, 60),
    lifeKeywords: keywords,
    eraMilestones: normalizeMilestones(rec.eraMilestones),
  };
}
