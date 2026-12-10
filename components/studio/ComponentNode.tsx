'use client';

import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { fmtMoney, kindById } from '@/lib/builder';
import { visualFor } from './kindVisual';

export type ComponentNode = Node<
  {
    kind: string;
    replicas: number;
    load: 'idle' | 'ok' | 'warm' | 'hot';
  },
  'component'
>;

const loadRing: Record<ComponentNode['data']['load'], string> = {
  idle: 'border-zinc-700',
  ok: 'border-emerald-500',
  warm: 'border-amber-400',
  hot: 'border-red-500',
};

export default function ComponentNodeView({ data, selected }: NodeProps<ComponentNode>) {
  const kind = kindById[data.kind];
  const vis = visualFor(data.kind);
  const Icon = vis.icon;
  const cost = (kind?.cost ?? 0) * (kind?.replicasMatter ? data.replicas : 1);
  const ring = selected && data.load === 'idle' ? 'border-orange-500' : loadRing[data.load];

  return (
    <div
      className={
        'w-[228px] rounded-xl border bg-zinc-900/95 px-3 py-2.5 shadow-[0_10px_28px_-16px_rgba(0,0,0,0.8)] ' + ring
      }
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!-left-1.5 !h-2.5 !w-2.5 !border !border-zinc-500 !bg-zinc-800"
      />
      <div className="flex items-start gap-2.5">
        <div className={'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ' + vis.tint}>
          <Icon size={16} weight="duotone" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-medium tracking-tight text-zinc-100">{kind?.name ?? data.kind}</div>
          <div className="mt-0.5 truncate font-mono text-[11px] text-zinc-500">
            {kind?.replicasMatter ? data.replicas + 'x' : 'managed'} · {fmtMoney(cost)}/mo
          </div>
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!-right-1.5 !h-2.5 !w-2.5 !border !border-zinc-500 !bg-zinc-800"
      />
    </div>
  );
}
