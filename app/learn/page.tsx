import Link from 'next/link';
import { LEARN_CHAPTERS, type LearnChapter } from '@/lib/learn';

export const metadata = { title: 'Learn — SysDesign Dojo' };

export default function Page() {
  const parts: { name: string; chapters: LearnChapter[] }[] = [];
  for (const chapter of LEARN_CHAPTERS) {
    const current = parts[parts.length - 1];
    if (current && current.name === chapter.part) current.chapters.push(chapter);
    else parts.push({ name: chapter.part, chapters: [chapter] });
  }

  return (
    <div>
      <h1 className="mb-2 text-3xl font-bold">Learn</h1>
      <p className="mb-8 max-w-2xl text-slate-500">
        Twelve original notes sequenced like the public table of contents of Designing Data-Intensive Applications by Martin Kleppmann. Chapter titles are taken from that contents list. Every explanation is written for SysDesign Dojo. Read a note, then practice it on a linked problem.
      </p>
      <div className="space-y-10">
        {parts.map(part => (
          <section key={part.name}>
            <h2 className="mb-4 text-xl font-semibold">{part.name}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {part.chapters.map(chapter => (
                <Link key={chapter.slug} href={`/learn/${chapter.slug}/`} className="card block hover:border-brand-500">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="chip">Chapter {chapter.number}</span>
                    <span className="text-xs text-slate-500">{chapter.minutes} min</span>
                  </div>
                  <h3 className="font-semibold">{chapter.title}</h3>
                  <p className="mt-1 text-sm text-slate-500">{chapter.summary}</p>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
