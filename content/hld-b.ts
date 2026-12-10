import { hld } from './helpers';

export const hldB = [
  hld({
    slug: 'pastebin', title: 'Design Pastebin', difficulty: 'Easy', companies: ['Amazon', 'Microsoft'], tags: ['object-storage', 'expiry', 'read-heavy'],
    summary: 'Store text snippets and share them via short links with optional expiry.',
    functional: ['Create paste', 'Read by URL', 'Expiry', 'Optional private/password'], nonFunctional: ['Durable', 'Low-latency reads', 'Handle large pastes (up to 10 MB)'],
    estimation: ['1M pastes/day, avg 10 KB → 10 GB/day, ~3.6 TB/year'],
    diagram: `flowchart LR
  C[Client] --> API[App Servers]
  API --> KG[Key Generator]
  API --> META[(Metadata DB)]
  API --> OBJ[(Object Store)]
  C --> CDN[CDN]
  CDN --> OBJ`,
    deepDives: [{ title: 'Storage split', body: 'Keep metadata in a DB and the body in object storage; CDN-cache public pastes. A cleanup job (or TTL) removes expired items.' }, { title: 'Key generation', body: 'Same as URL shortener: pre-generated key pool or counter + base62.' }],
    tradeoffs: ['Inline DB blob vs object store', 'Lazy vs eager expiry deletion'], followUps: ['Syntax highlighting?', 'Abuse/spam control?'],
  }),
  hld({
    slug: 'distributed-cache', title: 'Design a Distributed Cache', difficulty: 'Medium', companies: ['Amazon', 'Meta', 'Google', 'Twitter/X'], tags: ['consistent-hashing', 'eviction', 'replication'],
    summary: 'An in-memory key-value cache cluster with eviction, replication and horizontal scaling.',
    functional: ['get/set/delete with TTL', 'Eviction (LRU/LFU)', 'Scale out/in'], nonFunctional: ['Sub-ms latency', 'High availability', 'Minimal rebalancing on topology change'],
    diagram: `flowchart LR
  APP[Clients with Smart Library] --> R{Consistent Hash Ring}
  R --> N1[Node 1 Primary]
  R --> N2[Node 2 Primary]
  R --> N3[Node 3 Primary]
  N1 --> R1[Replica]
  N2 --> R2[Replica]
  N3 --> R3[Replica]
  CFG[Config / Gossip] --> APP`,
    deepDives: [{ title: 'Partitioning', body: 'Consistent hashing with virtual nodes spreads load and limits key movement to ~1/N on node add/remove.' }, { title: 'Eviction & stampedes', body: 'LRU via hash map + doubly linked list. Prevent cache stampede with request coalescing, TTL jitter, and probabilistic early refresh.' }, { title: 'Patterns', body: 'Cache-aside, read-through, write-through, write-back — pick per consistency need.' }],
    tradeoffs: ['Write-back speed vs durability', 'Replication cost vs availability', 'Client-side vs proxy routing'], followUps: ['Hot key mitigation?', 'Cache invalidation across regions?'],
  }),
  hld({
    slug: 'key-value-store', title: 'Design a Distributed Key-Value Store (Dynamo)', difficulty: 'Hard', companies: ['Amazon', 'Meta', 'Google'], tags: ['quorum', 'gossip', 'lsm-tree', 'cap'],
    summary: 'A highly available, partitioned, replicated KV store with tunable consistency.',
    functional: ['put/get/delete', 'Scale horizontally', 'Tunable consistency'], nonFunctional: ['Always writable', 'Low latency', 'Eventual consistency by default'],
    diagram: `flowchart TB
  C[Client] --> CO[Coordinator Node]
  CO --> A[Replica A]
  CO --> B[Replica B]
  CO --> D[Replica C]
  A --- G[Gossip Protocol]
  B --- G
  D --- G
  A --> LSM[(Commit Log + Memtable + SSTables)]`,
    deepDives: [{ title: 'Replication & quorum', body: 'N replicas on the ring; W+R>N gives read-your-writes. Sloppy quorum + hinted handoff preserve availability.' }, { title: 'Conflict resolution', body: 'Vector clocks surface concurrent writes; resolve via app logic or last-write-wins. Anti-entropy via Merkle trees.' }, { title: 'Storage engine', body: 'LSM tree: WAL → memtable → SSTables with compaction and Bloom filters.' }],
    tradeoffs: ['AP vs CP', 'LWW data loss vs vector-clock complexity', 'Compaction strategy: size-tiered vs leveled'], followUps: ['Multi-DC replication?', 'Secondary indexes?'],
  }),
  hld({
    slug: 'message-queue', title: 'Design a Distributed Message Queue (Kafka)', difficulty: 'Hard', companies: ['LinkedIn', 'Confluent', 'Uber', 'Amazon'], tags: ['log', 'partitions', 'consumer-groups', 'replication'],
    summary: 'A durable, high-throughput pub/sub log with partitioned topics and consumer groups.',
    functional: ['Produce/consume', 'Topics & partitions', 'Consumer groups with offsets', 'Retention/replay'], nonFunctional: ['Millions msgs/s', 'Durability', 'Per-partition ordering'],
    diagram: `flowchart LR
  P[Producers] --> B1[Broker 1]
  P --> B2[Broker 2]
  P --> B3[Broker 3]
  B1 --- ZK[Controller / Metadata Quorum]
  B2 --- ZK
  B3 --- ZK
  B1 --> CG[Consumer Group]
  B2 --> CG
  B3 --> CG`,
    deepDives: [{ title: 'Append-only log', body: 'Sequential disk writes, zero-copy sendfile, page cache and batching give huge throughput.' }, { title: 'Replication', body: 'Leader/follower per partition with ISR set; acks=all + min.insync.replicas for durability.' }, { title: 'Delivery semantics', body: 'At-most-once, at-least-once (commit after processing), exactly-once via idempotent producer + transactions.' }],
    tradeoffs: ['Latency vs throughput (batching)', 'Partition count vs rebalance cost'], followUps: ['Consumer rebalancing?', 'Schema evolution?'],
  }),
  hld({
    slug: 'ticket-booking', title: 'Design Ticketmaster / BookMyShow', difficulty: 'Medium', companies: ['Ticketmaster', 'BookMyShow', 'Airbnb'], tags: ['concurrency', 'reservations', 'flash-sale'],
    summary: 'Sell limited seats without double booking under extreme burst traffic.',
    functional: ['Browse events', 'Select & hold seats', 'Pay & confirm', 'Release on timeout'], nonFunctional: ['No double booking', 'Handle flash sales', 'Fair queueing'],
    diagram: `flowchart LR
  U[User] --> WR[Virtual Waiting Room]
  WR --> API[Booking API]
  API --> RES[Reservation Service]
  RES --> L[(Seat Lock Redis TTL)]
  RES --> DB[(Orders DB)]
  API --> PAY[Payment Service]
  PAY --> DB`,
    deepDives: [{ title: 'Seat holding', body: 'Temporary hold with TTL (e.g. 5 min) in Redis or a DB row with expires_at; confirm with transactional compare-and-set on seat status.' }, { title: 'Flash sale', body: 'Waiting room admits users at a controlled rate; cache read-only event data on CDN.' }],
    tradeoffs: ['Pessimistic vs optimistic locking', 'Hold duration vs inventory utilization'], followUps: ['Dynamic pricing?', 'Bot prevention?'],
  }),
  hld({
    slug: 'payment-system', title: 'Design a Payment System', difficulty: 'Hard', companies: ['Stripe', 'PayPal', 'Razorpay', 'Amazon'], tags: ['idempotency', 'ledger', 'reconciliation', 'saga'],
    summary: 'Process payments reliably with exactly-once effect, double-entry ledger and reconciliation.',
    functional: ['Pay-in & payout', 'Refunds', 'Webhooks', 'Reconciliation'], nonFunctional: ['Correctness over speed', 'Idempotent APIs', 'Auditability, PCI compliance'],
    diagram: `flowchart LR
  M[Merchant] --> API[Payment API]
  API --> IDEM[(Idempotency Store)]
  API --> PS[Payment Service]
  PS --> PSP[External PSP / Bank]
  PS --> LED[(Double-Entry Ledger)]
  PS --> K[[Event Bus]]
  K --> WH[Webhook Dispatcher]
  K --> REC[Reconciliation Jobs]`,
    deepDives: [{ title: 'Idempotency', body: 'Client supplies an idempotency key; server stores key → result atomically so retries return the same response.' }, { title: 'Ledger', body: 'Append-only double-entry records; balances derived; every transition is an immutable event.' }, { title: 'Failures', body: 'Timeouts to PSP leave state unknown → query status / reconcile; use sagas and outbox pattern.' }],
    tradeoffs: ['Sync vs async confirmation', 'Strong consistency DB vs event-sourcing'], followUps: ['Fraud detection?', 'Multi-currency?'],
  }),
  hld({
    slug: 'leaderboard', title: 'Design a Real-time Leaderboard', difficulty: 'Easy', companies: ['Zynga', 'Amazon', 'Riot'], tags: ['redis', 'sorted-set', 'ranking'],
    summary: 'Show top-N players and a player’s rank in real time for millions of users.',
    functional: ['Update score', 'Top N', 'My rank & neighbors'], nonFunctional: ['Low latency', 'Scale to 100M players'],
    diagram: `flowchart LR
  G[Game Servers] --> API[Score API]
  API --> Z[(Redis Sorted Sets)]
  API --> K[[Score Events]]
  K --> DB[(Persistent Store)]
  C[Clients] --> API2[Leaderboard API] --> Z`,
    deepDives: [{ title: 'Redis ZSET', body: 'ZADD/ZREVRANGE/ZREVRANK are O(log N). For huge scale shard by score range or use approximate rank via buckets.' }, { title: 'Time windows', body: 'Separate keys per day/week/season; expire old keys.' }],
    tradeoffs: ['Exact vs approximate rank', 'Single ZSET vs sharded'], followUps: ['Friends-only leaderboard?', 'Ties?'],
  }),
  hld({
    slug: 'distributed-lock', title: 'Design a Distributed Lock Service', difficulty: 'Hard', companies: ['Google', 'Uber', 'Amazon'], tags: ['consensus', 'fencing', 'leases'],
    summary: 'Mutual exclusion across processes with safety despite crashes and clock drift.',
    functional: ['acquire/release', 'Lease with TTL', 'Renewal'], nonFunctional: ['Safety > liveness', 'Fault tolerant'],
    diagram: `flowchart LR
  A[Client A] --> LS[Lock Service Raft Cluster]
  B[Client B] --> LS
  LS --> L[Leader]
  L --> F1[Follower]
  L --> F2[Follower]
  A --> R[Protected Resource with Fencing Check]`,
    deepDives: [{ title: 'Why Redis SETNX is not enough', body: 'Clock pauses/GC can let an expired holder continue. Use fencing tokens (monotonic) that the resource validates.' }, { title: 'Consensus-backed', body: 'etcd/ZooKeeper/Chubby use Raft/Paxos with leases and ephemeral nodes.' }],
    tradeoffs: ['Redlock vs consensus store', 'Lease length'], followUps: ['Leader election?', 'Read/write locks?'],
  }),
  hld({
    slug: 'metrics-monitoring', title: 'Design a Metrics & Monitoring System', difficulty: 'Medium', companies: ['Datadog', 'Google', 'Uber', 'Netflix'], tags: ['time-series', 'alerting', 'aggregation'],
    summary: 'Collect, store, query and alert on time-series metrics from thousands of services.',
    functional: ['Ingest metrics', 'Query/dashboards', 'Alert rules', 'Retention & downsampling'], nonFunctional: ['Write-heavy', 'Reliable alerting', 'Cost-effective retention'],
    diagram: `flowchart LR
  AG[Agents / Exporters] --> IN[Ingest Gateway]
  IN --> K[[Kafka]]
  K --> TS[(Time-Series DB)]
  TS --> QE[Query Engine] --> DASH[Dashboards]
  K --> ALR[Alert Evaluator] --> NOTIF[Notifications]
  TS --> DS[Downsampler] --> COLD[(Cold Storage)]`,
    deepDives: [{ title: 'TSDB design', body: 'Delta-of-delta + XOR compression (Gorilla); in-memory recent window, blocks on disk; label-indexed inverted index.' }, { title: 'Alerting', body: 'Evaluate rules on streaming windows; dedupe, group, silence; avoid alerting on a broken pipeline (heartbeat/dead-man switch).' }],
    tradeoffs: ['Push vs pull collection', 'High-cardinality labels cost'], followUps: ['Distributed tracing?', 'Anomaly detection?'],
  }),
  hld({
    slug: 'search-engine', title: 'Design a Search Engine / Document Search', difficulty: 'Hard', companies: ['Google', 'Elastic', 'Amazon', 'Microsoft'], tags: ['inverted-index', 'ranking', 'sharding'],
    summary: 'Index large document corpora and serve ranked keyword queries fast.',
    functional: ['Index docs', 'Keyword queries', 'Ranking', 'Filters/facets'], nonFunctional: ['< 200 ms queries', 'Near-real-time indexing'],
    diagram: `flowchart LR
  DOC[Docs / Crawler] --> ING[Indexing Pipeline]
  ING --> SH1[(Shard 1 Inverted Index)]
  ING --> SH2[(Shard 2)]
  Q[Query] --> QP[Query Parser]
  QP --> BR[Broker]
  BR --> SH1
  BR --> SH2
  BR --> RK[Ranker TF-IDF / BM25 / ML]`,
    deepDives: [{ title: 'Inverted index', body: 'term → postings (docId, positions, tf). Compressed with delta + varint; skip lists accelerate intersection.' }, { title: 'Distributed querying', body: 'Document-partitioned shards each return top-K; broker merges. Replicas for throughput.' }],
    tradeoffs: ['Doc- vs term-partitioning', 'Freshness vs segment merge cost'], followUps: ['Spell correction?', 'Semantic/vector search?'],
  }),
  hld({
    slug: 'ad-click-aggregator', title: 'Design an Ad Click Aggregator', difficulty: 'Hard', companies: ['Google', 'Meta', 'Amazon'], tags: ['stream-processing', 'exactly-once', 'lambda-architecture'],
    summary: 'Count ad clicks per ad/time window accurately at massive scale, with fraud and dedupe handling.',
    functional: ['Record clicks', 'Aggregate by ad/minute', 'Query metrics'], nonFunctional: ['Accuracy', 'Late data handling', '10k+ clicks/s'],
    diagram: `flowchart LR
  CL[Click Redirect Service] --> K[[Kafka]]
  K --> FL[Stream Processor Flink]
  FL --> OLAP[(OLAP Store)]
  K --> RAW[(Raw Data Lake)]
  RAW --> BATCH[Batch Reconciliation]
  BATCH --> OLAP
  Q[Dashboards] --> OLAP`,
    deepDives: [{ title: 'Windows & late events', body: 'Tumbling windows with watermarks; allowed lateness; reconciliation batch job corrects the stream results.' }, { title: 'Dedupe', body: 'Click IDs + idempotent sink or windowed dedupe state.' }],
    tradeoffs: ['Lambda vs Kappa', 'Pre-aggregation vs raw querying'], followUps: ['Click fraud?', 'Hot ads skew?'],
  }),
  hld({
    slug: 'food-delivery', title: 'Design Food Delivery (DoorDash/Swiggy)', difficulty: 'Hard', companies: ['DoorDash', 'Swiggy', 'Zomato', 'Uber'], tags: ['geospatial', 'matching', 'order-state-machine'],
    summary: 'Connect customers, restaurants and couriers with accurate ETAs and order tracking.',
    functional: ['Search restaurants', 'Place order', 'Assign courier', 'Live tracking'], nonFunctional: ['Accurate ETA', 'Peak-hour spikes', 'Consistent order state'],
    diagram: `flowchart LR
  C[Customer App] --> API[Gateway]
  API --> CAT[Catalog and Search]
  API --> ORD[Order Service]
  ORD --> PAY[Payment]
  ORD --> REST[Restaurant Tablet]
  ORD --> DISP[Dispatch Service]
  DISP --> GEO[(Courier Geo Index)]
  DISP --> CR[Courier App]
  CR --> TRK[Tracking Service] --> C`,
    deepDives: [{ title: 'Order state machine', body: 'CREATED → ACCEPTED → PREPARING → PICKED_UP → DELIVERED with event sourcing and sagas for payment/refund.' }, { title: 'Dispatch', body: 'Batch assign couriers to orders to minimize total time, considering prep time predictions.' }],
    tradeoffs: ['Greedy vs batched dispatch', 'ETA model accuracy vs complexity'], followUps: ['Surge/peak pricing?', 'Batching multiple orders?'],
  }),
  hld({
    slug: 'maps-navigation', title: 'Design Google Maps', difficulty: 'Hard', companies: ['Google', 'Uber', 'Apple'], tags: ['graph', 'tiles', 'routing', 'a-star'],
    summary: 'Render maps, compute routes and ETAs with live traffic.',
    functional: ['Map tiles', 'Routing', 'ETA with traffic', 'Search places'], nonFunctional: ['Fast tile delivery', 'Routing in < 1 s over continent-scale graphs'],
    diagram: `flowchart LR
  APP[Client] --> CDN[CDN Tiles]
  APP --> RT[Routing Service]
  RT --> G[(Hierarchical Road Graph)]
  RT --> TR[Traffic Service]
  PROBE[GPS Probes] --> K[[Stream]] --> TR
  APP --> PL[Places Search]`,
    deepDives: [{ title: 'Routing at scale', body: 'Plain Dijkstra is too slow; use contraction hierarchies / hub labels / A* with landmarks; partition graph into regions.' }, { title: 'Tiles', body: 'Pre-render raster/vector tiles by zoom level, serve through CDN with versioned URLs.' }],
    tradeoffs: ['Precompute vs live traffic', 'Raster vs vector tiles'], followUps: ['Offline maps?', 'Map matching?'],
  }),
  hld({
    slug: 'top-k', title: 'Design Top-K Heavy Hitters', difficulty: 'Medium', companies: ['Google', 'Twitter/X', 'Amazon'], tags: ['count-min-sketch', 'streaming', 'heap'],
    summary: 'Find the top K most frequent items (videos, hashtags) in a stream over time windows.',
    functional: ['Top K per window', 'Approximate OK'], nonFunctional: ['Low memory', 'Real-time-ish'],
    diagram: `flowchart LR
  EV[Events] --> K[[Kafka partitions]]
  K --> W1[Local Counters CMS + Heap]
  K --> W2[Local Counters CMS + Heap]
  W1 --> M[Merge Service]
  W2 --> M
  M --> STORE[(Top-K Store)] --> API[Query API]`,
    deepDives: [{ title: 'Count-Min Sketch', body: 'Fixed memory frequency estimate with one-sided error; pair with a min-heap of size K.' }, { title: 'Windows', body: 'Sliding windows via bucketed sub-windows; merge per-partition top-K lists.' }],
    tradeoffs: ['Exact vs approximate', 'Merge accuracy across partitions'], followUps: ['Time-decayed top-K?'],
  }),
  hld({
    slug: 'unique-id-generator', title: 'Design a Distributed Unique ID Generator', difficulty: 'Easy', companies: ['Twitter/X', 'Instagram', 'Uber'], tags: ['snowflake', 'clock', 'uuid'],
    summary: 'Generate globally unique, roughly time-ordered 64-bit IDs without coordination.',
    functional: ['Unique IDs', 'Sortable by time'], nonFunctional: ['10k+ IDs/s per node', 'No single point of failure'],
    diagram: `flowchart LR
  APP[Services] --> G1[ID Generator Node]
  APP --> G2[ID Generator Node]
  G1 --> ZK[(Worker ID Registry)]
  G2 --> ZK`,
    deepDives: [{ title: 'Snowflake layout', body: '1 sign bit | 41 bits timestamp ms | 10 bits worker ID | 12 bits sequence. 4096 IDs/ms/node; handle clock rollback by waiting or refusing.' }, { title: 'Alternatives', body: 'UUIDv4 (random, index-unfriendly), UUIDv7/ULID (time-ordered), DB ticket servers.' }],
    tradeoffs: ['Size vs sortability', 'Clock dependency'], followUps: ['Clock skew handling?'],
  }),
  hld({
    slug: 'job-scheduler', title: 'Design a Distributed Job Scheduler', difficulty: 'Medium', companies: ['Google', 'Airbnb', 'Uber', 'Amazon'], tags: ['cron', 'queue', 'leader-election', 'retries'],
    summary: 'Run one-off and recurring jobs on time, at-least-once, across a worker fleet.',
    functional: ['Schedule job (cron/one-off)', 'Retries', 'Status & history'], nonFunctional: ['No missed jobs', 'Scale to millions of jobs', 'Avoid duplicate execution'],
    diagram: `flowchart LR
  API[Job API] --> DB[(Jobs DB)]
  DB --> PL[Poller / Time Wheel]
  PL --> Q[[Ready Queue]]
  Q --> W[Workers]
  W --> DB
  W --> DLQ[[Dead Letter Queue]]`,
    deepDives: [{ title: 'Time-based dispatch', body: 'Partition jobs by next_run_time; pollers claim batches using row leases (SELECT … FOR UPDATE SKIP LOCKED) and push into a queue.' }, { title: 'Exactly-once-ish', body: 'At-least-once delivery with idempotent jobs and lease heartbeats; visibility timeout reclaims dead worker tasks.' }],
    tradeoffs: ['Polling DB vs delay queue', 'Lease length vs failover time'], followUps: ['DAG dependencies?', 'Priorities & quotas?'],
  }),
  hld({
    slug: 'instagram', title: 'Design Instagram', difficulty: 'Medium', companies: ['Meta', 'Pinterest', 'Snap'], tags: ['media', 'cdn', 'feed', 'object-storage'],
    summary: 'Photo/video sharing with follows, feeds, stories and search.',
    functional: ['Upload media', 'Follow', 'Feed', 'Likes/comments', 'Stories (24h)'], nonFunctional: ['Read-heavy', 'High availability', 'Fast media loads'],
    diagram: `flowchart LR
  U[Client] --> API[API Gateway]
  API --> MS[Media Service] --> OBJ[(Object Store)] --> CDN[CDN]
  MS --> RESZ[Image Resizer Workers]
  API --> FEED[Feed Service] --> CACHE[(Feed Cache)]
  API --> META[(Sharded Metadata DB)]`,
    deepDives: [{ title: 'Media pipeline', body: 'Pre-signed uploads straight to object storage; async workers generate thumbnails/renditions; CDN serves with long TTL.' }, { title: 'Sharding', body: 'Shard by user ID; use embedded shard ID in post ID so IDs are time-sortable.' }],
    tradeoffs: ['Shard by user vs by post', 'Stories TTL storage'], followUps: ['Explore/recommendations?', 'Hashtag search?'],
  }),
  hld({
    slug: 'google-docs', title: 'Design Google Docs (Collaborative Editing)', difficulty: 'Hard', companies: ['Google', 'Microsoft', 'Notion', 'Figma'], tags: ['ot', 'crdt', 'websocket', 'conflict-resolution'],
    summary: 'Multiple users edit the same document concurrently with convergence.',
    functional: ['Concurrent edits', 'Cursor presence', 'History/versions', 'Offline edits'], nonFunctional: ['Convergence', 'Low latency (<100 ms)', 'Durability'],
    diagram: `flowchart LR
  A[Editor A] <--> CS[Collab Server per Doc]
  B[Editor B] <--> CS
  CS --> OPL[(Operation Log)]
  CS --> SNAP[(Snapshots)]
  CS --> PRES[Presence]`,
    deepDives: [{ title: 'OT vs CRDT', body: 'OT transforms concurrent operations against a central server order (Google Docs). CRDTs (Yjs, Automerge) converge without a central transform, enabling peer-to-peer/offline at higher metadata cost.' }, { title: 'Routing & scaling', body: 'Sticky-route all editors of a doc to one collab server; persist ops and periodically snapshot/compact.' }],
    tradeoffs: ['OT simplicity of server vs complexity of transforms', 'CRDT metadata growth'], followUps: ['Comments/suggestions?', 'Access control?'],
  }),
  hld({
    slug: 'airbnb', title: 'Design Airbnb', difficulty: 'Medium', companies: ['Airbnb', 'Booking.com', 'Expedia'], tags: ['search', 'availability', 'booking', 'geo'],
    summary: 'Search listings by location/date, view availability, and book without double booking.',
    functional: ['Search with filters', 'Listing details', 'Book', 'Reviews', 'Payments'], nonFunctional: ['Search latency', 'No double booking', 'Read-heavy'],
    diagram: `flowchart LR
  U[User] --> API[Gateway]
  API --> SRCH[Search Service] --> ES[(Geo Search Index)]
  API --> LST[Listing Service] --> DB[(Listings DB)]
  API --> BK[Booking Service] --> AV[(Availability DB)]
  BK --> PAY[Payments]`,
    deepDives: [{ title: 'Availability', body: 'Calendar table (listing, date, status); booking transaction locks date range rows; search index kept eventually consistent and verified at booking time.' }, { title: 'Search', body: 'Geo + facet queries in Elasticsearch; ranking blends relevance, price, quality.' }],
    tradeoffs: ['Eventual-consistency search vs strict booking checks'], followUps: ['Dynamic pricing?', 'Host/guest messaging?'],
  }),
];
