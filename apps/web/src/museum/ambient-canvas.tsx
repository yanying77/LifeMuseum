'use client';

import { useEffect, useRef } from 'react';
import type { HallKey } from './hall-shell';

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  phase: number;
  color: string;
}

const HALL_PALETTES: Record<HallKey, readonly string[]> = {
  self: ['#ffd88a', '#7ce8be', '#68d8ff', '#e8c4f8'],
  cinema: ['#f4c97a', '#e86f5c', '#f8e6c2', '#b93b47'],
  novel: ['#e8be76', '#d89b52', '#f4ecd8', '#b8763e'],
  music: ['#c09bff', '#f2cf88', '#68eab8', '#8b5cf6'],
  gaming: ['#54e8ff', '#ffd670', '#ff6ec7', '#68eab8'],
  travel: ['#70d6ff', '#ffd573', '#68eab8', '#a6c8ff'],
  lifelight: ['#68eab8', '#ffd573', '#7ce6ff', '#e8a8d8'],
  studio: ['#e8eef7', '#f0d399', '#b8c8dc', '#d9c2a3'],
  food: ['#f29e52', '#f7d699', '#88c999', '#f06d4f'],
  objects: ['#f0cb83', '#b8cae0', '#6ce2b8', '#f39aa8'],
  work: ['#f3cc82', '#84baff', '#6ee4ba', '#b8cae0'],
  events: ['#f3cf85', '#cca3ff', '#f59aa8', '#6be4ba'],
  pets: ['#f6cb82', '#f5a5b8', '#7ce2b8', '#fff0d6'],
  social: ['#f6cb82', '#f59aa8', '#84baff', '#cca3ff'],
  life: ['#ffd884', '#8ae8c6', '#f6a868', '#fff5dc'],
  experience: ['#f3cc82', '#9fd2ff', '#6ee4ba', '#ffffff'],
  wishes: ['#f6d282', '#9fd2ff', '#ffffff', '#6be4ba'],
  timeline: ['#f2dcb6', '#72d2ff', '#7be3b4', '#e89b72'],
  backup: ['#e8c37d', '#c99752', '#8db8a8', '#f5e2ba'],
};

/**
 * Low-cost ambient atmospheric Canvas behind hall pages.
 * Automatically disables motion when prefers-reduced-motion is active or tab is hidden,
 * and uses lighter particle density on touch/coarse devices.
 */
export function AmbientCanvas({ hall }: { hall: HallKey }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (hall === 'travel' || hall === 'lifelight') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const colors = HALL_PALETTES[hall];
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1 : 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1 : 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const count = coarse ? 16 : 38;
    const motes: Mote[] = Array.from({ length: count }, (_, i) => {
      const seed = (i + 1) * 9301 + 49297;
      const r1 = (seed % 1000) / 1000;
      const r2 = ((seed * 7) % 1000) / 1000;
      const r3 = ((seed * 13) % 1000) / 1000;
      return {
        x: r1 * width,
        y: r2 * height,
        vx: (r3 - 0.5) * (hall === 'timeline' ? 0.08 : 0.22),
        vy: hall === 'timeline' ? -0.18 - r1 * 0.22 : (r2 - 0.52) * 0.18,
        r: 1.1 + r3 * (hall === 'wishes' ? 2.4 : 1.9),
        alpha: 0.16 + r1 * 0.36,
        phase: r2 * Math.PI * 2,
        color: colors[i % colors.length]!,
      };
    });

    let rafId = 0;
    let last = 0;

    const render = (time: number) => {
      rafId = window.requestAnimationFrame(render);
      if (document.hidden) return;
      if (time - last < (coarse ? 50 : 28)) return; // gentle 20–35fps budget
      last = time;

      ctx.clearRect(0, 0, width, height);

      // Cinema subtle projector light beam wash
      if (hall === 'cinema' && !coarse) {
        const beam = ctx.createRadialGradient(width * 0.16, 0, 20, width * 0.28, height * 0.32, width * 0.55);
        beam.addColorStop(0, 'rgba(242, 200, 128, 0.06)');
        beam.addColorStop(0.5, 'rgba(156, 36, 52, 0.035)');
        beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = beam;
        ctx.fillRect(0, 0, width, height);
      }

      for (const m of motes) {
        m.x += m.vx;
        m.y += m.vy;
        if (m.x < -20) m.x = width + 20;
        if (m.x > width + 20) m.x = -20;
        if (m.y < -20) m.y = height + 20;
        if (m.y > height + 20) m.y = -20;

        const twinkle = 0.55 + 0.45 * Math.sin(time * 0.0014 + m.phase);
        const a = m.alpha * twinkle;

        const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 5.2);
        g.addColorStop(0, m.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = a * 0.55;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r * 5.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = a;
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [hall]);

  if (hall === 'travel' || hall === 'lifelight') return null;
  return <canvas ref={canvasRef} className="hall-ambient-canvas" aria-hidden="true" />;
}
