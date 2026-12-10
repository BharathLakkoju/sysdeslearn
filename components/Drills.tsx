'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { estimation, latency, failures, cards, type EstQ, type FailQ } from '@/content/drills';
import { useProgress } from './ProgressProvider';

type Tab = 'estimate' | 'latency' | 'failure' | 'cards';
const shuffle = <T,>(a: T[]) => [...a].map(x => [Math.random(), x] as const).sort((p, q) => p[0] - q[0]).map(x => x[1]);

function Numeric({ items, seconds }: { items: EstQ[]; seconds: number }) {
  const [order, setOrder] = useState(items); const [i, setI] = useState(0);
  const [val, setVal] = useState(''); const [res, setRes] = useState<null | { pts: number; msg: string }>(null);
  const [left, setLeft] = useState(seconds); const [score, setScore] = useState(0);
  useEffect(() => setOrder(shuffle(items)), [items]);
  const q = order[i];
  useEffect(() => { setLeft(seconds); }, [i, seconds]);
  useEffect(() => { if (res) return; const id = setInterval(() => setLeft(l => l - 1), 1000); return () => clearInterval(id); }, [res, i]);
  const grade = (v: number | null) => {
    if (!q) return;
    let pts = 0, msg = 'No answer / out of time.';
    if (v !== null && v > 0) { const r = Math.max(v / q.value, q.value / v); if (r <= 3) { pts = 2; msg = 'Great: within 3x.'; } else if (r <= 10) { pts = 1; msg = 'Close: same ballpark (within 10x).'; } else msg = `Off by ${r >= 1000 ? '>1000' : Math.round(r)}x. Re-check the order of magnitude.`; }
    setScore(s => s + pts); setRes({ pts, msg });
  };
  useEffect(() => { if (left <= 0 && !res) grade(parseFloat(val)); /* eslint-disable-next-line */ }, [left]);
  if (i >= order.length && order.length) return <p className="card" data-testid="done">Finished. Score {score}/{order.length * 2}. Retake from the tab to reshuffle.</p>;
  if (!q) return null;
  return (
    <div className="card space-y-3">
      <div className="flex justify-between text-sm text-slate-500"><span>Question {i + 1}/{order.length} · score <b data-testid="score">{score}</b></span><span className={'font-mono ' + (left < 10 ? 'text-red-500' : '')} data-testid="est-timer">{Math.max(left, 0)}s</span></div>
      <p className="font-medium">{q.q}</p>
      {!res ? (
        <form className="flex gap-2" onSubmit={e => { e.preventDefault(); grade(parseFloat(val)); }}>
          <input aria-label="Answer" autoFocus value={val} onChange={e => setVal(e.target.value)} placeholder={`number in ${q.unit}`} className="flex-1 rounded-lg border border-slate-300 bg-transparent px-2 py-1.5 dark:border-slate-700" />
          <button className="btn btn-primary" type="submit">Submit</button></form>
      ) : (
        <div className="space-y-2 text-sm"><p data-testid="verdict">{res.msg}</p><p>Answer: <b>{q.value.toLocaleString()} {q.unit}</b>. {q.why}</p>
          <button className="btn btn-primary" onClick={() => { setI(i + 1); setVal(''); setRes(null); }}>{i + 1 >= order.length ? 'Finish' : 'Next'}</button></div>)}
    </div>
  );
}

export default function Drills({ extra = [] }: { extra?: FailQ[] }) {
  const [tab, setTab] = useState<Tab>('estimate');
  const tabs: [Tab, string][] = [['estimate', 'Estimation (45s)'], ['latency', 'Latency numbers'], ['failure', 'What breaks?'], ['cards', 'Trade-off cards']];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">{tabs.map(([k, l]) => <button key={k} className={'btn ' + (tab === k ? 'btn-primary' : '')} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'estimate' && <Numeric key="e" items={estimation} seconds={45} />}
      {tab === 'latency' && <Numeric key="l" items={latency} seconds={20} />}
      {tab === 'failure' && <Failure extra={extra} />}
      {tab === 'cards' && <Cards />}
    </div>
  );
}

function Failure({ extra }: { extra: FailQ[] }) {
  // pool = hand-written drills + every problem's failureModes; options are shuffled per render so position is never a tell
  const [list] = useState(() => shuffle([...failures, ...extra]).slice(0, 15).map(f => {
    const opts = shuffle(f.options.map((text, i) => ({ text, correct: i === f.answer })));
    return { ...f, opts, answer: opts.findIndex(o => o.correct) };
  }));
  const [i, setI] = useState(0); const [pick, setPick] = useState<number | null>(null); const [ok, setOk] = useState(0);
  const f = list[i]; if (!f) return <p className="card" data-testid="fail-done">Done: {ok}/{list.length} correct.</p>;
  return (
    <div className="card space-y-3">
      <div className="flex justify-between text-sm text-slate-500"><span>{i + 1}/{list.length} · <Link className="text-brand-500" href={`/problems/${f.problem}/`}>{f.problem}</Link> · {f.component}</span><span>correct {ok}</span></div>
      <p className="font-medium" data-testid="fail-q">{f.q}</p>
      <div className="space-y-2">{f.opts.map((o, k) => (
        <button key={o.text} disabled={pick !== null} onClick={() => { setPick(k); if (k === f.answer) setOk(x => x + 1); }}
          className={'btn w-full justify-start text-left ' + (pick !== null ? (k === f.answer ? 'border-green-500 bg-green-50 dark:bg-green-950' : k === pick ? 'border-red-500 bg-red-50 dark:bg-red-950' : '') : '')}>{o.text}</button>))}</div>
      {pick !== null && <div className="space-y-2 text-sm"><p>{f.why}</p><button className="btn btn-primary" onClick={() => { setI(i + 1); setPick(null); }}>Next</button></div>}
    </div>
  );
}

function Cards() {
  const { cards: boxes, setCard, ready } = useProgress();
  const queue = useMemo(() => (ready ? [...cards].sort((a, b) => (boxes[a.id] ?? 0) - (boxes[b.id] ?? 0) || Math.random() - 0.5).slice(0, 12) : []), [ready]); // eslint-disable-line
  const [i, setI] = useState(0); const [flip, setFlip] = useState(false);
  const c = queue[i];
  if (!ready) return null;
  if (!c) return <p className="card">Session done. Cards you missed come back first next time.</p>;
  const mastered = Object.values(boxes).filter(b => b >= 3).length;
  return (
    <div className="card space-y-3">
      <div className="flex justify-between text-sm text-slate-500"><span>{i + 1}/{queue.length}</span><span>Mastered {mastered}/{cards.length} · box {boxes[c.id] ?? 0}</span></div>
      <p className="text-lg font-medium">{c.front}</p>
      {!flip ? <button className="btn btn-primary" onClick={() => setFlip(true)}>Show answer</button> : (
        <><p className="text-sm">{c.back}</p>
          <div className="flex gap-2">
            <button className="btn" onClick={() => { setCard(c.id, 0); setFlip(false); setI(i + 1); }}>Missed it</button>
            <button className="btn btn-primary" onClick={() => { setCard(c.id, Math.min((boxes[c.id] ?? 0) + 1, 5)); setFlip(false); setI(i + 1); }}>Knew it</button></div></>)}
    </div>
  );
}
