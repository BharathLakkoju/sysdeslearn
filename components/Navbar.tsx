'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import BrandMark from './BrandMark';
import ThemeToggle from './ThemeToggle';
import { MenuButton } from './ui/Controls';

type NavItem = { href: string; label: string };

const NAV_ITEMS: NavItem[] = [
  { href: '/problems/', label: 'Problems' },
  { href: '/mock/', label: 'Mock' },
  { href: '/incidents/', label: 'Incidents' },
  { href: '/drills/', label: 'Drills' },
  { href: '/plan/', label: 'Plans' },
  { href: '/ai/', label: 'AI Systems' },
  { href: '/concepts/', label: 'Concepts' },
  { href: '/learn/', label: 'Learn' },
  { href: '/tools/estimator/', label: 'Estimator' },
  { href: '/dashboard/', label: 'Dashboard' },
];

export default function Navbar() {
  const pathname = usePathname();
  const menuId = useId();
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
      <nav className="mx-auto flex max-w-6xl flex-nowrap items-center gap-3 px-4 py-3">
        <Link href="/" className="flex min-w-0 items-center gap-2 font-bold">
          <BrandMark size={22} />
          <span className="truncate">SysDesign Dojo</span>
        </Link>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <ThemeToggle />
          <div ref={root} className="relative">
            <MenuButton open={open} controlsId={menuId} onClick={() => setOpen(v => !v)} />
            {open && (
              <ul
                id={menuId}
                role="menu"
                aria-label="Site"
                className="absolute right-0 z-30 mt-1 max-h-[calc(100dvh-5rem)] w-48 overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900"
              >
                {NAV_ITEMS.map(item => (
                  <li key={item.href} role="presentation">
                    <Link
                      href={item.href}
                      role="menuitem"
                      className={
                        'flex min-h-11 w-full items-center px-3 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800 ' +
                        (pathname === item.href || pathname.startsWith(item.href) ? 'text-brand-600 dark:text-brand-400' : '')
                      }
                      onClick={() => setOpen(false)}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}
