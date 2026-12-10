export const PHASES = [
  { key: 'clarify', title: 'Clarify requirements', min: 5, tip: 'Ask about scale, users, read/write mix, consistency, SLAs. Write down scope and non-goals.' },
  { key: 'estimate', title: 'Estimate', min: 5, tip: 'QPS, storage, bandwidth, memory for cache. State assumptions out loud.' },
  { key: 'hld', title: 'High-level design', min: 10, tip: 'APIs, data model, core components and the main data flow. Draw it (Mermaid below).' },
  { key: 'deep', title: 'Deep dive', min: 15, tip: 'Pick the 1-2 hardest parts: sharding, hot keys, ordering, consistency, algorithms.' },
  { key: 'scale', title: 'Scale & failure', min: 7, tip: 'Single points of failure, regional outage, backpressure, retries, monitoring.' },
  { key: 'wrap', title: 'Wrap up', min: 3, tip: 'Summarize trade-offs, what you would build next, what you would monitor.' },
] as const;

export const COMPANIES: Record<string, string> = {
  'Google-style': 'Expect pushback on scalability limits and correctness. Quantify everything.',
  'Meta-style': 'Product-minded, move fast; focus on data modeling, feeds, read/write paths.',
  'Amazon-style': 'Operational excellence: failure modes, monitoring, cost, ownership.',
  'SpaceX-style': 'Reliability and real-time constraints: determinism, redundancy, safe degradation.',
};

export interface GenericTwist { text: string; hint: string }
export const GENERIC_TWISTS: GenericTwist[] = [
  { text: 'Traffic just grew 10x overnight. What breaks first?', hint: 'Find the first bottleneck: DB writes, hot keys, connection limits, queue depth.' },
  { text: 'An entire region is down. What happens to users and data?', hint: 'Failover, replication lag, data loss window (RPO), recovery time (RTO).' },
  { text: 'p99 latency doubled after a deploy. Walk me through diagnosis and rollback.', hint: 'Compare metrics by version, canary, feature flag, dependency latency, GC/CPU.' },
  { text: 'Cost must be cut by 50%. What do you change?', hint: 'Tiered storage, caching, batching, right-sizing, dropping low-value features.' },
  { text: 'A new regulation requires data residency per country. How does your design change?', hint: 'Regional shards, routing by user home region, cross-region reads, deletion.' },
  { text: 'One customer/key is 1000x hotter than the rest.', hint: 'Hot-key splitting, local caches, request coalescing, per-tenant limits.' },
  { text: 'A downstream dependency is slow, not down. What do you do?', hint: 'Timeouts, circuit breaker, bulkheads, retry budget with jitter, load shedding.' },
  { text: 'You discover duplicate processing is happening. How do you make it correct?', hint: 'Idempotency keys, dedupe window, transactional outbox, exactly-once effect.' },
  { text: 'We need to migrate to a new datastore with zero downtime.', hint: 'Dual-write/shadow-read, backfill, verification, gradual cutover, rollback path.' },
  { text: 'Clients retry aggressively during the outage and make it worse.', hint: 'Exponential backoff + jitter, retry budgets, server-side load shedding, queueing.' },
];
