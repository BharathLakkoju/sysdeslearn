import Link from 'next/link';
import { Boxes } from 'lucide-react';
import ThemeToggle from './ThemeToggle';
const links = [['/problems/', 'Problems'], ['/mock/', 'Mock'], ['/incidents/', 'Incidents'], ['/drills/', 'Drills'], ['/plan/', 'Plans'], ['/ai/', 'AI Systems'], ['/concepts/', 'Concepts'], ['/tools/estimator/', 'Estimator'], ['/dashboard/', 'Dashboard']];
export default function Navbar() {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
      <nav className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-bold"><Boxes className="text-brand-500" /> SysDesign Dojo</Link>
        <div className="flex flex-1 gap-4 text-sm">{links.map(([h, l]) => <Link key={h} href={h} className="hover:text-brand-500">{l}</Link>)}</div>
        <ThemeToggle />
      </nav>
    </header>
  );
}
