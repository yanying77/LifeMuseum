'use client';

import { useCallback, useEffect, useState, type PointerEvent, type WheelEvent } from 'react';

export interface LightboxItem {
  readonly url: string;
  readonly kind?: 'image' | 'video';
  readonly title?: string | null;
  readonly subtitle?: string | null;
  readonly caption?: string | null;
  readonly badge?: string | null;
}

/**
 * Shared Museum Lightbox Viewer across Studio, Timeline, Travel, and Cinema.
 * Supports smooth zoom (buttons, double-click, scroll wheel), drag-to-pan when zoomed,
 * Darkroom vs Ivory Gallery Mat toggle (F), and full keyboard navigation (← → + - Esc).
 */
export function MuseumLightbox({
  items,
  initialIndex = 0,
  initialFramed = false,
  onClose,
}: {
  items: readonly LightboxItem[];
  initialIndex?: number;
  initialFramed?: boolean;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(() => Math.max(0, Math.min(initialIndex, items.length - 1)));
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [framed, setFramed] = useState(initialFramed);
  const [dragging, setDragging] = useState<{ startX: number; startY: number; originX: number; originY: number } | null>(null);

  const current = items[index] ?? items[0];

  const resetZoom = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const step = useCallback((delta: number) => {
    if (items.length <= 1) return;
    setIndex((prev) => (prev + delta + items.length) % items.length);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [items.length]);

  const adjustZoom = useCallback((next: number) => {
    const clamped = Math.max(1, Math.min(3, Number(next.toFixed(2))));
    setZoom(clamped);
    if (clamped === 1) setPan({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        step(1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        step(-1);
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        adjustZoom(zoom + 0.5);
      } else if (event.key === '-') {
        event.preventDefault();
        adjustZoom(zoom - 0.5);
      } else if (event.key.toLowerCase() === 'f') {
        event.preventDefault();
        setFramed((prev) => !prev);
      } else if (event.key === '0') {
        event.preventDefault();
        resetZoom();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, step, adjustZoom, zoom, resetZoom]);

  if (!current) return null;

  function onWheel(event: WheelEvent) {
    if (current?.kind === 'video') return;
    event.preventDefault();
    adjustZoom(zoom + (event.deltaY < 0 ? 0.25 : -0.25));
  }

  function onPointerDown(event: PointerEvent) {
    if (zoom <= 1 || current?.kind === 'video') return;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    setDragging({ startX: event.clientX, startY: event.clientY, originX: pan.x, originY: pan.y });
  }

  function onPointerMove(event: PointerEvent) {
    if (!dragging) return;
    setPan({
      x: dragging.originX + (event.clientX - dragging.startX),
      y: dragging.originY + (event.clientY - dragging.startY),
    });
  }

  function onPointerUp(event: PointerEvent) {
    if (!dragging) return;
    try { (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId); } catch { /* ignore */ }
    setDragging(null);
  }

  return (
    <div
      className="lb-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={current.title ?? '博物馆灯箱检视器'}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <header className="lb-toolbar">
        <div className="lb-meta-top">
          {current.badge ? <span className="lb-badge">{current.badge}</span> : null}
          <span className="lb-counter">{index + 1} / {items.length}</span>
        </div>

        <div className="lb-controls">
          {current.kind !== 'video' ? (
            <>
              <button type="button" onClick={() => adjustZoom(zoom - 0.5)} disabled={zoom <= 1} aria-label="缩小">−</button>
              <button type="button" className="lb-zoom-readout" onClick={resetZoom} aria-label="重置缩放">
                {Math.round(zoom * 100)}%
              </button>
              <button type="button" onClick={() => adjustZoom(zoom + 0.5)} disabled={zoom >= 3} aria-label="放大">+</button>
              <button
                type="button"
                aria-pressed={framed}
                onClick={() => setFramed((prev) => !prev)}
              >
                {framed ? '暗房纯黑' : '画廊装裱'}
              </button>
            </>
          ) : null}
          <button type="button" className="lb-close" onClick={onClose} aria-label="关闭灯箱">✕ 关闭</button>
        </div>
      </header>

      <div
        className="lb-stage"
        data-zoomed={zoom > 1 ? 'true' : 'false'}
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onDoubleClick={() => { if (current.kind !== 'video') adjustZoom(zoom > 1 ? 1 : 2); }}
      >
        {items.length > 1 ? (
          <button type="button" className="lb-nav lb-nav--prev" onClick={() => step(-1)} aria-label="上一张">‹</button>
        ) : null}

        <div
          className={`lb-frame${framed && current.kind !== 'video' ? ' lb-frame--matted' : ''}`}
          style={current.kind !== 'video' ? {
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            transition: dragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          } : undefined}
        >
          {current.kind === 'video' ? (
            <video src={current.url} controls autoPlay playsInline className="lb-media" />
          ) : (
            <img src={current.url} alt={current.title ?? '馆藏图像'} className="lb-media" draggable={false} />
          )}
        </div>

        {items.length > 1 ? (
          <button type="button" className="lb-nav lb-nav--next" onClick={() => step(1)} aria-label="下一张">›</button>
        ) : null}
      </div>

      {(current.title || current.subtitle || current.caption) ? (
        <footer className="lb-plaque">
          <div className="lb-plaque-inner">
            {current.title ? <strong>{current.title}</strong> : null}
            {current.subtitle ? <span className="lb-plaque-sub">{current.subtitle}</span> : null}
            {current.caption ? <p>{current.caption}</p> : null}
          </div>
          <span className="lb-keys" aria-hidden="true">← → 切换 · 双击/滚轮缩放 · F 切换装裱 · ESC 关闭</span>
        </footer>
      ) : null}
    </div>
  );
}
