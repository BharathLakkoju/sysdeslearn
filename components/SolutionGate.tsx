'use client';
import { useEffect, useState } from 'react';

export default function SolutionGate({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const openIt = () => setOpen(true);
    window.addEventListener('sdd-open-solution', openIt);
    return () => window.removeEventListener('sdd-open-solution', openIt);
  }, []);
  if (!open) {
    return (
      <section className="mx-auto mt-8 max-w-3xl card">
        <h2 className="text-xl font-semibold">Reference write-up</h2>
        <p className="mt-2 text-sm text-slate-500">Hidden so you design it yourself. Revealing shows the diagram, APIs, deep dives, and trade-offs.</p>
        <button className="btn mt-3" onClick={() => setOpen(true)}>Reveal reference</button>
      </section>
    );
  }
  return <div className="mx-auto max-w-3xl">{children}</div>;
}
