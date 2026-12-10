'use client';
import { Bookmark, BookmarkCheck, CheckCircle2, Circle } from 'lucide-react';
import Link from 'next/link';
import { useProgress } from './ProgressProvider';
export default function ProblemActions({ slug }: { slug: string }) {
  const p = useProgress();
  const done = p.done.includes(slug), saved = p.saved.includes(slug);
  return (
    <div className="flex gap-2">
      <button className={'btn ' + (done ? 'btn-primary' : '')} onClick={() => p.toggleDone(slug)}>{done ? <CheckCircle2 size={16} /> : <Circle size={16} />}{done ? 'Completed' : 'Mark complete'}</button>
      <button className="btn" onClick={() => p.toggleSaved(slug)}>{saved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}{saved ? 'Saved' : 'Bookmark'}</button>
      <Link className="btn" href={`/mock/session/?slug=${slug}`}>⏱ Start mock</Link>
    </div>
  );
}
