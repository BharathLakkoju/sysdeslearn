import { notFound } from 'next/navigation';
import Link from 'next/link';
import { LEARN_CHAPTERS, chapterBySlug } from '@/lib/learn';
import { getProblem } from '@/lib/content';

export const generateStaticParams = () => LEARN_CHAPTERS.map(chapter => ({ slug: chapter.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const chapter = chapterBySlug((await params).slug);
  return {
    title: chapter ? `${chapter.title} — SysDesign Dojo` : 'Not found',
    description: chapter?.summary,
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const chapter = chapterBySlug(slug);
  if (!chapter) notFound();
  const index = LEARN_CHAPTERS.findIndex(item => item.slug === slug);
  const prev = LEARN_CHAPTERS[index - 1];
  const next = LEARN_CHAPTERS[index + 1];
  const related = chapter.relatedSlugs.map(getProblem).filter(problem => problem !== undefined);

  return (
    <article className="mx-auto max-w-3xl">
      <Link href="/learn/" className="text-sm text-slate-500 hover:text-brand-500">
        ← All chapters
      </Link>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="chip">{chapter.part}</span>
        <span className="chip">Chapter {chapter.number}</span>
        <span className="text-sm text-slate-500">{chapter.minutes} min</span>
      </div>
      <h1 className="mt-3 text-3xl font-bold">{chapter.title}</h1>
      <p className="mt-2 text-slate-500">{chapter.summary}</p>
      {chapter.sections.map(section => (
        <section key={section.heading} className="mt-8">
          <h2 className="mb-2 text-xl font-semibold">{section.heading}</h2>
          <div className="prose-sd">
            {section.body.map(paragraph => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </section>
      ))}
      <h2 className="mt-8 mb-2 text-xl font-semibold">In an interview</h2>
      <ul className="prose-sd">
        {chapter.interviewUse.map(item => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      {related.length > 0 && (
        <>
          <h2 className="mt-8 mb-2 text-xl font-semibold">Practice</h2>
          <div className="flex flex-wrap gap-2">
            {related.map(problem => (
              <Link key={problem.slug} className="btn" href={`/problems/${problem.slug}/`}>
                {problem.title}
              </Link>
            ))}
          </div>
        </>
      )}
      <nav className="mt-10 grid gap-4 sm:grid-cols-2">
        {prev ? (
          <Link href={`/learn/${prev.slug}/`} className="card hover:border-brand-500">
            <div className="text-xs text-slate-500">Previous</div>
            <div className="font-semibold">{prev.title}</div>
          </Link>
        ) : (
          <div className="hidden sm:block" />
        )}
        {next ? (
          <Link href={`/learn/${next.slug}/`} className="card text-right hover:border-brand-500">
            <div className="text-xs text-slate-500">Next</div>
            <div className="font-semibold">{next.title}</div>
          </Link>
        ) : (
          <div className="hidden sm:block" />
        )}
      </nav>
    </article>
  );
}
