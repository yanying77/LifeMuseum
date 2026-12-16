'use client';

import Link from 'next/link';
import { useCallback, useRef, useState } from 'react';
import type { BackupProgress, BackupSummary } from '@lifemuseum/application';
import { HallShell } from '../../src/museum/hall-shell';
import { useMuseum } from '../../src/museum/museum-provider';
import { openWebBackupService } from '../../src/museum/backup-ports';

const STAGE_LABELS: Record<BackupProgress['stage'], string> = {
  kdf: '准备密钥',
  read: '读取记录',
  encrypt: '加密',
  decrypt: '解密',
  validate: '校验',
  write: '写入媒体',
  restore: '恢复数据',
};

function safeFilename(name: string): string {
  const cleaned = name.replace(/[\\/:*?"<>|\r\n]/g, '-').trim().slice(0, 40) || 'museum';
  return `lifemuseum-${cleaned}-${new Date().toISOString().slice(0, 10)}.lifemuseum`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function BackupPage() {
  const { status: museumStatus, museum, refresh } = useMuseum();
  const fileRef = useRef<HTMLInputElement>(null);

  const [exportPassphrase, setExportPassphrase] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [restorePassphrase, setRestorePassphrase] = useState('');
  const [busy, setBusy] = useState<'export' | 'inspect' | 'restore' | null>(null);
  const [progress, setProgress] = useState<BackupProgress | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exported, setExported] = useState<BackupSummary | null>(null);
  const [pending, setPending] = useState<{ bytes: Uint8Array; fileName: string; summary: BackupSummary } | null>(null);
  const [restored, setRestored] = useState<BackupSummary | null>(null);

  const onProgress = useCallback((value: BackupProgress) => setProgress(value), []);

  const handleExport = useCallback(async () => {
    if (!museum) return;
    setError(null);
    setMessage(null);
    if (exportPassphrase.length < 8 || exportPassphrase.length > 1024) {
      setError('口令需要 8 到 1024 个字符。');
      return;
    }
    if (exportPassphrase !== confirmation) {
      setError('两次输入的口令不一致。');
      return;
    }
    setBusy('export');
    try {
      const service = await openWebBackupService(onProgress);
      const { bytes, summary } = await service.exportBackup(exportPassphrase);
      const blob = new Blob([Uint8Array.from(bytes)], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = safeFilename(museum.name);
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExported(summary);
      setMessage('备份已生成。请保存在不依赖这台设备的地方。');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '备份生成失败');
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }, [museum, exportPassphrase, confirmation, onProgress]);

  const handleFile = useCallback((file: File | undefined) => {
    setPending(null);
    setRestored(null);
    setMessage(null);
    setError(null);
    if (!file) return;
    void (async () => {
      setBusy('inspect');
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const service = await openWebBackupService(onProgress);
        const summary = await service.inspectBackup(bytes, restorePassphrase);
        setPending({ bytes, fileName: file.name, summary });
        setMessage('备份已通过校验。');
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : '备份无法解密或已损坏');
      } finally {
        setBusy(null);
        setProgress(null);
      }
    })();
  }, [restorePassphrase, onProgress]);

  const handleRestore = useCallback(async () => {
    if (!pending) return;
    setBusy('restore');
    setError(null);
    setMessage(null);
    try {
      const service = await openWebBackupService(onProgress);
      const summary = await service.restoreBackup(pending.bytes, restorePassphrase);
      await refresh();
      setRestored(summary);
      setPending(null);
      setMessage('已恢复');
      if (fileRef.current) fileRef.current.value = '';
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '恢复失败');
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }, [pending, restorePassphrase, onProgress, refresh]);

  if (museumStatus !== 'ready' || !museum) {
    return (
      <HallShell hall="backup" index="档案" title="备份" lead="备份文件用你的口令加密。口令不保存，也无法找回。">
        <section className="hall-section">
          <p className="empty">
            {museumStatus === 'loading' ? '正在打开本地记录' : '还没有博物馆。'}
            {' '}
            <Link href="/" className="text-link">回到展馆</Link>
          </p>
        </section>
      </HallShell>
    );
  }

  return (
    <HallShell
      hall="backup"
      index="档案"
      title="备份"
      lead="备份文件用你的口令加密。口令不保存，也无法找回。"
    >
      {busy && progress ? (
        <p className="notice notice--muted" role="status">{STAGE_LABELS[progress.stage]} {Math.round(progress.ratio * 100)}%</p>
      ) : null}
      {message ? <p className="notice notice--ok" role="status">{message}</p> : null}
      {error ? <p className="notice notice--error" role="alert">{error}</p> : null}

      <section className="hall-section">
        <div className="backup-grid">
          <div className="backup-block">
            <h2>导出</h2>
            <p>生成一个 .lifemuseum 文件，包含当前记录与媒体。</p>
            <div className="field">
              <label htmlFor="backup-passphrase">口令</label>
              <input
                id="backup-passphrase"
                type="password"
                value={exportPassphrase}
                onChange={(event) => setExportPassphrase(event.target.value)}
                minLength={8}
                maxLength={1024}
                autoComplete="new-password"
              />
            </div>
            <div className="field">
              <label htmlFor="backup-confirm">再输入一次</label>
              <input
                id="backup-confirm"
                type="password"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                minLength={8}
                maxLength={1024}
                autoComplete="new-password"
              />
              <p className="field-hint">至少 8 个字符。</p>
            </div>
            <button type="button" className="btn btn--primary" disabled={busy !== null} onClick={() => void handleExport()}>
              生成备份文件
            </button>

            {exported ? (
              <div className="summary" role="status">
                <strong>{exported.museumName}</strong>
                <span>{exported.records} 条记录 · {exported.media} 个媒体 · {formatBytes(exported.mediaBytes)}</span>
              </div>
            ) : null}
          </div>

          <div className="backup-block">
            <h2>恢复</h2>
            <p className="backup-warning">恢复会替换这台设备上的全部数据。</p>
            <div className="field">
              <label htmlFor="backup-file">备份文件</label>
              <input
                id="backup-file"
                ref={fileRef}
                type="file"
                accept=".lifemuseum,application/octet-stream"
                onChange={(event) => handleFile(event.target.files?.[0])}
              />
            </div>
            <div className="field">
              <label htmlFor="restore-passphrase">口令</label>
              <input
                id="restore-passphrase"
                type="password"
                value={restorePassphrase}
                onChange={(event) => setRestorePassphrase(event.target.value)}
                autoComplete="current-password"
              />
            </div>
            <button type="button" className="btn" disabled={busy !== null} onClick={() => handleFile(fileRef.current?.files?.[0])}>
              检查备份
            </button>

            {pending ? (
              <div className="summary" role="status">
                <strong>{pending.summary.museumName}</strong>
                <span>{pending.fileName}</span>
                <span>{pending.summary.records} 条记录 · {pending.summary.media} 个媒体 · {formatBytes(pending.summary.mediaBytes)}</span>
                <button type="button" className="btn btn--danger-solid" disabled={busy !== null} onClick={() => void handleRestore()}>
                  确认恢复并替换当前数据
                </button>
              </div>
            ) : null}

            {restored ? (
              <div className="summary" role="status">
                <strong>{restored.museumName}</strong>
                <span>{restored.records} 条记录 · {restored.media} 个媒体 · {formatBytes(restored.mediaBytes)}</span>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <aside className="footnote">
        <p>浏览器存储可能被系统清理。定期导出备份，并确认文件能正常打开。</p>
      </aside>
    </HallShell>
  );
}
