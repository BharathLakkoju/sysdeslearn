'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import Fuse from 'fuse.js';
import { CheckCircle2 } from 'lucide-react';
import { useProgress } from './ProgressProvider';

export interface AiItem { id: string; kind: string; group: string; title: string; summary: string; chars: number }
const KINDS: Record<string, string> = { All: 'All', question: 'Questions', scenario: 'Scenarios', exercise: 'Whiteboard', 'case-study': 'Case studies', guide: 'Guides' };

export default function AiLibrary({ items }: { items: AiItem[] }) {
  const [q, setQ] = useState(''), [kind, setKind] = useState('All'), [group, setGroup] = useState('All');
  const { done } = useProgress();
  const fuse = useMemo(() => new Fuse(items, { keys: ['title', 'group', 'summary'], threshold: 0.3 }), [items]);
  const groups = useMemo(() => ['All', ...Array.from(new Set(items.filter(i => kind === 'All' || i.kind === kind).map(i => i.group)))], [items, kind]);
  const list = (q.trim() ? fuse.search(q).map(r => r.item) : items).filter(i => (kind === 'All' || i.kind === kind) && (group === 'All' || i.group === group));
  const sel = 'rounded-lg border border-slate-300 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900';
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <input aria-label="Search" placeholder="Search AI system design questions…" value={q} onChange={e => setQ(e.target.value)} className={sel + ' min-w-[220px] flex-1'} />
        <select aria-label="Kind" className={sel} value={kind} onChange={e => { setKind(e.target.value); setGroup('All'); }}>{Object.entries(KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <select aria-label="Topic" className={sel + ' max-w-[260px]'} value={group} onChange={e => setGroup(e.target.value)}>{groups.map(g => <option key={g}>{g}</option>)}</select>
      </div>
      <p className="mb-3 text-sm text-slate-500" data-testid="count">{list.length} items</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map(i => (
          <Link key={i.id} href={`/ai/${i.id}/`} className="card block hover:border-brand-500">
            <div className="mb-1 flex items-center justify-between text-xs text-slate-500"><span className="chip">{KINDS[i.kind] ?? i.kind}{i.kind === 'question' ? ' ' + i.id.toUpperCase() : ''}</span>{done.includes('ai-' + i.id) && <CheckCircle2 size={14} className="text-green-500" />}</div>
            <h3 className="text-sm font-semibold">{i.title}</h3><p className="mt-1 line-clamp-1 text-xs text-slate-500">{i.group}</p>
          </Link>))}
      </div>
    </div>
  );
}
