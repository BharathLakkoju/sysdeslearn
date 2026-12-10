'use client';

import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type Edge,
  type EdgeProps,
} from '@xyflow/react';

export type StudioWire = Edge<{ why?: string }>;

export default function StudioEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  style,
  data,
  interactionWidth,
}: EdgeProps<StudioWire>) {
  const why = data?.why;
  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    ...(why ? { centerY: (sourceY + targetY) / 2 + 36 } : {}),
  });
  const stroke = why ? '#ef4444' : '#71717a';

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        interactionWidth={interactionWidth}
        style={{ ...style, stroke, strokeWidth: 1.75 }}
      />
      {why && (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan pointer-events-auto absolute"
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)` }}
          >
            <div className="group relative">
              <span
                tabIndex={0}
                className="flex h-4 w-4 cursor-help items-center justify-center rounded-full bg-red-500 text-[10px] font-bold leading-none text-white shadow outline-none"
                title={why}
                aria-label={why}
              >
                !
              </span>
              <span
                role="tooltip"
                className="pointer-events-none absolute bottom-full left-1/2 z-[60] mb-1.5 hidden w-[220px] -translate-x-1/2 rounded-md border border-red-500/50 bg-zinc-950 px-2.5 py-1.5 text-left text-[11px] leading-snug text-red-100 shadow-lg group-hover:block group-focus-within:block"
              >
                {why}
              </span>
            </div>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
