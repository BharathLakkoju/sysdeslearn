import PlanView from '@/components/PlanView';
export const metadata = { title: 'Study plans — SysDesign Dojo' };
export default function Page() { return <div><h1 className="mb-2 text-3xl font-bold">Study plans</h1><p className="mb-6 max-w-2xl text-sm text-slate-500">Ordered paths that mix concepts, problems, incidents, drills and mock interviews. Progress syncs with the rest of the app.</p><PlanView /></div>; }
