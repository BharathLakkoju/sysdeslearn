export interface EstQ { id: string; q: string; value: number; unit: string; why: string }
export const estimation: EstQ[] = [
  { id: 'e1', q: '100M DAU, each makes 10 requests per day. Average QPS?', value: 11574, unit: 'QPS', why: '1e9 requests / 86,400 s ≈ 11.6k. Peak is usually 2–3x average.' },
  { id: 'e2', q: '100M new URLs per month. Write QPS?', value: 38, unit: 'QPS', why: '1e8 / (30 × 86,400 s ≈ 2.6e6) ≈ 38. Tiny; the read path is the challenge.' },
  { id: 'e3', q: '500M photos uploaded per day at 2 MB each. Storage per day, in TB?', value: 1000, unit: 'TB/day', why: '5e8 × 2e6 B = 1e15 B = 1,000 TB (1 PB) per day, so about 1.8 EB over 5 years before replication.' },
  { id: 'e4', q: '1B users, 1 KB of profile metadata each. Total size in GB?', value: 1000, unit: 'GB', why: '1e9 × 1e3 B = 1e12 B = 1 TB = 1,000 GB. Fits in a few machines\' memory.' },
  { id: 'e5', q: 'Cache the hottest 20% of 1B profiles at 1 KB each. Memory in GB?', value: 200, unit: 'GB', why: '2e8 × 1 KB = 200 GB: a handful of cache nodes.' },
  { id: 'e6', q: '1M concurrent video streams at 4 Mbps. Egress in Tbps?', value: 4, unit: 'Tbps', why: '1e6 × 4e6 bits/s = 4e12 bits/s. This is why CDNs exist.' },
  { id: 'e7', q: '500M DAU × 40 messages × 100 B. Text storage per day in TB?', value: 2, unit: 'TB/day', why: '5e8 × 40 × 100 B = 2e12 B = 2 TB/day, about 730 TB per year before replication.' },
  { id: 'e8', q: 'A service needs 1M QPS and each server handles 10k QPS. Servers (before redundancy)?', value: 100, unit: 'servers', why: '1e6 / 1e4 = 100. Add headroom (30–50%) and N+1 redundancy per zone.' },
  { id: 'e9', q: 'A stream of 1M events/s at 1 KB each. Throughput in MB/s?', value: 1000, unit: 'MB/s', why: '1e6 × 1 KB = 1 GB/s ≈ 86 TB/day. Needs partitioning over many brokers.' },
  { id: 'e10', q: '500 hours of video uploaded per minute at ~1 GB per hour raw. Raw TB per day?', value: 720, unit: 'TB/day', why: '500 GB/min × 1,440 min = 720 TB/day before transcoding into multiple renditions.' },
  { id: 'e11', q: '10M concurrent WebSocket connections, 10 KB memory each. Memory in GB?', value: 100, unit: 'GB', why: '1e7 × 1e4 B = 100 GB, spread over many gateway nodes (~100k–1M conns per node).' },
  { id: 'e12', q: 'Leaderboard of 100M players, 16 bytes per entry. Memory in GB (one sorted set)?', value: 1.6, unit: 'GB', why: '1e8 × 16 B = 1.6 GB, plus structure overhead of maybe 2–3x. It still fits on one big Redis node.' },
];

export const latency: EstQ[] = [
  { id: 'l1', q: 'Main memory reference, in ms (give a decimal)?', value: 0.0001, unit: 'ms', why: '~100 ns.' },
  { id: 'l2', q: 'SSD random read, in ms?', value: 0.1, unit: 'ms', why: '~100 µs (modern NVMe can be lower).' },
  { id: 'l3', q: 'Round trip within the same data center, in ms?', value: 0.5, unit: 'ms', why: '~0.5 ms.' },
  { id: 'l4', q: 'HDD seek, in ms?', value: 10, unit: 'ms', why: '~10 ms.' },
  { id: 'l5', q: 'Round trip between continents (US ↔ EU/Asia), in ms?', value: 150, unit: 'ms', why: '~100–200 ms, bounded by speed of light in fiber.' },
  { id: 'l6', q: 'Read 1 MB sequentially from SSD, in ms?', value: 1, unit: 'ms', why: '~1 GB/s → about 1 ms.' },
];

