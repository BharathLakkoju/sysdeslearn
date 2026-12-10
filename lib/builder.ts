import type { Difficulty, Problem } from './types';

export const ROLES = ['entry', 'edge', 'app', 'cache', 'sql', 'nosql', 'object', 'queue', 'worker', 'search', 'stream', 'auth'] as const;
export type Role = (typeof ROLES)[number];

export type Kind = {
  id: string;
  name: string;
  group: string;
  blurb: string;
  roles: Role[];
  readRps: number;
  writeRps: number;
  cost: number;
  replicasMatter: boolean;
  writesScale: boolean;
};

export const CATALOG: Kind[] = [
  { id: 'client', name: 'Client', group: 'Edge', blurb: 'Users and devices. Every request path starts here.', roles: ['entry'], readRps: 0, writeRps: 0, cost: 0, replicasMatter: false, writesScale: false },
  { id: 'lb', name: 'Load balancer', group: 'Edge', blurb: 'Spreads traffic across app servers.', roles: ['entry'], readRps: 0, writeRps: 0, cost: 25, replicasMatter: false, writesScale: false },
  { id: 'cdn', name: 'CDN', group: 'Edge', blurb: 'Absorbs public reads, up to 85% of offered reads, limited by its capacity.', roles: ['edge'], readRps: 200_000, writeRps: 0, cost: 120, replicasMatter: true, writesScale: false },
  { id: 'api', name: 'App server', group: 'Compute', blurb: 'Stateless handlers. Instances add read and write capacity.', roles: ['app'], readRps: 800, writeRps: 400, cost: 45, replicasMatter: true, writesScale: true },
  { id: 'worker', name: 'Worker', group: 'Compute', blurb: 'Drains the queue. Does not serve user traffic.', roles: ['worker'], readRps: 0, writeRps: 300, cost: 40, replicasMatter: true, writesScale: true },
  { id: 'auth', name: 'Auth service', group: 'Compute', blurb: 'Sessions and tokens. Presence matters more than product QPS.', roles: ['auth'], readRps: 3_000, writeRps: 500, cost: 30, replicasMatter: true, writesScale: true },
  { id: 'cache', name: 'Cache', group: 'Data', blurb: 'Hot keys. Absorbs up to 90% of reads that reach it, if capacity allows.', roles: ['cache'], readRps: 15_000, writeRps: 8_000, cost: 35, replicasMatter: true, writesScale: true },
  { id: 'sql', name: 'SQL database', group: 'Data', blurb: 'Transactions. Extra replicas add reads. Writes stay on one primary per node.', roles: ['sql'], readRps: 4_000, writeRps: 1_500, cost: 180, replicasMatter: true, writesScale: false },
  { id: 'nosql', name: 'NoSQL store', group: 'Data', blurb: 'Partitioned durable store. Replicas add read and write capacity.', roles: ['nosql'], readRps: 8_000, writeRps: 2_500, cost: 90, replicasMatter: true, writesScale: true },
  { id: 'object', name: 'Object store', group: 'Data', blurb: 'Blobs. Cheap capacity units, not a hot metadata database.', roles: ['object'], readRps: 20_000, writeRps: 4_000, cost: 40, replicasMatter: true, writesScale: true },
  { id: 'search', name: 'Search index', group: 'Data', blurb: 'Queries and autocomplete.', roles: ['search'], readRps: 2_000, writeRps: 500, cost: 110, replicasMatter: true, writesScale: true },
  { id: 'queue', name: 'Queue', group: 'Async', blurb: 'Buffers bursts between app servers and workers.', roles: ['queue'], readRps: 0, writeRps: 10_000, cost: 55, replicasMatter: true, writesScale: true },
  { id: 'stream', name: 'Stream log', group: 'Async', blurb: 'Ordered high-rate events. Also counts as a queue.', roles: ['stream', 'queue'], readRps: 0, writeRps: 50_000, cost: 70, replicasMatter: true, writesScale: true },
  { id: 'dns', name: 'DNS', group: 'Edge', blurb: 'Resolves names to a front door. Draw it. It does not absorb load.', roles: [], readRps: 0, writeRps: 0, cost: 0, replicasMatter: false, writesScale: false },
  { id: 'gateway', name: 'API gateway', group: 'Edge', blurb: 'Auth, routing, and edge policy in front of services. Not a load balancer.', roles: [], readRps: 0, writeRps: 0, cost: 40, replicasMatter: false, writesScale: false },
  { id: 'ws', name: 'WebSocket gateway', group: 'Edge', blurb: 'Holds long-lived connections for chat, presence, and live location.', roles: [], readRps: 0, writeRps: 0, cost: 55, replicasMatter: true, writesScale: false },
  { id: 'ratelimit', name: 'Rate limiter', group: 'Edge', blurb: 'Throttles a key before it reaches the app. Pair it with a cache for counters.', roles: [], readRps: 0, writeRps: 0, cost: 30, replicasMatter: true, writesScale: false },
  { id: 'scheduler', name: 'Scheduler', group: 'Compute', blurb: 'Cron, delayed jobs, and lease renewals off the request path.', roles: [], readRps: 0, writeRps: 0, cost: 35, replicasMatter: true, writesScale: false },
  { id: 'notify', name: 'Notification service', group: 'Compute', blurb: 'Push, email, and SMS fan-out. Draw it next to a queue.', roles: [], readRps: 0, writeRps: 0, cost: 40, replicasMatter: true, writesScale: false },
  { id: 'idgen', name: 'ID generator', group: 'Compute', blurb: 'Hands out unique codes or snowflakes so app servers skip coordination.', roles: [], readRps: 0, writeRps: 5_000, cost: 25, replicasMatter: true, writesScale: true },
  { id: 'ml', name: 'Model server', group: 'Compute', blurb: 'Ranking, embeddings, and inference. Scale replicas with QPS.', roles: [], readRps: 200, writeRps: 0, cost: 90, replicasMatter: true, writesScale: false },
  { id: 'config', name: 'Config service', group: 'Compute', blurb: 'Feature flags, rules, and control-plane settings.', roles: [], readRps: 2_000, writeRps: 50, cost: 20, replicasMatter: true, writesScale: true },
  { id: 'tsdb', name: 'Time-series store', group: 'Data', blurb: 'Metrics, IoT samples, and other append-only series. Counts as NoSQL.', roles: ['nosql'], readRps: 6_000, writeRps: 8_000, cost: 110, replicasMatter: true, writesScale: true },
  { id: 'graph', name: 'Graph store', group: 'Data', blurb: 'Follows, friends, and other edge queries. Counts as NoSQL.', roles: ['nosql'], readRps: 4_000, writeRps: 1_200, cost: 120, replicasMatter: true, writesScale: true },
  { id: 'vector', name: 'Vector index', group: 'Data', blurb: 'Nearest-neighbor search over embeddings. Counts as search.', roles: ['search'], readRps: 1_500, writeRps: 400, cost: 130, replicasMatter: true, writesScale: true },
  { id: 'analytics', name: 'Analytics store', group: 'Data', blurb: 'Click and event warehouse. Draw it. It is not the source of truth.', roles: [], readRps: 3_000, writeRps: 8_000, cost: 80, replicasMatter: true, writesScale: true },
];

