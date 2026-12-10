'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  Background,
  BackgroundVariant,
  ConnectionLineType,
  Controls,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type EdgeChangeset,
  type NodeChangeset,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  CaretLeftIcon,
  CaretRightIcon,
  CheckCircleIcon,
  CircleIcon,
  BookmarkSimpleIcon,
  PlayIcon,
  PaperPlaneTiltIcon,
} from '@phosphor-icons/react';
import Link from 'next/link';
import {
  CATALOG,
  fmtMoney,
  fmtRps,
  grade,
  kindById,
  parseBoard,
  parseGrade,
  simulate,
  type Board,
  type Brief,
  type Grade,
  type Placed,
  type Sim,
} from '@/lib/builder';
import { useProgress } from '@/components/ProgressProvider';
import type { Track } from '@/lib/types';
import ComponentNodeView, { type ComponentNode } from './ComponentNode';
import { GROUP_ORDER, visualFor, type VisualGroup } from './kindVisual';
import StudioEdge, { type StudioWire } from './StudioEdge';
import { wireVerdict } from '@/lib/wiring';

export type StudioProblem = {
  slug: string;
  title: string;
  track: Track;
  difficulty: string;
  minutes: number;
  summary: string;
  functional: string[];
  nonFunctional: string[];
  estimation?: string[];
  companies: string[];
  twists?: { text: string; hint: string }[];
  followUps: string[];
};

type StudioSel = { kind: 'node'; id: string } | { kind: 'edge'; id: string } | null;
type BriefTab = 'description' | 'hints' | 'editorial' | 'submissions';
type DockTab = 'run' | 'submission' | 'logs';
type Scenario = 'normal' | 'peak';
type LogLine = { id: string; t: number; text: string };
type Pane = 'brief' | 'inspector' | 'palette';

const nodeTypes = { component: ComponentNodeView };
const edgeTypes = { studio: StudioEdge };
const KIND_MIME = 'application/sysdesign-kind';
const CONNECTION_LINE_STYLE = { stroke: '#f97316', strokeWidth: 1.75 };
const DEFAULT_EDGE_OPTIONS = { type: 'studio' as const };
const DELETE_KEYS = ['Backspace', 'Delete'];
const CARD = { width: 228, height: 60 };

function stampSize(n: ComponentNode, sizes: Map<string, { width: number; height: number }>): ComponentNode {
  const size = sizes.get(n.id) ?? CARD;
  return { ...n, width: size.width, height: size.height, measured: size };
}

function nid(prefix: string): string {
  return prefix + Math.random().toString(36).slice(2, 8);
}

function loadOf(util: number | undefined): ComponentNode['data']['load'] {
  if (util == null) return 'idle';
  if (util > 1) return 'hot';
  if (util > 0.7) return 'warm';
  return 'ok';
}

function toFlowNodes(
  board: Board,
  shown: Sim | null,
  sel: StudioSel,
  sizes: Map<string, { width: number; height: number }>,
): ComponentNode[] {
  return board.nodes.map(n =>
    stampSize(
      {
        id: n.id,
        type: 'component' as const,
        position: { x: n.x, y: n.y },
        selected: sel?.kind === 'node' && sel.id === n.id,
        data: {
          kind: n.kind,
          replicas: n.replicas,
          load: loadOf(shown?.nodeUtil[n.id]),
        },
      },
      sizes,
    ),
  );
}

function toFlowEdges(board: Board, sel: StudioSel): StudioWire[] {
  const kinds = new Map(board.nodes.map(n => [n.id, n.kind]));
  return board.wires.map(w => {
    const verdict = wireVerdict(kinds.get(w.from) ?? '', kinds.get(w.to) ?? '');
    const why = verdict.ok ? undefined : verdict.why;
    const color = why ? '#ef4444' : '#71717a';
    return {
      id: w.id,
      source: w.from,
      target: w.to,
      type: 'studio',
      selected: sel?.kind === 'edge' && sel.id === w.id,
      className: why ? 'invalid' : undefined,
      data: { why },
      markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color },
      style: { stroke: color, strokeWidth: 1.75 },
    };
  });
}

