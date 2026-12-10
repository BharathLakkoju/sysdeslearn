import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Geist } from 'next/font/google';
import { problems, getProblem, concepts } from '@/lib/content';
import MermaidDiagram from '@/components/MermaidDiagram';
import ProblemStudio from '@/components/studio/ProblemStudio';
import { derive } from '@/lib/builder';

const geist = Geist({ subsets: ['latin'] });

export const generateStaticParams = () => problems.map(p => ({ slug: p.slug }));
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const p = getProblem((await params).slug);
  return { title: p ? `${p.title} — SysDesign Dojo` : 'Not found', description: p?.summary };
}

const Sec = ({ t, children }: { t: string; children: React.ReactNode }) => (
  <section className="mb-6">
    <h2 className="mb-2 text-sm font-semibold text-zinc-100">{t}</h2>
    {children}
  </section>
);
const List = ({ items, mono }: { items: string[]; mono?: boolean }) => (
  <ul className={'list-disc space-y-1 pl-4 text-[13px] text-zinc-300 ' + (mono ? 'font-mono text-xs' : '')}>
    {items.map(i => (
      <li key={i}>{i}</li>
    ))}
  </ul>
);

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const p = getProblem((await params).slug);
  if (!p) notFound();
  const related = concepts.filter(c => c.related.includes(p.slug));
  const brief = derive(p);
  return (
    <div className={geist.className}>
      <ProblemStudio
        problem={{
          slug: p.slug,
          title: p.title,
          track: p.track,
          difficulty: p.difficulty,
          minutes: p.minutes,
          summary: p.summary,
          functional: p.functional,
          nonFunctional: p.nonFunctional,
          estimation: p.estimation,
          companies: p.companies,
          twists: p.twists,
          followUps: p.followUps,
        }}
        brief={brief}
      >
        {p.api && (
          <Sec t="API design">
            <List items={p.api} mono />
          </Sec>
        )}
        {p.dataModel && (
          <Sec t="Data model">
            <List items={p.dataModel} mono />
          </Sec>
        )}
        <Sec t={p.track === 'LLD' ? 'Class / state diagram' : 'Architecture'}>
          <MermaidDiagram chart={p.diagram} />
        </Sec>
        {p.patterns && (
          <Sec t="Design patterns">
            <div className="flex flex-wrap gap-2">
              {p.patterns.map(x => (
                <span key={x} className="chip">
                  {x}
                </span>
              ))}
            </div>
          </Sec>
        )}
        <Sec t="Deep dives">
          {p.deepDives.map(d => (
            <div key={d.title} className="card mb-3">
              <h3 className="font-medium">{d.title}</h3>
              <p className="prose-sd mt-1 text-sm">{d.body}</p>
            </div>
          ))}
        </Sec>
        {p.code && (
          <Sec t="Code sketch">
            <pre className="overflow-auto rounded-xl bg-zinc-900 p-4 text-xs leading-relaxed text-zinc-100">
              <code>{p.code.code}</code>
            </pre>
          </Sec>
        )}
        {p.scaleLadder && (
          <Sec t="Scale ladder">
            <div className="space-y-2">
              {p.scaleLadder.map(l => (
                <div key={l.users} className="card text-sm">
                  <b>{l.users}</b>
                  <p className="mt-1">
                    <span className="text-red-400">Breaks:</span> {l.breaks}
                  </p>
                  <p>
                    <span className="text-emerald-400">Fix:</span> {l.fix}
                  </p>
                </div>
              ))}
            </div>
          </Sec>
        )}
        {p.failureModes && (
          <Sec t="What breaks?">
            {p.failureModes.map(f => (
              <div key={f.question} className="card mb-2 text-sm">
                <b>{f.component}</b>: {f.question}
                <details className="mt-2">
                  <summary className="cursor-pointer text-orange-400">Reveal</summary>
                  <p className="mt-1">
                    {f.options[f.answer]}. {f.why}
                  </p>
                </details>
              </div>
            ))}
          </Sec>
        )}
        {p.twists && (
          <Sec t="Interviewer twists">
            {p.twists.map(t => (
              <div key={t.text} className="card mb-2 text-sm">
                {t.text}
                <details className="mt-2">
                  <summary className="cursor-pointer text-orange-400">Hint</summary>
                  <p className="mt-1">{t.hint}</p>
                </details>
              </div>
            ))}
          </Sec>
        )}
        <Sec t="Trade-offs">
          <List items={p.tradeoffs} />
        </Sec>
        {related.length > 0 && (
          <Sec t="Related concepts">
            <div className="flex flex-wrap gap-2">
              {related.map(c => (
                <Link key={c.slug} href={`/concepts/${c.slug}/`} className="btn">
                  {c.title}
                </Link>
              ))}
            </div>
          </Sec>
        )}
      </ProblemStudio>
    </div>
  );
}
