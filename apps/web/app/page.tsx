import Link from 'next/link';
import React from 'react';

const previewHalls = [
  { number: '01', name: '影视馆', detail: '让每一部作品，留下属于你的观看时刻。', label: '首个开放切片', href: '/cinema' },
  { number: '02', name: '旅游馆', detail: '把去过的地方与当时的自己，放在同一张地图上。', label: '地图技术验证中', href: null },
  { number: '03', name: '更多展厅', detail: '22 个展厅将随着真实记录，慢慢拥有自己的光。', label: '逐步建馆', href: null },
];

export default function Page() {
  return (
    <>
      <a className="skip" href="#main">跳转到主要内容</a>
      <header className="site-header">
        <span className="wordmark">LifeMuseum <span aria-hidden="true">/</span> 人生博物馆</span>
        <nav className="site-navigation" aria-label="主导航"><Link href="/" aria-current="page">博物馆</Link><Link href="/cinema">影视馆</Link></nav>
        <span className="build-note">PHASE 00 · 建馆进行中</span>
      </header>
      <main id="main" className="museum-page">
        <section className="hero" aria-labelledby="hero-title">
          <div className="eyebrow"><span aria-hidden="true" className="eyebrow-line" /> 一座属于你的人生博物馆</div>
          <h1 id="hero-title">把日子，<br /><em>认真收藏起来。</em></h1>
          <p className="hero-copy">不是为了完成打卡，也不是为了证明生活足够精彩。只是把喜欢的作品、去过的地方和想留下的瞬间，安静地放在这里。</p>
          <div className="hero-meta"><span>本地优先</span><span aria-hidden="true">·</span><span>无账号也能开始</span><span aria-hidden="true">·</span><span>由你决定如何展示</span></div>
          <div className="hero-sigil" aria-hidden="true"><span>人生<br />博物馆</span></div>
        </section>

        <section className="halls" aria-labelledby="halls-title">
          <div className="section-heading"><div><span className="section-kicker">A COLLECTION IN PROGRESS</span><h2 id="halls-title">从第一间展厅开始</h2></div><span className="section-count">01 / 22</span></div>
          <div className="hall-grid">
            {previewHalls.map((hall) => <article className="hall-card" key={hall.number}>
              <span className="hall-index">{hall.number}</span>
              <div className="hall-content"><h3>{hall.name}</h3><p>{hall.detail}</p><span className="hall-status">{hall.label}</span></div>
              {hall.href ? <Link className="hall-link" href={hall.href} aria-label="进入影视馆">进入展厅 <span aria-hidden="true">↗</span></Link> : <span className="hall-unavailable" aria-label={`${hall.name}尚未开放`}>尚未开放</span>}
            </article>)}
          </div>
        </section>
        <aside className="local-note"><span className="note-icon" aria-hidden="true">✳</span><p>这仍是一座正在建造的博物馆。Sprint 00 先验证工程、设备数据库和备份可靠性；完整记录体验会在第一条影视馆切片中开放。</p></aside>
      </main>
      <footer className="site-footer"><span>LifeMuseum · 留给自己的生命档案</span><span>LOCAL FIRST, ALWAYS</span></footer>
    </>
  );
}
