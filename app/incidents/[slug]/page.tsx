import { notFound } from 'next/navigation';
import Link from 'next/link';
import { incidents } from '@/lib/content';
import IncidentPlayer from '@/components/IncidentPlayer';
export const generateStaticParams = () => incidents.map(i => ({ slug: i.slug }));
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const inc = incidents.find(i => i.slug === slug); if (!inc) notFound();
  return (
    <article className="mx-auto max-w-3xl">
      <Link href="/incidents/" className="text-sm text-slate-500 hover:text-brand-500">← All incidents</Link>
      <h1 className="mt-3 text-3xl font-bold">{inc.title}</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">{inc.org}, {inc.year} · {inc.confidence === 'documented' ? <>Source: <a className="text-brand-500 underline" href={inc.source}>public postmortem</a> (summary, verify against source)</> : 'Composite scenario modeled on common failure patterns'}</p>
      <IncidentPlayer inc={inc} />
    </article>
  );
}
