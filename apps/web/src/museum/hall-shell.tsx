import Link from 'next/link';
import type { ReactNode } from 'react';

type HallKey = 'cinema' | 'travel' | 'backup';

const NAV: readonly { key: HallKey | 'lobby'; href: string; label: string }[] = [
  { key: 'lobby', href: '/', label: '展馆' },
  { key: 'cinema', href: '/cinema', label: '影视' },
  { key: 'travel', href: '/travel', label: '旅游' },
  { key: 'backup', href: '/backup', label: '备份' },
];

export function HallShell({
  hall,
  index,
  title,
  lead,
  facts,
  children,
}: {
  hall: HallKey;
  index: string;
  title: string;
  lead?: string;
  facts?: readonly { label: string; value: string | number }[];
  children: ReactNode;
}) {
  return (
    <>
      <a className="hall-skip" href="#hall-main">跳到主要内容</a>
      <header className="hall-header">
        <Link href="/" className="hall-brand">
          <span className="hall-brand-mark" aria-hidden="true" />
          LifeMuseum
        </Link>
        <nav className="hall-nav" aria-label="主导航">
          {NAV.map((item) => (
            <Link key={item.key} href={item.href} aria-current={item.key === hall ? 'page' : undefined}>
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      <main id="hall-main" className="hall-main">
        <div className="hall-head">
          <span className="hall-index">{index}</span>
          <h1 className="hall-title">{title}</h1>
          {lead ? <p className="hall-lead">{lead}</p> : null}
          {facts && facts.length > 0 ? (
            <ul className="hall-facts">
              {facts.map((fact) => (
                <li key={fact.label}>
                  <strong>{fact.value}</strong>
                  {fact.label}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        {children}
      </main>
    </>
  );
}
