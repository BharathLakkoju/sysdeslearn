'use client';
import { useState } from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { useProgress } from './ProgressProvider';
import Markdown from './Markdown';

export default function AiDoc({ id, kind, body }: { id: string; kind: string; body: string }) {
  const { done, toggleDone } = useProgress();
  const key = 'ai-' + id, isDone = done.includes(key);
  // For questions: hide the model answer until the reader has attempted their own
  const cut = kind === 'question' ? body.search(/\*\*Sample Answer|\*\*Strong answer|\*\*Answer/i) : -1;
  const [shown, setShown] = useState(cut < 0), [mine, setMine] = useState('');
  const head = cut < 0 ? body : body.slice(0, cut), rest = cut < 0 ? '' : body.slice(cut);
  return (
    <div className="space-y-4">
      <Markdown>{head}</Markdown>
      {cut >= 0 && !shown && (
        <div className="card space-y-2"><label className="text-sm font-medium">Write your answer first (2–3 min)</label>
          <textarea aria-label="Your answer" value={mine} onChange={e => setMine(e.target.value)} rows={6} className="w-full rounded-xl border border-slate-300 bg-transparent p-3 text-sm dark:border-slate-700" placeholder="Outline the architecture, trade-offs, failure modes, cost…" />
          <button className="btn btn-primary" onClick={() => setShown(true)}>Reveal model answer</button></div>)}
      {shown && rest && <Markdown>{rest}</Markdown>}
      <button className={'btn ' + (isDone ? 'btn-primary' : '')} onClick={() => toggleDone(key)}>{isDone ? <CheckCircle2 size={16} /> : <Circle size={16} />}{isDone ? 'Completed' : 'Mark complete'}</button>
    </div>
  );
}
