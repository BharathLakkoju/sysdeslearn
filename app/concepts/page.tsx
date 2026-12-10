import Link from 'next/link';
import { concepts } from '@/lib/content';
export const metadata = { title: 'Concepts — SysDesign Dojo' };
export default function Page() {
  return <div><h1 className="mb-6 text-3xl font-bold">Core concepts</h1><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{concepts.map(c => <Link key={c.slug} href={`/concepts/${c.slug}/`} className="card block hover:border-brand-500"><h3 className="font-semibold">{c.title}</h3><p className="mt-1 text-sm text-slate-500">{c.summary}</p></Link>)}</div></div>;
}
