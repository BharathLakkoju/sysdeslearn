import type { Problem } from '@/lib/types';
type E = Pick<Problem, 'twists' | 'scaleLadder' | 'failureModes'>;

export const enrich: Record<string, E> = {
  'url-shortener': {
    twists: [
      { text: 'A marketing campaign will send 50x normal redirect traffic for 10 minutes. How do you survive it?', hint: 'CDN/edge cache for 301s on hot codes, cache TTLs, pre-warm, rate limit creation separately.' },
      { text: 'Users report a short link now points to a malicious site. What do you build?', hint: 'Safe-browsing checks at create and periodic rescans, takedown flow, cache purge, interstitial warning.' },
    ],
    scaleLadder: [
      { users: '1K users', breaks: 'Nothing. One DB and one server.', fix: 'Single Postgres, base62 of an auto-increment ID.' },
      { users: '1M users', breaks: 'DB read load and single-server availability.', fix: 'Cache-aside Redis, read replicas, 2+ app servers behind an LB.' },
      { users: '100M users', breaks: 'Single DB write and storage; ID generation coordination.', fix: 'Shard by code, ID ranges leased per app server, KV store.' },
      { users: '1B users', breaks: 'Global latency, hot links, analytics write volume.', fix: 'Multi-region reads, CDN caching, click events through a stream into OLAP.' },
    ],
  },
  'news-feed': {
    twists: [
      { text: 'A user with 80M followers posts. Your fan-out queue is now 2 hours behind. What do you do?', hint: 'Skip push for large accounts, pull and merge at read time, prioritize active followers first.' },
      { text: 'Product wants a ranked (non-chronological) feed. What changes in your architecture?', hint: 'Candidate generation + ranking service with features, per-request scoring, caching of candidates, latency budget.' },
    ],
    scaleLadder: [
      { users: '1K users', breaks: 'Nothing.', fix: 'Query posts from followees with a JOIN, sorted by time.' },
      { users: '1M users', breaks: 'Read-time JOIN becomes slow.', fix: 'Precompute feeds (fan-out on write) into Redis lists.' },
      { users: '100M users', breaks: 'Fan-out write amplification, storage for feeds, celebrity accounts.', fix: 'Hybrid push/pull, capped feed length, async workers, sharded graph.' },
      { users: '1B users', breaks: 'Cross-region latency, ranking cost.', fix: 'Regional feed services, tiered ranking, aggressive caching of hydrated posts.' },
    ],
    failureModes: [{ component: 'Feed cache', question: 'Redis feed cache for a shard is lost. What happens on next feed load?', options: ['Users see empty feeds permanently', 'Rebuild on demand from the posts store for active users (pull path)', 'Posts are deleted'], answer: 1, why: 'The cache is derived. Rebuild lazily and rate-limit rebuilds.' }],
  },
  'chat-system': {
    twists: [
      { text: 'A group with 500,000 members is created. How does your delivery model change?', hint: 'Do not fan out on write per member; store once, notify lightly, clients pull from the conversation log.' },
      { text: 'A region fails over. Users reconnect and see duplicate or missing messages. Fix it.', hint: 'Per-conversation sequence numbers, client dedupe by clientMsgId, sync from last_seq.' },
    ],
    scaleLadder: [
      { users: '1K users', breaks: 'Nothing.', fix: 'One WebSocket server, one DB.' },
      { users: '1M users', breaks: 'Connections per server, routing between servers.', fix: 'Multiple gateways + a session registry; pub/sub between nodes.' },
      { users: '100M users', breaks: 'Message store size and write rate; group fan-out.', fix: 'Partition by conversation in Cassandra-like store; inbox tables; push notifications for offline users.' },
      { users: '1B users', breaks: 'Presence fan-out, multi-region, media.', fix: 'Lazy presence (on demand), regional gateways, CDN + object storage for media.' },
    ],
  },
  'rate-limiter': {
    twists: [
      { text: 'The limiter adds 15 ms at p99 under load. What do you change?', hint: 'Local token cache with periodic sync, batch Redis calls, co-locate, pipeline Lua.' },
      { text: 'A customer is paying for 10x the normal limit and wants it enforced across 3 regions.', hint: 'Regional budgets with periodic rebalancing, eventual global enforcement, accept bounded overage.' },
    ],
    scaleLadder: [
      { users: '1K users', breaks: 'Nothing.', fix: 'In-memory counters in the app.' },
      { users: '1M users', breaks: 'Multiple app servers have different views.', fix: 'Central Redis with atomic INCR/Lua.' },
      { users: '100M users', breaks: 'Redis throughput and hot keys.', fix: 'Shard Redis, local approximate limits, sliding window counter.' },
      { users: '1B users', breaks: 'Cross-region consistency and cost.', fix: 'Hierarchical limits, regional enforcement with global quota sync.' },
    ],
  },
  'ride-hailing': {
    twists: [
      { text: 'A concert ends and 20,000 riders request rides in a 1 km area within 3 minutes.', hint: 'Batch matching, surge pricing, pickup-zone consolidation, queueing with ETA, load shedding.' },
      { text: 'The location service lags by 30 seconds. What are the symptoms and mitigations?', hint: 'Stale locations cause bad matches; add timestamps, discard old points, dead-reckoning, backpressure.' },
    ],
    scaleLadder: [
      { users: '1K users', breaks: 'Nothing.', fix: 'SQL with a distance query.' },
      { users: '1M users', breaks: 'Location write rate and nearby queries.', fix: 'In-memory geo index (Redis GEO/geohash cells).' },
      { users: '100M users', breaks: 'Single geo index, matching latency.', fix: 'Shard by city/region; per-region matching services.' },
      { users: '1B users', breaks: 'Global operations, surge, data volume.', fix: 'Multi-region cells, stream processing for supply/demand, tiered storage for trips.' },
    ],
  },
  'key-value-store': {
    twists: [
      { text: 'A node is slow, not dead. Requests keep timing out on it. What do you do?', hint: 'Hedged requests, adaptive replica selection, gossip failure detection with phi accrual, sloppy quorum.' },
      { text: 'You need to add 30% more nodes with no downtime.', hint: 'Consistent hashing with vnodes, streaming data transfer, throttled rebalancing, read from old until new is caught up.' },
    ],
    scaleLadder: [
      { users: '1K users', breaks: 'Nothing.', fix: 'One node with a WAL.' },
      { users: '1M users', breaks: 'Durability and availability.', fix: '3-way replication, leader-follower.' },
      { users: '100M users', breaks: 'Single-node capacity.', fix: 'Partitioning with consistent hashing and vnodes.' },
      { users: '1B users', breaks: 'Cross-DC latency, repair cost.', fix: 'Multi-DC replication, Merkle-tree anti-entropy, tunable consistency per request.' },
    ],
  },
  'payment-system': {
    twists: [
      { text: 'The PSP returns 200 but your service crashed before recording it. What does the customer see and what do you do?', hint: 'Idempotency key + status query, reconciliation job, ledger events, webhook reconciliation.' },
      { text: 'Finance finds a $12,400 mismatch between your ledger and the bank file. How do you find it?', hint: 'Daily reconciliation by transaction ID, three-way match (internal, PSP, bank), exception queue.' },
    ],
    scaleLadder: [
      { users: '1K users', breaks: 'Nothing.', fix: 'One DB transaction per payment and a payments table.' },
      { users: '1M users', breaks: 'Duplicate charges on retries; PSP timeouts.', fix: 'Idempotency keys, state machine, outbox.' },
      { users: '100M users', breaks: 'Ledger write throughput, hot accounts.', fix: 'Shard ledger by account, batch postings, async settlement.' },
      { users: '1B users', breaks: 'Multi-currency, regional compliance, fraud.', fix: 'Regional ledgers, risk scoring in the path, per-region data residency.' },
    ],
  },
  'video-streaming': {
    twists: [
      { text: 'A live-event video gets 10M concurrent viewers. How do you serve it?', hint: 'CDN with origin shielding, low-latency HLS segments, multi-CDN, pre-warmed edge, request collapsing.' },
      { text: 'Storage cost doubled. What do you cut without hurting viewers?', hint: 'Delete rarely-watched high-bitrate renditions, tier cold content, per-title encoding, better codecs.' },
    ],
    scaleLadder: [
      { users: '1K users', breaks: 'Nothing.', fix: 'Store MP4 in object storage, serve directly.' },
      { users: '1M users', breaks: 'Bandwidth and start-up time.', fix: 'CDN and adaptive bitrate (HLS/DASH).' },
      { users: '100M users', breaks: 'Transcoding throughput, metadata DB.', fix: 'Chunked parallel transcoding, sharded metadata, counters via streams.' },
      { users: '1B users', breaks: 'Egress cost.', fix: 'ISP-embedded caches, popularity-based pre-positioning, regional encoding.' },
    ],
  },
};
