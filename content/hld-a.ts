import { hld } from './helpers';

export const hldA = [
  hld({
    slug: 'url-shortener', title: 'Design a URL Shortener', difficulty: 'Easy',
    companies: ['Google', 'Amazon', 'Microsoft', 'Meta'], tags: ['hashing', 'caching', 'read-heavy', 'id-generation'],
    summary: 'Map long URLs to short aliases and redirect at very high read volume with low latency.',
    functional: ['Create a short URL for a long URL (optional custom alias, optional expiry)', 'Redirect short URL to original URL', 'Basic click analytics'],
    nonFunctional: ['Redirect latency < 50 ms p99', '99.99% availability for redirects', 'Short codes unguessable enough / non-sequential', 'Read:write ratio ~100:1'],
    estimation: ['100M new URLs/month ≈ 40 writes/s; 100:1 reads ≈ 4,000 reads/s avg, 20k/s peak', '5 years × 1.2B URLs × ~500 B ≈ 3 TB of metadata', '7 chars base62 = 62^7 ≈ 3.5 trillion codes — plenty'],
    api: ['POST /v1/urls {longUrl, alias?, expiresAt?} → {shortUrl}', 'GET /{code} → 301/302 Location: longUrl', 'GET /v1/urls/{code}/stats'],
    dataModel: ['urls(code PK, long_url, user_id, created_at, expires_at)', 'clicks(code, ts, country, referrer) — append-only, stream into analytics store'],
    diagram: `flowchart LR
  C[Client] --> LB[Load Balancer]
  LB --> API[Redirect and Create Service]
  API --> CACHE[(Redis Cache)]
  API --> DB[(Sharded KV / SQL)]
  API --> KG[Key Generation Service]
  API --> Q[[Click Event Stream]]
  Q --> AN[(Analytics Store)]`,
    deepDives: [
      { title: 'Generating unique codes', body: 'Options: (1) hash(longUrl) truncated + collision check — simple but collisions need retries; (2) global counter / Snowflake-style ID encoded in base62 — no collisions, but sequential IDs are guessable unless shuffled; (3) pre-generated key pool (Key Generation Service) handing out ranges to app servers — no coordination on the hot path. Range allocation (e.g. each server leases 1M IDs from ZooKeeper/DB) is the usual pragmatic answer.' },
      { title: 'Caching & redirects', body: 'Hot URLs follow a power law, so an LRU Redis cache in front of the DB gives >95% hit rates. Use 302 when you need every click (analytics); 301 lets browsers cache and reduces load but hides clicks.' },
      { title: 'Storage & sharding', body: 'Access is purely by key, so a KV store (DynamoDB/Cassandra) or hash-sharded SQL by code works. Consistent hashing eases resharding.' },
    ],
    tradeoffs: ['301 vs 302 redirect', 'Hash-based vs counter-based code generation', 'SQL vs NoSQL for the mapping table', 'Strong vs eventual consistency on analytics'],
    followUps: ['How do you handle expiry and cleanup?', 'How would you prevent abuse / malicious links?', 'Multi-region deployment?', 'Custom domains per customer?'],
  }),
  hld({
    slug: 'rate-limiter', title: 'Design a Distributed Rate Limiter', difficulty: 'Medium',
    companies: ['Stripe', 'Amazon', 'Cloudflare', 'Uber'], tags: ['algorithms', 'redis', 'api-gateway'],
    summary: 'Throttle requests per user/IP/API key across a fleet of servers without adding noticeable latency.',
    functional: ['Limit requests per key (user, IP, API key) per time window', 'Return 429 with Retry-After', 'Configurable rules per endpoint/tier'],
    nonFunctional: ['< 2 ms added latency', 'Highly available — fail open by default', 'Accurate enough under distributed load'],
    estimation: ['1M RPS across fleet; 10M active keys × ~100 B counters ≈ 1 GB — fits in a Redis cluster'],
    api: ['allow(key, rule) → {allowed, remaining, resetAt}', 'Rules in config service: {match, limit, window, algorithm}'],
    dataModel: ['Token bucket: key → {tokens, lastRefill}', 'Sliding window counter: key:window → count'],
    diagram: `flowchart LR
  C[Client] --> GW[API Gateway with Limiter Middleware]
  GW --> R[(Redis Cluster)]
  GW --> CFG[Rules Config Service]
  GW --> S[Backend Services]`,
    deepDives: [
      { title: 'Algorithms', body: 'Fixed window (simple, boundary bursts), sliding window log (exact, memory heavy), sliding window counter (weighted blend of two windows, great trade-off), token bucket (allows bursts, O(1) state), leaky bucket (smooths output).' },
      { title: 'Atomicity', body: 'Read-modify-write races cause over-admission. Use a Redis Lua script (or INCR with expiry) so check+update is atomic per key.' },
      { title: 'Scaling & failure', body: 'Shard keys by consistent hash. For ultra-low latency use local token caches that sync batches with Redis (approximate). If Redis is down, fail open and alert.' },
    ],
    tradeoffs: ['Accuracy vs latency (local vs centralized counters)', 'Fail open vs fail closed', 'Gateway-level vs per-service limiting'],
    followUps: ['How to rate limit across regions?', 'How to handle hot keys?', 'How to implement quotas that reset monthly?'],
  }),
  hld({
    slug: 'news-feed', title: 'Design a News Feed (Twitter/Facebook)', difficulty: 'Hard',
    companies: ['Meta', 'Twitter/X', 'LinkedIn', 'Google'], tags: ['fan-out', 'timeline', 'ranking', 'caching'],
    summary: 'Show each user a ranked, near-real-time feed of posts from people they follow.',
    functional: ['Post content (text/media)', 'Follow/unfollow', 'View home timeline with pagination', 'Like/comment'],
    nonFunctional: ['Feed load < 200 ms', 'Eventual consistency OK (seconds)', 'Handle celebrities with 100M followers'],
    estimation: ['300M DAU × 10 feed loads = 3B reads/day ≈ 35k/s avg', 'Posts: 100M/day ≈ 1.2k/s; avg fan-out 200 → 240k feed writes/s'],
    api: ['POST /v1/posts', 'GET /v1/feed?cursor=&limit=', 'POST /v1/follow/{userId}'],
    dataModel: ['posts(id, author_id, text, media_refs, ts)', 'follows(follower_id, followee_id)', 'feed_cache: userId → list<postId> (Redis sorted set)'],
    diagram: `flowchart TB
  U[User] --> API[API Gateway]
  API --> PS[Post Service]
  API --> FS[Feed Service]
  PS --> DB[(Posts DB)]
  PS --> K[[Kafka: new-post]]
  K --> FO[Fan-out Workers]
  FO --> GR[(Social Graph)]
  FO --> FC[(Feed Cache Redis)]
  FS --> FC
  FS --> DB
  FS --> RK[Ranking Service]`,
    deepDives: [
      { title: 'Fan-out on write vs read', body: 'Push (write) precomputes feeds: fast reads, expensive for celebrities. Pull (read) merges at read time: cheap writes, slow reads. Hybrid: push for normal users, pull celebrity posts and merge at read time.' },
      { title: 'Feed storage', body: 'Store only post IDs per user in Redis sorted sets (capped at ~800); hydrate content from a post cache. Cold users rebuilt on demand.' },
      { title: 'Ranking', body: 'Start with reverse-chronological; evolve to ML ranking using features like affinity, recency, engagement; run as a separate service on candidate set.' },
    ],
    tradeoffs: ['Push vs pull vs hybrid fan-out', 'Freshness vs ranking cost', 'Memory cost of feed caches'],
    followUps: ['How to handle deletes/edits?', 'How to add ads and recommendations?', 'How to keep feeds consistent when following/unfollowing?'],
  }),
  hld({
    slug: 'chat-system', title: 'Design a Chat System (WhatsApp/Messenger)', difficulty: 'Hard',
    companies: ['Meta', 'Slack', 'Google', 'Uber'], tags: ['websocket', 'presence', 'ordering', 'delivery-guarantees'],
    summary: '1:1 and group messaging with delivery receipts, presence, offline sync and media.',
    functional: ['1:1 and group chat', 'Sent/delivered/read receipts', 'Online presence', 'Offline message sync, multi-device', 'Media sharing'],
    nonFunctional: ['Low-latency delivery (<200 ms online)', 'At-least-once delivery, no loss', 'Per-conversation ordering', 'End-to-end encryption optional'],
    estimation: ['500M DAU × 40 msgs = 20B msgs/day ≈ 230k msgs/s', '100 B/msg → 2 TB/day text'],
    api: ['WebSocket: send{convId, clientMsgId, body}, ack{msgId}, typing', 'GET /v1/conversations/{id}/messages?before='],
    dataModel: ['messages(conv_id, seq, sender, body, ts) partitioned by conv_id', 'inbox(user_id, conv_id, last_seq, unread)', 'session registry: userId → gateway node'],
    diagram: `flowchart LR
  A[Sender] <--> GW1[Chat Gateway 1]
  B[Recipient] <--> GW2[Chat Gateway 2]
  GW1 --> MS[Message Service]
  MS --> DB[(Message Store Cassandra)]
  MS --> SR[(Session Registry Redis)]
  MS --> GW2
  MS --> PN[Push Notification Service]
  MS --> OBJ[(Object Storage for media)]`,
    deepDives: [
      { title: 'Connections', body: 'Long-lived WebSockets terminate at gateway nodes (~1M conns per node tuned). A session registry maps users to gateways so the message service can route.' },
      { title: 'Ordering & idempotency', body: 'Assign a per-conversation monotonically increasing seq in the owning partition. Clients send a clientMsgId to dedupe retries.' },
      { title: 'Groups & offline', body: 'Small groups fan out on write to member inboxes; large groups store once and clients pull. Offline users get push notifications and sync from last_seq on reconnect.' },
    ],
    tradeoffs: ['Fan-out on write vs read for groups', 'Cassandra vs sharded SQL for messages', 'Exactly-once is impractical → at-least-once + dedupe'],
    followUps: ['How would you add E2E encryption?', 'How to implement read receipts at scale?', 'Message search?'],
  }),
  hld({
    slug: 'video-streaming', title: 'Design YouTube / Netflix', difficulty: 'Hard',
    companies: ['Netflix', 'Google', 'Amazon', 'Disney+'], tags: ['cdn', 'transcoding', 'object-storage', 'adaptive-bitrate'],
    summary: 'Upload, process and stream video globally with adaptive quality and instant start.',
    functional: ['Upload video', 'Stream with adaptive bitrate', 'Search & recommendations', 'Views/likes/comments'],
    nonFunctional: ['Start-up < 2 s', 'Global availability', 'Cost-efficient storage and egress'],
    estimation: ['1B hours watched/day; avg 3 Mbps → ~1.3 TB/s egress peak → CDN is mandatory', '500 hrs uploaded/min × multiple renditions'],
    api: ['POST /v1/videos (resumable upload)', 'GET /v1/videos/{id}/manifest.m3u8', 'GET /v1/search?q='],
    dataModel: ['videos(id, owner, title, status, renditions[])', 'Blob storage for chunks, metadata in SQL/NoSQL, counters in Redis'],
    diagram: `flowchart LR
  U[Uploader] --> UP[Upload Service]
  UP --> RAW[(Raw Object Store)]
  RAW --> Q[[Transcode Queue]]
  Q --> TW[Transcoding Workers]
  TW --> ENC[(Encoded Segments Store)]
  ENC --> CDN[CDN Edge]
  V[Viewer] --> CDN
  V --> API[Metadata API]
  API --> DB[(Metadata DB)]`,
    deepDives: [
      { title: 'Transcoding pipeline', body: 'Split into GOP-aligned chunks, transcode in parallel into a bitrate ladder (240p–4K) using DAG workflow; package as HLS/DASH segments with manifests.' },
      { title: 'Delivery', body: 'CDN with tiered caches; popular content pre-positioned (Netflix Open Connect inside ISPs). Player does ABR switching based on throughput/buffer.' },
      { title: 'Metadata & counters', body: 'View counts aggregated via stream processing and written in batches; avoid per-view DB writes.' },
    ],
    tradeoffs: ['Storage cost vs number of renditions', 'Push vs pull CDN', 'Per-title encoding complexity'],
    followUps: ['Live streaming?', 'DRM?', 'Recommendation system?'],
  }),
  hld({
    slug: 'ride-hailing', title: 'Design Uber / Ride Hailing', difficulty: 'Hard',
    companies: ['Uber', 'Lyft', 'Ola', 'Grab'], tags: ['geospatial', 'matching', 'real-time', 'quadtree'],
    summary: 'Match riders with nearby drivers in real time, track trips, and compute fares and ETAs.',
    functional: ['Request ride', 'Match nearest available driver', 'Live location tracking', 'Fare, payment, rating'],
    nonFunctional: ['Match in seconds', 'Handle 1M+ location updates/s', 'No double-assigning a driver'],
    estimation: ['5M drivers sending location every 4 s ≈ 1.25M updates/s', 'Location is ephemeral → keep in memory/Redis'],
    api: ['POST /v1/rides {pickup, dropoff}', 'WS driver location updates', 'POST /v1/rides/{id}/accept'],
    dataModel: ['Geo index: geohash/S2 cell → set of driver IDs (Redis GEO)', 'trips(id, rider, driver, state, fare, route)'],
    diagram: `flowchart LR
  R[Rider App] --> API[API Gateway]
  D[Driver App] --> LOC[Location Service]
  LOC --> GEO[(Geo Index Redis)]
  API --> MATCH[Matching Service]
  MATCH --> GEO
  MATCH --> TRIP[Trip Service]
  TRIP --> DB[(Trips DB)]
  MATCH --> ETA[ETA and Routing Service]
  TRIP --> PAY[Payments]
  MATCH --> N[Notification Service]`,
    deepDives: [
      { title: 'Geospatial indexing', body: 'Geohash, quadtree, or S2/H3 cells. Query the rider’s cell plus neighbors, rank by ETA (road distance), not straight-line.' },
      { title: 'Matching & consistency', body: 'Offer to drivers sequentially or in small batches with timeouts; use a per-driver lock/CAS state machine (AVAILABLE → OFFERED → ON_TRIP) to prevent double assignment.' },
      { title: 'Surge pricing', body: 'Compute supply/demand ratio per cell over sliding windows via stream processing.' },
    ],
    tradeoffs: ['Geohash vs quadtree vs H3', 'Greedy vs batched global matching', 'Update frequency vs battery/cost'],
    followUps: ['Ride pooling?', 'Multi-city sharding?', 'Fraud detection?'],
  }),
  hld({
    slug: 'file-storage', title: 'Design Dropbox / Google Drive', difficulty: 'Medium',
    companies: ['Dropbox', 'Google', 'Microsoft', 'Box'], tags: ['sync', 'chunking', 'dedup', 'object-storage'],
    summary: 'Store files in the cloud and sync them across devices, with sharing and versioning.',
    functional: ['Upload/download', 'Auto-sync across devices', 'Share with permissions', 'Version history'],
    nonFunctional: ['Durability 11 nines', 'Bandwidth-efficient sync', 'Conflict handling'],
    estimation: ['500M users × 10 GB avg ≈ 5 EB logical; dedup & compression reduce physical'],
    api: ['POST /v1/files/upload-session', 'PUT /v1/chunks/{hash}', 'GET /v1/changes?cursor='],
    dataModel: ['files(id, parent, name, version, chunk_hashes[])', 'chunks(hash → blob location, refcount)'],
    diagram: `flowchart LR
  CL[Desktop Client] --> SYNC[Sync Service]
  CL --> BLK[Block Service]
  BLK --> OBJ[(Object Store S3)]
  SYNC --> META[(Metadata DB)]
  SYNC --> NQ[[Notification Queue]]
  NQ --> CL2[Other Devices]`,
    deepDives: [
      { title: 'Chunking & dedup', body: 'Split into ~4 MB content-defined chunks, hash (SHA-256); upload only unseen chunks; delta sync uploads only changed chunks.' },
      { title: 'Sync protocol', body: 'Clients keep a local index; server exposes a changelog cursor; long-poll/WebSocket notifies of changes.' },
      { title: 'Conflicts', body: 'Detect via version vector/base version; keep both as "conflicted copy".' },
    ],
    tradeoffs: ['Fixed vs content-defined chunking', 'Cross-user dedup vs privacy', 'Strong consistency for metadata'],
    followUps: ['Real-time collaborative editing?', 'Cold storage tiers?', 'Client-side encryption?'],
  }),
  hld({
    slug: 'typeahead', title: 'Design Search Autocomplete (Typeahead)', difficulty: 'Medium',
    companies: ['Google', 'Amazon', 'LinkedIn', 'Microsoft'], tags: ['trie', 'top-k', 'caching'],
    summary: 'Return top suggestions for a prefix within tens of milliseconds.',
    functional: ['Top 5-10 suggestions per prefix', 'Personalization/trending optional'],
    nonFunctional: ['< 100 ms end-to-end', 'Very high QPS', 'Suggestions can be minutes-to-hours stale'],
    estimation: ['10B searches/day; each keystroke → query; with debounce ≈ 200k QPS peak'],
    api: ['GET /v1/suggest?q=prefix'],
    dataModel: ['Trie nodes storing top-K completions per node, serialized snapshots', 'Query logs → aggregated counts'],
    diagram: `flowchart LR
  U[User] --> CDN[Edge Cache]
  CDN --> S[Suggest Service]
  S --> T[(In-memory Trie Replicas)]
  L[Search Logs] --> K[[Kafka]]
  K --> AGG[Aggregation Jobs]
  AGG --> B[Trie Builder]
  B --> T`,
    deepDives: [
      { title: 'Data structure', body: 'Trie with top-K precomputed at each node makes lookup O(prefix length). Compress with radix trees; shard by first 2-3 chars or hash of prefix.' },
      { title: 'Freshness', body: 'Offline rebuild periodically (hourly), plus a small real-time layer for trending terms merged at query time.' },
      { title: 'Client side', body: 'Debounce 100-200 ms, cache responses by prefix, cancel in-flight requests.' },
    ],
    tradeoffs: ['Memory vs freshness', 'Sharding by prefix creates hot shards', 'Personalization vs cacheability'],
    followUps: ['Typo tolerance?', 'Multi-language?', 'Filtering offensive terms?'],
  }),
  hld({
    slug: 'web-crawler', title: 'Design a Web Crawler', difficulty: 'Medium',
    companies: ['Google', 'Microsoft', 'Amazon', 'Bing'], tags: ['bfs', 'politeness', 'dedup', 'bloom-filter'],
    summary: 'Crawl billions of pages politely, deduplicate URLs and content, and store for indexing.',
    functional: ['Seed URLs', 'Fetch, parse, extract links', 'Store content', 'Re-crawl by freshness'],
    nonFunctional: ['Scalable & extensible', 'Polite (robots.txt, per-host rate)', 'Robust to traps'],
    estimation: ['1B pages/month ≈ 400 pages/s; 100 KB avg → 100 TB/month'],
    diagram: `flowchart LR
  SEED[Seed URLs] --> FR[URL Frontier]
  FR --> F[Fetchers]
  F --> DNS[DNS Cache]
  F --> P[Parser]
  P --> DD[Content Dedup SimHash]
  DD --> ST[(Content Store)]
  P --> UF[URL Filter and Seen Set]
  UF --> FR`,
    deepDives: [
      { title: 'URL frontier', body: 'Two-level queues: priority (front) and per-host queues (back) to enforce politeness delays. Each fetcher is assigned a set of hosts.' },
      { title: 'Dedup', body: 'URL-seen via Bloom filter / sharded KV; content dedup via checksums or SimHash for near-duplicates.' },
      { title: 'Traps & freshness', body: 'Depth limits, URL pattern caps; adaptive re-crawl by observed change rate.' },
    ],
    tradeoffs: ['BFS vs priority crawl', 'Bloom filter false positives vs memory', 'JS rendering cost'],
    followUps: ['Crawl dynamic pages?', 'Distributed coordination?', 'Prioritizing by PageRank?'],
  }),
  hld({
    slug: 'notification-system', title: 'Design a Notification System', difficulty: 'Medium',
    companies: ['Amazon', 'Uber', 'Meta', 'Airbnb'], tags: ['queue', 'fan-out', 'idempotency', 'multi-channel'],
    summary: 'Deliver push, SMS, email and in-app notifications reliably with preferences and throttling.',
    functional: ['Multi-channel send', 'User preferences & opt-out', 'Templates', 'Scheduling'],
    nonFunctional: ['Soft real-time', 'At-least-once with dedupe', 'Provider failover'],
    estimation: ['10M notifications/min peak during campaigns'],
    diagram: `flowchart LR
  SRC[Producer Services] --> API[Notification API]
  API --> V[Validate and Preferences]
  V --> Q1[[Push Queue]]
  V --> Q2[[SMS Queue]]
  V --> Q3[[Email Queue]]
  Q1 --> W1[Push Workers] --> APNS[APNs / FCM]
  Q2 --> W2[SMS Workers] --> TW[SMS Provider]
  Q3 --> W3[Email Workers] --> ES[Email Provider]
  W1 --> LOG[(Delivery Log)]`,
    deepDives: [
      { title: 'Reliability', body: 'Persist event first, then queue per channel; retries with exponential backoff and DLQ; idempotency key avoids duplicates.' },
      { title: 'Throttling & priority', body: 'Separate queues for OTP/transactional vs marketing; per-user frequency caps; provider rate limits.' },
    ],
    tradeoffs: ['Per-channel queues vs single queue', 'Provider failover complexity'],
    followUps: ['Delivery tracking?', 'Time-zone aware scheduling?'],
  }),
];
