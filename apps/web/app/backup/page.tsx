'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { BackupProgress, BackupSummary } from '@lifemuseum/application';
import { HallShell } from '../../src/museum/hall-shell';
import { useMuseum } from '../../src/museum/museum-provider';
import { openWebBackupService } from '../../src/museum/backup-ports';
import { getWebStore } from '../../src/museum/store-singleton';
import { triggerLightBurst } from '../../src/museum/light-burst';

const STAGE_LABELS: Record<BackupProgress['stage'], string> = {
  kdf: '正在准备备份',
  read: '读取记录',
  encrypt: '加密',
  decrypt: '解密',
  validate: '校验',
  write: '写入媒体',
  restore: '恢复数据',
};

interface LocalArchiveStats {
  readonly viewings: number;
  readonly novels: number;
  readonly music: number;
  readonly games: number;
  readonly foods: number;
  readonly objects: number;
  readonly work: number;
  readonly events: number;
  readonly pets: number;
  readonly social: number;
  readonly life: number;
  readonly experiences: number;
  readonly wishes: number;
  readonly trips: number;
  readonly activities: number;
  readonly studioWorks: number;
  readonly quickMemories: number;
  readonly media: number;
}

interface StorageStatus {
  readonly supported: boolean;
  readonly persisted: boolean | null;
  readonly usageBytes: number | null;
  readonly quotaBytes: number | null;
}

