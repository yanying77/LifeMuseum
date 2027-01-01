'use client';

import { useState, type ReactNode } from 'react';

/**
 * Accessible spoiler cover: works via click, touch, and keyboard instead of hover-only blur.
 */
export function SpoilerGuard({
  spoiler,
  label = '包含剧透',
  children,
}: {
  spoiler: boolean;
  label?: string;
  children: ReactNode;
}) {
  const [revealed, setRevealed] = useState(false);

  if (!spoiler) return <>{children}</>;

  if (!revealed) {
    return (
      <div className="spoiler-cover">
        <span>{label}</span>
        <button type="button" className="btn btn--sm" onClick={() => setRevealed(true)}>
          显示剧透
        </button>
      </div>
    );
  }

  return (
    <div className="spoiler-revealed">
      {children}
      <button type="button" className="text-link spoiler-hide" onClick={() => setRevealed(false)}>
        隐藏剧透
      </button>
    </div>
  );
}
