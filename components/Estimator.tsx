'use client';
import { useState } from 'react';
const fmt = (n: number) => n >= 1e9 ? (n / 1e9).toFixed(2) + ' B' : n >= 1e6 ? (n / 1e6).toFixed(2) + ' M' : n >= 1e3 ? (n / 1e3).toFixed(2) + ' K' : n.toFixed(2);
const bytes = (n: number) => { const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']; let i = 0; while (n >= 1024 && i < 5) { n /= 1024; i++; } return n.toFixed(2) + ' ' + u[i]; };
export default function Estimator() {
  const [dau, setDau] = useState(10_000_000), [wr, setWr] = useState(2), [rr, setRr] = useState(40), [size, setSize] = useState(1000), [years, setYears] = useState(5), [peak, setPeak] = useState(3), [repl, setRepl] = useState(3);
  const writes = (dau * wr) / 86400, reads = (dau * rr) / 86400;
  const rows: [string, string][] = [
    ['Avg write QPS', fmt(writes)], ['Avg read QPS', fmt(reads)], ['Peak read QPS', fmt(reads * peak)], ['Peak write QPS', fmt(writes * peak)],
    ['Storage / day', bytes(writes * 86400 * size)], ['Storage total (' + years + 'y, ×' + repl + ' replicas)', bytes(writes * 86400 * 365 * years * size * repl)],
    ['Ingress bandwidth (avg)', bytes(writes * size) + '/s'], ['Egress bandwidth (peak)', bytes(reads * peak * size) + '/s'],
  ];
  const f = (l: string, v: number, s: (n: number) => void) => (
    <label className="block text-sm">{l}<input type="number" min={0} value={v} onChange={e => s(+e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-transparent px-2 py-1.5 dark:border-slate-700" /></label>);
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="card space-y-3">{f('Daily active users', dau, setDau)}{f('Writes per user per day', wr, setWr)}{f('Reads per user per day', rr, setRr)}{f('Avg object size (bytes)', size, setSize)}{f('Retention (years)', years, setYears)}{f('Peak factor', peak, setPeak)}{f('Replication factor', repl, setRepl)}</div>
      <div className="card"><h2 className="mb-3 font-semibold">Estimates</h2><dl className="divide-y divide-slate-200 dark:divide-slate-800">{rows.map(([k, v]) => <div key={k} className="flex justify-between py-2 text-sm"><dt>{k}</dt><dd className="font-mono" data-testid={k}>{v}</dd></div>)}</dl>
        <p className="mt-4 text-xs text-slate-500">Rules of thumb: 1 day ≈ 86,400 s ≈ 10⁵ s. 1M req/day ≈ 12 QPS.</p></div>
    </div>
  );
}
