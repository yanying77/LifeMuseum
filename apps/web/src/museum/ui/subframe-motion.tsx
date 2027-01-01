/**
 * Adapted from Subframe Motion Library (`project-index`, `sleeve-stack`, `thumbnail-index`)
 * MIT License — Copyright (c) 2026 Subframe
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  return reduced;
}

export interface CuratorIndexItem {
  readonly id: string;
  readonly code: string;
  readonly title: string;
  readonly subtitle: string;
  readonly meta: string;
  readonly href: string;
  readonly cover: string;
}

/**
 * Adapted from Subframe `project-index`:
 * Hairline-divided editorial serif exhibition index paired with a fixed vertical-reel
 * preview window that slides smoothly (240ms cubic-bezier(.2,.85,.25,1)) on hover/focus.
 */
export function CuratorProjectIndex({
  items,
  ariaLabel = '馆藏策展悬停预览索引',
}: {
  items: readonly CuratorIndexItem[];
  ariaLabel?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const [selected, setSelected] = useState(0);
  const [instant, setInstant] = useState(false);

  if (items.length === 0) return null;
  const safeIndex = Math.min(selected, items.length - 1);
  const activeItem = items[safeIndex]!;

  return (
    <div
      className="sf-cur-index"
      data-still={reduced || instant ? 'true' : undefined}
      onKeyDownCapture={() => setInstant(true)}
      onPointerDownCapture={() => setInstant(false)}
      aria-label={ariaLabel}
    >
      <div className="sf-cur-list" role="list">
        {items.map((item, i) => {
          const isSelected = safeIndex === i;
          return (
            <div
              key={item.id}
              role="listitem"
              className="sf-cur-row"
              data-active={isSelected ? 'true' : undefined}
              onPointerEnter={(event) => {
                if (event.pointerType === 'mouse') {
                  setInstant(false);
                  setSelected(i);
                }
              }}
            >
              <button
                type="button"
                className="sf-cur-select-btn"
                aria-pressed={isSelected}
                onFocus={() => setSelected(i)}
                onClick={() => setSelected(i)}
              >
                <span className="sf-cur-code">{item.code}</span>
                <span className="sf-cur-title-wrap">
                  <strong>{item.title}</strong>
                  <small>{item.subtitle}</small>
                </span>
                <span className="sf-cur-meta">{item.meta}</span>
              </button>
              <Link
                href={item.href}
                className="sf-cur-go"
                aria-label={`进入 ${item.title}`}
                onFocus={() => setSelected(i)}
              >
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
          );
        })}
      </div>

      <Link href={activeItem.href} className="sf-cur-window" aria-label={`查看 ${activeItem.title}`}>
        <div
          className="sf-cur-reel"
          style={{
            height: `${items.length * 100}%`,
            transform: `translateY(-${(safeIndex * 100) / items.length}%)`,
          }}
        >
          {items.map((item) => (
            <div
              key={item.id}
              className="sf-cur-still"
              style={{ height: `${100 / items.length}%` }}
            >
              <img src={item.cover} alt={item.title} loading="lazy" />
              <span className="sf-cur-still-scrim" aria-hidden="true" />
            </div>
          ))}
        </div>
        <div className="sf-cur-window-caption">
          <span>{activeItem.code}</span>
          <strong>{activeItem.title}</strong>
          <small>{activeItem.meta} · 点击进入 →</small>
        </div>
      </Link>
    </div>
  );
}

export interface ThumbnailReelSlide {
  readonly id: string;
  readonly title: string;
  readonly imageUrl: string;
}

/**
 * Adapted from Subframe `thumbnail-index`:
 * Crisp vertical (desktop) / horizontal (mobile) numbered thumbnail rail with
 * roving tabIndex and Up/Down/Home/End keyboard navigation.
 */
export function CinemaThumbnailRail({
  slides,
  currentIndex,
  onSelect,
}: {
  slides: readonly ThumbnailReelSlide[];
  currentIndex: number;
  onSelect: (index: number, immediate: boolean) => void;
}) {
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([]);
  if (slides.length <= 1) return null;

  return (
    <div
      className="cm-ti-rail"
      role="group"
      aria-label="精选银幕缩略图索引"
      onKeyDown={(event) => {
        if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
          return;
        }
        event.preventDefault();
        const last = slides.length - 1;
        const next =
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : Math.max(
                  0,
                  Math.min(
                    last,
                    currentIndex + (event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1),
                  ),
                );
        onSelect(next, true);
        buttonsRef.current[next]?.focus();
      }}
    >
      {slides.map((slide, i) => {
        const active = i === currentIndex;
        return (
          <button
            key={slide.id}
            ref={(el) => {
              buttonsRef.current[i] = el;
            }}
            type="button"
            className="cm-ti-thumb"
            aria-label={`切换精选影片：${slide.title}`}
            aria-current={active ? 'true' : undefined}
            tabIndex={active ? 0 : -1}
            onClick={(event) => onSelect(i, event.detail === 0)}
          >
            <img src={slide.imageUrl} alt="" loading="lazy" />
            <span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
          </button>
        );
      })}
    </div>
  );
}