function safeFilename(name: string): string {
  const cleaned = name.replace(/[\\/:*?"<>|\r\n]/g, '-').trim().slice(0, 40) || 'museum';
  return `lifemuseum-${cleaned}-${new Date().toISOString().slice(0, 10)}.lifemuseum`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export default function BackupPage() {
  const { status: museumStatus, museum, refresh } = useMuseum();
  const fileRef = useRef<HTMLInputElement>(null);

  const [stats, setStats] = useState<LocalArchiveStats | null>(null);
  const [storage, setStorage] = useState<StorageStatus>({ supported: false, persisted: null, usageBytes: null, quotaBytes: null });
  const [exportPassphrase, setExportPassphrase] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [restorePassphrase, setRestorePassphrase] = useState('');
  const [showExportPass, setShowExportPass] = useState(false);
  const [showRestorePass, setShowRestorePass] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState<'export' | 'inspect' | 'restore' | null>(null);
  const [progress, setProgress] = useState<BackupProgress | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exported, setExported] = useState<BackupSummary | null>(null);
  const [pending, setPending] = useState<{ bytes: Uint8Array; fileName: string; summary: BackupSummary } | null>(null);
  const [restored, setRestored] = useState<BackupSummary | null>(null);

  const onProgress = useCallback((value: BackupProgress) => setProgress(value), []);

  const loadStorageStatus = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.storage) {
      setStorage({ supported: false, persisted: null, usageBytes: null, quotaBytes: null });
      return;
    }
    try {
      const [persisted, estimate] = await Promise.all([
        navigator.storage.persisted ? navigator.storage.persisted() : Promise.resolve(null),
        navigator.storage.estimate ? navigator.storage.estimate() : Promise.resolve({ usage: undefined, quota: undefined }),
      ]);
      setStorage({
        supported: Boolean(navigator.storage.persist),
        persisted,
        usageBytes: typeof estimate.usage === 'number' ? estimate.usage : null,
        quotaBytes: typeof estimate.quota === 'number' ? estimate.quota : null,
      });
    } catch {
      setStorage({ supported: false, persisted: null, usageBytes: null, quotaBytes: null });
    }
  }, []);

  const requestPersistence = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return;
    try {
      const granted = await navigator.storage.persist();
      await loadStorageStatus();
      setMessage(granted ? '浏览器已授予持久化存储。仍建议定期导出备份。' : '当前浏览器未授予持久化存储，请定期导出备份。');
    } catch {
      setError('无法请求持久化存储状态。');
    }
  }, [loadStorageStatus]);

  const loadStats = useCallback(async () => {
    if (!museum) return;
    const { store } = await getWebStore();
    const [
      viewings,
      novels,
      music,
      games,
      foods,
      objects,
      work,
      events,
      pets,
      social,
      life,
      experiences,
      wishes,
      trips,
      activities,
      studioWorks,
      quickMemories,
      media,
    ] = await Promise.all([
      store.first<{ c: number | string }>(
        'SELECT COUNT(*) AS c FROM viewing_event v JOIN user_work_relation r ON r.id = v.user_work_relation_id WHERE r.museum_id = ? AND v.deleted_at IS NULL',
        [museum.id],
      ),
      store.first<{ c: number | string }>(
        "SELECT COUNT(*) AS c FROM memory WHERE museum_id = ? AND hall_code = 'novel' AND deleted_at IS NULL",
        [museum.id],
      ),
      store.first<{ c: number | string }>(
        "SELECT COUNT(*) AS c FROM memory WHERE museum_id = ? AND hall_code = 'music' AND deleted_at IS NULL",
        [museum.id],
      ),
      store.first<{ c: number | string }>(
        "SELECT COUNT(*) AS c FROM memory WHERE museum_id = ? AND hall_code = 'gaming' AND deleted_at IS NULL",
        [museum.id],
      ),
      store.first<{ c: number | string }>(
        "SELECT COUNT(*) AS c FROM memory WHERE museum_id = ? AND hall_code = 'food' AND deleted_at IS NULL",
        [museum.id],
      ),
      store.first<{ c: number | string }>(
        "SELECT COUNT(*) AS c FROM memory WHERE museum_id = ? AND hall_code IN ('fashion', 'collection', 'technology') AND deleted_at IS NULL",
        [museum.id],
      ),
      store.first<{ c: number | string }>(
        "SELECT COUNT(*) AS c FROM memory WHERE museum_id = ? AND hall_code = 'work' AND deleted_at IS NULL",
        [museum.id],
      ),
      store.first<{ c: number | string }>(
        "SELECT COUNT(*) AS c FROM memory WHERE museum_id = ? AND hall_code = 'events' AND deleted_at IS NULL",
        [museum.id],
      ),
      store.first<{ c: number | string }>(
        "SELECT COUNT(*) AS c FROM memory WHERE museum_id = ? AND hall_code = 'pets' AND deleted_at IS NULL",
        [museum.id],
      ),
      store.first<{ c: number | string }>(
        "SELECT COUNT(*) AS c FROM memory WHERE museum_id = ? AND hall_code = 'social' AND deleted_at IS NULL",
        [museum.id],
      ),
      store.first<{ c: number | string }>(
        "SELECT COUNT(*) AS c FROM memory WHERE museum_id = ? AND hall_code = 'life' AND deleted_at IS NULL",
        [museum.id],
      ),
      store.first<{ c: number | string }>(
        "SELECT COUNT(*) AS c FROM memory WHERE museum_id = ? AND hall_code = 'experience' AND deleted_at IS NULL",
        [museum.id],
      ),
      store.first<{ c: number | string }>(
        "SELECT COUNT(*) AS c FROM memory WHERE museum_id = ? AND hall_code = 'wishes' AND deleted_at IS NULL",
        [museum.id],
      ),
      store.first<{ c: number | string }>(
        'SELECT COUNT(*) AS c FROM travel_event WHERE museum_id = ? AND deleted_at IS NULL',
        [museum.id],
      ),
      store.first<{ c: number | string }>(
        'SELECT COUNT(*) AS c FROM activity_record ar JOIN user_activity_relation uar ON uar.id = ar.user_activity_relation_id WHERE uar.museum_id = ? AND uar.deleted_at IS NULL AND ar.deleted_at IS NULL',
        [museum.id],
      ),
      store.first<{ c: number | string }>(
        "SELECT COUNT(*) AS c FROM memory WHERE museum_id = ? AND hall_code IN ('photography', 'art') AND deleted_at IS NULL",
        [museum.id],
      ),
      store.first<{ c: number | string }>(
        `SELECT COUNT(*) AS c FROM memory m
         WHERE m.museum_id = ? AND m.deleted_at IS NULL
           AND COALESCE(m.hall_code, '') NOT IN ('photography', 'art', 'novel', 'music', 'gaming', 'food', 'fashion', 'collection', 'technology', 'work', 'events', 'pets', 'social', 'life', 'experience', 'wishes', 'self')
           AND NOT EXISTS (SELECT 1 FROM viewing_event v WHERE v.memory_id = m.id)
           AND NOT EXISTS (SELECT 1 FROM travel_event t WHERE t.memory_id = m.id)
           AND NOT EXISTS (SELECT 1 FROM place_visit p WHERE p.memory_id = m.id)
           AND NOT EXISTS (SELECT 1 FROM activity_record a WHERE a.memory_id = m.id)`,
        [museum.id],
      ),
      store.first<{ c: number | string }>(
        "SELECT COUNT(*) AS c FROM media_asset WHERE museum_id = ? AND lifecycle_state = 'active' AND deleted_at IS NULL",
        [museum.id],
      ),
    ]);
    setStats({
      viewings: Number(viewings?.c ?? 0),
      novels: Number(novels?.c ?? 0),
      music: Number(music?.c ?? 0),
      games: Number(games?.c ?? 0),
      foods: Number(foods?.c ?? 0),
      objects: Number(objects?.c ?? 0),
      work: Number(work?.c ?? 0),
      events: Number(events?.c ?? 0),
      pets: Number(pets?.c ?? 0),
      social: Number(social?.c ?? 0),
      life: Number(life?.c ?? 0),
      experiences: Number(experiences?.c ?? 0),
      wishes: Number(wishes?.c ?? 0),
      trips: Number(trips?.c ?? 0),
      activities: Number(activities?.c ?? 0),
      studioWorks: Number(studioWorks?.c ?? 0),
      quickMemories: Number(quickMemories?.c ?? 0),
      media: Number(media?.c ?? 0),
    });
  }, [museum]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    void loadStats().catch(() => undefined);
    void loadStorageStatus();
  }, [museumStatus, museum, loadStats, loadStorageStatus]);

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
      setMessage('备份已封存并开始下载。');
      triggerLightBurst(window.innerWidth * 0.32, window.innerHeight * 0.45, ['#e8c37d', '#fff4d4', '#c99752']);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '备份生成失败');
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }, [museum, exportPassphrase, confirmation, onProgress]);

  const handleFileSelected = useCallback((file: File | undefined) => {
    setPending(null);
    setRestored(null);
    setMessage(null);
    setError(null);
    if (!file) return;
    setSelectedFile(file);
    setMessage(`已选文件「${file.name}」，请输入口令后点击检查备份。`);
  }, []);

  const handleInspect = useCallback(() => {
    setPending(null);
    setRestored(null);
    setMessage(null);
    setError(null);
    const target = selectedFile ?? fileRef.current?.files?.[0];
    if (!target) {
      setError('请先选择一个 .lifemuseum 备份文件。');
      return;
    }
    if (!restorePassphrase) {
      setError('请输入备份口令。');
      return;
    }
    void (async () => {
      setBusy('inspect');
      try {
        const bytes = new Uint8Array(await target.arrayBuffer());
        const service = await openWebBackupService(onProgress);
        const summary = await service.inspectBackup(bytes, restorePassphrase);
        setPending({ bytes, fileName: target.name, summary });
        setMessage('备份已通过校验。');
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : '备份无法解密或已损坏');
      } finally {
        setBusy(null);
        setProgress(null);
      }
    })();
  }, [restorePassphrase, selectedFile, onProgress]);

  const handleRestore = useCallback(async () => {
    if (!pending) return;
    setBusy('restore');
    setError(null);
    setMessage(null);
    try {
      const service = await openWebBackupService(onProgress);
      const summary = await service.restoreBackup(pending.bytes, restorePassphrase);
      await refresh();
      await loadStats();
      setRestored(summary);
      setPending(null);
      setSelectedFile(null);
      setMessage('恢复完成');
      if (fileRef.current) fileRef.current.value = '';
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '恢复失败');
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }, [pending, restorePassphrase, onProgress, refresh, loadStats]);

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

  const passValid = exportPassphrase.length >= 8;
  const passMatched = confirmation.length > 0 && exportPassphrase === confirmation;
  const pct = progress ? Math.round(progress.ratio * 100) : 0;

  return (
    <HallShell
      hall="backup"
      index="档案"
      title="档案金库 · 备份"
      lead="备份文件用你的口令加密。口令不保存，也无法找回。"
      wide
      compactHead
    >
      {/* Subterranean Archive Vault Hero */}
      <section className="bk-vault-hero" aria-label="档案金库状态">
        <div className="bk-vault-emblem" data-spinning={busy !== null ? 'true' : undefined} aria-hidden="true">
          <svg viewBox="0 0 120 120" width="96" height="96">
            <circle cx="60" cy="60" r="54" fill="none" stroke="rgba(232,195,125,0.3)" strokeWidth="1.5" />
            <circle cx="60" cy="60" r="44" fill="none" stroke="rgba(232,195,125,0.72)" strokeWidth="2" strokeDasharray="6 6" className="bk-dial-ring" />
            <circle cx="60" cy="60" r="28" fill="rgba(232,195,125,0.08)" stroke="rgba(255,236,192,0.55)" strokeWidth="1.4" />
            <path d="M60 32v14M60 74v14M32 60h14M74 60h14" stroke="#f2dcb6" strokeWidth="2" strokeLinecap="round" />
            <circle cx="60" cy="60" r="7" fill="#f2dcb6" />
          </svg>
        </div>
        <div className="bk-vault-copy">
          <span className="bk-vault-kicker">ARCHIVE VAULT · 私人博物馆地下档案馆</span>
          <h2 className="bk-vault-title">档案金库与加密备份</h2>
          <p className="bk-vault-lead">
            馆名「{museum.name}」· 备份文件用你的口令在本地加密封存，不经由任何服务器。口令不保存，也无法找回。
          </p>
        </div>
        {exported ? (
          <div className="bk-wax-seal" role="status">
            <span>已封存</span>
            <small>{exported.records} 条档案</small>
          </div>
        ) : null}
      </section>

      {stats ? (
        <section className="bk-drawer-section" aria-label="本地档案概览">
          <div className="bk-drawer-grid">
            <div className="bk-drawer">
              <span className="bk-drawer-label">02 · 影视观看</span>
              <strong className="bk-drawer-count">{stats.viewings}</strong>
              <span className="bk-drawer-handle" aria-hidden="true" />
            </div>
            <div className="bk-drawer">
              <span className="bk-drawer-label">03·04 · 书房与黑胶</span>
              <strong className="bk-drawer-count">{stats.novels + stats.music}</strong>
              <span className="bk-drawer-handle" aria-hidden="true" />
            </div>
            <div className="bk-drawer">
              <span className="bk-drawer-label">05 · 游戏卡带</span>
              <strong className="bk-drawer-count">{stats.games}</strong>
              <span className="bk-drawer-handle" aria-hidden="true" />
            </div>
            <div className="bk-drawer">
              <span className="bk-drawer-label">06 · 旅行记录</span>
              <strong className="bk-drawer-count">{stats.trips}</strong>
              <span className="bk-drawer-handle" aria-hidden="true" />
            </div>
            <div className="bk-drawer">
              <span className="bk-drawer-label">07 · 生命之光</span>
              <strong className="bk-drawer-count">{stats.activities}</strong>
              <span className="bk-drawer-handle" aria-hidden="true" />
            </div>
            <div className="bk-drawer">
              <span className="bk-drawer-label">09·10 · 光影画廊</span>
              <strong className="bk-drawer-count">{stats.studioWorks}</strong>
              <span className="bk-drawer-handle" aria-hidden="true" />
            </div>
            <div className="bk-drawer">
              <span className="bk-drawer-label">11–14 · 风味与器物</span>
              <strong className="bk-drawer-count">{stats.foods + stats.objects}</strong>
              <span className="bk-drawer-handle" aria-hidden="true" />
            </div>
            <div className="bk-drawer">
              <span className="bk-drawer-label">16·18·19 · 工作宠物人物</span>
              <strong className="bk-drawer-count">{stats.work + stats.pets + stats.social}</strong>
              <span className="bk-drawer-handle" aria-hidden="true" />
            </div>
            <div className="bk-drawer">
              <span className="bk-drawer-label">17·20–22 · 现场日常星愿</span>
              <strong className="bk-drawer-count">{stats.events + stats.life + stats.experiences + stats.wishes + stats.quickMemories}</strong>
              <span className="bk-drawer-handle" aria-hidden="true" />
            </div>
            <div className="bk-drawer">
              <span className="bk-drawer-label">馆藏媒体文件</span>
              <strong className="bk-drawer-count">{stats.media}</strong>
              <span className="bk-drawer-handle" aria-hidden="true" />
            </div>
          </div>
        </section>
      ) : null}

      {busy && progress ? (
        <div className="progress-box bk-progress" role="status">
          <div className="progress-label">
            <span>金库锁芯运转中 · {STAGE_LABELS[progress.stage]}…</span>
            <span>{pct}%</span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>
      ) : null}
      {message ? <p className="notice notice--ok" role="status">{message}</p> : null}
      {error ? <p className="notice notice--error" role="alert">{error}</p> : null}

      <section className="hall-section">
        <div className="backup-grid bk-chambers">
          <div className="backup-block bk-chamber">
            <span className="bk-chamber-kicker">SEAL ARCHIVE</span>
            <h2>导出备份</h2>
            <p>生成一个 .lifemuseum 加密封存文件，包含当前全部记录、海报与照片媒体。</p>
            <div className="field">
              <label htmlFor="backup-passphrase">口令</label>
              <div className="pass-wrap">
                <input
                  id="backup-passphrase"
                  type={showExportPass ? 'text' : 'password'}
                  value={exportPassphrase}
                  onChange={(event) => setExportPassphrase(event.target.value)}
                  minLength={8}
                  maxLength={1024}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="pass-toggle"
                  onClick={() => setShowExportPass((prev) => !prev)}
                >
                  {showExportPass ? '隐藏' : '显示'}
                </button>
              </div>
              <p className={passValid ? 'field-hint field-hint--ok' : 'field-hint'}>
                {passValid ? `已输入 ${exportPassphrase.length} 个字符。忘记口令将无法恢复备份。` : '至少 8 个字符。忘记口令将无法恢复备份。'}
              </p>
            </div>
            <div className="field">
              <label htmlFor="backup-confirm">再输入一次</label>
              <input
                id="backup-confirm"
                type={showExportPass ? 'text' : 'password'}
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                minLength={8}
                maxLength={1024}
                autoComplete="new-password"
              />
              {confirmation ? (
                <p className={passMatched ? 'field-hint field-hint--ok' : 'field-hint field-hint--warn'}>
                  {passMatched ? '两次输入一致。' : '两次输入的口令不一致。'}
                </p>
              ) : null}
            </div>
            <button type="button" className="btn btn--primary" disabled={busy !== null} onClick={() => void handleExport()}>
              {busy === 'export' ? '正在准备备份…' : '导出备份'}
            </button>

            {exported ? (
              <div className="summary" role="status">
                <strong>{exported.museumName}</strong>
                <span>{exported.records} 条数据行 · {exported.media} 个媒体 · {formatBytes(exported.mediaBytes)}</span>
              </div>
            ) : null}
          </div>

          <div className="backup-block bk-chamber bk-chamber--restore">
            <span className="bk-chamber-kicker">UNSEAL ARCHIVE</span>
            <h2>恢复备份</h2>
            <p className="backup-warning">恢复将替换当前浏览器中的全部博物馆数据。建议先导出当前备份。</p>
            <div className="field">
              <label htmlFor="backup-file">备份文件</label>
              <div
                className="dropzone"
                data-drag={dragging ? 'true' : undefined}
                onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  handleFileSelected(event.dataTransfer.files?.[0]);
                }}
                onClick={() => fileRef.current?.click()}
              >
                <strong>{selectedFile ? selectedFile.name : '点击选择或拖入 .lifemuseum 文件'}</strong>
                <span>{selectedFile ? formatBytes(selectedFile.size) : '仅在本地校验与解密，不上传网络'}</span>
              </div>
              <input
                id="backup-file"
                ref={fileRef}
                className="sr-only"
                type="file"
                accept=".lifemuseum,application/octet-stream"
                onChange={(event) => handleFileSelected(event.target.files?.[0])}
              />
            </div>
            <div className="field">
              <label htmlFor="restore-passphrase">口令</label>
              <div className="pass-wrap">
                <input
                  id="restore-passphrase"
                  type={showRestorePass ? 'text' : 'password'}
                  value={restorePassphrase}
                  onChange={(event) => setRestorePassphrase(event.target.value)}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="pass-toggle"
                  onClick={() => setShowRestorePass((prev) => !prev)}
                >
                  {showRestorePass ? '隐藏' : '显示'}
                </button>
              </div>
            </div>
            <button type="button" className="btn" disabled={busy !== null} onClick={handleInspect}>
              {busy === 'inspect' ? '校验中…' : '检查备份'}
            </button>

            {pending ? (
              <div className="summary" role="status">
                <strong>{pending.summary.museumName}</strong>
                <span>{pending.fileName}</span>
                <span>{pending.summary.records} 条数据行 · {pending.summary.media} 个媒体 · {formatBytes(pending.summary.mediaBytes)}</span>
                <p className="field-hint field-hint--warn">恢复将替换当前浏览器中的全部博物馆数据。建议先导出当前备份。</p>
                <button type="button" className="btn btn--danger-solid" disabled={busy !== null} onClick={() => void handleRestore()}>
                  {busy === 'restore' ? '正在恢复…' : '恢复并替换'}
                </button>
              </div>
            ) : null}

            {restored ? (
              <div className="summary" role="status">
                <strong>{restored.museumName}</strong>
                <span>{restored.records} 条数据行 · {restored.media} 个媒体 · {formatBytes(restored.mediaBytes)}</span>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <aside className="footnote storage-status">
        <div>
          <p>记录保存在当前浏览器。清除站点数据会删除记录，请先导出备份。记录不会自动出现在其他设备。</p>
          <p className="field-hint">
            持久化存储状态：{storage.persisted === true ? '已启用' : storage.persisted === false ? '未启用（浏览器空间不足时可能清理）' : '浏览器未报告'}
            {storage.usageBytes !== null && storage.quotaBytes !== null
              ? ` · 已用 ${formatBytes(storage.usageBytes)} / 配额 ${formatBytes(storage.quotaBytes)}`
              : ''}
          </p>
        </div>
        {storage.supported && storage.persisted !== true ? (
          <button type="button" className="btn btn--sm" onClick={() => void requestPersistence()}>
            请求持久化存储
          </button>
        ) : null}
      </aside>
    </HallShell>
  );
}
