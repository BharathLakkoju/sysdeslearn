'use client';
import Link from 'next/link';
import { problems } from '@/lib/content';
import { useProgress } from '@/components/ProgressProvider';
import { RUBRIC } from '@/lib/types';
import ProblemCard from '@/components/ProblemCard';
export default function Dashboard() {
  const { done, saved, streak, mocks } = useProgress();
  const avgs = mocks.map(m => m.scores.reduce((a, b) => a + b, 0) / m.scores.length);
  const weak = RUBRIC.map((r, i) => [r, mocks.length ? mocks.reduce((a, m) => a + m.scores[i], 0) / mocks.length : 0] as const).filter(x => mocks.length).sort((a, b) => a[1] - b[1]).slice(0, 3);
  const pct = Math.round((done.length / problems.length) * 100);
  const by = (t: string) => { const all = problems.filter(p => p.track === t); return `${all.filter(p => done.includes(p.slug)).length}/${all.length}`; };
  const sv = problems.filter(p => saved.includes(p.slug));
  return (
    <div>
      <h1 className="mb-6 text-3xl font-bold">Dashboard</h1>
      <div className="grid gap-4 sm:grid-cols-5">
        {[['Completed', `${done.length}/${problems.length}`], ['HLD', by('HLD')], ['LLD', by('LLD')], ['RT', by('RT')], ['Day streak', String(streak)]].map(([k, v]) => <div key={k} className="card"><div className="text-sm text-slate-500">{k}</div><div className="text-2xl font-bold" data-testid={'stat-' + k}>{v}</div></div>)}
      </div>
      <div className="mt-4 h-2 rounded bg-slate-200 dark:bg-slate-800"><div className="h-2 rounded bg-brand-500" style={{ width: pct + '%' }} /></div>
      <h2 className="mt-8 mb-3 text-xl font-semibold">Mock interviews</h2>
      {mocks.length ? (
        <div className="card" data-testid="mocks">
          <svg viewBox="0 0 300 80" className="h-20 w-full"><polyline fill="none" stroke="#C56A3A" strokeWidth="2" points={avgs.map((a, i) => `${avgs.length > 1 ? (i / (avgs.length - 1)) * 290 + 5 : 150},${75 - ((a - 1) / 3) * 70}`).join(' ')} />{avgs.map((a, i) => <circle key={i} r="3" fill="#C56A3A" cx={avgs.length > 1 ? (i / (avgs.length - 1)) * 290 + 5 : 150} cy={75 - ((a - 1) / 3) * 70} />)}</svg>
          <p className="text-sm">{mocks.length} session(s). Weakest areas: {weak.map(([r, v]) => `${r} (${v.toFixed(1)})`).join(', ')}</p>
        </div>) : <p className="text-slate-500">No mock sessions yet. <Link className="text-brand-500" href="/mock/">Start one</Link>.</p>}
      <h2 className="mt-8 mb-3 text-xl font-semibold">Bookmarks</h2>
      {sv.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{sv.map(p => <ProblemCard key={p.slug} p={p} />)}</div> : <p className="text-slate-500">Nothing saved yet. <Link className="text-brand-500" href="/problems/">Browse problems</Link>.</p>}
    </div>
  );
}