export interface VinylSleeveStackItem {
  readonly id: string;
  readonly title: string;
  readonly artist: string;
  readonly year: number;
  readonly coverUrl: string | null;
}

/**
 * Adapted from Subframe `sleeve-stack`:
 * Three tactile fanned square record sleeves that swing smoothly (280ms expo ease-out,
 * transform-origin 50% 130%) between front, right and left slots and sync live with the turntable.
 */
export function VinylSleeveStack({
  items,
  selectedIndex,
  onSelect,
}: {
  items: readonly VinylSleeveStackItem[];
  selectedIndex: number;
  onSelect: (index: number) => void;
}) {
  const reduced = usePrefersReducedMotion();
  const [instant, setInstant] = useState(false);

  const count = Math.min(3, items.length);
  if (count === 0) return null;
  const visible = items.slice(0, count);
  const safeIdx = ((selectedIndex % count) + count) % count;

  const choose = (nextIndex: number, keyboard: boolean) => {
    setInstant(keyboard);
    onSelect(((nextIndex % count) + count) % count);
  };

  return (
    <div
      className="mu-sleeve-stack"
      data-instant={reduced || instant ? 'true' : undefined}
      aria-label="精选黑胶封套轮播"
    >
      <div className="mu-sleeve-stack-stage">
        {visible.map((record, index) => {
          const position = (index - safeIdx + count) % count;
          const shift = position === 0 ? 0 : position === 1 ? 46 : -46;
          const angle = position === 0 ? -3.5 : position === 1 ? 11.5 : -11.5;
          return (
            <button
              key={record.id}
              type="button"
              className="mu-sleeve-stack-card"
              aria-label={`选择黑胶《${record.title}》上唱盘`}
              aria-pressed={index === safeIdx}
              onClick={(event) => choose(index, event.detail === 0)}
              style={{
                transform: `translate(${shift}px, ${position === 0 ? -4 : 3}px) rotate(${angle}deg)`,
                zIndex: position === 0 ? 3 : position === 1 ? 2 : 1,
              }}
            >
              <span className="mu-sleeve-stack-face">
                {record.coverUrl ? (
                  <img src={record.coverUrl} alt={`${record.title} 封面`} loading="lazy" />
                ) : (
                  <span className="mu-sleeve-stack-fallback">
                    <strong>{record.title}</strong>
                    <small>{record.artist}</small>
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mu-sleeve-stack-foot">
        <div className="mu-sleeve-stack-copy" aria-live="polite">
          <span>FEATURED CRATE · 0{safeIdx + 1}/0{count}</span>
          <strong>《{visible[safeIdx]!.title}》</strong>
          <small>{visible[safeIdx]!.artist} · {visible[safeIdx]!.year}</small>
        </div>
        <div className="mu-sleeve-stack-nav">
          <button
            type="button"
            aria-label="上一张精选黑胶"
            onClick={(event) => choose(safeIdx - 1, event.detail === 0)}
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="下一张精选黑胶"
            onClick={(event) => choose(safeIdx + 1, event.detail === 0)}
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
