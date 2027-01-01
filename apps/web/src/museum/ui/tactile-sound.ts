'use client';

const SOUND_STORAGE_KEY = 'lifemuseum:tactile-sound:v1';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    try {
      sharedCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => undefined);
  }
  return sharedCtx;
}

export function getTactileSoundEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SOUND_STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

export function setTactileSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {
    // ignore private browsing quota errors
  }
}

/**
 * Ultra-subtle 16ms museum brass/wood mechanical click synthesized via Web Audio API.
 * Strictly opt-in (off by default); zero external audio asset requests.
 */
export function playTactileClick(kind: 'tick' | 'chime' = 'tick'): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(kind === 'chime' ? 1850 : 1200, now);

    osc.type = kind === 'chime' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(kind === 'chime' ? 520 : 340, now);
    osc.frequency.exponentialRampToValueAtTime(kind === 'chime' ? 780 : 110, now + (kind === 'chime' ? 0.055 : 0.018));

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(kind === 'chime' ? 0.032 : 0.024, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (kind === 'chime' ? 0.075 : 0.022));

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + (kind === 'chime' ? 0.08 : 0.026));
  } catch {
    // ignore audio autoplay rejections
  }
}