export interface FailQ { id: string; problem: string; component: string; q: string; options: string[]; answer: number; why: string }
export const failures: FailQ[] = [
  { id: 'f1', problem: 'url-shortener', component: 'Redis cache', q: 'The Redis cache for redirects loses all data. What should you expect first?', options: ['Redirects fail because the cache is the source of truth', 'Database read load spikes; protect it with coalescing and rate limits', 'Short-code generation stops'], answer: 1, why: 'The cache is derived data. The risk is a stampede on the database, not data loss.' },
  { id: 'f2', problem: 'news-feed', component: 'Fan-out workers', q: 'Fan-out workers fall 30 minutes behind during a celebrity post. What is the right user-facing behavior?', options: ['Block posting until the queue drains', 'Serve feeds as-is and merge celebrity posts at read time (pull) for large accounts', 'Drop the posts from the backlog'], answer: 1, why: 'Hybrid fan-out: for very high follower counts skip push and pull on read. Never block writes or lose posts.' },
  { id: 'f3', problem: 'chat-system', component: 'Chat gateway node', q: 'A gateway holding 500k WebSocket connections crashes. What prevents a reconnect storm from overloading the rest?', options: ['Clients reconnect immediately to guarantee delivery', 'Exponential backoff with jitter on clients plus connection-rate limits at the gateways', 'Increase message TTL'], answer: 1, why: 'Jittered backoff spreads reconnects; messages are not lost since they are stored and synced from last seq.' },
  { id: 'f4', problem: 'payment-system', component: 'External PSP call', q: 'A call to the payment provider times out. What is the correct next step?', options: ['Retry with a new charge request', 'Mark failed and refund the customer', 'Treat the outcome as unknown: retry with the same idempotency key / query status, then reconcile'], answer: 2, why: 'A timeout is not a failure. Idempotency keys and status queries avoid double charges.' },
  { id: 'f5', problem: 'rate-limiter', component: 'Redis cluster', q: 'The rate limiter\'s Redis is unreachable. What is the safe default for most APIs?', options: ['Fail closed: reject all traffic', 'Fail open with local approximate limits and alerts', 'Crash the gateway'], answer: 1, why: 'The limiter protects the system; it should not become a single point of failure. Fail open, use local fallbacks, page someone.' },
  { id: 'f6', problem: 'key-value-store', component: 'One replica', q: 'In a 3-replica quorum store (W=2, R=2), one replica goes down. What happens?', options: ['Reads and writes continue; hinted handoff/repair catch it up later', 'All writes fail', 'Data is lost'], answer: 0, why: 'W+R > N with 2 of 3 alive still satisfies quorum.' },
  { id: 'f7', problem: 'ride-hailing', component: 'Matching service', q: 'Two matching workers offer the same driver to two riders. What design prevents it?', options: ['More workers', 'Atomic state transition on the driver record (AVAILABLE → OFFERED) using compare-and-set', 'Longer timeouts'], answer: 1, why: 'Optimistic concurrency on a single driver state makes the offer exclusive.' },
  { id: 'f8', problem: 'video-streaming', component: 'Transcoding worker', q: 'A worker dies halfway through transcoding a 2-hour video. What design limits the cost?', options: ['Restart the whole video', 'Split into chunks processed independently so only the failed chunk is retried', 'Ignore it'], answer: 1, why: 'Chunked DAG pipelines make jobs retryable and parallel.' },
  { id: 'f9', problem: 'message-queue', component: 'Partition leader', q: 'A partition leader fails. What preserves committed messages?', options: ['Producers keep a copy forever', 'Replicas in the in-sync set; elect a new leader from the ISR (acks=all)', 'Messages are always lost'], answer: 1, why: 'Replication with acks=all and ISR election retains acknowledged messages.' },
  { id: 'f10', problem: 'ticket-booking', component: 'Seat-lock store', q: 'A user holds seats and their app crashes. What releases them?', options: ['Manual support ticket', 'A TTL on the hold, after which seats return to inventory', 'Nothing; they are sold'], answer: 1, why: 'Holds must expire automatically to avoid inventory stranded by abandoned sessions.' },
  { id: 'f11', problem: 'distributed-lock', component: 'Lock holder', q: 'A lock holder pauses (GC) past its lease and another client takes the lock. How do you stay safe?', options: ['Longer leases', 'Fencing tokens validated by the protected resource', 'Hope clocks agree'], answer: 1, why: 'Only a monotonic token checked at the resource protects against delayed writers.' },
  { id: 'f12', problem: 'notification-system', component: 'Email provider', q: 'Your email provider is down. What should happen?', options: ['Drop notifications', 'Retry with backoff, fail over to a secondary provider, and keep the DLQ for later replay', 'Send duplicates through SMS only'], answer: 1, why: 'Provider failover plus durable queues keep at-least-once delivery.' },
];

