'use client';

import { WORK_STAGE_LABELS, type WorkBadgePalette, type WorkStage } from '@lifemuseum/domain';

const BADGE_THEMES: Readonly<
  Record<WorkBadgePalette, { bg1: string; bg2: string; foil: string; edge: string; text: string }>
> = {
  brass: { bg1: '#271e12', bg2: '#120e09', foil: '#f3cc82', edge: 'rgba(243, 204, 130, 0.42)', text: '#fff8ea' },
  slate: { bg1: '#1e242c', bg2: '#0e1117', foil: '#b8cae0', edge: 'rgba(184, 202, 224, 0.36)', text: '#f2f6fb' },
  emerald: { bg1: '#112621', bg2: '#081310', foil: '#6ee4ba', edge: 'rgba(110, 228, 186, 0.38)', text: '#edfff8' },
  cobalt: { bg1: '#132138', bg2: '#09101c', foil: '#84baff', edge: 'rgba(132, 186, 255, 0.4)', text: '#eef5ff' },
  burgundy: { bg1: '#2b141b', bg2: '#14080c', foil: '#f398a8', edge: 'rgba(243, 152, 168, 0.4)', text: '#fff1f4' },
  ivory: { bg1: '#28251f', bg2: '#15130f', foil: '#eee3cf', edge: 'rgba(238, 227, 207, 0.36)', text: '#fcf8ef' },
};

export function WorkCredentialCard({
  title,
  organization,
  roleTitle,
  industry,
  stage,
  periodLabel,
  cityOrMode,
  projectCount = 0,
  current = false,
  palette,
  compact = false,
}: {
  title: string;
  organization?: string | null;
  roleTitle: string;
  industry: string;
  stage: WorkStage;
  periodLabel?: string | null;
  cityOrMode?: string | null;
  projectCount?: number;
  current?: boolean;
  palette: WorkBadgePalette;
  compact?: boolean;
}) {
  const theme = BADGE_THEMES[palette] ?? BADGE_THEMES.brass;

  return (
    <div
      className={`wk-badge${compact ? ' wk-badge--compact' : ''}`}
      style={{
        background: `linear-gradient(160deg, ${theme.bg1} 0%, ${theme.bg2} 100%)`,
        borderColor: theme.edge,
      }}
    >
      {/* Brass Lanyard Clip Slot */}
      <div className="wk-badge-clip" aria-hidden="true">
        <span style={{ borderColor: theme.edge }} />
      </div>

      <div className="wk-badge-top">
        <span style={{ color: theme.foil }}>16 · CAREER PASS</span>
        <span className="wk-badge-stage" style={{ borderColor: theme.edge, color: theme.foil }}>
          {current ? '● 在任篇章' : WORK_STAGE_LABELS[stage]}
        </span>
      </div>

      <div className="wk-badge-body">
        {organization ? <div className="wk-badge-org" style={{ color: theme.foil }}>{organization}</div> : null}
        <strong className="wk-badge-role" style={{ color: theme.text }}>{title || roleTitle}</strong>
        <small className="wk-badge-sub">
          {[roleTitle !== title ? roleTitle : null, industry, cityOrMode].filter(Boolean).join(' · ')}
        </small>
      </div>

      <div className="wk-badge-foot" style={{ borderTopColor: theme.edge }}>
        <span>{periodLabel || WORK_STAGE_LABELS[stage]}</span>
        {projectCount > 0 ? <span style={{ color: theme.foil }}>{projectCount} 项代表交付</span> : <span>ARCHIVE</span>}
      </div>
    </div>
  );
}
