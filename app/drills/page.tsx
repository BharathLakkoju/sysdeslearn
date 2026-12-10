import Drills from '@/components/Drills';
import { problems } from '@/lib/content';
import type { FailQ } from '@/content/drills';
export const metadata = { title: 'Drills — SysDesign Dojo' };
export default function Page() {
  const extra: FailQ[] = problems.flatMap(p => (p.failureModes ?? []).map((f, i) => ({ id: `${p.slug}-${i}`, problem: p.slug, component: f.component, q: f.question, options: f.options, answer: f.answer, why: f.why })));
  return <div><h1 className="mb-2 text-3xl font-bold">Pressure drills</h1><p className="mb-6 max-w-2xl text-sm text-slate-500">Short, timed reps: Fermi estimates, latency numbers, “what breaks?” scenarios ({extra.length} drawn from individual problems) and trade-off flashcards with spaced repetition.</p><Drills extra={extra} /></div>;
}
