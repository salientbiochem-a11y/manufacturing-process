'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { logout } from '@/app/actions/auth';

export type SidebarProject = { id: string; product_name: string };

const live = [
  { href: '/', label: 'Dashboard' },
  { href: '/search/new', label: '+ New Search' },
  { href: '/account', label: 'Account' },
];

export default function Sidebar({ projects }: { projects: SidebarProject[] }) {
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
        <h4>Projects</h4>
        {projects.length === 0 ? <span className="disabled">No projects yet</span> : null}
        {projects.map((p) => (
          <Link key={p.id} href={`/project/${p.id}`} className={pathname === `/project/${p.id}` ? 'active' : ''}>
            {p.product_name}
          </Link>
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