export const kindById: Record<string, Kind> = Object.fromEntries(CATALOG.map(k => [k.id, k]));

export type Placed = { id: string; kind: string; x: number; y: number; replicas: number };
export type Wire = { id: string; from: string; to: string };
export type Board = { nodes: Placed[]; wires: Wire[] };

export type Need = { id: string; label: string; anyOf: Role[]; why: string };
export type Workload = {
  normalReadRps: number;
  normalWriteRps: number;
  peakFactor: number;
  storageGb: number;
  source: string;
};
export type Brief = { workload: Workload; needs: Need[]; minReplicas: number; budget: number };
export type Check = { id: string; name: string; pass: boolean; detail: string };
export type Sim = {
  normalRead: number;
  normalWrite: number;
  peakRead: number;
  peakWrite: number;
  originReadNormal: number;
  originReadPeak: number;
  storeReadNormal: number;
  storeReadPeak: number;
  storeWriteNeed: number;
  appReadCap: number;
  appWriteCap: number;
  storeReadCap: number;
  storeWriteCap: number;
  edgeReadCap: number;
  cacheReadCap: number;
  queueWriteCap: number;
  searchReadCap: number;
  streamWriteCap: number;
  monthlyCost: number;
  reachable: string[];
  roles: Role[];
  nodeUtil: Record<string, number>;
};
export type Grade = { sim: Sim; checks: Check[]; passed: boolean; score: number };

