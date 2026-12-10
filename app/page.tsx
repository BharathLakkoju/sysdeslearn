import Link from 'next/link';
import { problems, concepts, incidents } from '@/lib/content';
import ProblemCard from '@/components/ProblemCard';
export default function Home() {
  const hld = problems.filter(p => p.track === 'HLD').length, lld = problems.filter(p => p.track === 'LLD').length, rtc = problems.filter(p => p.track === 'RT').length;
  const featured = ['url-shortener', 'news-feed', 'parking-lot', 'rate-limiter', 'chat-system', 'lru-cache'].map(s => problems.find(p => p.slug === s)!);
  return (
    <div className="space-y-14">
      <section className="py-10 text-center">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Master <span className="text-brand-500">system design</span> interviews</h1>
        <p className="mx-auto mt-4 max-w-2xl text-slate-500">{hld} HLD, {lld} LLD and {rtc} real-time problems, {incidents.length} incident drills, timed mock interviews with interviewer twists, pressure drills and 230 AI-system questions.</p>
        <div className="mt-6 flex justify-center gap-3"><Link href="/problems/" className="btn btn-primary">Browse problems</Link><Link href="/mock/" className="btn">Start a mock</Link><Link href="/incidents/" className="btn">Incident Lab</Link></div>
      </section>
      <section className="grid gap-4 sm:grid-cols-4">
        {[['High-Level Design', hld, 'Distributed systems at scale'], ['Low-Level Design', lld, 'OOP, patterns, concurrency'], ['Real-time / aerospace', rtc, 'Telemetry, redundancy, safe rollout'], ['Incidents', incidents.length, 'Real postmortems under pressure']].map(([t, n, d]) => (
          <div key={t as string} className="card"><div className="text-3xl font-bold text-brand-500">{n}</div><div className="font-semibold">{t}</div><div className="text-sm text-slate-500">{d}</div></div>))}
      </section>
      <section><h2 className="mb-4 text-xl font-semibold">Featured problems</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{featured.map(p => <ProblemCard key={p.slug} p={p} />)}</div></section>
    </div>
  );
}
