import { Suspense } from 'react';
import MockSession from '@/components/MockSession';
export const metadata = { title: 'Mock session — SysDesign Dojo' };
export default function Page() { return <Suspense fallback={<p>Loading…</p>}><MockSession /></Suspense>; }
