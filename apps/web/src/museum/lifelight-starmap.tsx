'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { LifeLightBoardItem } from '@lifemuseum/application';
import type { LifeLightHallCode } from '@lifemuseum/domain';

export type StarMapFilter = 'all' | LifeLightHallCode;

interface StarPoint {
  readonly item: LifeLightBoardItem;
  readonly nx: number; // normalized 0..1
  readonly ny: number; // normalized 0..1
  readonly color: string;
  readonly secondary: string;
}

const CONSTELLATION_CENTERS: Record<
  LifeLightHallCode,
  { cx: number; cy: number; rx: number; ry: number; color: string; secondary: string; label: string; code: string }
> = {
  sports: {
    cx: 0.24,
    cy: 0.44,
    rx: 0.17,
    ry: 0.27,
    color: '#ffc978',
    secondary: '#f58458',
    label: '运动星域',
    code: '07 · SPORTS',
  },
  talent: {
    cx: 0.51,
    cy: 0.58,
    rx: 0.17,
    ry: 0.26,
    color: '#f5b2d2',
    secondary: '#b89eff',
    label: '才艺星域',
    code: '08 · TALENT',
  },
  learning: {
    cx: 0.77,
    cy: 0.42,
    rx: 0.17,
    ry: 0.27,
    color: '#6af0c8',
    secondary: '#62d0ff',
    label: '学习星域',
    code: '15 · LEARNING',
  },
};

function hashCode(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Deterministic golden-angle phyllotaxis layout per constellation so stars never collide. */
function layoutStars(items: readonly LifeLightBoardItem[]): readonly StarPoint[] {
  const byHall: Record<LifeLightHallCode, LifeLightBoardItem[]> = {
    sports: [],
    talent: [],
    learning: [],
  };
  for (const item of items) {
    byHall[item.activity.hallCode].push(item);
  }

  const points: StarPoint[] = [];
  const goldenAngle = 2.399963229728653;

  for (const hall of ['sports', 'talent', 'learning'] as const) {
    const group = byHall[hall];
    const spec = CONSTELLATION_CENTERS[hall];
    // Sort lit stars nearer to the bright heart of the constellation, unlit smoothly around it
    const ordered = [...group].sort((a, b) => {
      const diff = b.light.recordCount - a.light.recordCount;
      if (diff !== 0) return diff;
      return hashCode(a.activity.id) - hashCode(b.activity.id);
    });

    ordered.forEach((item, idx) => {
      const n = Math.max(ordered.length, 1);
      const t = (idx + 0.6) / (n + 0.6);
      const r = Math.sqrt(t);
      const h = hashCode(item.activity.id);
      const angle = idx * goldenAngle + (h % 360) * 0.002;
      const jitterX = (((h >> 4) % 100) / 100 - 0.5) * 0.018;
      const jitterY = (((h >> 10) % 100) / 100 - 0.5) * 0.018;
      const nx = Math.max(0.06, Math.min(0.94, spec.cx + Math.cos(angle) * spec.rx * r + jitterX));
      const ny = Math.max(0.14, Math.min(0.88, spec.cy + Math.sin(angle) * spec.ry * r + jitterY));
      points.push({
        item,
        nx,
        ny,
        color: spec.color,
        secondary: spec.secondary,
      });
    });
  }
  return points;
}

/** Crisp category-specific icon for LifeLight codex chips and lit star cards. */
export function ActivityCategoryIcon({ categoryCode, hallCode }: { categoryCode: string; hallCode: LifeLightHallCode }) {
  if (categoryCode.includes('running') || categoryCode.includes('outdoor')) {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M4 18l5-8 4 5 3-4 4 7H4z" />
        <circle cx="17" cy="6" r="2" />
      </svg>
    );
  }
  if (categoryCode.includes('water') || categoryCode.includes('winter')) {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0" />
        <path d="M3 19c2-2 4-2 6 0s4 2 6 0 4-2 6 0" />
        <path d="M12 4v7M9 7l3-3 3 3" />
      </svg>
    );
  }
  if (categoryCode.includes('ball') || categoryCode.includes('fitness') || hallCode === 'sports') {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <circle cx="12" cy="12" r="8" />
        <path d="M4.5 10.5c4.5 1 10.5 1 15 0M9 4.5c2 4.5 2 10.5 0 15" />
      </svg>
    );
  }
  if (categoryCode.includes('instrument') || categoryCode.includes('vocal')) {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M9 18V6l11-2v12" />
        <circle cx="6.5" cy="18" r="2.5" />
        <circle cx="17.5" cy="16" r="2.5" />
      </svg>
    );
  }
  if (categoryCode.includes('dance') || categoryCode.includes('stage') || hallCode === 'talent') {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M12 3l2.2 5.6L20 10.8l-4.6 3.7 1.5 5.8L12 17l-4.9 3.3 1.5-5.8L4 10.8l5.8-2.2z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M4 6.5C7 5 10 5 12 6.5c2-1.5 5-1.5 8 0v12c-3-1.5-6-1.5-8 0-2-1.5-5-1.5-8 0z" />
      <path d="M12 6.5v12" />
    </svg>
  );
}

