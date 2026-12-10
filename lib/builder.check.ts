import { CATALOG, derive, grade, kindById, parseGrade, parseWorkload, referenceBoard, type Board } from './builder';
import type { Problem } from './types';

const fail = (msg: string) => {
  console.error(msg);
  process.exit(1);
};

const base = (over: Partial<Problem>): Problem => ({
  slug: 'fixture', title: 'Design a thing', track: 'HLD', difficulty: 'Easy', companies: [], tags: [], minutes: 45,
  summary: 'Store and fetch records.', functional: ['Create', 'Read'], nonFunctional: ['Durable'],
  diagram: '', deepDives: [], tradeoffs: [], followUps: [], ...over,
});

const empty: Board = { nodes: [], wires: [] };
const easy = derive(base({ estimation: ['1M pastes/day, avg 10 KB → 10 GB/day'] }));
const easyGrade = grade(empty, easy);
if (easyGrade.passed) fail('empty board should fail');
if (easyGrade.checks.some(c => c.id === 'client' && c.pass)) fail('empty board has no client');

const ref = grade(referenceBoard(easy), easy);
if (!ref.passed) fail('reference easy board failed: ' + ref.checks.filter(c => !c.pass).map(c => c.id + ' ' + c.detail).join(' | '));

const hard = derive(base({ difficulty: 'Hard', title: 'Design a video site', tags: ['video', 'cdn'], summary: 'Stream video to many users.', functional: ['Upload video', 'Play video'], estimation: ['1B hours watched'] }));
const hardGrade = grade(referenceBoard(hard), hard);
if (!hardGrade.passed) fail('reference hard board failed: ' + hardGrade.checks.filter(c => !c.pass).map(c => c.id).join(','));
if (!hard.needs.some(n => n.id === 'edge')) fail('video problem should require a CDN');
if (!hard.needs.some(n => n.id === 'object')) fail('video problem should require object storage');

const url = parseWorkload(base({
  estimation: ['100M new URLs/month ≈ 40 writes/s; 100:1 reads ≈ 4,000 reads/s avg, 20k/s peak'],
}));
if (Math.round(url.normalReadRps) !== 4000) fail('expected 4000 reads/s, got ' + url.normalReadRps);
if (Math.round(url.normalWriteRps) !== 40) fail('expected 40 writes/s, got ' + url.normalWriteRps);
if (url.peakFactor < 4) fail('expected peak factor near 5, got ' + url.peakFactor);
const pasteStore = parseWorkload(base({ estimation: ['1M pastes/day, avg 10 KB → 10 GB/day, ~3.6 TB/year'] }));
if (pasteStore.storageGb < 3000) fail('daily GB was treated as the corpus, got ' + pasteStore.storageGb);

const pay = derive(base({ title: 'Design a payment system', tags: ['ledger'], summary: 'Take payments.', functional: ['Pay'] }));
if (!pay.needs.some(n => n.anyOf.includes('sql'))) fail('payment should require SQL');
const nosqlOnly = referenceBoard(pay);
nosqlOnly.nodes = nosqlOnly.nodes.map(n => n.kind === 'sql' ? { ...n, kind: 'nosql' } : n);
if (grade(nosqlOnly, pay).checks.find(c => c.id === 'need-sql')?.pass) fail('nosql should not satisfy a SQL need');

const fat = referenceBoard(easy);
fat.nodes = fat.nodes.map(n => ({ ...n, replicas: n.kind === 'client' || n.kind === 'lb' ? 1 : 400 }));
const fatGrade = grade(fat, easy);
if (fatGrade.checks.find(c => c.id === 'cost')?.pass) fail('400 replicas should blow the budget');

if (parseGrade(null) !== null) fail('null grade should miss');
if (parseGrade('{') !== null) fail('broken json grade should miss');
if (parseGrade(JSON.stringify(easyGrade))?.score !== easyGrade.score) fail('saved grade should round-trip');

