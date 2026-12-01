'use client';

import { useEffect, useState } from 'react';
import type { SpikeRecord, SpikeStore } from '../../src/storage/spike';

const dataDir = 'idb://lifemuseum-phase0-storage-spike';

export default function StorageSpikePage() {
  const [store, setStore] = useState<SpikeStore | null>(null);
  const [records, setRecords] = useState<SpikeRecord[]>([]);
  const [body, setBody] = useState('测试记录 🎞️');
  const [message, setMessage] = useState('正在打开 IndexedDB 测试库…');
  const [storage, setStorage] = useState('尚未读取');

  useEffect(() => {
    let active = true;
    let opened: SpikeStore | null = null;
    void import('../../src/storage/spike').then(async ({ openSpikeStore, readBrowserStorageStatus }) => {
      opened = await openSpikeStore(dataDir);
      if (!active) { await opened.close(); return; }
      setStore(opened);
      setRecords(await opened.list());
      const status = await readBrowserStorageStatus();
      setStorage(JSON.stringify(status));
      setMessage('测试库已打开；关闭浏览器后重新访问可检查持久化。');
    }).catch(() => { if (active) setMessage('打开失败：本浏览器未通过 IndexedDB 存储实验。'); });
    return () => { active = false; if (opened) void opened.close(); };
  }, []);

  async function add() {
    if (!store) return;
    try {
      await store.add(body);
      setRecords(await store.list());
      setMessage('写入完成；刷新页面应仍能看到这条记录。');
    } catch { setMessage('写入失败；未承诺数据已经保存。'); }
  }

  async function probeRollback() {
    if (!store) return;
    try { setMessage((await store.rollbackProbe()) ? '事务回滚通过。' : '事务回滚失败。'); }
    catch { setMessage('事务回滚实验发生错误。'); }
  }

  async function requestPersistence() {
    try {
      const granted = await navigator.storage?.persist?.();
      setMessage(granted ? '浏览器报告已授予持久存储。仍建议定期导出备份。' : '浏览器未授予持久存储，请勿将此处数据视为永久保存。');
    } catch { setMessage('浏览器无法申请持久存储。'); }
  }

  return <main className="museum-page cinema-bootstrap" data-testid="storage-spike">
    <p className="section-kicker">PHASE 0 · STORAGE SPIKE</p>
    <h1>本地存储实验</h1>
    <p>此页只写入独立的测试库，不保存正式人生记录。浏览器可能清理站点数据；实验通过前不承诺永久保存。</p>
    <p role="status">{message}</p>
    <p data-testid="storage-status">存储状态：{storage}</p>
    <label htmlFor="spike-body">测试记录</label>
    <input id="spike-body" value={body} onChange={(event) => setBody(event.target.value)} maxLength={500} />
    <div><button type="button" onClick={() => void add()} disabled={!store}>写入测试记录</button> <button type="button" onClick={() => void probeRollback()} disabled={!store}>测试事务回滚</button> <button type="button" onClick={() => void requestPersistence()}>申请持久存储</button></div>
    <h2>当前记录（{records.length}）</h2>
    <ol>{records.map((record) => <li key={record.id}>{record.body}</li>)}</ol>
  </main>;
}
