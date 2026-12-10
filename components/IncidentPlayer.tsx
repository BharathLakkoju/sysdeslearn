'use client';
import { useEffect, useState } from 'react';
import type { Incident } from '@/lib/types';
import { useProgress } from './ProgressProvider';

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export default function IncidentPlayer({ inc }: { inc: Incident }) {
  const { incidentsDone, toggleIncident } = useProgress();
  const [sec, setSec] = useState(0);
  const [checked, setChecked] = useState<number[]>([]);
  const [hyp, setHyp] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [design, setDesign] = useState('');
  useEffect(() => { if (revealed) return; const id = setInterval(() => setSec(s => s + 1), 1000); return () => clearInterval(id); }, [revealed]);
  const wasted = checked.filter(i => !inc.triage[i].useful).length;
  const done = incidentsDone.includes(inc.slug);
  return (
    <div className="space-y-6">
      <div className="card border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950">
        <div className="flex items-center justify-between"><b className="text-red-700 dark:text-red-300">🚨 PAGE — you are on call</b><span data-testid="pager" className="font-mono">{fmt(sec)}</span></div>
        <ul className="prose-sd mt-2 text-sm">{inc.symptoms.map(s => <li key={s}>{s}</li>)}</ul>
      </div>
      <section>
        <h2 className="mb-2 text-lg font-semibold">1. Triage — what do you check? <span className="text-sm font-normal text-slate-500">(every check costs time)</span></h2>
        <div className="space-y-2">
          {inc.triage.map((t, i) => {
            const on = checked.includes(i);
            return (
              <div key={t.check} className="card py-3">
                <button className="text-left text-sm font-medium" disabled={revealed} onClick={() => { if (!on) { setChecked([...checked, i]); setSec(s => s + 90); } }}>{on ? '✔ ' : '▶ '}{t.check}</button>
                {on && <p className={'mt-1 text-sm ' + (t.useful ? 'text-green-700 dark:text-green-400' : 'text-slate-500')}>{t.finding}</p>}
              </div>);
          })}
        </div>
        {checked.length > 0 && <p className="mt-2 text-xs text-slate-500">{wasted} of {checked.length} checks were low-signal.</p>}
      </section>
      <section>
        <h2 className="mb-2 text-lg font-semibold">2. Commit to a hypothesis</h2>
        <textarea aria-label="Hypothesis" value={hyp} onChange={e => setHyp(e.target.value)} rows={4} disabled={revealed} placeholder="What do you think is happening, and what is your first mitigation (before a root-cause fix)?" className="w-full rounded-xl border border-slate-300 bg-transparent p-3 text-sm dark:border-slate-700" />
        {!revealed && <button className="btn btn-primary mt-2" disabled={hyp.trim().length < 5} onClick={() => setRevealed(true)}>Reveal what happened</button>}
      </section>
      {revealed && (
        <section className="space-y-4" data-testid="reveal">
          <div className="card"><h3 className="font-semibold">Root cause</h3><p className="prose-sd text-sm">{inc.rootCause}</p></div>
          <div className="card"><h3 className="font-semibold">Timeline</h3><ul className="prose-sd text-sm">{inc.timeline.map(t => <li key={t}>{t}</li>)}</ul></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="card"><h3 className="font-semibold">Blast radius</h3><p className="prose-sd text-sm">{inc.blastRadius}</p></div>
            <div className="card"><h3 className="font-semibold">Mitigation</h3><p className="prose-sd text-sm">{inc.mitigation}</p></div>
          </div>
          <div className="card"><h3 className="font-semibold">Longer-term fixes</h3><ul className="prose-sd text-sm">{inc.longTermFixes.map(t => <li key={t}>{t}</li>)}</ul></div>
          <div className="card"><h3 className="font-semibold">Design lessons</h3><ul className="prose-sd text-sm">{inc.designLessons.map(t => <li key={t}>{t}</li>)}</ul></div>
          <div className="card border-brand-500"><h3 className="font-semibold">Interview prompt</h3><p className="prose-sd text-sm">{inc.interviewPrompt}</p>
            <textarea aria-label="Design answer" value={design} onChange={e => setDesign(e.target.value)} rows={5} className="mt-2 w-full rounded-xl border border-slate-300 bg-transparent p-3 text-sm dark:border-slate-700" placeholder="Your answer…" /></div>
          <button className={'btn ' + (done ? 'btn-primary' : '')} onClick={() => toggleIncident(inc.slug)}>{done ? 'Completed ✓' : 'Mark incident complete'}</button>
        </section>)}
    </div>
  );
}