const EMPTY: Board = { nodes: [], wires: [] };

export function fmtRps(n: number): string {
  if (!Number.isFinite(n)) return '0/s';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M/s';
  if (n >= 1_000) return (n / 1_000).toFixed(n >= 10_000 ? 0 : 1) + 'k/s';
  return Math.round(n) + '/s';
}

export function fmtMoney(n: number): string {
  return '$' + Math.round(n).toLocaleString('en-US');
}

function units(kind: Kind, replicas: number): number {
  return kind.replicasMatter ? Math.max(1, replicas) : 1;
}

export function reachableIds(board: Board): Set<string> {
  const clients = board.nodes.filter(n => n.kind === 'client').map(n => n.id);
  const adj = new Map<string, string[]>();
  for (const n of board.nodes) adj.set(n.id, []);
  for (const w of board.wires) {
    adj.get(w.from)?.push(w.to);
    adj.get(w.to)?.push(w.from);
  }
  const seen = new Set<string>();
  const q = [...clients];
  while (q.length) {
    const id = q.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const next of adj.get(id) ?? []) if (!seen.has(next)) q.push(next);
  }
  return seen;
}

function absorb(offered: number, cap: number, maxHit: number): number {
  if (offered <= 0) return 0;
  if (cap <= 0) return offered;
  return offered - Math.min(offered * maxHit, cap);
}

