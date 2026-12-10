import { notFound } from 'next/navigation';
import Link from 'next/link';
import { concepts, getConcept, getProblem } from '@/lib/content';
export const generateStaticParams = () => concepts.map(c => ({ slug: c.slug }));
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const c = getConcept((await params).slug); if (!c) notFound();
  const rel = c.related.map(getProblem).filter(Boolean);
  return (
    <article className="mx-auto max-w-3xl">
      <Link href="/concepts/" className="text-sm text-slate-500 hover:text-brand-500">← All concepts</Link>
      <h1 className="mt-3 text-3xl font-bold">{c.title}</h1><p className="mt-2 text-slate-500">{c.summary}</p>
      <div className="prose-sd mt-6">{c.body.map(b => <p key={b}>{b}</p>)}</div>
      <h2 className="mt-8 mb-2 text-xl font-semibold">Key points</h2><ul className="prose-sd">{c.points.map(x => <li key={x}>{x}</li>)}</ul>
      <h2 className="mt-8 mb-2 text-xl font-semibold">Trade-offs</h2><ul className="prose-sd">{c.tradeoffs.map(x => <li key={x}>{x}</li>)}</ul>
      {rel.length > 0 && <><h2 className="mt-8 mb-2 text-xl font-semibold">Practice problems</h2><div className="flex flex-wrap gap-2">{rel.map(p => <Link key={p!.slug} className="btn" href={`/problems/${p!.slug}/`}>{p!.title}</Link>)}</div></>}
    </article>
  );
}
