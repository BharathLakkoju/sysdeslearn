import type { Icon } from '@phosphor-icons/react';
import {
  ArchiveIcon,
  BellIcon,
  BroadcastIcon,
  BrainIcon,
  ChartLineIcon,
  ClockIcon,
  CloudIcon,
  CpuIcon,
  CubeIcon,
  DatabaseIcon,
  FlowArrowIcon,
  GaugeIcon,
  GearSixIcon,
  GlobeIcon,
  GraphIcon,
  HardDrivesIcon,
  HashIcon,
  LightningIcon,
  MagnifyingGlassIcon,
  PlugsIcon,
  QueueIcon,
  ShareNetworkIcon,
  ShieldCheckIcon,
  SlidersIcon,
  UserIcon,
  WaveformIcon,
} from '@phosphor-icons/react';

export type VisualGroup = 'Edge' | 'Routing' | 'Compute' | 'Data' | 'Async';

export type KindVisual = {
  group: VisualGroup;
  icon: Icon;
  tint: string;
};

export const GROUP_ORDER: VisualGroup[] = ['Edge', 'Routing', 'Compute', 'Data', 'Async'];

const FALLBACK: KindVisual = { group: 'Compute', icon: CpuIcon, tint: 'bg-zinc-500/15 text-zinc-300' };

export const KIND_VISUAL: Record<string, KindVisual> = {
  client: { group: 'Edge', icon: UserIcon, tint: 'bg-sky-500/15 text-sky-400' },
  dns: { group: 'Edge', icon: GlobeIcon, tint: 'bg-sky-500/15 text-sky-300' },
  cdn: { group: 'Edge', icon: CloudIcon, tint: 'bg-violet-500/15 text-violet-300' },
  lb: { group: 'Routing', icon: FlowArrowIcon, tint: 'bg-emerald-500/15 text-emerald-400' },
  gateway: { group: 'Routing', icon: PlugsIcon, tint: 'bg-emerald-500/15 text-emerald-300' },
  ws: { group: 'Routing', icon: BroadcastIcon, tint: 'bg-teal-500/15 text-teal-300' },
  ratelimit: { group: 'Routing', icon: GaugeIcon, tint: 'bg-orange-500/15 text-orange-300' },
  api: { group: 'Compute', icon: CpuIcon, tint: 'bg-lime-500/15 text-lime-400' },
  worker: { group: 'Compute', icon: GearSixIcon, tint: 'bg-zinc-400/15 text-zinc-300' },
  auth: { group: 'Compute', icon: ShieldCheckIcon, tint: 'bg-teal-500/15 text-teal-400' },
  scheduler: { group: 'Compute', icon: ClockIcon, tint: 'bg-zinc-400/15 text-zinc-200' },
  notify: { group: 'Compute', icon: BellIcon, tint: 'bg-rose-500/15 text-rose-300' },
  idgen: { group: 'Compute', icon: HashIcon, tint: 'bg-lime-500/15 text-lime-300' },
  ml: { group: 'Compute', icon: BrainIcon, tint: 'bg-fuchsia-500/15 text-fuchsia-300' },
  config: { group: 'Compute', icon: SlidersIcon, tint: 'bg-zinc-400/15 text-zinc-300' },
  cache: { group: 'Data', icon: LightningIcon, tint: 'bg-amber-500/15 text-amber-400' },
  sql: { group: 'Data', icon: DatabaseIcon, tint: 'bg-blue-500/15 text-blue-400' },
  nosql: { group: 'Data', icon: HardDrivesIcon, tint: 'bg-indigo-500/15 text-indigo-300' },
  object: { group: 'Data', icon: ArchiveIcon, tint: 'bg-orange-500/15 text-orange-400' },
  search: { group: 'Data', icon: MagnifyingGlassIcon, tint: 'bg-cyan-500/15 text-cyan-400' },
  tsdb: { group: 'Data', icon: ChartLineIcon, tint: 'bg-blue-500/15 text-blue-300' },
  graph: { group: 'Data', icon: ShareNetworkIcon, tint: 'bg-indigo-500/15 text-indigo-200' },
  vector: { group: 'Data', icon: GraphIcon, tint: 'bg-cyan-500/15 text-cyan-300' },
  analytics: { group: 'Data', icon: CubeIcon, tint: 'bg-amber-500/15 text-amber-300' },
  queue: { group: 'Async', icon: QueueIcon, tint: 'bg-rose-500/15 text-rose-400' },
  stream: { group: 'Async', icon: WaveformIcon, tint: 'bg-fuchsia-500/15 text-fuchsia-300' },
};

export function visualFor(kind: string): KindVisual {
  return KIND_VISUAL[kind] ?? FALLBACK;
}
