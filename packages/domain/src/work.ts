/**
 * 16 工作 (work) — Career Chapters, Organizations, Roles & Representative Projects.
 * Per V1.1 §4.16: Industry & role are attributes/categories; concrete organizations & career
 * chapters belong to Life Entity + Life Period, stored cleanly in memory.extension_json.
 */

export type WorkStage =
  | 'full_time'
  | 'internship'
  | 'promotion'
  | 'freelance'
  | 'founder'
  | 'sabbatical'
  | 'completed';

export const WORK_STAGES: readonly { readonly code: WorkStage; readonly label: string }[] = [
  { code: 'full_time', label: '正式任职' },
  { code: 'internship', label: '实习起步' },
  { code: 'promotion', label: '晋升 / 转岗' },
  { code: 'freelance', label: '自由职业 / 独立创作' },
  { code: 'founder', label: '创业 / 工作室' },
  { code: 'sabbatical', label: '间隔休整' },
  { code: 'completed', label: '已圆满谢幕' },
] as const;

export const WORK_STAGE_LABELS: Readonly<Record<WorkStage, string>> = {
  full_time: '正式任职',
  internship: '实习起步',
  promotion: '晋升 / 转岗',
  freelance: '自由职业 / 独立创作',
  founder: '创业 / 工作室',
  sabbatical: '间隔休整',
  completed: '已圆满谢幕',
};

export const WORK_INDUSTRIES = [
  '互联网与软件',
  '设计与创意',
  '科研与工程',
  '教育与学术',
  '文化传媒与娱乐',
  '金融与咨询',
  '医疗与健康',
  '制造与硬件',
  '建筑与空间',
  '公共服务与公益',
  '零售与餐饮',
  '独立工作室与自由职业',
] as const;

export type WorkBadgePalette = 'brass' | 'slate' | 'emerald' | 'cobalt' | 'burgundy' | 'ivory';

export interface WorkProjectItem {
  readonly id: string;
  readonly name: string;
  readonly yearOrPeriod: string | null;
  readonly outcome: string | null;
}

export interface WorkRecordMetadata {
  readonly kind: 'work_entry';
  readonly organization: string | null;
  readonly roleTitle: string;
  readonly industry: string;
  readonly stage: WorkStage;
  readonly cityOrMode: string | null;
  readonly periodStart: string | null;
  readonly periodEnd: string | null;
  readonly current: boolean;
  readonly highlightAchievement: string | null;
  readonly palette: WorkBadgePalette;
  readonly catalogId: string | null;
  readonly projects: readonly WorkProjectItem[];
}

const VALID_STAGES = new Set<string>(WORK_STAGES.map((s) => s.code));
const VALID_PALETTES = new Set<string>(['brass', 'slate', 'emerald', 'cobalt', 'burgundy', 'ivory']);

function trimOpt(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
}

export function normalizeWorkMetadata(raw?: Record<string, unknown> | null): WorkRecordMetadata {
  const input = raw ?? {};
  const stage = typeof input.stage === 'string' && VALID_STAGES.has(input.stage)
    ? (input.stage as WorkStage)
    : 'full_time';
  const palette = typeof input.palette === 'string' && VALID_PALETTES.has(input.palette)
    ? (input.palette as WorkBadgePalette)
    : 'brass';
  const projects: WorkProjectItem[] = [];
  if (Array.isArray(input.projects)) {
    for (const item of input.projects.slice(0, 40)) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const id = trimOpt(rec.id, 64);
      const name = trimOpt(rec.name, 100);
      if (!id || !name) continue;
      projects.push({
        id,
        name,
        yearOrPeriod: trimOpt(rec.yearOrPeriod, 40),
        outcome: trimOpt(rec.outcome, 240),
      });
    }
  }

  return {
    kind: 'work_entry',
    organization: trimOpt(input.organization, 100),
    roleTitle: trimOpt(input.roleTitle, 100) ?? '造物者',
    industry: trimOpt(input.industry, 60) ?? WORK_INDUSTRIES[0],
    stage,
    cityOrMode: trimOpt(input.cityOrMode, 60),
    periodStart: trimOpt(input.periodStart, 32),
    periodEnd: trimOpt(input.periodEnd, 32),
    current: Boolean(input.current),
    highlightAchievement: trimOpt(input.highlightAchievement, 240),
    palette,
    catalogId: trimOpt(input.catalogId, 80),
    projects,
  };
}