function boardFromNodes(next: ComponentNode[], prev: Board): Board {
  const old = new Map(prev.nodes.map(n => [n.id, n]));
  if (
    next.length === prev.nodes.length &&
    next.every(n => {
      const p = old.get(n.id);
      return p != null && p.x === n.position.x && p.y === n.position.y;
    })
  ) {
    return prev;
  }
  const nodes: Placed[] = next.map(n => {
    const p = old.get(n.id);
    return {
      id: n.id,
      kind: p?.kind ?? n.data.kind,
      x: n.position.x,
      y: n.position.y,
      replicas: p?.replicas ?? n.data.replicas,
    };
  });
  const ids = new Set(nodes.map(n => n.id));
  return { nodes, wires: prev.wires.filter(w => ids.has(w.from) && ids.has(w.to)) };
}

function placedCost(board: Board): number {
  return board.nodes.reduce((sum, n) => {
    const k = kindById[n.kind];
    if (!k) return sum;
    return sum + k.cost * (k.replicasMatter ? n.replicas : 1);
  }, 0);
}

function Bar({ label, used, cap, emphasize }: { label: string; used: number; cap: number; emphasize?: boolean }) {
  const over = used > cap + 1e-6;
  const pct = cap <= 0 ? (used > 0 ? 100 : 0) : Math.min(100, (used / Math.max(cap, 1e-9)) * 100);
  return (
    <div className={emphasize ? 'opacity-100' : 'opacity-80'}>
      <div className="mb-1 flex justify-between font-mono text-[11px] text-zinc-400">
        <span className="text-zinc-300">{label}</span>
        <span>
          {fmtRps(used)} / {fmtRps(cap)}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
        <div
          className={'h-1.5 rounded-full ' + (over ? 'bg-red-500' : 'bg-orange-500')}
          style={{ width: pct + '%' }}
        />
      </div>
    </div>
  );
}

