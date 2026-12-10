'use client';

import Link from 'next/link';
import { useCallback, useRef, useState } from 'react';
import type { BackupProgress, BackupSummary } from '@lifemuseum/application';
import { useMuseum } from '../../src/museum/museum-provider';
import { openWebBackupService } from '../../src/museum/backup-ports';

const STAGE_LABELS: Record<BackupProgress['stage'], string> = {
  kdf: '正在派生备份密钥',
  read: '正在读取本地记录',
  encrypt: '正在加密并写入备份',
  decrypt: '正在解密备份',
  validate: '正在校验备份完整性',
  write: '正在写入媒体文件',
  restore: '正在恢复数据库',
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
      setError('备份口令需要 8 到 1024 个字符。');
      return;
    }
    if (exportPassphrase !== confirmation) {
      setError('两次输入的备份口令不一致。');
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
      setMessage('备份已生成并开始下载。请把它保存在你不依赖这台设备的地方。');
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
        setMessage('备份校验通过。请核对下面的摘要，再确认替换当前数据。');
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
      setMessage('恢复完成，页面数据已重新从本地数据库读取。');
      if (fileRef.current) fileRef.current.value = '';
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '恢复失败');
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }, [pending, restorePassphrase, onProgress, refresh]);

  if (museumStatus !== 'ready') {
    return (
      <main className="museum-page"><h1>备份与恢复</h1><p>请先回到首页建立本地博物馆。</p><Link href="/">← 回到人生博物馆</Link></main>
    );
  }

  return (
    <>
      <header className="site-header">
        <span className="wordmark">LifeMuseum <span aria-hidden="true">/</span> 人生博物馆</span>
        <nav className="site-navigation" aria-label="主导航">
          <Link href="/">博物馆</Link>
          <Link href="/cinema">影视馆</Link>
          <Link href="/travel">旅游馆</Link>
          <Link href="/backup" aria-current="page">备份与恢复</Link>
        </nav>
        <span className="build-note">LOCAL BACKUP</span>
      </header>

      <main className="museum-page backup-page">
        <div className="cinema-head">
          <span className="section-kicker">LOCAL FIRST · BACKUP</span>
          <h1>备份与恢复</h1>
          <p>备份包使用你设置的口令和 Argon2id + AES-256-GCM 加密。口令不会被保存，也没有找回后门；忘记口令意味着备份无法恢复。</p>
        </div>

        <section className="backup-section" aria-labelledby="backup-export-title">
          <h2 id="backup-export-title">导出加密备份</h2>
          <p className="field-hint">导出会把当前数据库快照和已激活的媒体文件写入一个 `.lifemuseum` 文件，并在写完后重新校验哈希。</p>
          <label htmlFor="backup-passphrase">备份口令</label>
          <input
            id="backup-passphrase"
            type="password"
            value={exportPassphrase}
            onChange={(event) => setExportPassphrase(event.target.value)}
            minLength={8}
            maxLength={1024}
            autoComplete="new-password"
          />
          <label htmlFor="backup-confirm">再输入一次口令</label>
          <input
            id="backup-confirm"
            type="password"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            minLength={8}
            maxLength={1024}
            autoComplete="new-password"
          />
          <p className="field-hint">至少 8 个字符。不要使用数据库密钥，也不要把口令写进备份文件名。</p>
          <button type="button" className="primary-action" disabled={busy !== null} onClick={() => void handleExport()}>
            生成 .lifemuseum 备份
          </button>
          {exported && (
            <div className="backup-summary" role="status">
              <strong>备份摘要</strong>
              <span>博物馆：{exported.museumName}</span>
              <span>记录：{exported.records} 条 · 媒体：{exported.media} 个 · {formatBytes(exported.mediaBytes)}</span>
              <span>SHA-256：{exported.containerSha256}</span>
            </div>
          )}
        </section>

        <section className="backup-section" aria-labelledby="backup-restore-title">
          <h2 id="backup-restore-title">从备份恢复</h2>
          <p className="state-error">恢复会替换当前浏览器里的全部博物馆数据。校验失败时不会写入任何数据；请先导出当前库作为保险。</p>
          <label htmlFor="backup-file">选择 .lifemuseum 文件</label>
          <input
            id="backup-file"
            ref={fileRef}
            type="file"
            accept=".lifemuseum,application/octet-stream"
            onChange={(event) => handleFile(event.target.files?.[0])}
          />
          <label htmlFor="restore-passphrase">备份口令</label>
          <input
            id="restore-passphrase"
            type="password"
            value={restorePassphrase}
            onChange={(event) => setRestorePassphrase(event.target.value)}
            autoComplete="current-password"
          />
          <button type="button" className="primary-action" disabled={busy !== null} onClick={() => handleFile(fileRef.current?.files?.[0])}>
            检查备份
          </button>

          {pending && (
            <div className="backup-summary" role="status">
              <strong>待恢复：{pending.fileName}</strong>
              <span>博物馆：{pending.summary.museumName}</span>
              <span>记录：{pending.summary.records} 条 · 媒体：{pending.summary.media} 个 · {formatBytes(pending.summary.mediaBytes)}</span>
              <span>SHA-256：{pending.summary.containerSha256}</span>
              <button type="button" className="danger-action" disabled={busy !== null} onClick={() => void handleRestore()}>
                确认恢复并替换当前数据
              </button>
            </div>
          )}
          {restored && (
            <div className="backup-summary" role="status">
              <strong>恢复完成：{restored.museumName}</strong>
              <span>记录：{restored.records} 条 · 媒体：{restored.media} 个 · {formatBytes(restored.mediaBytes)}</span>
            </div>
          )}
        </section>

        {busy && progress && <p className="state-inline" role="status">{STAGE_LABELS[progress.stage]} {Math.round(progress.ratio * 100)}%</p>}
        {message && <p className="success-note" role="status">{message}</p>}
        {error && <p className="state-error" role="alert">{error}</p>}

        <aside className="local-note">
          <span className="note-icon" aria-hidden="true">✳</span>
          <p>浏览器本地存储不是原生加密存储。清理站点数据、无痕窗口或更换设备仍会丢失数据；请定期导出备份。</p>
        </aside>
        <Link className="back-link" href="/">← 回到人生博物馆</Link>
      </main>
    </>
  );
}
