'use client';

import Link from 'next/link';
import { useState } from 'react';
import { getHall, HALL_REGISTRY } from '@lifemuseum/hall-registry';
import { useMuseum } from '../src/museum/museum-provider';

const PREVIEW_COUNT = 2;
const HALL_ROUTES: Record<string, string> = {
  cinema: '/cinema',
  travel: '/travel',
};

export default function Page() {
  const { status, error, museum, entrances, saving, createMuseum } = useMuseum();
  const [name, setName] = useState('');

  const entranceCards = entrances
    .map((entrance) => ({ entrance, hall: getHall(entrance.hallCode) }))
    .filter((item) => item.hall !== undefined);

  const previewCards = HALL_REGISTRY.filter(
    (hall) => hall.availability === 'planned' && !entrances.some((entrance) => entrance.hallCode === hall.code),
  ).slice(0, PREVIEW_COUNT);

  return (
    <>
      <a className="skip" href="#main">跳转到主要内容</a>
      <header className="site-header">
        <span className="wordmark">LifeMuseum <span aria-hidden="true">/</span> 人生博物馆</span>
        <nav className="site-navigation" aria-label="主导航">
          <Link href="/" aria-current="page">博物馆</Link>
          <Link href="/cinema">影视馆</Link>
          <Link href="/travel">旅游馆</Link>
          <Link href="/backup">备份与恢复</Link>
        </nav>
        <span className="build-note">{status === 'ready' ? '本地建馆中' : 'PHASE 00 · 建馆进行中'}</span>
      </header>

      <main id="main" className="museum-page">
        {status === 'loading' && (
          <section className="state-panel" aria-live="polite">
            <span className="section-kicker">OPENING</span>
            <h1>正在打开你的博物馆</h1>
            <p>第一次打开需要初始化本地数据库，通常只需要几秒。</p>
            <div className="skeleton" aria-hidden="true" />
          </section>
        )}

        {status === 'error' && (
          <section className="state-panel" role="alert">
            <span className="section-kicker">LOCAL DATABASE</span>
            <h1>本地数据库没能打开</h1>
            <p>{error}</p>
            <p className="state-hint">你的记录没有被修改。刷新页面可以再试一次。</p>
            <button type="button" className="primary-action" onClick={() => window.location.reload()}>
              重新打开
            </button>
          </section>
        )}

        {status === 'onboarding' && (
          <section className="onboarding" aria-labelledby="onboarding-title">
            <span className="section-kicker">第一间展厅</span>
            <h1 id="onboarding-title">给这座博物馆<br /><em>起一个名字。</em></h1>
            <p className="onboarding-copy">
              不需要账号，不需要手机号，也不会联网。名字只保存在这台设备上，以后随时可以改。
            </p>
            <form
              className="onboarding-form"
              onSubmit={(event) => {
                event.preventDefault();
                void createMuseum(name.trim() || '我的人生博物馆');
              }}
            >
              <label htmlFor="museum-name">博物馆名字</label>
              <input
                id="museum-name"
                name="museum-name"
                value={name}
                maxLength={100}
                placeholder="我的人生博物馆"
                autoComplete="off"
                onChange={(event) => setName(event.target.value)}
              />
              <button type="submit" className="primary-action" disabled={saving}>
                {saving ? '正在建馆…' : '开始建馆'}
              </button>
            </form>
            {error && <p className="state-hint" role="alert">{error}</p>}
            <p className="onboarding-note">现在只会创建一间空博物馆。影视馆和旅游馆已经可以记录内容。</p>
          </section>
        )}

        {status === 'ready' && museum && (
          <>
            <section className="hero" aria-labelledby="hero-title">
              <div className="eyebrow"><span aria-hidden="true" className="eyebrow-line" /> 一座属于你的人生博物馆</div>
              <h1 id="hero-title">{museum.name}</h1>
              <p className="hero-copy">
                不是为了完成打卡，也不是为了证明生活足够精彩。只是把喜欢的作品、去过的地方和想留下的瞬间，安静地放在这里。
              </p>
              <div className="hero-meta"><span>本地优先</span><span aria-hidden="true">·</span><span>无账号也能开始</span><span aria-hidden="true">·</span><span>由你决定如何展示</span></div>
              <div className="hero-sigil" aria-hidden="true"><span>人生<br />博物馆</span></div>
            </section>

            <section className="halls" aria-labelledby="halls-title">
              <div className="section-heading">
                <div><span className="section-kicker">A COLLECTION IN PROGRESS</span><h2 id="halls-title">从第一间展厅开始</h2></div>
                <span className="section-count">{String(entrances.length).padStart(2, '0')} / 22</span>
              </div>
              <div className="hall-grid">
                {entranceCards.map(({ entrance, hall }) => hall && (
                  <article className="hall-card" key={entrance.hallCode}>
                    <span className="hall-index">{String(hall.sortOrder).padStart(2, '0')}</span>
                    <div className="hall-content">
                      <h3>{hall.title}</h3>
                      <p>{hall.summary}</p>
                      <span className="hall-status">已开放</span>
                    </div>
                    <Link className="hall-link" href={HALL_ROUTES[hall.code] ?? '/'} aria-label={`进入${hall.title}馆`}>
                      进入展厅 <span aria-hidden="true">↗</span>
                    </Link>
                  </article>
                ))}
                {previewCards.map((hall) => (
                  <article className="hall-card hall-card--planned" key={hall.code}>
                    <span className="hall-index">{String(hall.sortOrder).padStart(2, '0')}</span>
                    <div className="hall-content">
                      <h3>{hall.title}</h3>
                      <p>{hall.summary}</p>
                      <span className="hall-status hall-status--muted">筹备中</span>
                    </div>
                    <span className="hall-unavailable" aria-label={`${hall.title}尚未开放`}>尚未开放</span>
                  </article>
                ))}
              </div>
            </section>

            <aside className="local-note">
              <span className="note-icon" aria-hidden="true">✳</span>
              <p>
                这些记录只保存在当前浏览器里。清理站点数据、使用无痕窗口或更换设备都会让它们消失。
                请定期导出加密备份，并把它保存在不依赖当前浏览器的地方。
              </p>
            </aside>

            <Link className="fab" href="/cinema" aria-label="新增一条记录">
              <span aria-hidden="true">＋</span> 记录
            </Link>
          </>
        )}
      </main>

      <footer className="site-footer"><span>LifeMuseum · 留给自己的生命档案</span><span>LOCAL FIRST, ALWAYS</span></footer>
    </>
  );
}
