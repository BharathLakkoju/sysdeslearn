import { notFound } from 'next/navigation';
import Link from 'next/link';
import { problems, getProblem, concepts } from '@/lib/content';
import MermaidDiagram from '@/components/MermaidDiagram';
import ProblemActions from '@/components/ProblemActions';
import DesignBoard from '@/components/DesignBoard';
import SolutionGate from '@/components/SolutionGate';
import { derive } from '@/lib/builder';

export const generateStaticParams = () => problems.map(p => ({ slug: p.slug }));
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const p = getProblem((await params).slug); return { title: p ? `${p.title} — SysDesign Dojo` : 'Not found', description: p?.summary };
}
const Sec = ({ t, children }: { t: string; children: React.ReactNode }) => <section className="mt-8"><h2 className="mb-3 text-xl font-semibold">{t}</h2>{children}</section>;
const List = ({ items, mono }: { items: string[]; mono?: boolean }) => <ul className={'prose-sd ' + (mono ? 'font-mono text-sm' : '')}>{items.map(i => <li key={i}>{i}</li>)}</ul>;

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const p = getProblem((await params).slug); if (!p) notFound();
  const related = concepts.filter(c => c.related.includes(p.slug));
  const brief = derive(p);
  return (
    <article>
      <div className="mx-auto max-w-3xl">
      <Link href="/problems/" className="text-sm text-slate-500 hover:text-brand-500">← All problems</Link>
      <div className="mt-3 flex flex-wrap items-center gap-2"><span className="chip">{p.track}</span><span className="chip">{p.difficulty}</span><span className="chip">{p.minutes} min</span>{p.companies.map(c => <span key={c} className="chip">{c}</span>)}</div>
      <h1 className="mt-3 text-3xl font-bold">{p.title}</h1>
      <p className="mt-2 text-slate-500">{p.summary}</p>
      <div className="mt-4"><ProblemActions slug={p.slug} /></div>
      <Sec t="Requirements"><div className="grid gap-4 sm:grid-cols-2"><div className="card"><h3 className="font-medium">Functional</h3><List items={p.functional} /></div><div className="card"><h3 className="font-medium">Non-functional</h3><List items={p.nonFunctional} /></div></div></Sec>
      {p.estimation && <Sec t="Numbers from the prompt"><List items={p.estimation} /></Sec>}
      </div>
      <DesignBoard slug={p.slug} track={p.track} brief={brief} />
      <SolutionGate>
      {p.api && <Sec t="API design"><List items={p.api} mono /></Sec>}
      {p.dataModel && <Sec t="Data model"><List items={p.dataModel} mono /></Sec>}
      <Sec t={p.track === 'LLD' ? 'Class / state diagram' : 'Architecture'}><MermaidDiagram chart={p.diagram} /></Sec>
      {p.patterns && <Sec t="Design patterns"><div className="flex flex-wrap gap-2">{p.patterns.map(x => <span key={x} className="chip">{x}</span>)}</div></Sec>}
      <Sec t="Deep dives">{p.deepDives.map(d => <div key={d.title} className="card mb-3"><h3 className="font-medium">{d.title}</h3><p className="prose-sd mt-1 text-sm">{d.body}</p></div>)}</Sec>
      {p.code && <Sec t="Code sketch"><pre className="overflow-auto rounded-xl bg-slate-900 p-4 text-xs leading-relaxed text-slate-100"><code>{p.code.code}</code></pre></Sec>}
      {p.scaleLadder && <Sec t="Scale ladder: what breaks at each step"><div className="space-y-2">{p.scaleLadder.map(l => <div key={l.users} className="card text-sm"><b>{l.users}</b><p className="mt-1"><span className="text-red-600 dark:text-red-400">Breaks:</span> {l.breaks}</p><p><span className="text-green-700 dark:text-green-400">Fix:</span> {l.fix}</p></div>)}</div></Sec>}
      {p.failureModes && <Sec t="What breaks?">{p.failureModes.map(f => <div key={f.question} className="card text-sm"><b>{f.component}</b>: {f.question}<details className="mt-2"><summary className="cursor-pointer text-brand-500">Reveal</summary><p className="mt-1">{f.options[f.answer]}. {f.why}</p></details></div>)}</Sec>}
      {p.twists && <Sec t="Interviewer twists to practice">{p.twists.map(t => <div key={t.text} className="card text-sm">{t.text}<details className="mt-2"><summary className="cursor-pointer text-brand-500">Hint</summary><p className="mt-1">{t.hint}</p></details></div>)}</Sec>}
      <Sec t="Trade-offs"><List items={p.tradeoffs} /></Sec>
      </SolutionGate>
      <div className="mx-auto max-w-3xl">
      <Sec t="Follow-up questions"><List items={p.followUps} /></Sec>
      {related.length > 0 && <Sec t="Related concepts"><div className="flex flex-wrap gap-2">{related.map(c => <Link key={c.slug} href={`/concepts/${c.slug}/`} className="btn">{c.title}</Link>)}</div></Sec>}
      </div>
    </article>
  );
}
