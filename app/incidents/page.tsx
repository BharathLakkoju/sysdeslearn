import Link from 'next/link';
import { incidents } from '@/lib/content';
export const metadata = { title: 'Incident Lab — SysDesign Dojo' };
export default function Page() {
  return (
    <div><h1 className="mb-2 text-3xl font-bold">Incident Lab</h1>
      <p className="mb-6 max-w-2xl text-slate-500">Get paged, triage under time pressure, commit to a hypothesis, then see what really happened. Summaries are written from public postmortems; always check the linked source.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{incidents.map(i => (
        <Link key={i.slug} href={`/incidents/${i.slug}/`} className="card block hover:border-brand-500">
          <div className="mb-1 flex justify-between text-xs"><span className="chip">{i.org} · {i.year}</span><span className="text-slate-500">{i.confidence === 'documented' ? 'documented' : 'composite scenario'}</span></div>
          <h3 className="font-semibold">{i.title}</h3><p className="mt-1 text-sm text-slate-500">{i.tags.join(' · ')} · {i.duration}</p></Link>))}</div></div>
  );
}