const extra = [
  'dns',
  'gateway',
  'ws',
  'ratelimit',
  'scheduler',
  'notify',
  'idgen',
  'ml',
  'config',
  'tsdb',
  'graph',
  'vector',
  'analytics',
];
for (const id of extra) if (!kindById[id]) fail('catalog missing ' + id);
if (new Set(CATALOG.map(k => k.id)).size !== CATALOG.length) fail('duplicate catalog ids');

const gatewayBoard: Board = {
  nodes: [
    { id: 'c', kind: 'client', x: 0, y: 0, replicas: 1 },
    { id: 'g', kind: 'gateway', x: 80, y: 0, replicas: 1 },
    { id: 'a', kind: 'api', x: 160, y: 0, replicas: 2 },
  ],
  wires: [
    { id: 'w1', from: 'c', to: 'g' },
    { id: 'w2', from: 'g', to: 'a' },
  ],
};
if (grade(gatewayBoard, easy).checks.find(c => c.id === 'lb')?.pass) fail('api gateway must not pass the load balancer check');

const searchNeed = derive(base({ title: 'Design search', tags: ['search'], summary: 'Typeahead over documents.', functional: ['Search'] }));
const vectorBoard: Board = {
  nodes: [
    { id: 'c', kind: 'client', x: 0, y: 0, replicas: 1 },
    { id: 'lb', kind: 'lb', x: 80, y: 0, replicas: 1 },
    { id: 'a', kind: 'api', x: 160, y: 0, replicas: 2 },
    { id: 'v', kind: 'vector', x: 240, y: 0, replicas: 2 },
  ],
  wires: [
    { id: 'w1', from: 'c', to: 'lb' },
    { id: 'w2', from: 'lb', to: 'a' },
    { id: 'w3', from: 'a', to: 'v' },
  ],
};
if (!grade(vectorBoard, searchNeed).checks.find(c => c.id === 'need-search')?.pass) fail('vector index should satisfy search');

const kvNeed = derive(base({ title: 'Design a key-value store', tags: ['dynamo'], summary: 'Partitioned kv.', functional: ['Get'] }));
const tsBoard: Board = {
  nodes: [
    { id: 'c', kind: 'client', x: 0, y: 0, replicas: 1 },
    { id: 'lb', kind: 'lb', x: 80, y: 0, replicas: 1 },
    { id: 'a', kind: 'api', x: 160, y: 0, replicas: 2 },
    { id: 't', kind: 'tsdb', x: 240, y: 0, replicas: 2 },
  ],
  wires: [
    { id: 'w1', from: 'c', to: 'lb' },
    { id: 'w2', from: 'lb', to: 'a' },
    { id: 'w3', from: 'a', to: 't' },
  ],
};
if (!grade(tsBoard, kvNeed).checks.find(c => c.id === 'need-store')?.pass) fail('time-series store should satisfy a NoSQL store need');

const analyticsBoard: Board = {
  nodes: [
    { id: 'c', kind: 'client', x: 0, y: 0, replicas: 1 },
    { id: 'lb', kind: 'lb', x: 80, y: 0, replicas: 1 },
    { id: 'a', kind: 'api', x: 160, y: 0, replicas: 2 },
    { id: 'an', kind: 'analytics', x: 240, y: 0, replicas: 2 },
  ],
  wires: [
    { id: 'w1', from: 'c', to: 'lb' },
    { id: 'w2', from: 'lb', to: 'a' },
    { id: 'w3', from: 'a', to: 'an' },
  ],
};
if (grade(analyticsBoard, easy).checks.find(c => c.id === 'need-store')?.pass) fail('analytics store must not count as the source of truth');

console.log('builder checks passed');
console.log('easy budget', easy.budget, 'score', ref.score);
console.log('url workload', url.normalReadRps, url.normalWriteRps, url.peakFactor.toFixed(2));
