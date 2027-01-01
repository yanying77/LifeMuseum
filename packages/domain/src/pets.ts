/**
 * 18 宠物 (pets) — Companion Profiles, Together Periods, Daily Moments & Gentle Memorials.
 * Per V1.1 §4.18: Cause of passing is never required; memorial mode is optional, dignified & private.
 */

export type PetSpecies =
  | 'cat'
  | 'dog'
  | 'rabbit'
  | 'hamster'
  | 'bird'
  | 'aquatic'
  | 'reptile'
  | 'other';

export const PET_SPECIES: readonly { readonly code: PetSpecies; readonly label: string }[] = [
  { code: 'cat', label: '猫咪' },
  { code: 'dog', label: '狗狗' },
  { code: 'rabbit', label: '兔兔' },
  { code: 'hamster', label: '仓鼠与小宠' },
  { code: 'bird', label: '飞羽鸟类' },
  { code: 'aquatic', label: '水族生灵' },
  { code: 'reptile', label: '守宫与爬宠' },
  { code: 'other', label: '其他小生命' },
] as const;

export const PET_SPECIES_LABELS: Readonly<Record<PetSpecies, string>> = {
  cat: '猫咪',
  dog: '狗狗',
  rabbit: '兔兔',
  hamster: '仓鼠与小宠',
  bird: '飞羽鸟类',
  aquatic: '水族生灵',
  reptile: '守宫与爬宠',
  other: '其他小生命',
};

export type PetCompanionStage = 'together' | 'fostered' | 'reunited' | 'memorial';

export const PET_STAGE_LABELS: Readonly<Record<PetCompanionStage, string>> = {
  together: '正在身边陪伴',
  fostered: '短暂寄养 / 照料',
  reunited: '重逢相伴',
  memorial: '彩虹星球纪念',
};

export type PetMedallionPalette = 'cream_amber' | 'rose_velvet' | 'sage_garden' | 'sky_porcelain' | 'starlight_gold';

export interface PetMomentItem {
  readonly id: string;
  readonly dateLabel: string;
  readonly kind: 'daily' | 'milestone' | 'memorial';
  readonly title: string;
  readonly note: string | null;
}

export interface PetRecordMetadata {
  readonly kind: 'pet_entry';
  readonly nickname: string | null;
  readonly species: PetSpecies;
  readonly breedOrColor: string | null;
  readonly stage: PetCompanionStage;
  readonly metDate: string | null;
  readonly birthdayLabel: string | null;
  readonly memorialDate: string | null;
  readonly traits: readonly string[];
  readonly favoriteThing: string | null;
  readonly palette: PetMedallionPalette;
  readonly catalogId: string | null;
  readonly moments: readonly PetMomentItem[];
}

const VALID_SPECIES = new Set<string>(PET_SPECIES.map((s) => s.code));
const VALID_STAGES = new Set<string>(['together', 'fostered', 'reunited', 'memorial']);
const VALID_PALETTES = new Set<string>([
  'cream_amber', 'rose_velvet', 'sage_garden', 'sky_porcelain', 'starlight_gold',
]);

function trimOpt(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
}

export function normalizePetMetadata(raw?: Record<string, unknown> | null): PetRecordMetadata {
  const input = raw ?? {};
  const species = typeof input.species === 'string' && VALID_SPECIES.has(input.species)
    ? (input.species as PetSpecies)
    : 'cat';
  const stage = typeof input.stage === 'string' && VALID_STAGES.has(input.stage)
    ? (input.stage as PetCompanionStage)
    : 'together';
  const palette = typeof input.palette === 'string' && VALID_PALETTES.has(input.palette)
    ? (input.palette as PetMedallionPalette)
    : stage === 'memorial'
      ? 'starlight_gold'
      : 'cream_amber';

  const traits: string[] = [];
  if (Array.isArray(input.traits)) {
    for (const item of input.traits.slice(0, 8)) {
      const t = trimOpt(item, 20);
      if (t) traits.push(t);
    }
  }

  const moments: PetMomentItem[] = [];
  if (Array.isArray(input.moments)) {
    for (const item of input.moments.slice(0, 60)) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const id = trimOpt(rec.id, 64);
      const title = trimOpt(rec.title, 100);
      if (!id || !title) continue;
      const k = rec.kind === 'milestone' || rec.kind === 'memorial' ? rec.kind : 'daily';
      moments.push({
        id,
        dateLabel: trimOpt(rec.dateLabel, 32) ?? '',
        kind: k,
        title,
        note: trimOpt(rec.note, 300),
      });
    }
  }

  return {
    kind: 'pet_entry',
    nickname: trimOpt(input.nickname, 60),
    species,
    breedOrColor: trimOpt(input.breedOrColor, 80),
    stage,
    metDate: trimOpt(input.metDate, 32),
    birthdayLabel: trimOpt(input.birthdayLabel, 32),
    memorialDate: trimOpt(input.memorialDate, 32),
    traits,
    favoriteThing: trimOpt(input.favoriteThing, 120),
    palette,
    catalogId: trimOpt(input.catalogId, 80),
    moments,
  };
}
