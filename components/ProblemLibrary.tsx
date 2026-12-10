'use client';
import { useMemo, useState } from 'react';
import Fuse from 'fuse.js';
import type { Problem } from '@/lib/types';
import ProblemCard from './ProblemCard';
import { useProgress } from './ProgressProvider';

export default function ProblemLibrary({ problems, companies }: { problems: Problem[]; companies: string[] }) {
  const [q, setQ] = useState(''), [track, setTrack] = useState('All'), [diff, setDiff] = useState('All'), [company, setCompany] = useState('All'), [status, setStatus] = useState('All'), [cat, setCat] = useState('All'), [practice, setPractice] = useState(false);
  const { done, saved } = useProgress();
  const cats = useMemo(() => Array.from(new Set(problems.map(p => p.category).filter(Boolean) as string[])).sort(), [problems]);
  const fuse = useMemo(() => new Fuse(problems, { keys: ['title', 'summary', 'tags', 'companies'], threshold: 0.3 }), [problems]);
  const list = useMemo(() => {
    let r = q.trim() ? fuse.search(q).map(x => x.item) : problems;
    return r.filter(p => (track === 'All' || p.track === track) && (cat === 'All' || p.category === cat) && (!practice || !!(p.scaleLadder || p.failureModes)) && (diff === 'All' || p.difficulty === diff) && (company === 'All' || p.companies.includes(company)) &&
      (status === 'All' || (status === 'Done' ? done.includes(p.slug) : status === 'Todo' ? !done.includes(p.slug) : saved.includes(p.slug))));
  }, [q, track, cat, practice, diff, company, status, fuse, problems, done, saved]);
  const sel = 'rounded-lg border border-slate-300 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900';
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <input aria-label="Search" placeholder="Search problems, tags, companies…" value={q} onChange={e => setQ(e.target.value)} className={sel + ' min-w-[220px] flex-1'} />
        <select aria-label="Track" className={sel} value={track} onChange={e => setTrack(e.target.value)}>{['All', 'HLD', 'LLD', 'RT'].map(o => <option key={o}>{o}</option>)}</select>
        <select aria-label="Category" className={sel + ' max-w-[200px]'} value={cat} onChange={e => setCat(e.target.value)}>{['All', ...cats].map(o => <option key={o}>{o}</option>)}</select>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" aria-label="Has drills" checked={practice} onChange={e => setPractice(e.target.checked)} /> Has ladder/drills</label>
        <select aria-label="Difficulty" className={sel} value={diff} onChange={e => setDiff(e.target.value)}>{['All', 'Easy', 'Medium', 'Hard'].map(o => <option key={o}>{o}</option>)}</select>
        <select aria-label="Company" className={sel} value={company} onChange={e => setCompany(e.target.value)}>{['All', ...companies].map(o => <option key={o}>{o}</option>)}</select>
        <select aria-label="Status" className={sel} value={status} onChange={e => setStatus(e.target.value)}>{['All', 'Todo', 'Done', 'Saved'].map(o => <option key={o}>{o}</option>)}</select>
      </div>
      <p className="mb-3 text-sm text-slate-500" data-testid="count">{list.length} problems</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map(p => <ProblemCard key={p.slug} p={p} />)}</div>
      {!list.length && <p className="py-12 text-center text-slate-500">No problems match.</p>}
    </div>
  );
}
