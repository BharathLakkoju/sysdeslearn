'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { problems } from '@/lib/content';
import { COMPANIES, PHASES } from '@/content/mock';

export default function MockSetup() {
  const router = useRouter();
  const [track, setTrack] = useState('All'), [diff, setDiff] = useState('All'), [company, setCompany] = useState('Google-style'), [slug, setSlug] = useState('');
  const pool = problems.filter(p => (track === 'All' || p.track === track) && (diff === 'All' || p.difficulty === diff));
  const pick = slug && pool.some(p => p.slug === slug) ? slug : '';
  const random = () => pool[Math.floor(Math.random() * pool.length)]?.slug ?? '';
  const sel = 'w-full rounded-lg border border-slate-300 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900';
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <p className="text-slate-500">A 45-minute timed interview. Phases run on a clock, interviewer twists interrupt you, and the solution stays hidden until you finish.</p>
      <div className="card grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Interviewer style<select aria-label="Style" className={sel} value={company} onChange={e => setCompany(e.target.value)}>{Object.keys(COMPANIES).map(c => <option key={c}>{c}</option>)}</select></label>
        <label className="text-sm">Track<select aria-label="Track" className={sel} value={track} onChange={e => setTrack(e.target.value)}>{['All', 'HLD', 'LLD', 'RT'].map(c => <option key={c}>{c}</option>)}</select></label>
        <label className="text-sm">Difficulty<select aria-label="Difficulty" className={sel} value={diff} onChange={e => setDiff(e.target.value)}>{['All', 'Easy', 'Medium', 'Hard'].map(c => <option key={c}>{c}</option>)}</select></label>
        <label className="text-sm">Problem<select aria-label="Problem" className={sel} value={pick} onChange={e => setSlug(e.target.value)}><option value="">🎲 Random surprise</option>{pool.map(p => <option key={p.slug} value={p.slug}>{p.title}</option>)}</select></label>
        <p className="text-xs text-slate-500 sm:col-span-2">{COMPANIES[company]}</p>
      </div>
      <div className="card text-sm"><b>Schedule:</b> {PHASES.map(p => `${p.title} (${p.min}m)`).join(' → ')}</div>
      <button data-testid="start" disabled={!pool.length} className="btn btn-primary" onClick={() => router.push(`/mock/session/?slug=${pick || random()}&company=${encodeURIComponent(company)}`)}>Start interview</button>
    </div>
  );
}
