import { notFound } from 'next/navigation';
import Link from 'next/link';
import index from '@/content/ai/index.json';
import docs from '@/content/ai/docs.json';
import AiDoc from '@/components/AiActions';
export const generateStaticParams = () => (index as { id: string }[]).map(i => ({ id: i.id }));
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const meta = (index as any[]).find(i => i.id === id); if (!meta) notFound();
  const body = (docs as Record<string, string>)[id];
  return (
    <article className="mx-auto max-w-3xl">
      <Link href="/ai/" className="text-sm text-slate-500 hover:text-brand-500">← AI system design</Link>
      <div className="mt-3 flex gap-2"><span className="chip">{meta.kind}</span><span className="chip">{meta.group}</span></div>
      <h1 className="mt-3 mb-6 text-2xl font-bold">{meta.title}</h1>
      <AiDoc id={id} kind={meta.kind} body={body} />
      <p className="mt-10 border-t border-slate-200 pt-4 text-xs text-slate-500 dark:border-slate-800">Source: ombharatiya/ai-system-design-guide, MIT License, Copyright (c) 2026 Om Bharatiya. Included with attribution; details may be out of date.</p>
    </article>
  );
}
