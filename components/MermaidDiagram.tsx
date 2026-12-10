'use client';
import { useEffect, useRef, useState } from 'react';
export default function MermaidDiagram({ chart }: { chart: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let off = false;
    (async () => {
      try {
        const mermaid = (await import('mermaid')).default;
        const dark = document.documentElement.classList.contains('dark');
        mermaid.initialize({ startOnLoad: false, theme: dark ? 'dark' : 'default', securityLevel: 'strict' });
        const { svg } = await mermaid.render('m' + Math.random().toString(36).slice(2), chart);
        if (!off && ref.current) ref.current.innerHTML = svg;
      } catch (e) { setErr(String(e)); }
    })();
    return () => { off = true; };
  }, [chart]);
  if (err) return <pre className="overflow-auto text-xs">{chart}</pre>;
  return <div ref={ref} data-testid="diagram" className="card flex justify-center overflow-auto [&_svg]:h-auto [&_svg]:max-w-full" />;
}
