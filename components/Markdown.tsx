'use client';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import MermaidDiagram from './MermaidDiagram';

export default function Markdown({ children }: { children: string }) {
  return (
    <div className="md space-y-3 text-sm leading-relaxed">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => (href && /^https?:/.test(href) ? <a href={href} className="text-brand-500 underline" target="_blank" rel="noreferrer noopener">{children}</a> : <span>{children}</span>),
          h1: p => <h2 className="mt-6 text-xl font-bold" {...p} />, h2: p => <h3 className="mt-6 text-lg font-semibold" {...p} />, h3: p => <h4 className="mt-4 font-semibold" {...p} />, h4: p => <h5 className="mt-3 font-medium" {...p} />,
          ul: p => <ul className="list-disc space-y-1 pl-6" {...p} />, ol: p => <ol className="list-decimal space-y-1 pl-6" {...p} />,
          table: p => <div className="overflow-auto"><table className="w-full border-collapse text-xs" {...p} /></div>,
          th: p => <th className="border border-slate-300 bg-slate-100 px-2 py-1 text-left dark:border-slate-700 dark:bg-slate-800" {...p} />,
          td: p => <td className="border border-slate-300 px-2 py-1 align-top dark:border-slate-700" {...p} />,
          blockquote: p => <blockquote className="border-l-4 border-brand-500 pl-3 text-slate-600 dark:text-slate-400" {...p} />,
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children }) => {
            const txt = String(children).replace(/\n$/, '');
            if (/language-mermaid/.test(className || '')) return <MermaidDiagram chart={txt} />;
            if (className || txt.includes('\n')) return <pre className="overflow-auto rounded-xl bg-slate-900 p-3 text-xs leading-relaxed text-slate-100 dark:bg-slate-950"><code>{txt}</code></pre>;
            return <code className="rounded bg-slate-100 px-1 py-0.5 text-[0.85em] dark:bg-slate-800">{children}</code>;
          },
        }}
      >{children}</ReactMarkdown>
    </div>
  );
}
