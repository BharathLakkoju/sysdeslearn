'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { problems } from '@/lib/content';
import { PHASES, GENERIC_TWISTS } from '@/content/mock';
import { RUBRIC } from '@/lib/types';
import MermaidDiagram from './MermaidDiagram';
import { useProgress } from './ProgressProvider';

const fmt = (s: number) => `${Math.floor(Math.abs(s) / 60)}:${String(Math.abs(s) % 60).padStart(2, '0')}`;
const speed = () => (typeof window !== 'undefined' && new URLSearchParams(location.search).get('speed')) || '1';

export default function MockSession() {
  const sp = useSearchParams();
  const slug = sp.get('slug') || '', company = sp.get('company') || 'Google-style';
  const p = problems.find(x => x.slug === slug);
  const { addMock } = useProgress();
  const key = `sdd-mock-${slug}`;
  const [phase, setPhase] = useState(0);
  const [elapsed, setElapsed] = useState(0); // seconds in current phase
  const [totalSec, setTotalSec] = useState(0);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [diagram, setDiagram] = useState('flowchart LR\n  A[Client] --> B[Service]');
  const [twists, setTwists] = useState<{ text: string; hint: string; at: number }[]>([]);
  const [finished, setFinished] = useState(false);
  const [scores, setScores] = useState<number[]>(RUBRIC.map(() => 2));
  const [saved, setSaved] = useState(false);
  const fired = useRef<Set<number>>(new Set());

  // restore
  useEffect(() => {
    try { const r = JSON.parse(localStorage.getItem(key) || 'null'); if (r) { setNotes(r.notes || {}); setDiagram(r.diagram || diagram); setPhase(r.phase || 0); setTotalSec(r.totalSec || 0); setElapsed(r.elapsed || 0); setTwists(r.twists || []); r.twists?.forEach((t: any) => fired.current.add(t.at)); } } catch {}
    // eslint-disable-next-line
  }, [key]);
  useEffect(() => { if (!finished) localStorage.setItem(key, JSON.stringify({ notes, diagram, phase, totalSec, elapsed, twists })); }, [notes, diagram, phase, totalSec, elapsed, twists, finished, key]);

  // tick
  useEffect(() => {
    if (finished) return;
    const id = setInterval(() => { setElapsed(e => e + 1); setTotalSec(t => t + 1); }, 1000 / Number(speed()));
    return () => clearInterval(id);
  }, [finished]);

  const pool = useMemo(() => [...(p?.twists ?? []).map(t => ({ text: t.text, hint: t.hint })), ...GENERIC_TWISTS], [p]);
  // twist schedule: once at 40% and 75% of the interview, deterministic per slug
  const total = PHASES.reduce((a, b) => a + b.min, 0) * 60;
  useEffect(() => {
    [0.4, 0.75].forEach((f, i) => {
      const at = Math.floor(total * f);
      if (totalSec >= at && !fired.current.has(at)) {
        fired.current.add(at);
        const seed = [...slug].reduce((a, c) => a + c.charCodeAt(0), 0) + i * 7;
        setTwists(t => [...t, { ...pool[seed % pool.length], at }]);
      }
    });
  }, [totalSec, total, pool, slug]);

  useEffect(() => { if (!finished && elapsed >= PHASES[phase].min * 60 && phase === PHASES.length - 1) setFinished(true); }, [elapsed, phase, finished]);

  if (!p) return <p>Unknown problem. <Link className="text-brand-500" href="/mock/">Pick one</Link>.</p>;
  const ph = PHASES[phase], left = ph.min * 60 - elapsed;
  const next = () => { if (phase === PHASES.length - 1) setFinished(true); else { setPhase(phase + 1); setElapsed(0); } };

  if (finished) {
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <h1 className="text-3xl font-bold">Session complete — {p.title}</h1>
        <p className="text-slate-500">Time used: {fmt(totalSec)}. Now compare with the reference solution and grade yourself honestly.</p>
        <div className="card space-y-3">
          <h2 className="font-semibold">Self-grade (1 = missed, 4 = excellent)</h2>
          {RUBRIC.map((r, i) => (
            <label key={r} className="flex items-center justify-between gap-4 text-sm">{r}
              <input type="range" min={1} max={4} value={scores[i]} aria-label={r} onChange={e => setScores(s => s.map((v, j) => (j === i ? +e.target.value : v)))} />
              <span className="w-4 font-mono">{scores[i]}</span></label>))}
          <p className="text-sm">Average: <b data-testid="avg">{avg.toFixed(2)}</b> / 4</p>
          <button className="btn btn-primary" disabled={saved} onClick={() => { addMock({ id: String(Date.now()), slug, company, ts: Date.now(), durationMin: Math.round(totalSec / 60), scores, notes }); localStorage.removeItem(key); setSaved(true); }}>{saved ? 'Saved ✓' : 'Save to history'}</button>
          {saved && <Link href="/dashboard/" className="btn ml-2">View dashboard</Link>}
        </div>
        <Link href={`/problems/${p.slug}/`} className="btn btn-primary">Open reference solution</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-3">
        <div><div className="text-xs text-slate-500">{company} · {p.track}</div><h1 className="text-xl font-bold">{p.title}</h1><p className="text-sm text-slate-500">{p.summary}</p></div>
        <div className="text-right">
          <div className="text-xs text-slate-500">Phase {phase + 1}/{PHASES.length}: {ph.title}</div>
          <div data-testid="timer" className={'font-mono text-3xl ' + (left < 0 ? 'text-red-500' : left < 60 ? 'text-amber-500' : '')}>{left < 0 ? '+' : ''}{fmt(left)}</div>
          <div className="text-xs text-slate-500">Total {fmt(totalSec)} / {fmt(total)}</div>
        </div>
      </div>
      <div className="flex gap-1">{PHASES.map((x, i) => <div key={x.key} className={'h-1.5 flex-1 rounded ' + (i < phase ? 'bg-brand-500' : i === phase ? 'bg-amber-400' : 'bg-slate-200 dark:bg-slate-800')} />)}</div>
      {twists.map(t => (
        <div key={t.at} data-testid="twist" className="rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
          <b>⚡ Interviewer:</b> {t.text}
          <details className="mt-1"><summary className="cursor-pointer text-xs">Hint (costs a point of pride)</summary>{t.hint}</details>
        </div>))}
      <p className="text-sm text-slate-500">💡 {ph.tip}</p>
      <textarea aria-label="Scratchpad" value={notes[ph.key] || ''} onChange={e => setNotes({ ...notes, [ph.key]: e.target.value })} rows={9} placeholder={`Your notes for “${ph.title}”…`} className="w-full rounded-xl border border-slate-300 bg-transparent p-3 font-mono text-sm dark:border-slate-700" />
      {phase >= 2 && (
        <details open className="card"><summary className="cursor-pointer font-medium">Your diagram (Mermaid)</summary>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <textarea aria-label="Diagram source" value={diagram} onChange={e => setDiagram(e.target.value)} rows={8} className="rounded-lg border border-slate-300 bg-transparent p-2 font-mono text-xs dark:border-slate-700" />
            <MermaidDiagram key={diagram} chart={diagram} />
          </div></details>)}
      <div className="flex justify-between">
        <Link href="/mock/" className="btn">Abandon</Link>
        <button className="btn btn-primary" onClick={next}>{phase === PHASES.length - 1 ? 'Finish' : 'Next phase →'}</button>
      </div>
    </div>
  );
}