export function simulate(board: Board, brief: Brief): Sim {
  const reach = reachableIds(board);
  const roles = new Set<Role>();
  let appReadCap = 0, appWriteCap = 0, edgeReadCap = 0, cacheReadCap = 0;
  let storeReadCap = 0, storeWriteCap = 0, queueWriteCap = 0, searchReadCap = 0, streamWriteCap = 0;
  const cacheIsStore = brief.needs.some(n => n.id === 'store' && n.anyOf.length === 1 && n.anyOf[0] === 'cache');
  const queueIsStore = brief.needs.some(n => n.id === 'store' && n.anyOf.length === 1 && n.anyOf[0] === 'queue');

  for (const node of board.nodes) {
    if (!reach.has(node.id)) continue;
    const kind = kindById[node.kind];
    if (!kind) continue;
    const n = units(kind, node.replicas);
    for (const role of kind.roles) roles.add(role);
    if (kind.id === 'api') {
      appReadCap += kind.readRps * n;
      appWriteCap += kind.writeRps * n;
    }
    if (kind.roles.includes('edge')) edgeReadCap += kind.readRps * n;
    if (kind.roles.includes('cache')) cacheReadCap += kind.readRps * n;
    if (kind.roles.some(r => r === 'sql' || r === 'nosql' || r === 'object')) {
      storeReadCap += kind.readRps * n;
      storeWriteCap += kind.writesScale ? kind.writeRps * n : kind.writeRps;
    }
    if (kind.roles.includes('queue')) queueWriteCap += kind.writesScale ? kind.writeRps * n : kind.writeRps;
    if (kind.roles.includes('stream')) streamWriteCap += kind.writeRps * n;
    if (kind.roles.includes('search')) searchReadCap += kind.readRps * n;
  }
  if (cacheIsStore) {
    storeReadCap = cacheReadCap;
    storeWriteCap = board.nodes.filter(n => reach.has(n.id) && n.kind === 'cache').reduce((s, n) => s + 8_000 * n.replicas, 0);
  }
  if (queueIsStore) {
    storeReadCap = Number.POSITIVE_INFINITY;
    storeWriteCap = queueWriteCap;
  }

  const { normalReadRps: normalRead, normalWriteRps: normalWrite, peakFactor } = brief.workload;
  const peakRead = normalRead * peakFactor;
  const peakWrite = normalWrite * peakFactor;
  const origin = (reads: number) => absorb(reads, edgeReadCap, 0.85);
  const toStore = (originReads: number) => (cacheIsStore ? originReads : absorb(originReads, cacheReadCap, 0.9));
  const originReadNormal = origin(normalRead);
  const originReadPeak = origin(peakRead);
  const storeReadNormal = toStore(originReadNormal);
  const storeReadPeak = toStore(originReadPeak);
  const storeWriteNeed = peakWrite;

  const nodeUtil: Record<string, number> = {};
  for (const node of board.nodes) {
    const kind = kindById[node.kind];
    if (!kind || !reach.has(node.id)) {
      nodeUtil[node.id] = 0;
      continue;
    }
    const n = units(kind, node.replicas);
    const ratios: number[] = [];
    if (kind.id === 'api' && n > 0) ratios.push(originReadPeak / (kind.readRps * n), peakWrite / (kind.writeRps * n));
    if (kind.roles.includes('edge') && kind.readRps * n > 0) ratios.push((peakRead * 0.85) / (kind.readRps * n));
    if (kind.roles.includes('cache') && kind.readRps * n > 0) ratios.push((originReadPeak * 0.9) / (kind.readRps * n));
    if (kind.roles.some(r => r === 'sql' || r === 'nosql' || r === 'object')) {
      const readCap = kind.readRps * n;
      const writeCap = kind.writesScale ? kind.writeRps * n : kind.writeRps;
      if (readCap > 0) ratios.push(storeReadPeak / readCap);
      if (writeCap > 0) ratios.push(storeWriteNeed / writeCap);
    }
    nodeUtil[node.id] = ratios.length ? Math.max(...ratios) : 0;
  }

  return {
    normalRead, normalWrite, peakRead, peakWrite,
    originReadNormal, originReadPeak, storeReadNormal, storeReadPeak, storeWriteNeed,
    appReadCap, appWriteCap, storeReadCap, storeWriteCap, edgeReadCap, cacheReadCap,
    queueWriteCap, searchReadCap, streamWriteCap,
    monthlyCost: monthlyCost(board, brief.workload.storageGb),
    reachable: [...reach],
    roles: [...roles],
    nodeUtil,
  };
}

export function monthlyCost(board: Board, storageGb: number): number {
  let cost = 0;
  let rate = 0;
  const reach = reachableIds(board);
  for (const node of board.nodes) {
    if (!reach.has(node.id)) continue;
    const kind = kindById[node.kind];
    if (!kind) continue;
    cost += kind.cost * units(kind, node.replicas);
    if (kind.roles.includes('object')) rate = Math.max(rate, 0.023);
    if (kind.roles.includes('sql') || kind.roles.includes('nosql')) rate = Math.max(rate, 0.1);
  }
  return cost + storageGb * rate;
}

function hasRole(board: Board, reach: Set<string>, role: Role): boolean {
  return board.nodes.some(n => reach.has(n.id) && kindById[n.kind]?.roles.includes(role));
}

