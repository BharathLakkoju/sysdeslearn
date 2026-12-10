'use client';
import Link from 'next/link';
import { CheckCircle2, Clock, Bookmark } from 'lucide-react';
import type { Problem } from '@/lib/types';
import { useProgress } from './ProgressProvider';
const col = { Easy: 'text-green-600', Medium: 'text-amber-600', Hard: 'text-red-600' } as const;
export default function ProblemCard({ p }: { p: Problem }) {
  const { done, saved } = useProgress();
  return (
    <Link href={`/problems/${p.slug}/`} className="card block transition hover:border-brand-500">
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="chip">{p.track}</span>
        <span className="flex items-center gap-1">
          {saved.includes(p.slug) && <Bookmark size={14} className="text-brand-500" />}
          {done.includes(p.slug) && <CheckCircle2 size={14} className="text-green-500" />}
          <span className={col[p.difficulty]}>{p.difficulty}</span>
        </span>
      </div>
      <h3 className="font-semibold">{p.title}</h3>
      <p className="mt-1 text-xs text-brand-500">Build it on the board</p>
      <p className="mt-1 line-clamp-2 text-sm text-slate-500">{p.summary}</p>
      {(p.scaleLadder || p.failureModes) && <div className="mt-2 flex gap-1">{p.scaleLadder && <span className="chip" title="Has scale ladder">📈 ladder</span>}{p.failureModes && <span className="chip" title="Has failure drills">💥 drills</span>}</div>}
      <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
        <span className="flex items-center gap-1"><Clock size={12} />{p.minutes} min</span>
        <span>{p.companies.slice(0, 3).join(' · ')}</span>
      </div>
    </Link>
  );
}
