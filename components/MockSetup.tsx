'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { problems } from '@/lib/content';
import { COMPANIES, PHASES } from '@/content/mock';
import { AppButton, SelectField } from './ui/Controls';

export default function MockSetup() {
  const router = useRouter();
  const [track, setTrack] = useState('All'), [diff, setDiff] = useState('All'), [company, setCompany] = useState('Google-style'), [slug, setSlug] = useState('');
  const pool = problems.filter(p => (track === 'All' || p.track === track) && (diff === 'All' || p.difficulty === diff));
  const pick = slug && pool.some(p => p.slug === slug) ? slug : '';
  const random = () => pool[Math.floor(Math.random() * pool.length)]?.slug ?? '';
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <p className="text-slate-500">A 45-minute timed interview. Phases run on a clock, interviewer twists interrupt you, and the solution stays hidden until you finish.</p>
      <div className="card grid gap-3 sm:grid-cols-2">
        <div className="space-y-1 text-sm">
          <span className="text-slate-500">Interviewer style</span>
          <SelectField label="Style" value={company} onChange={setCompany} options={Object.keys(COMPANIES)} className="w-full [&>button]:max-w-none [&>button]:w-full" />
        </div>
        <div className="space-y-1 text-sm">
          <span className="text-slate-500">Track</span>
          <SelectField label="Track" value={track} onChange={setTrack} options={['All', 'HLD', 'LLD', 'RT']} className="w-full [&>button]:max-w-none [&>button]:w-full" />
        </div>
        <div className="space-y-1 text-sm">
          <span className="text-slate-500">Difficulty</span>
          <SelectField label="Difficulty" value={diff} onChange={setDiff} options={['All', 'Easy', 'Medium', 'Hard']} className="w-full [&>button]:max-w-none [&>button]:w-full" />
        </div>
        <div className="space-y-1 text-sm">
          <span className="text-slate-500">Problem</span>
          <SelectField
            label="Problem"
            value={pick}
            onChange={setSlug}
            options={[{ value: '', label: 'Random surprise' }, ...pool.map(p => ({ value: p.slug, label: p.title }))]}
            className="w-full [&>button]:max-w-none [&>button]:w-full"
          />
        </div>
        <p className="text-xs text-slate-500 sm:col-span-2">{COMPANIES[company]}</p>
      </div>
      <div className="card text-sm"><b>Schedule:</b> {PHASES.map(p => `${p.title} (${p.min}m)`).join(' → ')}</div>
      <AppButton data-testid="start" variant="primary" disabled={!pool.length} onClick={() => router.push(`/mock/session/?slug=${pick || random()}&company=${encodeURIComponent(company)}`)}>Start interview</AppButton>
    </div>
  );
}