export function grade(board: Board, brief: Brief): Grade {
  const sim = simulate(board, brief);
  const reach = new Set(sim.reachable);
  const checks: Check[] = [];
  const push = (id: string, name: string, pass: boolean, detail: string) => checks.push({ id, name, pass, detail });

  push('client', 'Client starts the path', board.nodes.some(n => n.kind === 'client'), 'Place a Client and wire outward from it. Unwired parts do not count.');
  const stranded = board.nodes.filter(n => !reach.has(n.id));
  push('wired', 'Every part is wired from the client', stranded.length === 0 && board.wires.length >= Math.max(0, board.nodes.length - 1), stranded.length ? `Not on the client path: ${stranded.map(n => kindById[n.kind]?.name ?? n.kind).join(', ')}.` : 'The client can reach every part.');
  push('lb', 'Load balancer in front of the app', board.nodes.some(n => n.kind === 'lb' && reach.has(n.id)), 'A single app address is not a production front door.');

  const appReplicas = board.nodes.filter(n => n.kind === 'api' && reach.has(n.id)).reduce((s, n) => s + n.replicas, 0);
  push('app', 'At least two app instances', appReplicas >= 2, `Reachable app instances: ${appReplicas}.`);

  for (const need of brief.needs) {
    const ok = need.anyOf.some(role => hasRole(board, reach, role));
    push('need-' + need.id, need.label, ok, need.why);
  }

  push('peak-app', 'App tier holds peak load', sim.appReadCap + 1e-6 >= sim.originReadPeak && sim.appWriteCap + 1e-6 >= sim.peakWrite, `Peak after the edge is ${fmtRps(sim.originReadPeak)} read and ${fmtRps(sim.peakWrite)} write. App capacity is ${fmtRps(sim.appReadCap)} read and ${fmtRps(sim.appWriteCap)} write.`);
  push('normal-app', 'App tier holds normal load', sim.appReadCap + 1e-6 >= sim.originReadNormal && sim.appWriteCap + 1e-6 >= sim.normalWrite, `Normal after the edge is ${fmtRps(sim.originReadNormal)} read and ${fmtRps(sim.normalWrite)} write.`);
  push('peak-store', 'Data tier holds peak load', sim.storeReadCap + 1e-6 >= sim.storeReadPeak && sim.storeWriteCap + 1e-6 >= sim.storeWriteNeed, `Peak data need is ${fmtRps(sim.storeReadPeak)} read and ${fmtRps(sim.storeWriteNeed)} write. Data capacity is ${fmtRps(sim.storeReadCap)} read and ${fmtRps(sim.storeWriteCap)} write.`);
  push('normal-store', 'Data tier holds normal load', sim.storeReadCap + 1e-6 >= sim.storeReadNormal && sim.storeWriteCap + 1e-6 >= sim.normalWrite, `Normal data need is ${fmtRps(sim.storeReadNormal)} read and ${fmtRps(sim.normalWrite)} write.`);

  if (brief.needs.some(n => n.anyOf.includes('queue'))) {
    push('cap-queue', 'Queue holds peak writes', sim.queueWriteCap + 1e-6 >= sim.peakWrite, `Queue capacity ${fmtRps(sim.queueWriteCap)} against peak writes ${fmtRps(sim.peakWrite)}.`);
  }
  if (brief.needs.some(n => n.anyOf.includes('search'))) {
    push('cap-search', 'Search holds peak reads', sim.searchReadCap + 1e-6 >= sim.peakRead, `Search capacity ${fmtRps(sim.searchReadCap)} against peak reads ${fmtRps(sim.peakRead)}.`);
  }
  if (brief.needs.some(n => n.anyOf.includes('stream'))) {
    push('cap-stream', 'Stream holds peak writes', sim.streamWriteCap + 1e-6 >= sim.peakWrite, `Stream capacity ${fmtRps(sim.streamWriteCap)} against peak writes ${fmtRps(sim.peakWrite)}.`);
  }

  const short = board.nodes.filter(n => {
    if (!reach.has(n.id)) return false;
    const kind = kindById[n.kind];
    return kind?.replicasMatter && kind.id !== 'cdn' && kind.id !== 'api' && n.replicas < brief.minReplicas;
  });
  push('replicas', `Stateful parts have ${brief.minReplicas}+ replicas`, short.length === 0, short.length ? `Short: ${short.map(n => `${kindById[n.kind]?.name} ×${n.replicas}`).join(', ')}.` : `Each stateful part has at least ${brief.minReplicas} replicas.`);
  push('cost', 'Monthly cost is within budget', sim.monthlyCost <= brief.budget + 0.01, `${fmtMoney(sim.monthlyCost)} against ${fmtMoney(brief.budget)}. The budget is 1.8× a minimal layout that passes these checks. Prices are teaching assumptions, not a cloud invoice.`);

  const passed = checks.every(c => c.pass);
  const score = checks.length ? Math.round((100 * checks.filter(c => c.pass).length) / checks.length) : 0;
  return { sim, checks, passed, score };
}

