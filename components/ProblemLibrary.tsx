'use client';
import { useMemo, useState } from 'react';
import Fuse from 'fuse.js';
import type { Problem } from '@/lib/types';
import ProblemCard from './ProblemCard';
import { useProgress } from './ProgressProvider';
import { CheckField, FieldRow, SearchField, SelectField } from './ui/Controls';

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
  return (
    <div>
      <FieldRow>
        <SearchField label="Search" placeholder="Search problems, tags, companies…" value={q} onChange={setQ} />
        <SelectField label="Track" value={track} onChange={setTrack} options={['All', 'HLD', 'LLD', 'RT']} />
        <SelectField label="Category" value={cat} onChange={setCat} options={['All', ...cats]} className="max-w-[200px]" />
        <CheckField label="Has ladder/drills" checked={practice} onChange={setPractice} />
        <SelectField label="Difficulty" value={diff} onChange={setDiff} options={['All', 'Easy', 'Medium', 'Hard']} />
        <SelectField label="Company" value={company} onChange={setCompany} options={['All', ...companies]} />
        <SelectField label="Status" value={status} onChange={setStatus} options={['All', 'Todo', 'Done', 'Saved']} />
      </FieldRow>
      <p className="mb-3 text-sm text-slate-500" data-testid="count">{list.length} problems</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map(p => <ProblemCard key={p.slug} p={p} />)}</div>
      {!list.length && <p className="py-12 text-center text-slate-500">No problems match.</p>}
    </div>
  );
}