function StudioShell({
  problem,
  brief,
  children,
}: {
  problem: StudioProblem;
  brief: Brief;
  children: React.ReactNode;
}) {
  const { screenToFlowPosition } = useReactFlow<ComponentNode>();
  const measured = useRef(new Map<string, { width: number; height: number }>());
  const progress = useProgress();
  const [board, setBoard] = useState<Board>({ nodes: [], wires: [] });
  const [sel, setSel] = useState<StudioSel>(null);
  const [briefTab, setBriefTab] = useState<BriefTab>('description');
  const [dockTab, setDockTab] = useState<DockTab>('run');
  const [scenario, setScenario] = useState<Scenario>('normal');
  const [filter, setFilter] = useState('');
  const [sim, setSim] = useState<Sim | null>(null);
  const [result, setResult] = useState<Grade | null>(null);
  const [ready, setReady] = useState(false);
  const [editorialOpen, setEditorialOpen] = useState(false);
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [openPane, setOpenPane] = useState<Pane | null>(null);
  const [briefCollapsed, setBriefCollapsed] = useState(false);
  const [inspectorCollapsed, setInspectorCollapsed] = useState(false);

  const log = useCallback((text: string) => {
    setLogs(ls => [{ id: nid('l'), t: Date.now(), text }, ...ls].slice(0, 40));
  }, []);

  useEffect(() => {
    setBoard(parseBoard(localStorage.getItem('sdd-board:' + problem.slug)));
    const g = parseGrade(localStorage.getItem('sdd-grade:' + problem.slug));
    if (g) {
      setResult(g);
      setSim(g.sim);
    }
    setReady(true);
  }, [problem.slug]);

  useEffect(() => {
    if (ready) localStorage.setItem('sdd-board:' + problem.slug, JSON.stringify(board));
  }, [board, ready, problem.slug]);

  useEffect(() => {
    const openIt = () => {
      setEditorialOpen(true);
      setBriefTab('editorial');
    };
    window.addEventListener('sdd-open-solution', openIt);
    return () => window.removeEventListener('sdd-open-solution', openIt);
  }, []);

  const shown = result?.sim ?? sim;
  const nodes = useMemo(() => toFlowNodes(board, shown, sel, measured.current), [board, shown, sel]);
  const edges = useMemo(() => toFlowEdges(board, sel), [board, sel]);
  const selectedNode = sel?.kind === 'node' ? board.nodes.find(n => n.id === sel.id) : undefined;
  const selectedKind = selectedNode ? kindById[selectedNode.kind] : undefined;
  const selectedWire = sel?.kind === 'edge' ? board.wires.find(w => w.id === sel.id) : undefined;
  const selectedWireFrom = selectedWire ? board.nodes.find(n => n.id === selectedWire.from) : undefined;
  const selectedWireTo = selectedWire ? board.nodes.find(n => n.id === selectedWire.to) : undefined;
  const selectedWireVerdict =
    selectedWireFrom && selectedWireTo
      ? wireVerdict(selectedWireFrom.kind, selectedWireTo.kind)
      : null;
  const cost = placedCost(board);
  const overBudget = cost > brief.budget + 0.01;
  const q = filter.trim().toLowerCase();

  const grouped = useMemo(() => {
    const byGroup = new Map<VisualGroup, typeof CATALOG>();
    for (const g of GROUP_ORDER) byGroup.set(g, []);
    for (const k of CATALOG) {
      if (q && !k.name.toLowerCase().includes(q) && !k.blurb.toLowerCase().includes(q)) continue;
      const g = visualFor(k.id).group;
      byGroup.get(g)!.push(k);
    }
    return GROUP_ORDER.map(g => ({ group: g, items: byGroup.get(g)! })).filter(x => x.items.length > 0);
  }, [q]);

  const add = useCallback(
    (kind: string, position?: { x: number; y: number }) => {
      const spec = kindById[kind];
      if (!spec) return;
      const id = nid('n');
      const from = sel?.kind === 'node' ? board.nodes.find(n => n.id === sel.id) : undefined;
      const fallback = from
        ? { x: from.x + 280, y: from.y }
        : {
            x: 80 + (board.nodes.length % 3) * 260,
            y: 80 + Math.floor(board.nodes.length / 3) * 120,
          };
      const node: Placed = {
        id,
        kind,
        x: position?.x ?? fallback.x,
        y: position?.y ?? fallback.y,
        replicas: spec.replicasMatter ? 2 : 1,
      };
      setBoard(b => {
        const from = sel?.kind === 'node' ? sel.id : null;
        const wires =
          from && from !== id && !b.wires.some(w => w.from === from && w.to === id)
            ? [...b.wires, { id: nid('w'), from, to: id }]
            : b.wires;
        return { nodes: [...b.nodes, node], wires };
      });
      setSel({ kind: 'node', id });
      setSim(null);
      setResult(null);
      log('Added ' + spec.name);
    },
    [board.nodes.length, log, sel],
  );

  const onNodesChange = useCallback((changes: NodeChangeset<ComponentNode>) => {
    setBoard(b => {
      const next = changes.applyTo(toFlowNodes(b, null, null, measured.current));
      for (const n of next) {
        const w = n.measured?.width ?? n.width;
        const h = n.measured?.height ?? n.height;
        if (w && h) measured.current.set(n.id, { width: w, height: h });
      }
      return boardFromNodes(next, b);
    });
  }, []);

  const onEdgesChange = useCallback((changes: EdgeChangeset) => {
    setBoard(b => {
      const next = changes.applyTo(toFlowEdges(b, null));
      const ids = new Set(next.map(e => e.id));
      if (ids.size === b.wires.length && b.wires.every(w => ids.has(w.id))) return b;
      return { ...b, wires: b.wires.filter(w => ids.has(w.id)) };
    });
  }, []);

  const onConnect = useCallback(
    (c: Connection) => {
      if (!c.source || !c.target || c.source === c.target) return;
      setBoard(b => {
        if (b.wires.some(w => w.from === c.source && w.to === c.target)) return b;
        log('Wired a path');
        return { ...b, wires: [...b.wires, { id: nid('w'), from: c.source, to: c.target }] };
      });
      setSim(null);
      setResult(null);
    },
    [log],
  );

  const onDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      const kind = e.dataTransfer.getData(KIND_MIME);
      if (!kind) return;
      add(kind, screenToFlowPosition({ x: e.clientX, y: e.clientY }));
    },
    [add, screenToFlowPosition],
  );

  const setReplicas = (id: string, replicas: number) => {
    const next = Math.max(1, Math.min(500, replicas));
    setBoard(b => ({ ...b, nodes: b.nodes.map(n => (n.id === id ? { ...n, replicas: next } : n)) }));
    setSim(null);
    setResult(null);
  };

  const removeSelected = () => {
    if (!sel) return;
    if (sel.kind === 'node') {
      setBoard(b => ({
        nodes: b.nodes.filter(n => n.id !== sel.id),
        wires: b.wires.filter(w => w.from !== sel.id && w.to !== sel.id),
      }));
      log('Removed a component');
    } else {
      setBoard(b => ({ ...b, wires: b.wires.filter(w => w.id !== sel.id) }));
      log('Removed a connection');
    }
    setSel(null);
    setSim(null);
    setResult(null);
  };

  const run = () => {
    const s = simulate(board, brief);
    setSim(s);
    setResult(null);
    setDockTab('run');
    log('Ran ' + scenario + ' load');
  };

  const submit = () => {
    const g = grade(board, brief);
    setSim(g.sim);
    setResult(g);
    setDockTab('submission');
    localStorage.setItem('sdd-grade:' + problem.slug, JSON.stringify(g));
    log(g.passed ? 'Submitted. Passed production checks.' : 'Submitted. Score ' + g.score + '/100.');
    if (g.passed) setEditorialOpen(true);
  };

  const done = progress.done.includes(problem.slug);
  const saved = progress.saved.includes(problem.slug);
  const diffColor =
    problem.difficulty === 'Hard' ? 'text-rose-400' : problem.difficulty === 'Easy' ? 'text-emerald-400' : 'text-orange-400';

  const briefPanel = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 gap-0.5 overflow-x-auto border-b border-zinc-800 px-2 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {(['description', 'hints', 'editorial', 'submissions'] as const).map(tab => {
          const label =
            tab === 'description'
              ? 'Description'
              : tab === 'hints'
                ? problem.twists?.length
                  ? `Hints (${problem.twists.length})`
                  : 'Hints'
                : tab === 'editorial'
                  ? 'Editorial'
                  : 'Submissions';
          return (
            <button
              key={tab}
              onClick={() => setBriefTab(tab)}
              className={
                'shrink-0 whitespace-nowrap rounded-t px-2 py-1.5 text-[11px] transition ' +
                (briefTab === tab ? 'bg-zinc-900 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300')
              }
            >
              {label}
            </button>
          );
        })}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 text-[13px] leading-relaxed text-zinc-300">
        {briefTab === 'description' && (
          <div className="space-y-4">
            <section>
              <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Problem</h3>
              <p>{problem.summary}</p>
            </section>
            <section>
              <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Scale</h3>
              <ul className="space-y-1 font-mono text-[12px] text-zinc-400">
                <li>
                  Normal {fmtRps(brief.workload.normalReadRps)} read, {fmtRps(brief.workload.normalWriteRps)} write
                </li>
                <li>Peak x{brief.workload.peakFactor.toFixed(1)}</li>
                <li>Storage {Math.round(brief.workload.storageGb)} GB</li>
                <li>Budget {fmtMoney(brief.budget)}/mo</li>
              </ul>
              <p className="mt-2 text-[12px] text-zinc-500">{brief.workload.source}</p>
            </section>
            <section>
              <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Requirements</h3>
              <p className="mb-1 text-[12px] font-medium text-zinc-400">Functional</p>
              <ul className="mb-3 list-disc space-y-1 pl-4">
                {problem.functional.map(i => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
              <p className="mb-1 text-[12px] font-medium text-zinc-400">Non-functional</p>
              <ul className="list-disc space-y-1 pl-4">
                {problem.nonFunctional.map(i => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            </section>
            {problem.estimation && (
              <section>
                <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Numbers</h3>
                <ul className="list-disc space-y-1 pl-4">
                  {problem.estimation.map(i => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              </section>
            )}
            {problem.followUps.length > 0 && (
              <section>
                <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Follow-ups</h3>
                <ul className="list-disc space-y-1 pl-4">
                  {problem.followUps.map(i => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
        {briefTab === 'hints' && (
          <div className="space-y-3">
            {problem.twists?.length ? (
              problem.twists.map(t => (
                <details key={t.text} className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
                  <summary className="cursor-pointer text-zinc-200">{t.text}</summary>
                  <p className="mt-2 text-zinc-400">{t.hint}</p>
                </details>
              ))
            ) : (
              <p className="text-zinc-500">No interviewer twists on this problem. Design from the requirements.</p>
            )}
          </div>
        )}
        {briefTab === 'editorial' &&
          (editorialOpen ? (
            <div className="studio-editorial">{children}</div>
          ) : (
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
              <p className="text-zinc-400">Hidden so you design it yourself. Reveal after a passing submit, or peek.</p>
              <button
                className="mt-3 rounded-md border border-zinc-700 px-3 py-1.5 text-zinc-200 transition hover:bg-zinc-800 active:scale-[0.98]"
                onClick={() => setEditorialOpen(true)}
              >
                Reveal reference
              </button>
            </div>
          ))}
        {briefTab === 'submissions' &&
          (result ? (
            <div>
              <p className={result.passed ? 'text-emerald-400' : 'text-red-400'}>
                {result.passed ? 'Passed production checks' : 'Not production grade'} · {result.score}/100
              </p>
              <ul className="mt-3 space-y-2">
                {result.checks.map(c => (
                  <li key={c.id} className="border-b border-zinc-800 pb-2">
                    <span className={c.pass ? 'text-emerald-400' : 'text-red-400'}>{c.pass ? 'Pass' : 'Fail'}</span>
                    <span className="text-zinc-400"> · {c.name}</span>
                    <p className="text-[12px] text-zinc-500">{c.detail}</p>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-zinc-500">No submission yet. Press Submit to grade the board.</p>
          ))}
      </div>
    </div>
  );

  const inspector = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Inspector</h3>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 text-[13px] text-zinc-300">
        {selectedNode && selectedKind ? (
          <div className="space-y-3">
            <div>
              <p className="text-[15px] font-medium text-zinc-100">{selectedKind.name}</p>
              <p className="mt-1 text-[12px] text-zinc-500">{selectedKind.blurb}</p>
            </div>
            {selectedKind.replicasMatter && (
              <label className="block">
                <span className="mb-1 block text-[11px] uppercase tracking-wider text-zinc-500">Replicas</span>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={selectedNode.replicas}
                  aria-label={selectedKind.name + ' replicas'}
                  onChange={e => setReplicas(selectedNode.id, +e.target.value)}
                  className="w-full rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5 font-mono text-zinc-100 outline-none focus:border-orange-500"
                />
              </label>
            )}
            <p className="font-mono text-[12px] text-zinc-400">
              {fmtMoney(selectedKind.cost * (selectedKind.replicasMatter ? selectedNode.replicas : 1))}/mo
            </p>
            {shown && (
              <p className="font-mono text-[12px] text-zinc-400">
                Load {Math.round((shown.nodeUtil[selectedNode.id] ?? 0) * 100)}%
              </p>
            )}
            <button
              onClick={removeSelected}
              className="w-full rounded-md border border-zinc-700 px-3 py-1.5 text-zinc-300 transition hover:bg-zinc-800 active:scale-[0.98]"
            >
              Remove
            </button>
          </div>
        ) : selectedWire ? (
          <div className="space-y-3">
            <p className={selectedWireVerdict && !selectedWireVerdict.ok ? 'text-red-400' : undefined}>
              {kindById[selectedWireFrom?.kind ?? '']?.name ?? 'Unknown'} →{' '}
              {kindById[selectedWireTo?.kind ?? '']?.name ?? 'Unknown'}
            </p>
            {selectedWireVerdict && !selectedWireVerdict.ok ? (
              <p className="text-[12px] leading-snug text-red-400">{selectedWireVerdict.why}</p>
            ) : (
              <p className="text-[12px] text-zinc-500">This hop is a valid request-path direction.</p>
            )}
            <button
              onClick={removeSelected}
              className="w-full rounded-md border border-zinc-700 px-3 py-1.5 text-zinc-300 transition hover:bg-zinc-800 active:scale-[0.98]"
            >
              Remove connection
            </button>
          </div>
        ) : (
          <div className="space-y-3 text-zinc-500">
            <p className="text-zinc-300">Select a component to configure it.</p>
            <ul className="list-disc space-y-2 pl-4 text-[12px]">
              <li>Drag from a component&apos;s right handle to another&apos;s left handle to connect them.</li>
              <li>Select a connection or component and press Backspace to delete it.</li>
              <li>Run a test to see each component&apos;s load.</li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );

  const palettePanel = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-zinc-800 px-3 py-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Components</h3>
        <p className="mt-1 text-[11px] leading-snug text-zinc-500">
          Drag onto the canvas or click to add. Select a component first to connect the new one to it.
        </p>
        <input
          value={filter}
          onChange={e => setFilter(e.target.value)}
          placeholder="Filter..."
          className="mt-2 w-full rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[12px] text-zinc-200 outline-none placeholder:text-zinc-600 focus:border-orange-500"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        {grouped.map(({ group, items }) => (
          <div key={group} className="mb-3">
            <div className="mb-1 flex items-center justify-between px-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">{group}</span>
              <span className="rounded bg-zinc-900 px-1.5 font-mono text-[10px] text-zinc-500">{items.length}</span>
            </div>
            {items.map(k => {
              const vis = visualFor(k.id);
              const Icon = vis.icon;
              return (
                <button
                  key={k.id}
                  draggable
                  title={k.blurb}
                  onDragStart={e => {
                    e.dataTransfer.setData(KIND_MIME, k.id);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onClick={() => add(k.id)}
                  className="mb-0.5 flex w-full items-center gap-2 rounded-md px-1.5 py-1.5 text-left text-[12px] text-zinc-200 transition hover:bg-zinc-900 active:scale-[0.99]"
                >
                  <span className={'flex h-6 w-6 items-center justify-center rounded-md ' + vis.tint}>
                    <Icon size={14} weight="duotone" />
                  </span>
                  <span className="truncate">{k.name}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="dark studio-root relative flex h-[100dvh] w-full flex-col bg-zinc-950 text-zinc-200">
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-zinc-800 bg-zinc-950 px-3">
        <Link href="/problems/" className="flex items-center gap-2 text-[13px] font-semibold tracking-tight text-zinc-100">
          SysDesign Dojo
        </Link>
        <Link href="/problems/" className="hidden text-[13px] text-zinc-500 hover:text-zinc-200 sm:inline">
          Problems
        </Link>
        <div className="hidden h-4 w-px bg-zinc-800 sm:block" />
        <div className="min-w-0 flex-1 truncate text-[13px]">
          <span className="font-medium text-zinc-100">{problem.title}</span>
          <span className={'ml-2 inline-block font-medium ' + diffColor}>{problem.difficulty}</span>
        </div>
        <span className={'hidden font-mono text-[12px] sm:inline ' + (overBudget ? 'text-red-400' : 'text-zinc-400')}>
          {fmtMoney(cost)}/mo of {fmtMoney(brief.budget)}
        </span>
        <select
          value={scenario}
          onChange={e => setScenario(e.target.value as Scenario)}
          className="hidden rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-[12px] text-zinc-200 md:block"
          aria-label="Load scenario"
        >
          <option value="normal">Normal day</option>
          <option value="peak">Peak</option>
        </select>
        <button
          onClick={() => progress.toggleDone(problem.slug)}
          className="hidden rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 md:inline-flex"
          aria-label={done ? 'Completed' : 'Mark complete'}
        >
          {done ? <CheckCircleIcon size={16} weight="fill" className="text-orange-500" /> : <CircleIcon size={16} />}
        </button>
        <button
          onClick={() => progress.toggleSaved(problem.slug)}
          className="hidden rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 md:inline-flex"
          aria-label={saved ? 'Saved' : 'Bookmark'}
        >
          <BookmarkSimpleIcon size={16} weight={saved ? 'fill' : 'regular'} />
        </button>
        <button
          onClick={run}
          className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[12px] text-zinc-100 transition hover:bg-zinc-800 active:scale-[0.98]"
        >
          <PlayIcon size={12} weight="fill" />
          Run
        </button>
        <button
          onClick={submit}
          className="inline-flex items-center gap-1 rounded-md bg-orange-500 px-2.5 py-1 text-[12px] font-medium text-zinc-950 transition hover:bg-orange-400 active:scale-[0.98]"
        >
          <PaperPlaneTiltIcon size={12} weight="fill" />
          Submit
        </button>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside
          className={
            (briefCollapsed ? 'hidden ' : 'hidden xl:flex ') +
            'w-[268px] shrink-0 flex-col border-r border-zinc-800 bg-zinc-950'
          }
        >
          {briefPanel}
        </aside>
        <button
          className="hidden w-5 shrink-0 items-center justify-center border-r border-zinc-800 text-zinc-600 hover:bg-zinc-900 hover:text-zinc-300 xl:flex"
          onClick={() => setBriefCollapsed(c => !c)}
          aria-label={briefCollapsed ? 'Show problem' : 'Hide problem'}
        >
          {briefCollapsed ? <CaretRightIcon size={12} /> : <CaretLeftIcon size={12} />}
        </button>

        <aside className="hidden w-[208px] shrink-0 flex-col border-r border-zinc-800 bg-zinc-950 md:flex">{palettePanel}</aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1">
            {!ready ? (
              <div className="absolute inset-0 bg-zinc-950">
                <div className="absolute inset-8 animate-pulse rounded-xl bg-zinc-900/80" />
              </div>
            ) : (
              <ReactFlow
                className="studio-flow"
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onDrop={onDrop}
                onDragOver={e => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                }}
                onNodeClick={(_, node) => setSel({ kind: 'node', id: node.id })}
                onEdgeClick={(_, edge) => setSel({ kind: 'edge', id: edge.id })}
                onSelectionChange={({ nodes: ns, edges: es }) => {
                  setSel(prev => {
                    const next: StudioSel = ns[0]
                      ? { kind: 'node', id: ns[0].id }
                      : es[0]
                        ? { kind: 'edge', id: es[0].id }
                        : null;
                    if (prev?.kind === next?.kind && (prev === null || (next && prev.id === next.id))) return prev;
                    return next;
                  });
                }}
                connectionLineType={ConnectionLineType.SmoothStep}
                connectionLineStyle={CONNECTION_LINE_STYLE}
                defaultEdgeOptions={DEFAULT_EDGE_OPTIONS}
                fitView
                deleteKeyCode={DELETE_KEYS}
                proOptions={{ hideAttribution: false }}
                minZoom={0.25}
                maxZoom={1.6}
              >
                <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#3f3f46" bgColor="#0c0d10" />
                <Controls showInteractive={false} position="bottom-right" />
                {board.nodes.length === 0 && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <p className="max-w-sm text-center text-[13px] text-zinc-500">
                      Drag a component onto the canvas, or click one in the palette. Wire from the right handle to the
                      left handle.
                    </p>
                  </div>
                )}
              </ReactFlow>
            )}
            <div className="absolute left-2 top-2 flex gap-1 xl:hidden">
              <button
                onClick={() => setOpenPane(p => (p === 'brief' ? null : 'brief'))}
                className="rounded-md border border-zinc-700 bg-zinc-900/90 px-2 py-1 text-[11px] text-zinc-200"
              >
                Problem
              </button>
              <button
                onClick={() => setOpenPane(p => (p === 'palette' ? null : 'palette'))}
                className="rounded-md border border-zinc-700 bg-zinc-900/90 px-2 py-1 text-[11px] text-zinc-200 md:hidden"
              >
                Components
              </button>
              <button
                onClick={() => setOpenPane(p => (p === 'inspector' ? null : 'inspector'))}
                className="rounded-md border border-zinc-700 bg-zinc-900/90 px-2 py-1 text-[11px] text-zinc-200 lg:hidden"
              >
                Inspector
              </button>
            </div>
          </div>

          <div className="flex h-[200px] shrink-0 flex-col border-t border-zinc-800 bg-zinc-950">
            <div className="flex shrink-0 gap-1 border-b border-zinc-800 px-3">
              {(['run', 'submission', 'logs'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setDockTab(tab)}
                  className={
                    'px-3 py-2 text-[12px] capitalize ' +
                    (dockTab === tab
                      ? 'border-b-2 border-orange-500 text-zinc-100'
                      : 'text-zinc-500 hover:text-zinc-300')
                  }
                >
                  {tab === 'run' ? 'Run' : tab === 'submission' ? 'Submission' : 'Logs'}
                </button>
              ))}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
              {dockTab === 'run' &&
                (shown ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Bar
                      label="Normal read, after edge"
                      used={shown.originReadNormal}
                      cap={shown.appReadCap}
                      emphasize={scenario === 'normal'}
                    />
                    <Bar
                      label="Peak read, after edge"
                      used={shown.originReadPeak}
                      cap={shown.appReadCap}
                      emphasize={scenario === 'peak'}
                    />
                    <Bar label="Normal write" used={shown.normalWrite} cap={shown.appWriteCap} emphasize={scenario === 'normal'} />
                    <Bar label="Peak write" used={shown.peakWrite} cap={shown.appWriteCap} emphasize={scenario === 'peak'} />
                    <Bar label="Peak data read" used={shown.storeReadPeak} cap={shown.storeReadCap} emphasize={scenario === 'peak'} />
                    <Bar label="Peak data write" used={shown.storeWriteNeed} cap={shown.storeWriteCap} emphasize={scenario === 'peak'} />
                    <p className="sm:col-span-2 text-[12px] text-zinc-500">
                      Reachable cost {fmtMoney(shown.monthlyCost)}/mo. Unwired parts are ignored by the grader.
                    </p>
                  </div>
                ) : (
                  <p className="text-[13px] text-zinc-500">
                    Pick a test and press Run to simulate traffic through your design. Nodes light up green, amber, or
                    red with load.
                  </p>
                ))}
              {dockTab === 'submission' &&
                (result ? (
                  <div>
                    <p className={'text-[13px] ' + (result.passed ? 'text-emerald-400' : 'text-red-400')}>
                      {result.passed ? 'Passed production checks' : 'Not production grade'} · score {result.score}/100
                    </p>
                    <ul className="mt-2 columns-1 gap-x-6 text-[12px] md:columns-2">
                      {result.checks.map(c => (
                        <li key={c.id} className="mb-1.5 break-inside-avoid">
                          <span className={c.pass ? 'text-emerald-400' : 'text-red-400'}>{c.pass ? 'Pass' : 'Fail'}</span>
                          <span className="text-zinc-400"> · {c.name}</span>
                        </li>
                      ))}
                    </ul>
                    {result.passed && (
                      <button
                        className="mt-2 rounded-md bg-orange-500 px-3 py-1.5 text-[12px] font-medium text-zinc-950 transition hover:bg-orange-400 active:scale-[0.98]"
                        onClick={() => window.dispatchEvent(new Event('sdd-open-solution'))}
                      >
                        Read the reference
                      </button>
                    )}
                  </div>
                ) : (
                  <p className="text-[13px] text-zinc-500">
                    Submit to grade redundancy, required parts, peak, normal load, and cost.
                  </p>
                ))}
              {dockTab === 'logs' &&
                (logs.length ? (
                  <ul className="space-y-1 font-mono text-[12px] text-zinc-400">
                    {logs.map(l => (
                      <li key={l.id}>
                        {new Date(l.t).toLocaleTimeString()} · {l.text}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[13px] text-zinc-500">Actions you take will show up here.</p>
                ))}
            </div>
          </div>
        </div>

        <button
          className="hidden w-5 shrink-0 items-center justify-center border-l border-zinc-800 text-zinc-600 hover:bg-zinc-900 hover:text-zinc-300 xl:flex"
          onClick={() => setInspectorCollapsed(c => !c)}
          aria-label={inspectorCollapsed ? 'Show inspector' : 'Hide inspector'}
        >
          {inspectorCollapsed ? <CaretLeftIcon size={12} /> : <CaretRightIcon size={12} />}
        </button>
        <aside
          className={
            (inspectorCollapsed ? 'hidden ' : 'hidden lg:flex ') +
            'w-[228px] shrink-0 flex-col border-l border-zinc-800 bg-zinc-950'
          }
        >
          {inspector}
        </aside>
      </div>

      {openPane && (
        <div className="absolute inset-0 z-10 bg-zinc-950/70 xl:hidden" onClick={() => setOpenPane(null)}>
          <div
            className="absolute bottom-0 top-12 w-[min(100%,320px)] border-zinc-800 bg-zinc-950 shadow-2xl"
            style={{ [openPane === 'brief' ? 'left' : 'right']: 0, borderLeftWidth: openPane === 'inspector' ? 1 : 0, borderRightWidth: openPane === 'brief' ? 1 : 0 }}
            onClick={e => e.stopPropagation()}
          >
            {openPane === 'brief' ? briefPanel : openPane === 'palette' ? palettePanel : inspector}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProblemStudio(props: {
  problem: StudioProblem;
  brief: Brief;
  children: React.ReactNode;
}) {
  return (
    <ReactFlowProvider>
      <StudioShell {...props} />
    </ReactFlowProvider>
  );
}