const ROLE_RULES: { id: string; label: string; role: Role; why: string; when: RegExp }[] = [
  { id: 'edge', label: 'CDN', role: 'edge', why: 'The problem describes media, static files, or edge-cached reads.', when: /\b(cdn|video|streaming|youtube|instagram|bandwidth|egress|image host)\b/ },
  { id: 'cache', label: 'Cache', role: 'cache', why: 'Hot or repeated reads should not all hit the database.', when: /\b(cache|read-heavy|news feed|timeline|leaderboard|session|rate limit)\b/ },
  { id: 'queue', label: 'Queue', role: 'queue', why: 'Async or bursty work needs a buffer.', when: /\b(queue|kafka|async|notification|webhook|fan-out|fanout|worker|event bus)\b/ },
  { id: 'worker', label: 'Worker', role: 'worker', why: 'A queue needs consumers off the request path.', when: /\b(queue|kafka|async|notification|webhook|fan-out|fanout|worker)\b/ },
  { id: 'search', label: 'Search index', role: 'search', why: 'Search or typeahead needs its own index.', when: /\b(search|typeahead|autocomplete|elastic|inverted index)\b/ },
  { id: 'object', label: 'Object store', role: 'object', why: 'Large blobs belong in object storage, not in the database row.', when: /\b(object store|blob|s3|upload|video|image|paste|file storage|media)\b/ },
  { id: 'sql', label: 'SQL database', role: 'sql', why: 'Bookings, payments, or other transactions need a relational store.', when: /\b(transaction|booking|payment|ledger|inventory|sql|acid|seat)\b/ },
  { id: 'stream', label: 'Stream log', role: 'stream', why: 'High-rate telemetry needs an ordered log.', when: /\b(telemetry|clickstream|location update|stream log)\b/ },
  { id: 'auth', label: 'Auth service', role: 'auth', why: 'Login and tokens should not be an afterthought on the app server.', when: /\b(oauth|jwt|sign-in|login)\b/ },
];

function blobOf(p: Pick<Problem, 'title' | 'summary' | 'tags' | 'functional' | 'nonFunctional' | 'estimation'>): string {
  return [p.title, p.summary, ...p.tags, ...p.functional, ...p.nonFunctional, ...(p.estimation ?? [])].join(' ').toLowerCase();
}

export function inferNeeds(p: Pick<Problem, 'title' | 'summary' | 'tags' | 'functional' | 'nonFunctional' | 'estimation'>): Need[] {
  const blob = blobOf(p);
  const title = p.title.toLowerCase();
  const needs: Need[] = [];
  for (const rule of ROLE_RULES) {
    if (rule.when.test(blob)) needs.push({ id: rule.id, label: rule.label, anyOf: [rule.role], why: rule.why });
  }
  const drop = (id: string) => {
    const i = needs.findIndex(n => n.id === id);
    if (i >= 0) needs.splice(i, 1);
  };
  if (/distributed cache|rate limiter/.test(title)) {
    drop('sql');
    drop('store');
    needs.push({ id: 'store', label: 'Cache as the store', anyOf: ['cache'], why: 'This system is the cache. A separate database is not the source of truth.' });
  } else if (/message queue|kafka/.test(title)) {
    drop('sql');
    needs.push({ id: 'store', label: 'Log or queue as the store', anyOf: ['queue'], why: 'This system is the log. Durability is the queue itself.' });
  } else if (/key-value|dynamo/.test(title)) {
    drop('sql');
    needs.push({ id: 'store', label: 'NoSQL store', anyOf: ['nosql'], why: 'The product is a partitioned key-value store.' });
  } else if (!needs.some(n => n.id === 'sql' || n.id === 'object' || n.id === 'store')) {
    needs.push({ id: 'store', label: 'Durable database', anyOf: ['sql', 'nosql'], why: 'Something must remember the data after a process restart.' });
  }
  return needs;
}

function numToken(raw: string, unit?: string): number {
  const n = Number(raw.replace(/,/g, ''));
  const u = (unit ?? '').toLowerCase();
  return n * (u === 'k' ? 1e3 : u === 'm' ? 1e6 : u === 'b' ? 1e9 : 1);
}

