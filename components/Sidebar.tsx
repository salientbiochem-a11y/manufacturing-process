'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { logout } from '@/app/actions/auth';

const live = [
  { href: '/', label: 'Dashboard' },
  { href: '/search/new', label: 'New Search' },
  { href: '/account', label: 'Account' },
];

const planned = [
  'Competitor Intelligence',
  'Process Development',
  'Raw Material QC',
  'Finished Goods QC',
  'Process Safety & EHS',
  'Flowchart Library',
  'Reports',
  'RFT System',
];

export default function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="sidebar">
      <div className="brand">
        Manufacturing Intelligence
        <small>Research &amp; process development</small>
      </div>
      <nav className="nav">
        {live.map((item) => {
          const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href} className={active ? 'active' : ''}>
              {item.label}
            </Link>
          );
        })}
        <h4>Planned modules</h4>
        {planned.map((label) => (
          <span key={label} className="disabled" title="Not built yet">
            {label}
          </span>
        ))}
      </nav>
      <form action={logout}>
        <button type="submit" className="secondary">
          Sign out
        </button>
      </form>
    </aside>
  );
}