/** Dual-Axis Orbital Halo Visualizer (Outer Ring = Historical Presence, Inner Ring = Current Vitality). */
export function DualAxisRing({
  presence,
  vitality,
  hallCode,
  size = 64,
}: {
  presence: number;
  vitality: number;
  hallCode: LifeLightHallCode;
  size?: number;
}) {
  const spec = CONSTELLATION_CENTERS[hallCode];
  const outerR = 42;
  const innerR = 30;
  const outerC = 2 * Math.PI * outerR;
  const innerC = 2 * Math.PI * innerR;
  const pRatio = Math.max(0, Math.min(1, presence));
  const vRatio = Math.max(0, Math.min(1, vitality));

  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className="ll-dual-ring" aria-hidden="true">
      <circle cx="50" cy="50" r={outerR} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="5" />
      <circle cx="50" cy="50" r={innerR} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="4.5" />
      <circle
        cx="50"
        cy="50"
        r={outerR}
        fill="none"
        stroke={spec.color}
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={`${pRatio * outerC} ${outerC}`}
        transform="rotate(-90 50 50)"
      />
      <circle
        cx="50"
        cy="50"
        r={innerR}
        fill="none"
        stroke={spec.secondary}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeDasharray={`${vRatio * innerC} ${innerC}`}
        transform="rotate(-90 50 50)"
      />
      <circle
        cx="50"
        cy="50"
        r={pRatio > 0 ? 7 + pRatio * 6 : 3.5}
        fill={pRatio > 0 ? spec.color : 'rgba(255,255,255,0.22)'}
        opacity={pRatio > 0 ? 0.92 : 0.4}
      />
    </svg>
  );
}