function firstRate(text: string, word: string): number | null {
  const re = new RegExp(`([\\d,.]+)\\s*([kmb])?\\s*${word}\\s*\\/\\s*s`, 'i');
  const m = text.match(re);
  return m ? numToken(m[1], m[2]) : null;
}

function storageGbFrom(text: string, difficulty: Difficulty): number {
  const scale: Record<string, number> = { gb: 1, tb: 1e3, pb: 1e6, eb: 1e9 };
  let best = 0;
  for (const m of text.matchAll(/([\d,.]+)\s*(gb|tb|pb|eb)\b(?:\s*\/\s*(day|year|s|sec))?/gi)) {
    const per = (m[3] ?? '').toLowerCase();
    if (per === 's' || per === 'sec') continue;
    let gb = numToken(m[1]) * scale[m[2].toLowerCase()];
    if (per === 'day') gb *= 365;
    best = Math.max(best, gb);
  }
  if (best > 0) return best;
  return difficulty === 'Hard' ? 2_000 : difficulty === 'Medium' ? 400 : 80;
}

export function parseWorkload(p: Pick<Problem, 'estimation' | 'difficulty' | 'summary'>): Workload {
  const text = [...(p.estimation ?? []), p.summary].join(' ; ');
  const reads = firstRate(text, 'reads?') ?? firstRate(text, 'read');
  const writes = firstRate(text, 'writes?') ?? firstRate(text, 'write');
  const generic = text.match(/([\d,.]+)\s*([kmb])?\s*\/\s*s(?:\s*(avg|peak))?/i);
  const dau = text.match(/([\d,.]+)\s*([kmb])?\s*(?:dau|mau|users)/i);
  const storageGb = storageGbFrom(text, p.difficulty);

  let peakFactor = p.difficulty === 'Hard' ? 5 : 3;
  const peak = text.match(/([\d,.]+)\s*([kmb])?\s*\/\s*s\s*peak/i);
  if (reads && peak) peakFactor = Math.min(10, Math.max(2, numToken(peak[1], peak[2]) / reads));

  if (reads && writes) {
    return { normalReadRps: reads, normalWriteRps: writes, peakFactor, storageGb, source: 'Read and write rates were parsed from the estimation text. Peak is a multiple of those rates.' };
  }
  if (reads && generic && !writes) {
    return { normalReadRps: reads, normalWriteRps: Math.max(1, reads / 20), peakFactor, storageGb, source: 'A read rate was parsed from the estimation. Writes are assumed at 1/20 of reads because the text did not state them.' };
  }
  if (dau) {
    const users = numToken(dau[1], dau[2]);
    return {
      normalReadRps: (users * 20) / 86_400,
      normalWriteRps: (users * 2) / 86_400,
      peakFactor,
      storageGb,
      source: 'Derived from a user count in the estimation, using 20 reads and 2 writes per user per day. That ratio is an assumption.',
    };
  }
  const defaults: Record<Difficulty, [number, number]> = { Easy: [80, 15], Medium: [1_500, 150], Hard: [12_000, 800] };
  const [r, w] = defaults[p.difficulty];
  return { normalReadRps: r, normalWriteRps: w, peakFactor, storageGb, source: `The estimation has no QPS, so this uses the ${p.difficulty} practice default.` };
}

function pickKind(roles: Role[]): string {
  const order = ['nosql', 'sql', 'object', 'cache', 'queue', 'stream', 'search', 'worker', 'auth', 'cdn', 'api', 'lb'];
  for (const id of order) {
    const kind = kindById[id];
    if (kind.roles.some(r => roles.includes(r))) return id;
  }
  return 'nosql';
}

