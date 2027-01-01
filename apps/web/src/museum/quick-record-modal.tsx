'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { importMemoryMedia, recordQuickMemory } from '@lifemuseum/application';
import { HALL_REGISTRY } from '@lifemuseum/hall-registry';
import { getWebStore } from './store-singleton';
import { createWebMemoryPorts } from './memory-ports';
import { webMediaFiles } from '../storage/web-media-files';
import { triggerLightBurst } from './light-burst';

const QUICK_HALLS = HALL_REGISTRY.filter((hall) =>
  ['life', 'photography', 'art', 'cinema', 'travel', 'sports', 'talent', 'learning', 'novel', 'music', 'gaming', 'food', 'fashion', 'collection', 'technology', 'work', 'events', 'pets', 'experience', 'wishes'].includes(hall.code),
);

const FEATURED_QUICK_CODES = ['life', 'photography', 'art', 'cinema', 'novel', 'music', 'travel', 'wishes'] as const;

function localDateTimeNow(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 16);
}

export function QuickRecordModal({
  open,
  museumId,
  timezoneId,
  defaultHallCode = 'life',
  onClose,
  onSaved,
}: {
  open: boolean;
  museumId: string;
  timezoneId: string;
  defaultHallCode?: string;
  onClose(): void;
  onSaved?(memoryId: string): void;
}) {
  const [hallCode, setHallCode] = useState(defaultHallCode);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [occurredAt, setOccurredAt] = useState(localDateTimeNow);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  const previews = useMemo(
    () => files.map((file) => ({
      file,
      url: typeof URL !== 'undefined' ? URL.createObjectURL(file) : '',
      isVideo: file.type.startsWith('video/'),
    })),
    [files],
  );

  useEffect(() => {
    return () => {
      for (const item of previews) {
        if (item.url) URL.revokeObjectURL(item.url);
      }
    };
  }, [previews]);

  const dirty = Boolean(title.trim() || summary.trim() || files.length > 0);

  function requestClose() {
    if (busy) return;
    if (dirty && !window.confirm('有尚未保存的记录内容，确定放弃？')) return;
    onClose();
  }

  useEffect(() => {
    if (!open) return;
    setHallCode(defaultHallCode);
    setOccurredAt(localDateTimeNow());
    setError(null);
    const frame = requestAnimationFrame(() => textRef.current?.focus());
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        if (dirty && !window.confirm('有尚未保存的记录内容，确定放弃？')) return;
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, defaultHallCode, busy, dirty, onClose]);

  if (!open) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const timestamp = new Date(occurredAt).getTime();
    if (!Number.isFinite(timestamp)) {
      setError('请选择有效的记录时间。');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const ports = createWebMemoryPorts(await getWebStore());
      const memory = await recordQuickMemory(ports, {
        museumId,
        hallCode,
        title,
        summary,
        occurredAt: timestamp,
        timezoneId,
      });
      for (const file of files) {
        if (!/^(image|video)\//.test(file.type) || file.size > 40 * 1024 * 1024) {
          throw new Error('支持图片或视频，单个文件最大 40 MB');
        }
        await importMemoryMedia(ports, {
          museumId,
          memoryId: memory.id,
          source: file,
          files: webMediaFiles,
        });
      }
      setTitle('');
      setSummary('');
      setFiles([]);
      if (typeof window !== 'undefined') {
        triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.48, ['#ffd573', '#68eab8', '#e6edf5']);
      }
      onSaved?.(memory.id);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="quick-backdrop"
      role="presentation"
      onClick={(event) => { if (event.target === event.currentTarget) requestClose(); }}
    >
      <section className="quick-modal" role="dialog" aria-modal="true" aria-labelledby="quick-record-title">
        <header className="quick-head">
          <div>
            <span className="quick-index">此刻</span>
            <h2 id="quick-record-title">快速记录</h2>
          </div>
          <button type="button" className="btn btn--quiet" onClick={requestClose} disabled={busy} aria-label="关闭快速记录">
            关闭
          </button>
        </header>

        <form onSubmit={(event) => void handleSubmit(event)}>
          <div className="field">
            <label htmlFor="quick-summary">内容</label>
            <textarea
              ref={textRef}
              id="quick-summary"
              rows={4}
              maxLength={20000}
              placeholder="写下此刻发生的事、想法或片段…"
              value={summary}
              onChange={(event) => setSummary(event.target.value)}
            />
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="quick-title">标题（选填）</label>
              <input
                id="quick-title"
                maxLength={200}
                placeholder="简短标题"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="quick-time">时间</label>
              <input
                id="quick-time"
                type="datetime-local"
                required
                value={occurredAt}
                onChange={(event) => setOccurredAt(event.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="quick-hall">归属展厅</label>
            <div className="quick-hall-pills" role="group" aria-label="常用展厅快选">
              {FEATURED_QUICK_CODES.map((code) => {
                const h = QUICK_HALLS.find((item) => item.code === code);
                if (!h) return null;
                return (
                  <button
                    key={h.code}
                    type="button"
                    aria-pressed={hallCode === h.code}
                    onClick={() => setHallCode(h.code)}
                  >
                    {h.title}
                  </button>
                );
              })}
            </div>
            <select id="quick-hall" value={hallCode} onChange={(event) => setHallCode(event.target.value)} style={{ marginTop: 8 }}>
              {QUICK_HALLS.map((hall) => (
                <option key={hall.code} value={hall.code}>
                  {String(hall.sortOrder).padStart(2, '0')} · {hall.title}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="quick-files">照片或视频（选填）</label>
            <input
              id="quick-files"
              type="file"
              accept="image/*,video/*"
              multiple
              disabled={busy}
              onChange={(event) => {
                const incoming = Array.from(event.target.files ?? []);
                if (incoming.length > 0) setFiles((prev) => [...prev, ...incoming]);
              }}
            />
            {previews.length > 0 ? (
              <div className="quick-thumbs">
                {previews.map((item, idx) => (
                  <div key={`${item.file.name}-${idx}`} className="quick-thumb">
                    {item.isVideo ? (
                      <video src={item.url} muted playsInline />
                    ) : (
                      <img src={item.url} alt={item.file.name} />
                    )}
                    <button
                      type="button"
                      aria-label={`移除 ${item.file.name}`}
                      onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
            {files.length > 0 ? <p className="field-hint">已选 {files.length} 个文件，仅保存在本设备。</p> : null}
          </div>

          {error ? <p className="notice notice--error" role="alert">{error}</p> : null}

          <div className="form-actions">
            <span className="field-hint">默认仅自己可见</span>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={busy || (!title.trim() && !summary.trim())}
            >
              {busy ? '正在保存…' : '保存记录'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
