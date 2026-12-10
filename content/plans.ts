export interface PlanItem { kind: 'problem' | 'incident' | 'drill' | 'mock' | 'concept' | 'ai'; ref: string; note?: string }
export interface Plan { slug: string; title: string; blurb: string; days: { day: string; items: PlanItem[] }[] }
const P = (ref: string, note?: string): PlanItem => ({ kind: 'problem', ref, note });
const I = (ref: string): PlanItem => ({ kind: 'incident', ref });
const C = (ref: string): PlanItem => ({ kind: 'concept', ref });
const D = (note: string): PlanItem => ({ kind: 'drill', ref: 'drills', note });
const M = (note: string): PlanItem => ({ kind: 'mock', ref: 'mock', note });

export const plans: Plan[] = [
  { slug: 'big-tech-2-weeks', title: 'Big-tech interview: 2-week sprint', blurb: 'For a loop in two weeks. Covers the classics, the failure thinking interviewers probe, and three timed mocks.',
    days: [
      { day: 'Day 1', items: [C('caching'), C('consistent-hashing'), D('Estimation drill ×1 and latency numbers'), P('url-shortener')] },
      { day: 'Day 2', items: [C('sharding'), C('replication'), P('rate-limiter'), D('Trade-off cards')] },
      { day: 'Day 3', items: [C('fan-out'), P('news-feed'), I('cloudflare-2019-regex')] },
      { day: 'Day 4', items: [C('message-queues'), P('chat-system'), P('notification-system')] },
      { day: 'Day 5', items: [M('Mock 1 (HLD, Google-style): URL shortener variant or a random pick'), D('What breaks? drill')] },
      { day: 'Day 6', items: [C('geospatial-indexing'), P('ride-hailing'), I('s3-2017-typo')] },
      { day: 'Day 7', items: [C('idempotency'), C('saga-pattern'), P('payment-system'), P('ledger-system')] },
      { day: 'Day 8', items: [P('video-streaming'), C('cdn'), P('file-storage')] },
      { day: 'Day 9', items: [M('Mock 2 (Meta-style, random)'), D('Estimation drill ×2')] },
      { day: 'Day 10', items: [P('parking-lot'), P('lru-cache'), C('solid-patterns'), P('splitwise')] },
      { day: 'Day 11', items: [P('key-value-store'), P('distributed-cache'), C('cap-theorem')] },
      { day: 'Day 12', items: [I('slack-2021-tgw-autoscale'), I('retry-storm-metastable'), P('load-balancer')] },
      { day: 'Day 13', items: [M('Mock 3 (Amazon-style, hard)'), D('Cards and what-breaks review')] },
      { day: 'Day 14', items: [D('Weak areas from dashboard'), C('observability'), M('Light mock or review')] },
    ] },
  { slug: 'staff-production-scale', title: 'Staff-level: production scale and failure', blurb: 'Depth on reliability, operations and trade-offs: incident analysis, migrations and large-scale data systems.',
    days: [
      { day: 'Week 1', items: [I('s3-2017-typo'), I('facebook-2021-backbone-dns'), I('crowdstrike-2024-content-update'), I('fastly-2021-latent-bug')] },
      { day: 'Week 2', items: [P('object-store'), P('key-value-store'), P('message-queue'), P('distributed-lock')] },
      { day: 'Week 3', items: [P('ledger-system'), P('payment-system'), P('stock-exchange'), P('fraud-detection')] },
      { day: 'Week 4', items: [I('gitlab-2017-db-deletion'), I('retry-storm-metastable'), I('cache-stampede-cold-start'), P('metrics-monitoring'), P('distributed-tracing')] },
      { day: 'Week 5', items: [P('feature-flags'), P('ci-cd-system'), P('ab-testing'), M('Two hard mocks with twists')] },
    ] },
  { slug: 'realtime-aerospace', title: 'Real-time / aerospace-style systems', blurb: 'For roles at space, automotive and robotics companies: telemetry, determinism, redundancy, safe rollout.',
    days: [
      { day: 'Week 1', items: [P('telemetry-ingestion'), P('test-stand-archive'), P('mission-control-dashboard')] },
      { day: 'Week 2', items: [P('ota-firmware-update'), I('crowdstrike-2024-content-update'), P('redundant-voting-controller')] },
      { day: 'Week 3', items: [P('launch-abort-system'), P('ground-station-scheduling'), P('constellation-routing')] },
      { day: 'Week 4', items: [P('metrics-monitoring'), P('unique-id-generator'), M('RT mocks with SpaceX-style interviewer'), D('Estimation drills')] },
    ] },
  { slug: 'lld-crash-course', title: 'LLD crash course', blurb: 'Object-oriented design and concurrency rounds in one week.',
    days: [
      { day: 'Day 1', items: [C('solid-patterns'), P('parking-lot'), P('tic-tac-toe')] },
      { day: 'Day 2', items: [P('elevator-system'), P('vending-machine'), P('atm')] },
      { day: 'Day 3', items: [P('lru-cache'), P('cache-eviction-policies'), P('rate-limiter-lld')] },
      { day: 'Day 4', items: [P('connection-pool'), P('thread-pool'), P('priority-task-scheduler')] },
      { day: 'Day 5', items: [P('circuit-breaker'), P('pub-sub'), P('event-bus')] },
      { day: 'Day 6', items: [P('splitwise'), P('bank-account-ledger-lld'), P('spreadsheet-formulas')] },
      { day: 'Day 7', items: [P('chess'), P('in-memory-database'), M('LLD mock')] },
    ] },
  { slug: 'ai-systems', title: 'AI / LLM system design', blurb: 'RAG, agents, inference, evals and safety from the AI guide.',
    days: [
      { day: 'Day 1', items: [{ kind: 'ai', ref: 'q1' }, { kind: 'ai', ref: 'q2' }, { kind: 'ai', ref: 'q5' }] },
      { day: 'Day 2', items: [{ kind: 'ai', ref: 'q11' }, { kind: 'ai', ref: 'q14' }, { kind: 'ai', ref: 'q16' }] },
      { day: 'Day 3', items: [{ kind: 'ai', ref: 'q22' }, { kind: 'ai', ref: 'q24' }, { kind: 'ai', ref: 'q25' }] },
      { day: 'Day 4', items: [{ kind: 'ai', ref: 'q27' }, { kind: 'ai', ref: 'q29' }, { kind: 'ai', ref: 'q71' }] },
      { day: 'Day 5', items: [{ kind: 'ai', ref: 'q47' }, { kind: 'ai', ref: 'q56' }, { kind: 'ai', ref: 'q87' }] },
      { day: 'Day 6', items: [{ kind: 'ai', ref: 'exercise-1' }, { kind: 'ai', ref: 'case-enterprise-rag' }] },
      { day: 'Day 7', items: [{ kind: 'ai', ref: 'guide-answer-frameworks' }, { kind: 'ai', ref: 'exercise-8' }, M('Mock with an AI scenario by describing it aloud')] },
    ] },
];