export interface Card { id: string; front: string; back: string }
export const cards: Card[] = [
  { id: 'c1', front: 'Fan-out on write vs on read: when does each win?', back: 'Write: read-heavy, normal fan-out sizes, low read latency. Read: celebrities / huge follower counts. Most systems use a hybrid.' },
  { id: 'c2', front: 'SQL vs NoSQL for a new service?', back: 'SQL for relational integrity, ad-hoc queries, transactions. NoSQL (KV/wide-column) for known access patterns, huge scale, simple keys. Many systems use both.' },
  { id: 'c3', front: 'Strong vs eventual consistency?', back: 'Strong for money, inventory, uniqueness. Eventual for feeds, counters, analytics. Say what staleness the product tolerates.' },
  { id: 'c4', front: '301 vs 302 redirect for a URL shortener?', back: '301 is cached by browsers (less load, loses analytics). 302 keeps every click visible.' },
  { id: 'c5', front: 'Cache-aside vs write-through vs write-back?', back: 'Aside: simple, may be stale. Write-through: consistent, slower writes. Write-back: fastest writes, risk of loss on crash.' },
  { id: 'c6', front: 'Token bucket vs sliding window counter?', back: 'Token bucket allows bursts and uses O(1) state. Sliding window counter smooths boundary effects cheaply. Fixed window has edge bursts.' },
  { id: 'c7', front: 'Push (WebSocket) vs pull (polling) for real-time updates?', back: 'Push for low latency and many updates; needs connection management. Polling is simpler and cacheable but wasteful.' },
  { id: 'c8', front: 'Kafka-like log vs traditional queue?', back: 'Log: replayable, many consumer groups, partition ordering, high throughput. Queue: per-message ack, easier work distribution, no replay.' },
  { id: 'c9', front: 'At-least-once vs exactly-once?', back: 'Exactly-once delivery is not practical across systems. Use at-least-once with idempotent consumers or transactional outbox for exactly-once effect.' },
  { id: 'c10', front: 'Monolith vs microservices?', back: 'Monolith: simpler, faster early on. Microservices: team autonomy and independent scaling, with distributed-systems cost. Split along clear boundaries.' },
  { id: 'c11', front: 'Sharding by hash vs by range?', back: 'Hash: even load, no range scans, rebalancing needs consistent hashing. Range: scans, but hot spots on monotonic keys.' },
  { id: 'c12', front: 'Leader-follower vs multi-leader vs leaderless replication?', back: 'Single-leader: simple, write bottleneck. Multi-leader: multi-region writes, conflicts. Leaderless: availability with quorums and repair.' },
  { id: 'c13', front: 'Geohash vs quadtree vs S2/H3?', back: 'Geohash: simple prefixes, edge distortions. Quadtree: adaptive to density. S2/H3: uniform cells, good neighbor queries.' },
  { id: 'c14', front: 'OT vs CRDT for collaborative editing?', back: 'OT: central ordering and transforms. CRDT: commutative merges, offline/P2P, more metadata.' },
  { id: 'c15', front: 'Orchestration vs choreography for sagas?', back: 'Orchestrator: clear flow, central point. Choreography: loose coupling, harder to trace.' },
  { id: 'c16', front: 'Fail open vs fail closed?', back: 'Fail open for protective controls like rate limiters (availability first). Fail closed for authz and payments (safety first).' },
  { id: 'c17', front: 'Batch vs stream processing?', back: 'Batch: simple, high throughput, higher latency. Stream: low latency, windowing/late data complexity. Lambda/Kappa combine them.' },
  { id: 'c18', front: 'Active-passive vs active-active multi-region?', back: 'Active-passive: simpler, failover delay and wasted capacity. Active-active: low latency and resilience, conflict resolution and data-residency complexity.' },
  { id: 'c19', front: 'Vertical vs horizontal scaling?', back: 'Vertical is simple but capped and a single point of failure. Horizontal scales further and adds distribution complexity.' },
  { id: 'c20', front: 'When use a CDN, and push vs pull?', back: 'Static/streaming content with global users. Pull: lazy fill on miss. Push: pre-position known-popular content.' },
  { id: 'c21', front: 'Optimistic vs pessimistic locking?', back: 'Optimistic: low contention, retry on conflict. Pessimistic: high contention, blocks and risks deadlocks and lock leaks.' },
  { id: 'c22', front: 'Bloom filter: what and when?', back: 'Probabilistic set membership: no false negatives, some false positives. Use to avoid expensive lookups (crawler seen-URLs, LSM reads).' },
  { id: 'c23', front: 'Retries: what makes them safe?', back: 'Idempotent operations, exponential backoff with jitter, retry budgets, deadlines, and a single retry layer.' },
  { id: 'c24', front: 'Load balancer L4 vs L7?', back: 'L4: fast, protocol-agnostic. L7: content-aware routing, TLS termination, more CPU.' },
];