export function referenceBoard(brief: Brief): Board {
  const nodes: Placed[] = [];
  const add = (kind: string, replicas: number) => {
    nodes.push({ id: 'r' + nodes.length, kind, x: 24 + (nodes.length % 5) * 150, y: 36 + Math.floor(nodes.length / 5) * 90, replicas });
  };
  const peakRead = brief.workload.normalReadRps * brief.workload.peakFactor;
  const peakWrite = brief.workload.normalWriteRps * brief.workload.peakFactor;
  add('client', 1);
  add('lb', 1);
  const edge = brief.needs.find(n => n.anyOf.includes('edge'));
  let origin = peakRead;
  if (edge) {
    add('cdn', Math.max(1, Math.ceil((peakRead * 0.85) / 200_000)));
    origin = peakRead * 0.15;
  }
  const cacheNeed = brief.needs.find(n => n.anyOf.includes('cache'));
  const cacheIsStore = brief.needs.some(n => n.id === 'store' && n.anyOf.length === 1 && n.anyOf[0] === 'cache');
  if (cacheNeed) {
    const want = cacheIsStore ? Math.max(origin, peakWrite) : origin * 0.9;
    add('cache', Math.max(brief.minReplicas, Math.ceil(want / 15_000)));
  }
  add('api', Math.max(2, Math.ceil(origin / 800), Math.ceil(peakWrite / 400)));
  for (const need of brief.needs) {
    if (need.anyOf.some(r => r === 'edge' || r === 'cache' || r === 'app' || r === 'entry')) continue;
    const kindId = pickKind(need.anyOf);
    const kind = kindById[kindId];
    const readNeed = cacheIsStore ? 0 : cacheNeed ? origin * 0.1 : origin;
    const copies = !kind.writesScale && kind.writeRps > 0 ? Math.max(1, Math.ceil(peakWrite / kind.writeRps)) : 1;
    const readUnits = kind.readRps > 0 ? Math.ceil(readNeed / kind.readRps) : 1;
    const writeUnits = kind.writesScale && kind.writeRps > 0 ? Math.ceil(peakWrite / kind.writeRps) : 1;
    const replicas = kind.replicasMatter ? Math.max(brief.minReplicas, readUnits, writeUnits) : 1;
    for (let c = 0; c < copies; c++) {
      if (!nodes.some(n => n.kind === kindId) || c > 0) add(kindId, replicas);
    }
  }
  const wires: Wire[] = [];
  for (let i = 1; i < nodes.length; i++) wires.push({ id: 'w' + i, from: nodes[i - 1].id, to: nodes[i].id });
  return { nodes, wires };
}

export function derive(p: Pick<Problem, 'title' | 'summary' | 'tags' | 'functional' | 'nonFunctional' | 'estimation' | 'difficulty'>): Brief {
  const workload = parseWorkload(p);
  const needs = inferNeeds(p);
  const blob = blobOf(p);
  const minReplicas = /quorum|consensus|raft/.test(blob) ? 3 : 2;
  const draft: Brief = { workload, needs, minReplicas, budget: 0 };
  const ref = referenceBoard(draft);
  const budget = Math.ceil(monthlyCost(ref, workload.storageGb) * 1.8);
  return { ...draft, budget };
}

export function parseBoard(raw: string | null): Board {
  if (!raw) return EMPTY;
  try {
    const data = JSON.parse(raw) as Partial<Board>;
    if (!data || !Array.isArray(data.nodes) || !Array.isArray(data.wires)) return EMPTY;
    const nodes = data.nodes.filter(n => n && kindById[n.kind] && typeof n.id === 'string').map(n => ({
      id: n.id,
      kind: n.kind,
      x: Number(n.x) || 40,
      y: Number(n.y) || 40,
      replicas: Math.max(1, Math.min(500, Math.round(Number(n.replicas) || 1))),
    }));
    const ids = new Set(nodes.map(n => n.id));
    const wires = data.wires.filter(w => w && ids.has(w.from) && ids.has(w.to) && w.from !== w.to).map(w => ({ id: String(w.id), from: w.from, to: w.to }));
    return { nodes, wires };
  } catch {
    return EMPTY;
  }
}

export function parseGrade(raw: string | null): Grade | null {
  if (!raw) return null;
  try {
    const g = JSON.parse(raw) as Partial<Grade>;
    if (!g || typeof g.passed !== 'boolean' || typeof g.score !== 'number' || !g.sim) return null;
    return g as Grade;
  } catch {
    return null;
  }
}
