'use client';

import confetti from 'canvas-confetti';

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

/**
 * Fires a ceremonial stardust shockwave + open-source canvas-confetti star burst
 * at screen coordinates (x, y) whenever the user illuminates a star, marks a film watched,
 * or lights up a destination. Automatically no-ops when prefers-reduced-motion is enabled.
 */
export function triggerLightBurst(
  x: number,
  y: number,
  palette: readonly string[] = ['#ffd573', '#fff2cc', '#68eab8', '#68d8ff'],
): void {
  if (typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Open-source canvas-confetti star & shimmer burst
  try {
    const ox = Math.max(0.05, Math.min(0.95, x / Math.max(1, window.innerWidth)));
    const oy = Math.max(0.05, Math.min(0.95, y / Math.max(1, window.innerHeight)));
    void confetti({
      particleCount: 24,
      spread: 64,
      startVelocity: 22,
      gravity: 0.95,
      scalar: 0.78,
      ticks: 48,
      origin: { x: ox, y: oy },
      colors: [...palette],
      shapes: ['star', 'circle'],
      disableForReducedMotion: true,
    });
  } catch {
    // Fallback gracefully in non-canvas environments
  }

  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:999;';
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const sparks: Spark[] = Array.from({ length: 22 }, (_, i) => {
    const angle = (Math.PI * 2 * i) / 22 + (Math.random() - 0.5) * 0.25;
    const speed = 1.8 + Math.random() * 4.2;
    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.6,
      size: 1.6 + Math.random() * 2.4,
      life: 0,
      maxLife: 26 + Math.random() * 20,
      color: palette[i % palette.length]!,
    };
  });

  let ringR = 6;
  let ringAlpha = 0.72;

  const tick = () => {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    if (ringAlpha > 0.01) {
      ringR += 3.5;
      ringAlpha *= 0.87;
      ctx.save();
      ctx.strokeStyle = palette[0] ?? '#ffd573';
      ctx.globalAlpha = ringAlpha;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    let alive = ringAlpha > 0.01;
    for (const s of sparks) {
      if (s.life >= s.maxLife) continue;
      alive = true;
      s.life += 1;
      s.x += s.vx;
      s.y += s.vy;
      s.vx *= 0.94;
      s.vy = s.vy * 0.94 + 0.04;
      const t = 1 - s.life / s.maxLife;
      ctx.globalAlpha = t * t;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * (0.4 + 0.6 * t), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (alive) {
      window.requestAnimationFrame(tick);
    } else {
      canvas.remove();
    }
  };

  window.requestAnimationFrame(tick);
}
