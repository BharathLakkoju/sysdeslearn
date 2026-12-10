'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import Fuse from 'fuse.js';
import { CheckCircle2 } from 'lucide-react';
import { useProgress } from './ProgressProvider';
import { FieldRow, SearchField, SelectField } from './ui/Controls';

export interface AiItem { id: string; kind: string; group: string; title: string; summary: string; chars: number }
const KINDS: Record<string, string> = { All: 'All', question: 'Questions', scenario: 'Scenarios', exercise: 'Whiteboard', 'case-study': 'Case studies', guide: 'Guides' };

export default function AiLibrary({ items }: { items: AiItem[] }) {
  const [q, setQ] = useState(''), [kind, setKind] = useState('All'), [group, setGroup] = useState('All');
  const { done } = useProgress();
  const fuse = useMemo(() => new Fuse(items, { keys: ['title', 'group', 'summary'], threshold: 0.3 }), [items]);
  const groups = useMemo(() => ['All', ...Array.from(new Set(items.filter(i => kind === 'All' || i.kind === kind).map(i => i.group)))], [items, kind]);
  const list = (q.trim() ? fuse.search(q).map(r => r.item) : items).filter(i => (kind === 'All' || i.kind === kind) && (group === 'All' || i.group === group));
  return (
    <div>
      <FieldRow>
        <SearchField label="Search" placeholder="Search AI system design questions…" value={q} onChange={setQ} />
        <SelectField
          label="Kind"
          value={kind}
          onChange={v => { setKind(v); setGroup('All'); }}
          options={Object.entries(KINDS).map(([value, label]) => ({ value, label }))}
        />
        <SelectField label="Topic" value={group} onChange={setGroup} options={groups} className="max-w-[260px]" />
      </FieldRow>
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
