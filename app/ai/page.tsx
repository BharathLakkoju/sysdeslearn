import AiLibrary from '@/components/AiLibrary';
import index from '@/content/ai/index.json';
export const metadata = { title: 'AI Systems — SysDesign Dojo' };
export default function Page() {
  return (
    <div><h1 className="mb-2 text-3xl font-bold">AI / LLM system design</h1>
      <p className="mb-6 max-w-2xl text-sm text-slate-500">230 items on RAG, agents, inference, evals, security and more: interview questions, scenarios, whiteboard exercises and case studies. Content from <a className="text-brand-500 underline" href="https://github.com/ombharatiya/ai-system-design-guide">ombharatiya/ai-system-design-guide</a> (MIT licensed). Model names, prices and dates in it change fast, so verify them.</p>
      <AiLibrary items={index as any} /></div>
  );
}
