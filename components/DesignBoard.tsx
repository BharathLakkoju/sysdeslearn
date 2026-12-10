'use client';
import { useEffect, useMemo, useState } from 'react';
import { CATALOG, fmtMoney, fmtRps, grade, kindById, parseBoard, simulate, type Board, type Brief, type Grade, type Placed, type Sim } from '@/lib/builder';
import type { Track } from '@/lib/types';

type Tool = { mode: 'select'; selected: string | null } | { mode: 'wire'; from: string | null };

const groups = [...new Set(CATALOG.map(k => k.group))];

function Bar({ label, used, cap }: { label: string; used: number; cap: number }) {
  const over = used > cap + 1e-6;
  const pct = cap <= 0 ? (used > 0 ? 100 : 0) : Math.min(100, (used / Math.max(cap, 1e-9)) * 100);
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs"><span>{label}</span><span className="font-mono">{fmtRps(used)} / {fmtRps(cap)}</span></div>
      <div className="h-2 rounded bg-slate-200 dark:bg-slate-800"><div className={'h-2 rounded ' + (over ? 'bg-red-500' : 'bg-brand-500')} style={{ width: pct + '%' }} /></div>
    </div>
  );
}

export default function DesignBoard({ slug, track, brief }: { slug: string; track: Track; brief: Brief }) {
  const [board, setBoard] = useState<Board>({ nodes: [], wires: [] });
  const [tool, setTool] = useState<Tool>({ mode: 'select', selected: null });
  const [sim, setSim] = useState<Sim | null>(null);
  const [result, setResult] = useState<Grade | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setBoard(parseBoard(localStorage.getItem('sdd-board:' + slug)));
    const saved = localStorage.getItem('sdd-grade:' + slug);
    if (saved) {
      try { setResult(JSON.parse(saved) as Grade); } catch { /* ignore a bad save */ }
    }
    setReady(true);
  }, [slug]);

  useEffect(() => {
    if (ready) localStorage.setItem('sdd-board:' + slug, JSON.stringify(board));
  }, [board, ready, slug]);

  const selected = tool.mode === 'select' ? tool.selected : tool.from;
  const byId = useMemo(() => new Map(board.nodes.map(n => [n.id, n])), [board.nodes]);

  const add = (kind: string) => {
    const id = 'n' + Math.random().toString(36).slice(2, 8);
    const node: Placed = { id, kind, x: 40 + (board.nodes.length % 4) * 160, y: 48 + Math.floor(board.nodes.length / 4) * 96, replicas: kindById[kind].replicasMatter ? 2 : 1 };
    setBoard(b => ({ ...b, nodes: [...b.nodes, node] }));
    setTool({ mode: 'select', selected: id });
    setSim(null);
  };

  const setReplicas = (id: string, replicas: number) => {
    const next = Math.max(1, Math.min(500, replicas));
    setBoard(b => ({ ...b, nodes: b.nodes.map(n => n.id === id ? { ...n, replicas: next } : n) }));
  };

  const removeNode = (id: string) => {
    setBoard(b => ({ nodes: b.nodes.filter(n => n.id !== id), wires: b.wires.filter(w => w.from !== id && w.to !== id) }));
    setTool({ mode: 'select', selected: null });
  };

  const onNodeClick = (id: string) => {
    if (tool.mode === 'wire') {
      if (!tool.from) setTool({ mode: 'wire', from: id });
      else if (tool.from !== id && !board.wires.some(w => (w.from === tool.from && w.to === id) || (w.from === id && w.to === tool.from))) {
        const wire = { id: 'w' + Math.random().toString(36).slice(2, 8), from: tool.from, to: id };
        setBoard(b => ({ ...b, wires: [...b.wires, wire] }));
        setTool({ mode: 'wire', from: null });
      } else setTool({ mode: 'wire', from: null });
      return;
    }
    setTool({ mode: 'select', selected: id });
  };

  const onDrag = (id: string, e: React.PointerEvent) => {
    if (tool.mode === 'wire') return;
    const card = (e.currentTarget as HTMLElement).parentElement;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const node = board.nodes.find(n => n.id === id);
    if (!node) return;
    const ox = node.x;
    const oy = node.y;
    const move = (ev: PointerEvent) => {
      const x = Math.max(8, Math.min(rect.width - 150, ox + ev.clientX - startX));
      const y = Math.max(8, Math.min(rect.height - 72, oy + ev.clientY - startY));
      setBoard(b => ({ ...b, nodes: b.nodes.map(n => n.id === id ? { ...n, x, y } : n) }));
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const run = () => {
    setSim(simulate(board, brief));
    setResult(null);
  };
  const submit = () => {
    const g = grade(board, brief);
    setSim(g.sim);
    setResult(g);
    localStorage.setItem('sdd-grade:' + slug, JSON.stringify(g));
  };

  const shown = result?.sim ?? sim;

  return (
    <section className="mt-8">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Design board</h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">{brief.workload.source} Prices are teaching assumptions, not a cloud invoice.</p>
          {track === 'LLD' && <p className="mt-1 max-w-2xl text-sm text-slate-500">This grades the runtime shape, peak load, and cost. It does not grade your class diagram.</p>}
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="chip">Normal {fmtRps(brief.workload.normalReadRps)} read · {fmtRps(brief.workload.normalWriteRps)} write</span>
          <span className="chip">Peak ×{brief.workload.peakFactor.toFixed(1)}</span>
          <span className="chip">Budget {fmtMoney(brief.budget)}/mo</span>
          <span className="chip">Storage {Math.round(brief.workload.storageGb)} GB</span>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
        <div className="card max-h-[640px] space-y-4 overflow-auto">
          {groups.map(group => (
            <div key={group}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{group}</h3>
              <div className="space-y-1">
                {CATALOG.filter(k => k.group === group).map(k => (
                  <button key={k.id} className="btn w-full justify-start text-left" onClick={() => add(k.id)} title={k.blurb}>
                    <span className="font-medium">{k.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div>
          <div className="mb-2 flex flex-wrap gap-2">
            <button className={'btn ' + (tool.mode === 'wire' ? 'btn-primary' : '')} onClick={() => setTool(tool.mode === 'wire' ? { mode: 'select', selected: null } : { mode: 'wire', from: null })}>Connect</button>
            <button className="btn" disabled={!selected} onClick={() => selected && removeNode(selected)}>Remove</button>
            <button className="btn" onClick={() => { setBoard({ nodes: [], wires: [] }); setSim(null); setResult(null); setTool({ mode: 'select', selected: null }); }}>Clear</button>
            <button className="btn" onClick={run}>Run load</button>
            <button className="btn btn-primary" onClick={submit}>Submit for grade</button>
          </div>
          <p className="mb-2 text-xs text-slate-500">{tool.mode === 'wire' ? (tool.from ? 'Click the second part to wire it.' : 'Click two parts to connect them. Direction does not matter.') : 'Add parts, then connect them from the client outward. Drag a part to move it.'}</p>
          <div
            className="relative h-[460px] overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800"
            style={{ backgroundImage: 'radial-gradient(circle, rgb(148 163 184 / 0.45) 1px, transparent 1px)', backgroundSize: '18px 18px' }}
            onClick={() => tool.mode === 'select' && setTool({ mode: 'select', selected: null })}
          >
            <svg className="absolute inset-0 h-full w-full">
              {board.wires.map(w => {
                const a = byId.get(w.from);
                const b = byId.get(w.to);
                if (!a || !b) return null;
                return <line key={w.id} x1={a.x + 72} y1={a.y + 28} x2={b.x + 72} y2={b.y + 28} stroke="currentColor" className="text-slate-400" strokeWidth={2} />;
              })}
            </svg>
            {board.nodes.map(n => {
              const kind = kindById[n.kind];
              const util = shown?.nodeUtil[n.id] ?? 0;
              const hot = shown && util > 1;
              const on = selected === n.id;
              return (
                <div key={n.id} className={'absolute w-36 rounded-lg border bg-white p-2 text-xs shadow-sm dark:bg-slate-900 ' + (hot ? 'border-red-500' : on ? 'border-brand-500' : 'border-slate-300 dark:border-slate-700')} style={{ left: n.x, top: n.y }} onClick={e => { e.stopPropagation(); onNodeClick(n.id); }}>
                  <div className="flex items-center justify-between gap-1">
                    <b className="cursor-grab" onPointerDown={e => { e.stopPropagation(); onDrag(n.id, e); }}>{kind.name}</b>
                    {kind.replicasMatter && <input aria-label={kind.name + ' instances'} className="w-12 rounded border border-slate-300 bg-transparent px-1 py-0.5 text-right dark:border-slate-700" type="number" min={1} max={500} value={n.replicas} onClick={e => e.stopPropagation()} onChange={e => setReplicas(n.id, +e.target.value)} />}
                  </div>
                  <p className="mt-1 text-slate-500">{kind.replicasMatter ? n.replicas + '×' : 'managed'} · {fmtMoney(kind.cost * (kind.replicasMatter ? n.replicas : 1))}/mo</p>
                </div>
              );
            })}
          </div>
          {board.wires.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {board.wires.map(w => (
                <button key={w.id} className="chip" onClick={() => setBoard(b => ({ ...b, wires: b.wires.filter(x => x.id !== w.id) }))}>
                  {(kindById[byId.get(w.from)?.kind ?? '']?.name ?? '?')} — {(kindById[byId.get(w.to)?.kind ?? '']?.name ?? '?')} ×
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {shown && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="card space-y-3">
            <h3 className="font-semibold">Load</h3>
            <Bar label="Normal read, after edge" used={shown.originReadNormal} cap={shown.appReadCap} />
            <Bar label="Peak read, after edge" used={shown.originReadPeak} cap={shown.appReadCap} />
            <Bar label="Normal write" used={shown.normalWrite} cap={shown.appWriteCap} />
            <Bar label="Peak write" used={shown.peakWrite} cap={shown.appWriteCap} />
            <Bar label="Normal data read" used={shown.storeReadNormal} cap={shown.storeReadCap} />
            <Bar label="Peak data read" used={shown.storeReadPeak} cap={shown.storeReadCap} />
            <Bar label="Peak data write" used={shown.storeWriteNeed} cap={shown.storeWriteCap} />
            <p className="text-sm">Cost {fmtMoney(shown.monthlyCost)}/mo · budget {fmtMoney(brief.budget)}/mo. Unwired parts are ignored.</p>
          </div>
          <div className="card">
            <h3 className="font-semibold">{result ? (result.passed ? 'Passed production checks' : 'Not production grade') : 'Run is a preview'}</h3>
            {result ? (
              <>
                <p className="mt-1 text-sm text-slate-500">Score {result.score}/100. A pass needs every check, including peak, replicas, and cost.</p>
                <ul className="mt-3 space-y-2 text-sm">
                  {result.checks.map(c => (
                    <li key={c.id} className="border-b border-slate-100 pb-2 dark:border-slate-800">
                      <span className={c.pass ? 'text-green-700 dark:text-green-400' : 'text-red-600 dark:text-red-400'}>{c.pass ? 'Pass' : 'Fail'}</span> · {c.name}
                      <p className="text-slate-500">{c.detail}</p>
                    </li>
                  ))}
                </ul>
                {result.passed && <button className="btn btn-primary mt-3" onClick={() => window.dispatchEvent(new Event('sdd-open-solution'))}>Read the reference</button>}
              </>
            ) : <p className="mt-2 text-sm text-slate-500">Submit to grade redundancy, required parts, peak, normal load, and cost.</p>}
          </div>
        </div>
      )}
    </section>
  );
}