export function LifeLightStarMap({
  items,
  activeHall,
  selectedId,
  showUnlitDust,
  onSelect,
}: {
  items: readonly LifeLightBoardItem[];
  activeHall: StarMapFilter;
  selectedId: string | null;
  showUnlitDust: boolean;
  onSelect: (activityId: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState<{ item: LifeLightBoardItem; x: number; y: number } | null>(null);

  const stars = useMemo(() => layoutStars(items), [items]);
  const starsRef = useRef(stars);
  starsRef.current = stars;

  const stateRef = useRef({ activeHall, selectedId, showUnlitDust, hoveredId: null as string | null });
  stateRef.current.activeHall = activeHall;
  stateRef.current.selectedId = selectedId;
  stateRef.current.showUnlitDust = showUnlitDust;
  stateRef.current.hoveredId = hovered?.item.activity.id ?? null;

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = hostRef.current;
    if (!canvas || !host) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    let width = host.clientWidth || 960;
    let height = host.clientHeight || 480;
    let dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.4 : 2);

    // Background deep-space field stars
    const bgStars = Array.from({ length: coarse ? 90 : 180 }, (_, i) => ({
      x: ((i * 7919) % 1000) / 1000,
      y: ((i * 3571) % 1000) / 1000,
      r: 0.5 + ((i * 17) % 10) * 0.14,
      a: 0.12 + ((i * 29) % 10) * 0.045,
      phase: i * 0.67,
    }));

    const resize = () => {
      width = host.clientWidth || 960;
      height = host.clientHeight || 480;
      dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.4 : 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    let inView = true;
    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((entries) => { inView = entries.some((e) => e.isIntersecting); }, { threshold: 0.02 })
      : null;
    io?.observe(host);

    let rafId = 0;
    const render = (time: number) => {
      rafId = window.requestAnimationFrame(render);
      if (document.hidden || !inView) return;

      const t = reducedMotion ? 0 : time * 0.001;
      const { activeHall: hallFilter, selectedId: selId, showUnlitDust: showDust, hoveredId } = stateRef.current;

      // 1. Deep nocturnal observatory sky backdrop
      const sky = ctx.createRadialGradient(width * 0.5, height * 0.46, 24, width * 0.5, height * 0.5, Math.max(width, height) * 0.75);
      sky.addColorStop(0, '#0d1e28');
      sky.addColorStop(0.48, '#07121a');
      sky.addColorStop(1, '#03060a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // Rotating Golden Astrolabe Rings, Degree Ticks & Celestial Meridians
      ctx.save();
      const cx0 = width * 0.5;
      const cy0 = height * 0.52;
      ctx.strokeStyle = 'rgba(245, 206, 130, 0.11)';
      ctx.lineWidth = 1;
      for (const mult of [0.2, 0.35, 0.5]) {
        ctx.beginPath();
        ctx.ellipse(cx0, cy0, width * mult, height * mult * 0.88, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      const astroR = Math.min(width, height) * 0.44;
      ctx.translate(cx0, cy0);
      ctx.rotate(t * 0.035);
      ctx.strokeStyle = 'rgba(106, 240, 200, 0.14)';
      ctx.setLineDash([5, 9]);
      ctx.beginPath();
      ctx.arc(0, 0, astroR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let deg = 0; deg < 360; deg += 15) {
        const radA = (deg * Math.PI) / 180;
        const inner = deg % 45 === 0 ? astroR - 9 : astroR - 4;
        ctx.strokeStyle = deg % 45 === 0 ? 'rgba(255, 213, 115, 0.32)' : 'rgba(160, 216, 236, 0.14)';
        ctx.beginPath();
        ctx.moveTo(Math.cos(radA) * inner, Math.sin(radA) * inner);
        ctx.lineTo(Math.cos(radA) * (astroR + 3), Math.sin(radA) * (astroR + 3));
        ctx.stroke();
      }
      ctx.restore();

      // Periodic Shooting Star across the Observatory Dome
      if (!reducedMotion) {
        const cycle = (t * 0.22) % 1;
        if (cycle < 0.22) {
          const pProg = cycle / 0.22;
          const sx = width * (0.14 + pProg * 0.68);
          const sy = height * (0.12 + pProg * 0.34);
          const tailX = sx - 68;
          const tailY = sy - 28;
          const meteor = ctx.createLinearGradient(tailX, tailY, sx, sy);
          meteor.addColorStop(0, 'rgba(255, 255, 255, 0)');
          meteor.addColorStop(0.7, 'rgba(106, 240, 200, 0.45)');
          meteor.addColorStop(1, 'rgba(255, 244, 214, 0.95)');
          ctx.save();
          ctx.strokeStyle = meteor;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(sx, sy);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 2. Three Constellation Nebulae
      for (const hall of ['sports', 'talent', 'learning'] as const) {
        const spec = CONSTELLATION_CENTERS[hall];
        const focused = hallFilter === 'all' || hallFilter === hall;
        const gx = spec.cx * width;
        const gy = spec.cy * height;
        const rad = Math.min(width, height) * (focused ? 0.44 : 0.3);
        const neb = ctx.createRadialGradient(gx, gy, 8, gx, gy, rad);
        const alpha = focused ? 0.14 : 0.035;
        neb.addColorStop(0, hall === 'sports'
          ? `rgba(255, 190, 108, ${alpha})`
          : hall === 'talent'
            ? `rgba(226, 156, 204, ${alpha})`
            : `rgba(94, 232, 194, ${alpha})`);
        neb.addColorStop(0.6, hall === 'sports'
          ? `rgba(180, 88, 52, ${alpha * 0.35})`
          : hall === 'talent'
            ? `rgba(128, 92, 200, ${alpha * 0.35})`
            : `rgba(42, 146, 186, ${alpha * 0.35})`);
        neb.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = neb;
        ctx.fillRect(0, 0, width, height);

        // Subtle constellation region watermark (placed along lower rim so top HUD never obscures it)
        ctx.save();
        ctx.font = `${width < 520 ? '600 10px' : '600 11px'} "Noto Serif SC", "Songti SC", serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = focused ? spec.color : 'rgba(200, 210, 220, 0.2)';
        ctx.globalAlpha = focused ? 0.62 : 0.22;
        const watermarkY = hall === 'talent'
          ? Math.max(92, gy - spec.ry * height - 8)
          : Math.min(height - 68, gy + spec.ry * height + 16);
        ctx.fillText(`${spec.label} · ${spec.code.slice(0, 2)}`, gx, watermarkY);
        ctx.restore();
      }

      // 3. Background field stars
      for (const s of bgStars) {
        const tw = 0.6 + 0.4 * Math.sin(t * 1.4 + s.phase);
        ctx.globalAlpha = s.a * tw;
        ctx.fillStyle = '#d8e9ff';
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const pts = starsRef.current;

      // 4. Constellation filaments connecting LIT stars inside each hall!
      for (const hall of ['sports', 'talent', 'learning'] as const) {
        const spec = CONSTELLATION_CENTERS[hall];
        const focused = hallFilter === 'all' || hallFilter === hall;
        const litInHall = pts.filter((p) => p.item.activity.hallCode === hall && p.item.light.recordCount > 0);
        if (litInHall.length >= 2) {
          ctx.save();
          ctx.strokeStyle = spec.color;
          ctx.globalAlpha = focused ? 0.36 : 0.1;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          for (let i = 0; i < litInHall.length - 1; i += 1) {
            const a = litInHall[i]!;
            const b = litInHall[i + 1]!;
            ctx.moveTo(a.nx * width, a.ny * height);
            ctx.lineTo(b.nx * width, b.ny * height);
          }
          ctx.stroke();
          ctx.restore();
        }
      }

      // 5. Render each activity star (Honest: unlit = quiet cosmic stardust; lit = radiant diffraction star!)
      for (const p of pts) {
        const { item } = p;
        const inHall = hallFilter === 'all' || item.activity.hallCode === hallFilter;
        const isLit = item.light.recordCount > 0;
        const isSpark = item.light.level === 'spark';
        const isSel = item.activity.id === selId;
        const isHov = item.activity.id === hoveredId;

        if (!isLit && !isSpark && !isSel && !isHov && !showDust) continue;

        const x = p.nx * width;
        const y = p.ny * height;
        const dimFactor = inHall ? 1 : 0.22;

        if (isLit) {
          const presence = item.light.historicalPresence;
          const vitality = item.light.currentVitality;
          const pulse = 1 + 0.14 * Math.sin(t * 2.1 + hashCode(item.activity.id) * 0.01);
          const narrowScale = width < 520 ? 0.72 : 1;
          const haloR = (18 + presence * 24 + vitality * 14) * pulse * narrowScale;
          const coreR = (3.8 + presence * 4.2) * (width < 520 ? 0.85 : 1);

          // Multi-layered luminous nebula glow
          const glow = ctx.createRadialGradient(x, y, 0, x, y, haloR);
          glow.addColorStop(0, '#ffffff');
          glow.addColorStop(0.22, p.color);
          glow.addColorStop(0.55, p.secondary);
          glow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = (0.55 + vitality * 0.42) * dimFactor;
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(x, y, haloR, 0, Math.PI * 2);
          ctx.fill();

          // 4-point astronomical diffraction spikes
          const spikeLen = coreR * (2.6 + vitality * 1.8) * pulse;
          ctx.save();
          ctx.strokeStyle = '#fff9ea';
          ctx.globalAlpha = (0.65 + vitality * 0.3) * dimFactor;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(x - spikeLen, y);
          ctx.lineTo(x + spikeLen, y);
          ctx.moveTo(x, y - spikeLen);
          ctx.lineTo(x, y + spikeLen);
          ctx.stroke();
          ctx.restore();

          // Bright star core
          ctx.globalAlpha = 0.98 * dimFactor;
          ctx.fillStyle = '#fffef8';
          ctx.beginPath();
          ctx.arc(x, y, coreR, 0, Math.PI * 2);
          ctx.fill();

          // Crisp floating Chinese serif star label
          ctx.save();
          const fontSize = width < 520 ? (isSel || isHov ? 11 : 10) : (isSel || isHov ? 13 : 12);
          ctx.font = `${isSel || isHov ? 600 : 500} ${fontSize}px "Noto Serif SC", "Microsoft YaHei", sans-serif`;
          ctx.textAlign = 'center';
          ctx.globalAlpha = (isSel || isHov ? 1 : 0.88) * dimFactor;
          ctx.fillStyle = '#f8f4ea';
          ctx.fillText(item.activity.name, x, y + coreR + (width < 520 ? 13 : 16));
          ctx.restore();
        } else if (isSpark) {
          // Interested spark — warm gentle embryonic ember
          const pulse = 0.72 + 0.28 * Math.sin(t * 2.4 + hashCode(item.activity.id));
          ctx.save();
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = 0.55 * pulse * dimFactor;
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.arc(x, y, 7.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 0.78 * dimFactor;
          ctx.beginPath();
          ctx.arc(x, y, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = '400 11px "Microsoft YaHei", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(235, 240, 238, 0.72)';
          ctx.fillText(item.activity.name, x, y + 18);
          ctx.restore();
        } else {
          // Unlit cosmic stardust — quiet, refined, waiting to be awakened
          const r = isSel || isHov ? 4.4 : 2.5;
          ctx.globalAlpha = (isSel || isHov ? 0.92 : 0.34) * dimFactor;
          ctx.fillStyle = isSel || isHov ? p.color : '#a6c0d4';
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();

          if (isSel || isHov) {
            ctx.save();
            ctx.font = '500 12px "Microsoft YaHei", sans-serif';
            ctx.textAlign = 'center';
            ctx.globalAlpha = 0.95;
            ctx.fillStyle = '#f5f2e8';
            ctx.fillText(item.activity.name, x, y + 18);
            ctx.restore();
          }
        }

        // Targeting celestial reticle around selected or hovered star
        if (isSel || isHov) {
          ctx.save();
          ctx.strokeStyle = isSel ? '#ffd573' : p.color;
          ctx.globalAlpha = isSel ? 0.92 : 0.65;
          ctx.lineWidth = isSel ? 1.5 : 1.1;
          ctx.beginPath();
          ctx.arc(x, y, isLit ? 20 : 12, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      io?.disconnect();
    };
  }, []);

  function findStarAt(clientX: number, clientY: number): { star: StarPoint; x: number; y: number } | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    let best: StarPoint | null = null;
    let bestDist = 26;
    for (const p of stars) {
      const isLit = p.item.light.recordCount > 0;
      const isSpark = p.item.light.level === 'spark';
      if (!isLit && !isSpark && !showUnlitDust && p.item.activity.id !== selectedId) continue;
      const sx = p.nx * rect.width;
      const sy = p.ny * rect.height;
      const d = Math.hypot(x - sx, y - sy);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best ? { star: best, x, y } : null;
  }

  return (
    <div ref={hostRef} className="ll-starmap-canvas-host">
      <canvas
        ref={canvasRef}
        className="ll-starmap-canvas"
        onPointerMove={(event) => {
          const hit = findStarAt(event.clientX, event.clientY);
          if (hit) {
            setHovered({ item: hit.star.item, x: hit.x, y: hit.y });
          } else if (hovered) {
            setHovered(null);
          }
        }}
        onPointerLeave={() => setHovered(null)}
        onClick={(event) => {
          const hit = findStarAt(event.clientX, event.clientY);
          if (hit) onSelect(hit.star.item.activity.id);
        }}
        style={{ cursor: hovered ? 'pointer' : 'crosshair' }}
      />
      {hovered ? (
        <div
          className="ll-starmap-tooltip"
          style={{
            left: `${Math.min(Math.max(hovered.x + 14, 12), (hostRef.current?.clientWidth ?? 600) - 210)}px`,
            top: `${Math.max(hovered.y - 16, 12)}px`,
          }}
          aria-hidden="true"
        >
          <strong>{hovered.item.activity.name}</strong>
          <span>
            {hovered.item.light.recordCount > 0
              ? `已点亮 · ${hovered.item.light.recordCount} 次参与 · 活力 ${Math.round(hovered.item.light.currentVitality * 100)}%`
              : hovered.item.light.level === 'spark'
                ? '已标记兴趣 · 等待第一次参与'
                : '星尘待点亮 · 点击开启记录'}
          </span>
        </div>
      ) : null}
    </div>
  );
}
