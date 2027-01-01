'use client';

import {
  PET_SPECIES_LABELS,
  PET_STAGE_LABELS,
  type PetCompanionStage,
  type PetMedallionPalette,
  type PetSpecies,
} from '@lifemuseum/domain';

const PET_THEMES: Readonly<
  Record<PetMedallionPalette, { bg1: string; bg2: string; accent: string; ring: string; text: string }>
> = {
  cream_amber: { bg1: '#2b2116', bg2: '#140f0a', accent: '#f6cb82', ring: 'rgba(246, 203, 130, 0.38)', text: '#fff8ec' },
  rose_velvet: { bg1: '#2b181e', bg2: '#140b0e', accent: '#f5a5b8', ring: 'rgba(245, 165, 184, 0.38)', text: '#fff2f5' },
  sage_garden: { bg1: '#152721', bg2: '#091310', accent: '#7ce2b8', ring: 'rgba(124, 226, 184, 0.36)', text: '#eefff8' },
  sky_porcelain: { bg1: '#162334', bg2: '#0a111a', accent: '#98c8ff', ring: 'rgba(152, 200, 255, 0.38)', text: '#f0f7ff' },
  starlight_gold: { bg1: '#241f30', bg2: '#100d17', accent: '#f7d996', ring: 'rgba(247, 217, 150, 0.46)', text: '#fff9ec' },
};

function companionDurationLabel(metDate?: string | null, memorialDate?: string | null): string | null {
  if (!metDate || !/^\d{4}-\d{2}-\d{2}$/.test(metDate)) return metDate ? `相遇 ${metDate}` : null;
  const start = Date.parse(`${metDate}T00:00:00Z`);
  const end = memorialDate && /^\d{4}-\d{2}-\d{2}$/.test(memorialDate)
    ? Date.parse(`${memorialDate}T00:00:00Z`)
    : Date.now();
  if (!Number.isFinite(start) || end < start) return `相遇 ${metDate}`;
  const days = Math.max(1, Math.floor((end - start) / 86_400_000));
  if (days >= 365) {
    const yrs = (days / 365.25).toFixed(1).replace(/\.0$/, '');
    return `相伴 ${yrs} 年 (${days} 天)`;
  }
  return `相伴 ${days} 天`;
}

export function PetMedallionCard({
  name,
  nickname,
  species,
  breedOrColor,
  stage,
  metDate,
  memorialDate,
  palette,
  compact = false,
}: {
  name: string;
  nickname?: string | null;
  species: PetSpecies;
  breedOrColor?: string | null;
  stage: PetCompanionStage;
  metDate?: string | null;
  memorialDate?: string | null;
  palette: PetMedallionPalette;
  compact?: boolean;
}) {
  const theme = PET_THEMES[palette] ?? PET_THEMES.cream_amber;
  const duration = companionDurationLabel(metDate, memorialDate);
  const isMemorial = stage === 'memorial';

  return (
    <div
      className={`pt-medallion${compact ? ' pt-medallion--compact' : ''}`}
      style={{
        background: `linear-gradient(155deg, ${theme.bg1} 0%, ${theme.bg2} 100%)`,
        borderColor: theme.ring,
      }}
    >
      <div className="obj-specimen-top">
        <span style={{ color: theme.accent }}>
          {isMemorial ? '18 · ✦ STARLIGHT' : `18 · ${PET_SPECIES_LABELS[species]}`}
        </span>
        <span>{duration ?? PET_STAGE_LABELS[stage]}</span>
      </div>

      <div className="pt-medallion-crest" aria-hidden="true">
        <svg viewBox="0 0 120 100" width="108" height="90" fill="none">
          <circle cx="60" cy="50" r="40" stroke={theme.ring} strokeWidth="1.3" strokeDasharray={isMemorial ? '3 3' : undefined} />
          <circle cx="60" cy="50" r="32" stroke={theme.accent} strokeWidth="1.2" opacity="0.55" />
          {species === 'cat' ? (
            <>
              <path d="M40 52 L42 28 L53 38 Q60 36 67 38 L78 28 L80 52 Q80 68 60 68 Q40 68 40 52 Z" stroke={theme.accent} strokeWidth="1.8" />
              <circle cx="52" cy="49" r="2.2" fill={theme.accent} />
              <circle cx="68" cy="49" r="2.2" fill={theme.accent} />
              <path d="M57 56 Q60 59 63 56" stroke={theme.accent} strokeWidth="1.4" strokeLinecap="round" />
            </>
          ) : species === 'dog' ? (
            <>
              <path d="M43 40 Q33 42 35 56 Q37 62 43 56 M77 40 Q87 42 85 56 Q83 62 77 56" stroke={theme.accent} strokeWidth="1.7" />
              <circle cx="60" cy="50" r="18" stroke={theme.accent} strokeWidth="1.8" />
              <circle cx="53" cy="47" r="2.2" fill={theme.accent} />
              <circle cx="67" cy="47" r="2.2" fill={theme.accent} />
              <ellipse cx="60" cy="54" rx="3.4" ry="2.4" fill={theme.accent} />
            </>
          ) : species === 'rabbit' ? (
            <>
              <ellipse cx="52" cy="28" rx="4.5" ry="13" stroke={theme.accent} strokeWidth="1.7" />
              <ellipse cx="68" cy="28" rx="4.5" ry="13" stroke={theme.accent} strokeWidth="1.7" />
              <circle cx="60" cy="54" r="15" stroke={theme.accent} strokeWidth="1.8" />
              <circle cx="54" cy="52" r="2" fill={theme.accent} />
              <circle cx="66" cy="52" r="2" fill={theme.accent} />
            </>
          ) : species === 'bird' ? (
            <path d="M42 58 Q50 34 68 38 L78 42 L70 46 Q68 64 46 64 Z" stroke={theme.accent} strokeWidth="1.8" />
          ) : species === 'aquatic' ? (
            <path d="M38 50 Q56 34 74 50 Q56 66 38 50 Z M74 50 L84 41 L82 59 Z" stroke={theme.accent} strokeWidth="1.8" />
          ) : (
            <>
              {/* Warm Pawprint Crest */}
              <ellipse cx="60" cy="57" rx="10" ry="8" stroke={theme.accent} strokeWidth="1.8" />
              <circle cx="47" cy="44" r="3.8" stroke={theme.accent} strokeWidth="1.6" />
              <circle cx="55" cy="39" r="3.8" stroke={theme.accent} strokeWidth="1.6" />
              <circle cx="65" cy="39" r="3.8" stroke={theme.accent} strokeWidth="1.6" />
              <circle cx="73" cy="44" r="3.8" stroke={theme.accent} strokeWidth="1.6" />
            </>
          )}
        </svg>
      </div>

      <div className="obj-specimen-foot">
        <div className="obj-specimen-cat" style={{ color: theme.accent }}>
          {nickname ? `「${nickname}」` : PET_STAGE_LABELS[stage]}
        </div>
        <strong style={{ color: theme.text }}>{name}</strong>
        {breedOrColor ? <small>{breedOrColor}</small> : null}
      </div>
    </div>
  );
}
