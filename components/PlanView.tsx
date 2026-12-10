'use client';
import { useState } from 'react';
import Link from 'next/link';
import { plans, type PlanItem } from '@/content/plans';
import { problems, concepts, incidents } from '@/lib/content';
import { useProgress } from './ProgressProvider';

function resolve(it: PlanItem): { label: string; href: string; key?: string } | null {
  if (it.kind === 'problem') { const p = problems.find(x => x.slug === it.ref); return p ? { label: p.title, href: `/problems/${p.slug}/`, key: p.slug } : null; }
  if (it.kind === 'incident') { const p = incidents.find(x => x.slug === it.ref); return p ? { label: 'Incident: ' + p.title, href: `/incidents/${p.slug}/`, key: 'inc:' + p.slug } : null; }
  if (it.kind === 'concept') { const p = concepts.find(x => x.slug === it.ref); return p ? { label: 'Concept: ' + p.title, href: `/concepts/${p.slug}/` } : null; }
  if (it.kind === 'ai') return { label: 'AI: ' + it.ref, href: `/ai/${it.ref}/`, key: 'ai-' + it.ref };
  if (it.kind === 'drill') return { label: 'Drill: ' + it.note, href: '/drills/' };
  return { label: 'Mock: ' + it.note, href: '/mock/' };
}

export default function PlanView() {
  const [slug, setSlug] = useState(plans[0].slug); const { done, incidentsDone } = useProgress();
  const plan = plans.find(p => p.slug === slug)!;
  const isDone = (k?: string) => !!k && (k.startsWith('inc:') ? incidentsDone.includes(k.slice(4)) : done.includes(k));
  const all = plan.days.flatMap(d => d.items.map(resolve)).filter(Boolean) as ReturnType<typeof resolve>[];
  const tracked = all.filter(x => x!.key), finished = tracked.filter(x => isDone(x!.key)).length;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">{plans.map(p => <button key={p.slug} className={'btn ' + (p.slug === slug ? 'btn-primary' : '')} onClick={() => setSlug(p.slug)}>{p.title}</button>)}</div>
      <p className="text-sm text-slate-500">{plan.blurb} <b data-testid="plan-progress">{finished}/{tracked.length}</b> tracked items complete.</p>
      <div className="space-y-3">{plan.days.map(d => (
        <div key={d.day} className="card"><h3 className="mb-2 font-semibold">{d.day}</h3>
          <ul className="space-y-1 text-sm">{d.items.map((it, i) => { const r = resolve(it); if (!r) return null; return (
            <li key={i} className="flex items-center gap-2"><span className={isDone(r.key) ? 'text-green-500' : 'text-slate-400'}>{isDone(r.key) ? '✔' : '○'}</span><Link className="hover:text-brand-500" href={r.href}>{r.label}</Link></li>); })}</ul></div>))}</div>
    </div>
  );
}
