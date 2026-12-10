import { hld } from './helpers';

export const hldC = [
  hld({
    slug: 'ledger-system', title: 'Design a Double-Entry Ledger', difficulty: 'Hard', companies: ['Stripe', 'Square', 'Robinhood', 'Amazon'], tags: ['ledger', 'consistency', 'idempotency', 'audit'],
    summary: 'The source of truth for money movement: every transfer is balanced, immutable, auditable and exactly-once in effect.',
    functional: ['Post transactions as balanced debit/credit entries', 'Query balances and history', 'Reverse via compensating entries', 'Point-in-time balance'],
    nonFunctional: ['Correctness above all', 'Idempotent posting', 'Immutable audit trail', 'High throughput on hot accounts'],
    estimation: ['50k transactions/s peak × 2–4 entries; 200 B/entry ≈ 40 MB/s ≈ 3.5 TB/day'],
    api: ['POST /v1/transactions {idempotencyKey, entries[{account, amount, direction}]}', 'GET /v1/accounts/{id}/balance?asOf='],
    dataModel: ['entries(txn_id, account_id, amount, direction, ts) append-only', 'balances(account_id, version, amount) materialized with optimistic concurrency', 'idempotency(key, txn_id)'],
    diagram: `flowchart LR
  C[Clients] --> API[Ledger API]
  API --> ID[(Idempotency Store)]
  API --> V[Validator Sum of Entries equals Zero]
  V --> TX[(Sharded SQL Entries and Balances)]
  TX --> OB[Outbox]
  OB --> K[[Event Stream]]
  K --> R[Reconciliation and Reporting]`,
    deepDives: [
      { title: 'Invariants', body: 'Sum of debits equals sum of credits per transaction, enforced in one DB transaction. Entries are never updated or deleted; mistakes are fixed with reversing entries.' },
      { title: 'Hot accounts', body: 'A single merchant or fee account can be a write hotspot. Shard the account into sub-accounts (buckets) and sum on read, or batch postings per account per millisecond.' },
      { title: 'Reconciliation', body: 'Daily compare ledger balances to external statements by transaction ID, with an exception queue for breaks.' },
    ],
    tradeoffs: ['Materialized balances vs. computing from entries', 'Strict serializable vs. per-account ordering', 'Single DB vs. sharded with cross-shard transfers (sagas)'],
    followUps: ['How do you do a cross-shard transfer?', 'How do you support multi-currency and FX?', 'How do you backfill a correction a month later?'],
  }),
  hld({
    slug: 'object-store', title: 'Design an Object Store (S3-like)', difficulty: 'Hard', companies: ['Amazon', 'Google', 'Microsoft', 'Dropbox'], tags: ['durability', 'erasure-coding', 'metadata', 'consistency'],
    summary: 'Store trillions of immutable objects with extreme durability and high availability, with a metadata index separate from the data plane.',
    functional: ['PUT/GET/DELETE/LIST objects', 'Buckets and keys', 'Versioning', 'Multipart upload'],
    nonFunctional: ['Eleven nines durability', 'High availability across zones', 'Strong read-after-write', 'Cost efficiency'],
    estimation: ['100 trillion objects; avg 1 MB = 100 EB; metadata 100 B each = 10 PB of index'],
    api: ['PUT /bucket/key', 'GET /bucket/key', 'GET /bucket?prefix=&continuation='],
    dataModel: ['Index: (bucket, key, version) → (object_id, size, checksum, chunk map)', 'Data: chunks with erasure-coded fragments across failure domains'],
    diagram: `flowchart LR
  C[Client] --> FE[Front-end Fleet]
  FE --> IDX[(Metadata Index Partitioned)]
  FE --> PL[Placement Service]
  PL --> ST1[Storage Node Zone A]
  PL --> ST2[Storage Node Zone B]
  PL --> ST3[Storage Node Zone C]
  RP[Repair and Scrubbing] --> ST1
  RP --> ST2
  RP --> ST3`,
    deepDives: [
      { title: 'Durability', body: 'Erasure coding (e.g. 10+4) across racks and zones gives high durability at ~1.4x overhead instead of 3x replication. Continuous scrubbing verifies checksums and a repair service rebuilds lost fragments quickly, since durability depends on repair time.' },
      { title: 'Metadata scaling', body: 'Partition the index by key range for efficient LIST, split hot partitions automatically, replicate with consensus. Keep metadata and data planes separate.' },
      { title: 'Operations', body: 'Cells and small failure domains limit blast radius and restart time; capacity-removal tooling must enforce minimum capacity (see the S3 2017 incident).' },
    ],
    tradeoffs: ['Replication vs. erasure coding (repair cost, latency)', 'Range-partitioned vs. hash-partitioned index', 'Strong vs. eventual list consistency'],
    followUps: ['How do you implement lifecycle tiering?', 'How do you do cross-region replication?', 'How do you delete data safely and verify it is gone?'],
  }),
  hld({
    slug: 'dns-system', title: 'Design a Global DNS Service', difficulty: 'Medium', companies: ['Cloudflare', 'Amazon', 'Google', 'Akamai'], tags: ['anycast', 'caching', 'ttl', 'availability'],
    summary: 'Authoritative and recursive DNS at planet scale with sub-10 ms answers and resilience to attack.',
    functional: ['Authoritative zones with record updates', 'Recursive resolution with caching', 'Health-based and geo routing', 'DNSSEC (optional)'],
    nonFunctional: ['Extreme availability (anycast)', 'Low latency', 'Propagation of updates in seconds', 'DDoS resilience'],
    estimation: ['1M zones; 10M queries/s globally; answers < 512 B'],
    api: ['DNS protocol (UDP/TCP 53, DoH)', 'Control plane: PUT /v1/zones/{z}/records'],
    dataModel: ['Zone → record sets (name, type, ttl, value, routing policy)', 'In-memory radix tree per zone on each edge'],
    diagram: `flowchart LR
  U[Resolver] --> A[Anycast Edge PoPs]
  A --> M[(In-Memory Zone Data)]
  CP[Control Plane API] --> DB[(Zone Store)]
  DB --> D[Distribution Pipeline]
  D --> A
  H[Health Checks] --> CP`,
    deepDives: [
      { title: 'Anycast and DDoS', body: 'Announce the same IPs from many PoPs; attack traffic spreads and gets absorbed. Rate limiting and response-rate limiting reduce amplification abuse.' },
      { title: 'Distribution', body: 'Push versioned zone snapshots plus deltas to every PoP; servers answer from memory. Lower TTLs before planned changes. Be careful that health-check-driven withdrawal cannot remove every endpoint (see the Facebook 2021 incident).' },
    ],
    tradeoffs: ['Low TTL (agility) vs. high TTL (cache hits, resilience)', 'Central vs. regional control planes', 'Dynamic routing complexity vs. static answers'],
    followUps: ['How do you protect against cache poisoning?', 'How do you implement geo-routing?', 'How do you survive losing the control plane?'],
  }),
  hld({
    slug: 'load-balancer', title: 'Design a Load Balancer (L4/L7)', difficulty: 'Medium', companies: ['Google', 'Meta', 'Amazon', 'Cloudflare'], tags: ['consistent-hashing', 'health-checks', 'connection-draining'],
    summary: 'Spread traffic across backends with health checks, stickiness, TLS termination and no single point of failure.',
    functional: ['Algorithms: round robin, least connections, consistent hash', 'Health checks and outlier ejection', 'TLS termination and routing rules (L7)', 'Draining on deploy'],
    nonFunctional: ['Millions of connections/s', 'No SPOF; seamless failover', 'Low added latency'],
    estimation: ['10M requests/s; one L4 node ≈ 1–10M packets/s; so dozens of nodes behind ECMP'],
    api: ['Config: backends, weights, health policy, routes', 'Runtime: drain(backend)'],
    dataModel: ['Backend table (addr, weight, state)', 'Connection table for L4 (5-tuple → backend) or consistent hash ring'],
    diagram: `flowchart LR
  I[Internet] --> R[Router ECMP]
  R --> L4A[L4 LB Node]
  R --> L4B[L4 LB Node]
  L4A --> L7A[L7 Proxy]
  L4B --> L7B[L7 Proxy]
  L7A --> B1[Backend]
  L7A --> B2[Backend]
  L7B --> B1
  L7B --> B2
  HC[Health Checker] --> L7A`,
    deepDives: [
      { title: 'Scaling the LB itself', body: 'ECMP spreads flows across L4 nodes; consistent hashing keeps flows pinned when nodes change. L7 proxies scale horizontally behind them.' },
      { title: 'Health and failure', body: 'Active checks plus passive outlier detection. Use panic mode: if too many backends look unhealthy, route to all rather than none (as in the Slack 2021 incident). Retry budgets prevent retry storms.' },
    ],
    tradeoffs: ['L4 simplicity/speed vs. L7 features', 'Least-connections vs. power-of-two-choices', 'Sticky sessions vs. stateless backends'],
    followUps: ['How do you do zero-downtime deploys?', 'How do you balance gRPC/HTTP2 long-lived connections?', 'How do you do global load balancing?'],
  }),
  hld({
    slug: 'feature-flags', title: 'Design a Feature Flag and Config Rollout Service', difficulty: 'Medium', companies: ['Meta', 'Netflix', 'LaunchDarkly', 'Uber'], tags: ['config', 'rollout', 'consistency', 'sdk'],
    summary: 'Change behavior in production safely and instantly without deploys, targeted by user, percentage and attributes.',
    functional: ['Boolean/multivariate flags', 'Targeting rules and percentage rollouts', 'Audit log and rollback', 'Client and server SDKs'],
    nonFunctional: ['Flag evaluation < 1 ms locally', 'Updates visible in seconds', 'Flag service outage must not break apps'],
    estimation: ['100k flags; 1M evaluations/s per app cluster, all local'],
    api: ['SDK: evaluate(flag, user)', 'Admin: PUT /v1/flags/{key}'],
    dataModel: ['flag(key, version, rules[], default, owner)', 'Stable bucketing: hash(flagKey + userId) mod 100'],
    diagram: `flowchart LR
  AD[Admin UI] --> API[Flag API]
  API --> DB[(Flag Store versioned)]
  API --> AU[(Audit Log)]
  DB --> CDN[Streaming and CDN Snapshot]
  CDN --> SDK1[Server SDK Local Cache]
  CDN --> SDK2[Client SDK]`,
    deepDives: [
      { title: 'Local evaluation', body: 'SDKs download a full rules snapshot and evaluate in-process, getting updates by streaming or polling. Apps keep working from the last known snapshot if the service is down.' },
      { title: 'Safety', body: 'Treat flag changes like deployments: staged rollout, approvals, automatic kill on metric regression, expiry/cleanup of stale flags. Cloudflare 2019 showed config deserves canaries too.' },
    ],
    tradeoffs: ['Push streaming vs. polling', 'Evaluate server-side (privacy, latency) vs. in-SDK', 'Flag debt vs. flexibility'],
    followUps: ['How do you ensure a user sees consistent variants across services?', 'How do you test flag combinations?', 'How do you do experiments on top?'],
  }),
  hld({
    slug: 'ab-testing', title: 'Design an A/B Experimentation Platform', difficulty: 'Medium', companies: ['Meta', 'Netflix', 'Airbnb', 'Booking.com'], tags: ['statistics', 'assignment', 'metrics-pipeline'],
    summary: 'Randomly assign users to variants, collect metrics, and compute trustworthy results at scale.',
    functional: ['Define experiments and metrics', 'Deterministic assignment', 'Exposure logging', 'Results with confidence intervals and guardrails'],
    nonFunctional: ['Assignment consistent and unbiased', 'Metrics pipeline correct and auditable', 'Many concurrent experiments without interference'],
    estimation: ['1,000 concurrent experiments; 10B exposure events/day'],
    api: ['assign(userId, experiment) → variant', 'GET /v1/experiments/{id}/results'],
    dataModel: ['exposure(user, exp, variant, ts)', 'metric_events(user, metric, value, ts)', 'Layers/namespaces to avoid overlap'],
    diagram: `flowchart LR
  APP[Apps] --> ASG[Assignment Service Hash Bucketing]
  APP --> EV[[Event Stream Exposures and Metrics]]
  EV --> DL[(Data Lake)]
  DL --> PIPE[Metric Pipeline Daily]
  PIPE --> STAT[Stats Engine]
  STAT --> UI[Results UI and Alerts]`,
    deepDives: [
      { title: 'Assignment', body: 'hash(userId + experimentSalt) → bucket; independent salts per experiment, layers to keep mutually exclusive experiments from colliding. Log exposure only when the user actually sees the treatment.' },
      { title: 'Statistics', body: 'Sample-ratio-mismatch checks catch broken assignment; guardrail metrics catch harm; sequential testing or fixed horizons prevent peeking errors; variance reduction (CUPED) speeds results.' },
    ],
    tradeoffs: ['Speed of decisions vs. statistical validity', 'User vs. session randomization', 'Real-time vs. daily metrics'],
    followUps: ['How do you handle network effects (marketplaces)?', 'How do you detect interference between experiments?', 'How do you run holdouts for long-term effects?'],
  }),
  hld({
    slug: 'log-aggregation', title: 'Design a Log Aggregation and Search System', difficulty: 'Medium', companies: ['Datadog', 'Splunk', 'Elastic', 'Netflix'], tags: ['indexing', 'retention', 'sampling', 'multi-tenant'],
    summary: 'Collect logs from every host, make them searchable within seconds, retain cost-effectively, and survive log storms.',
    functional: ['Agent collection', 'Parsing and structured fields', 'Full-text and field search', 'Retention tiers and alerts on patterns'],
    nonFunctional: ['Ingest 5M events/s', 'Search latency seconds', 'Isolation between tenants', 'Cost control'],
    estimation: ['5M events/s × 500 B = 2.5 GB/s = 216 TB/day raw; compression 5–10x'],
    api: ['POST /v1/logs (batched)', 'GET /v1/search?q=&from=&to='],
    dataModel: ['Time-partitioned indices', 'Inverted index + columnar fields; raw blobs in object storage'],
    diagram: `flowchart LR
  AG[Agents] --> GW[Ingest Gateway Rate Limited]
  GW --> K[[Kafka]]
  K --> P[Parsers and Enrichers]
  P --> IDX[(Search Index Hot)]
  P --> OBJ[(Object Storage Cold)]
  Q[Query Service] --> IDX
  Q --> OBJ
  K --> AL[Alert Rules]`,
    deepDives: [
      { title: 'Log storms', body: 'A crash loop can multiply log volume 100x. Apply per-tenant quotas, backpressure at the gateway, drop or sample low-severity logs first, and prioritize errors.' },
      { title: 'Tiering', body: 'Index only recent data (days) for fast search; keep older data compressed in object storage with coarse indexes, queried by scanning with partition pruning.' },
    ],
    tradeoffs: ['Index everything vs. index selectively', 'Schema-on-write vs. on-read', 'Sampling vs. completeness'],
    followUps: ['How do you make search work when your logging system is the thing that is down?', 'How do you redact secrets and PII?', 'How do you correlate logs with traces?'],
  }),
  hld({
    slug: 'distributed-tracing', title: 'Design a Distributed Tracing System', difficulty: 'Medium', companies: ['Google', 'Uber', 'Twitter/X', 'Datadog'], tags: ['sampling', 'context-propagation', 'storage'],
    summary: 'Follow a request across hundreds of services, find where latency and errors come from, at an affordable cost.',
    functional: ['Context propagation', 'Span collection', 'Trace assembly and search', 'Service dependency graph'],
    nonFunctional: ['Overhead < 1% CPU', 'Capture the interesting traces', 'Scalable ingestion'],
    estimation: ['1M requests/s × 20 spans × 200 B = 4 GB/s unsampled → needs sampling'],
    api: ['Header propagation: traceparent', 'POST /v1/spans (batched)', 'GET /v1/traces/{id}'],
    dataModel: ['span(trace_id, span_id, parent_id, service, op, start, duration, tags)', 'Indexes by service/operation/tag for search'],
    diagram: `flowchart LR
  S[Services with SDK] --> C[Local Collector]
  C --> K[[Stream]]
  K --> TS[Tail Sampler]
  TS --> ST[(Trace Store keyed by trace_id)]
  ST --> Q[Query UI]
  K --> DG[Dependency Graph Builder]`,
    deepDives: [
      { title: 'Sampling', body: 'Head sampling is cheap but misses rare errors. Tail-based sampling holds spans until the trace completes, then keeps errors and slow traces; it needs all spans of a trace routed to the same collector (partition by trace_id).' },
      { title: 'Propagation', body: 'Standard headers (W3C trace context) through HTTP, RPC and message queues; async boundaries need explicit context capture.' },
    ],
    tradeoffs: ['Head vs. tail sampling', 'Storage cost vs. retention', 'Span richness vs. overhead'],
    followUps: ['How do you trace across async queues?', 'How do you find the critical path?', 'How do you avoid high-cardinality tags blowing up the index?'],
  }),
  hld({
    slug: 'ci-cd-system', title: 'Design a CI/CD System', difficulty: 'Medium', companies: ['Google', 'GitHub', 'Atlassian', 'Meta'], tags: ['queue', 'sandboxing', 'caching', 'scheduling'],
    summary: 'Run builds and tests for thousands of engineers quickly and safely, then deploy with progressive rollout.',
    functional: ['Trigger on commit/PR', 'Pipeline definitions', 'Isolated build workers', 'Artifacts and deployment stages'],
    nonFunctional: ['Fast feedback (< 10 min)', 'Isolation and security of untrusted code', 'Reproducible builds', 'Fair scheduling'],
    estimation: ['50k builds/day; avg 20 min of 4 vCPU → ≈ 6,900 vCPU-hours/day'],
    api: ['POST /v1/pipelines/{id}/runs', 'Webhook from VCS', 'GET /v1/runs/{id}/logs (stream)'],
    dataModel: ['pipeline(id, repo, stages[])', 'run(id, commit, status)', 'artifact(hash, location)'],
    diagram: `flowchart LR
  V[VCS Webhook] --> O[Orchestrator]
  O --> Q[[Job Queue]]
  Q --> W1[Ephemeral Worker VM]
  Q --> W2[Ephemeral Worker VM]
  W1 --> CA[(Build Cache and Artifacts)]
  W2 --> CA
  O --> DEP[Deploy Controller Canary]
  W1 --> LG[(Log Store)]`,
    deepDives: [
      { title: 'Isolation', body: 'Run each job in a fresh microVM/container with no long-lived credentials; secrets are short-lived and scoped. Treat PR code from forks as untrusted.' },
      { title: 'Speed', body: 'Content-addressed remote caches, test sharding, selective test running by dependency graph, warm worker pools.' },
      { title: 'Deploy', body: 'Progressive delivery with automated metric gates and rollback, as in the CrowdStrike and Cloudflare postmortems.' },
    ],
    tradeoffs: ['Warm pools (cost) vs. cold start (latency)', 'Monorepo selective builds vs. build everything', 'Self-hosted vs. managed workers'],
    followUps: ['How do you prevent supply-chain attacks?', 'How do you handle flaky tests?', 'How do you manage deploy approvals?'],
  }),
  hld({
    slug: 'flash-sale-checkout', title: 'Design an E-commerce Checkout with Flash-Sale Inventory', difficulty: 'Hard', companies: ['Amazon', 'Flipkart', 'Shopify', 'Alibaba'], tags: ['inventory', 'contention', 'queueing', 'idempotency'],
    summary: 'Sell limited stock to millions of simultaneous buyers without overselling and without melting the database.',
    functional: ['Cart and checkout', 'Inventory reservation', 'Payment and order creation', 'Cancel/expire reservations'],
    nonFunctional: ['Never oversell', 'Survive 100x spikes', 'Fairness', 'Graceful degradation'],
    estimation: ['10M users for 10,000 items; 500k checkout attempts/s at the start'],
    api: ['POST /v1/reserve {sku, qty}', 'POST /v1/checkout {reservationId, paymentToken, idempotencyKey}'],
    dataModel: ['inventory(sku, available, reserved)', 'reservation(id, sku, qty, expires_at)', 'order(id, state)'],
    diagram: `flowchart LR
  U[Users] --> WR[Waiting Room and Rate Limit]
  WR --> API[Checkout API]
  API --> INV[Inventory Service Atomic Counter]
  INV --> R[(Redis Reservation with TTL)]
  API --> ORD[Order Service]
  ORD --> DB[(Orders DB)]
  ORD --> PAY[Payment]
  R --> SW[Expiry Sweeper]`,
    deepDives: [
      { title: 'Inventory contention', body: 'A single hot row serializes. Use an atomic decrement in Redis (Lua) as the gate, reserve with TTL, and write durable state asynchronously; reconcile the counter against the DB. Optionally shard stock into buckets.' },
      { title: 'Spike management', body: 'Admit users at a controlled rate via a waiting room; serve product pages from CDN; shed load early and honestly (sold out) instead of timing out.' },
    ],
    tradeoffs: ['Reserve-then-pay vs. pay-then-allocate', 'Redis speed vs. DB durability', 'Fairness (queue) vs. throughput (first-come)'],
    followUps: ['How do you stop bots?', 'What if Redis loses the counter?', 'How do you handle partial payment failures?'],
  }),
  hld({
    slug: 'fraud-detection', title: 'Design a Real-time Fraud Detection System', difficulty: 'Hard', companies: ['Stripe', 'PayPal', 'Visa', 'Uber'], tags: ['streaming', 'features', 'ml-serving', 'latency'],
    summary: 'Score each transaction for fraud risk within tens of milliseconds, combining rules, features and models, and learn from outcomes.',
    functional: ['Score transactions', 'Rules + ML', 'Case management and feedback labels', 'Velocity/graph features'],
    nonFunctional: ['p99 < 100 ms in the payment path', 'High recall at low false-positive rate', 'Explainable decisions', 'Fail-safe behavior'],
    estimation: ['20k TPS peak; ~100 features each; feature store lookups < 10 ms'],
    api: ['POST /v1/score {txn, context} → {risk, action, reasons}'],
    dataModel: ['Online feature store: (entity, feature) → value (rolling counters)', 'Labels: chargebacks, confirmed fraud (delayed weeks)'],
    diagram: `flowchart LR
  T[Transaction] --> S[Scoring Service]
  S --> FS[(Online Feature Store)]
  S --> RU[Rules Engine]
  S --> M[Model Server]
  S --> D{Decision}
  T --> K[[Event Stream]]
  K --> AG[Streaming Aggregators]
  AG --> FS
  D --> CASE[Case Management]
  CASE --> LB[(Labels)] --> TR[Training Pipeline]`,
    deepDives: [
      { title: 'Latency budget', body: 'Feature fetch ≤ 10 ms, model ≤ 20 ms, rules ≤ 5 ms, with timeouts per component and a defined fallback score if a dependency is slow.' },
      { title: 'Delayed labels', body: 'Chargebacks arrive weeks later; train on matured data, use proxy labels for fast feedback, monitor drift, and keep a holdout to measure true fraud caught.' },
    ],
    tradeoffs: ['Block vs. step-up auth (friction) vs. allow', 'Rules agility vs. model accuracy', 'Fail open vs. fail closed on scorer outage'],
    followUps: ['How do you detect fraud rings with graph features?', 'How do you A/B test a new model safely?', 'How do you explain a decline to a merchant?'],
  }),
  hld({
    slug: 'stock-exchange', title: 'Design a Stock Exchange Matching Engine', difficulty: 'Hard', companies: ['Nasdaq', 'Robinhood', 'Jane Street', 'Citadel'], tags: ['low-latency', 'order-book', 'determinism', 'event-sourcing'],
    summary: 'Match buy and sell orders fairly and deterministically with microsecond latency and zero data loss.',
    functional: ['Limit/market orders', 'Price-time priority matching', 'Cancel/modify', 'Market data feed'],
    nonFunctional: ['Deterministic and replayable', 'Microsecond latency', 'No loss; strict ordering', 'High availability via hot standby'],
    estimation: ['1M orders/s peak across symbols; single-symbol book handled by one thread'],
    api: ['FIX/binary: NewOrder, Cancel, Replace', 'Market data multicast'],
    dataModel: ['Order book per symbol: price levels (sorted) → FIFO queues', 'Sequenced input log (journal)'],
    diagram: `flowchart LR
  G[Gateways] --> SEQ[Sequencer Total Order Journal]
  SEQ --> ME1[Matching Engine Symbols A-M]
  SEQ --> ME2[Matching Engine Symbols N-Z]
  SEQ --> ST[Standby Replica Replays Journal]
  ME1 --> MD[Market Data Publisher]
  ME1 --> EX[Execution Reports]
  ME1 --> CL[Clearing]`,
    deepDives: [
      { title: 'Single-threaded determinism', body: 'Each symbol is matched by one thread processing a totally ordered stream, so results are deterministic and no locks are needed. Throughput scales by partitioning symbols.' },
      { title: 'Recovery', body: 'Journal every input before processing; a standby replays the same stream to stay in sync, so failover is fast and exact.' },
    ],
    tradeoffs: ['Latency vs. durability of the journal', 'Symbol partitioning vs. cross-symbol orders', 'Fairness vs. speed (co-location)'],
    followUps: ['How do you implement auctions?', 'How do you prevent a runaway algorithm from flooding the book?', 'How do you do kill switches and circuit breakers on volatility?'],
  }),
  hld({
    slug: 'email-system', title: 'Design an Email Service (Gmail-like)', difficulty: 'Medium', companies: ['Google', 'Microsoft', 'Yahoo', 'Fastmail'], tags: ['smtp', 'storage', 'spam', 'search'],
    summary: 'Send, receive, store and search billions of mailboxes with spam filtering and high durability.',
    functional: ['Send/receive via SMTP', 'Mailbox storage, labels', 'Search', 'Spam and malware filtering'],
    nonFunctional: ['Never lose mail', 'Low-latency inbox load', 'Per-user isolation', 'Abuse resistance'],
    estimation: ['1B users × 50 mails/day received = 50B/day ≈ 580k/s; avg 75 KB → 3.7 PB/day raw'],
    api: ['SMTP in/out', 'IMAP / HTTP API: list, get, label, search'],
    dataModel: ['mailbox(user) partition: message index (id, thread, labels, ts)', 'Blobs in object store; per-user search index'],
    diagram: `flowchart LR
  EXT[Other Mail Servers] --> MX[SMTP Edge]
  MX --> SP[Spam and Malware Filter]
  SP --> DEL[Delivery Service]
  DEL --> BLOB[(Blob Store)]
  DEL --> IDX[(Per-user Mailbox Index)]
  DEL --> SRCH[(Search Index)]
  U[User Client] --> API[Mail API]
  API --> IDX
  API --> OUT[Outbound SMTP Queue with Retries]
  OUT --> EXT`,
    deepDives: [
      { title: 'Delivery guarantees', body: 'Accept the message only after it is durably stored (or queued); otherwise return a temporary failure and let the sender retry. Outbound mail retries with backoff for days.' },
      { title: 'Spam', body: 'SPF/DKIM/DMARC checks, sender reputation, content classifiers, and user feedback loops; separate quarantine so false positives are recoverable.' },
    ],
    tradeoffs: ['Per-user partitioning vs. global indices', 'Dedupe attachments across users vs. isolation', 'Search freshness vs. indexing cost'],
    followUps: ['How do you migrate a user between data centers?', 'How do you handle huge mailing lists?', 'How do you implement undo send?'],
  }),
  hld({
    slug: 'live-streaming', title: 'Design Live Streaming (Twitch-like)', difficulty: 'Hard', companies: ['Twitch', 'YouTube', 'Meta', 'TikTok'], tags: ['rtmp', 'low-latency', 'cdn', 'chat'],
    summary: 'Ingest live video from streamers, transcode in real time, and deliver to millions with a few seconds of latency, plus live chat.',
    functional: ['Ingest (RTMP/SRT/WebRTC)', 'Real-time transcoding ladder', 'Delivery via HLS/LL-HLS', 'Live chat'],
    nonFunctional: ['Glass-to-glass 3–10 s (or < 1 s for WebRTC)', 'Resilient to streamer connection drops', 'Handles a million-viewer spike'],
    estimation: ['1M viewers × 3 Mbps = 3 Tbps egress for one event; origin must see only one copy per rendition'],
    api: ['Ingest: rtmp://ingest/stream-key', 'Viewer: GET /live/{channel}/index.m3u8', 'WS chat'],
    dataModel: ['stream(channel, state, renditions, started_at)', 'Rolling segment window in origin/edge caches; chat in partitioned logs'],
    diagram: `flowchart LR
  ST[Streamer] --> IN[Ingest PoP]
  IN --> TR[Realtime Transcoders]
  TR --> OR[Origin Packager]
  OR --> SH[CDN Origin Shield]
  SH --> E1[Edge Caches]
  E1 --> V[Viewers]
  V --> CH[Chat Gateway]
  CH --> CHS[(Chat Fan-out)]`,
    deepDives: [
      { title: 'Latency vs. scale', body: 'Segment length and player buffer set latency. LL-HLS with partial segments reaches 2–5 s on a standard CDN; WebRTC gets sub-second at much higher cost and complexity.' },
      { title: 'Chat fan-out', body: 'In big channels, every viewer cannot receive every message: sample/rate-limit, shard chat rooms across servers, and send batched updates.' },
    ],
    tradeoffs: ['Latency vs. buffering stability', 'Transcoding at ingest vs. on demand', 'Per-title ladder vs. fixed ladder'],
    followUps: ['How do you handle a streamer disconnecting and reconnecting?', 'How do you moderate in real time?', 'How do you do clipping/DVR?'],
  }),
];
