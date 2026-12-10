import { hld } from '../helpers';
const category = `Data, Streaming and ML`;

export const batch5 = [
  hld({ category, slug: `data-lake`, title: `Design a Data Lake`, difficulty: `Medium`, companies: [`Netflix`, `Uber`, `Amazon`, `Databricks`], tags: [`object-storage`, `table-format`, `parquet`, `governance`],
    summary: `Land raw and curated data of any shape cheaply on object storage while still giving analysts consistent, queryable tables instead of a swamp of files.`,
    functional: [`Ingest batch files and streaming events in raw formats`, `Curate raw data into columnar tables with schemas`, `Query with multiple engines (SQL, Spark, ML jobs)`, `Support updates, deletes and time travel on tables`, `Enforce access control per dataset`],
    nonFunctional: [`Durability of 11 nines via object storage`, `Query planning under 5 s on tables with 1M files`, `Snapshot-isolated reads while writers commit`, `Storage cost under a quarter of a warehouse per TB`],
    estimation: [`Ingest 5 TB/day raw; 3x retained in curated form = 15 TB/day, so about 5.5 PB/year`, `Parquet files of 256 MB: 5.5 PB / 256 MB ≈ 21M files per year, so metadata must be manifest based not directory listing`, `Peak scan: 200 concurrent queries × 2 GB/s each = 400 GB/s aggregate read, served by many parallel object GETs`],
    api: [`PUT /raw/{source}/{date}/{file} (landing zone upload)`, `POST /v1/tables/{t}/commit {addedFiles[], removedFiles[], baseSnapshot}`, `GET /v1/tables/{t}/snapshots?asOf=ts`],
    dataModel: [`Object store layout: raw/, curated/, with partitioning by date and tenant`, `Table metadata: snapshot → manifest list → manifests → data files with min/max column stats`, `Catalog: table_name → current metadata pointer, updated by atomic compare-and-swap`],
    diagram: `flowchart LR
  SRC[Sources] --> LAND[Raw Landing Zone]
  STR[Event Stream] --> LAND
  LAND --> ETL[Spark Compaction and Curation]
  ETL --> CUR[Curated Parquet Tables]
  CUR --> META[(Table Metadata and Catalog)]
  META --> SQL[SQL Engine]
  META --> ML[ML and Batch Jobs]
  GOV[Access Policy Service] --> SQL`,
    deepDives: [
      { title: `Table format over raw files`, body: `Plain directories of Parquet cannot give atomic commits, so readers see half-written partitions. An open table format keeps a manifest tree and publishes a new snapshot with one atomic pointer swap, which gives snapshot isolation, time travel and cheap schema evolution. Min/max stats in manifests let the planner skip files without listing the bucket.` },
      { title: `Small files and compaction`, body: `Streaming writers produce thousands of tiny files that make planning and scans slow. A background compaction job rewrites them to roughly 256 MB files and sorts or clusters by hot filter columns. Compaction must commit as a normal snapshot so concurrent readers are unaffected, and conflicting writers retry on the optimistic commit.` },
      { title: `Governance`, body: `Zones (raw, cleaned, curated) have different retention and access rules, and PII columns are tagged in the catalog. Enforce policy at the query engine or via short-lived scoped credentials, because object-store ACLs alone cannot express column-level rules.` },
    ],
    tradeoffs: [`Lake-first flexibility vs warehouse-style performance and governance`, `Copy-on-write vs merge-on-read for updates (read speed vs write cost)`, `Fewer large files vs freshness of streamed data`],
    followUps: [`How do you handle a GDPR delete in immutable Parquet files?`, `Two writers commit to the same table at once, what happens?`, `How would you migrate a Hive-style directory table to the new format?`] }),

  hld({ category, slug: `data-warehouse`, title: `Design a Cloud Data Warehouse`, difficulty: `Hard`, companies: [`Snowflake`, `Google`, `Amazon`, `Microsoft`], tags: [`olap`, `columnar`, `separation-of-compute`, `mpp`],
    summary: `Serve fast analytical SQL over petabytes for many tenants by separating elastic compute from shared columnar storage while keeping concurrency and cost predictable.`,
    functional: [`Load data in bulk and micro-batches`, `Run ANSI SQL with joins, aggregations and window functions`, `Isolate workloads with independent compute clusters`, `Support concurrent users with result caching`, `Provide cloning and time travel`],
    nonFunctional: [`Interactive queries over 1 TB scans under 10 s`, `Compute scales up or down in under a minute`, `ACID semantics for loads and DML`, `99.9% availability with tenant isolation`],
    estimation: [`Table of 100 TB compressed at 5x ratio is 500 TB raw logical; columnar scan reads only 10% of columns so 10 TB touched`, `100 workers each reading 1 GB/s from local cache and object store = 100 GB/s, so a 10 TB scan takes about 100 s; pruning 90% of micro-partitions brings it to about 10 s`, `Metadata: 16 MB micro-partitions, 100 TB / 16 MB ≈ 6.25M partitions, each with a stats row of about 1 KB = 6 GB, easily held in a metadata service`],
    api: [`POST /v1/queries {sql, warehouse, session}`, `POST /v1/loads {table, stagedFiles[], format}`, `GET /v1/queries/{id}/results?page=`],
    dataModel: [`Micro-partition: immutable columnar file with per-column min/max and null counts`, `Metadata store: table → version → list of partitions (transactional KV)`, `Result cache: hash(normalized sql, table versions) → result location`],
    diagram: `flowchart TB
  U[Clients] --> GW[Gateway and Auth]
  GW --> OPT[Query Compiler and Optimizer]
  OPT --> META[(Metadata Service)]
  OPT --> WH1[Compute Cluster A]
  OPT --> WH2[Compute Cluster B]
  WH1 --> CACHE[Local SSD Cache]
  WH2 --> CACHE
  CACHE --> OBJ[(Columnar Files on Object Store)]
  LOAD[Loader] --> OBJ
  LOAD --> META`,
    deepDives: [
      { title: `Separating compute and storage`, body: `Data lives once on object storage, and any number of stateless compute clusters attach to it. This lets finance dashboards and data science use isolated clusters without copying data, and lets idle clusters suspend to save money. The cost is network latency to storage, hidden by local SSD caching keyed by file.` },
      { title: `Pruning and the optimizer`, body: `Min/max stats per micro-partition let the optimizer skip partitions that cannot match a filter, which is often the single largest speedup. Clustering keys re-sort data so ranges are tight. Join order and broadcast vs shuffle choice use table cardinality statistics, because a bad join plan can be 100x slower.` },
      { title: `Transactions via immutable files`, body: `Writes create new micro-partitions and commit a new metadata version atomically, so readers on the old version are unaffected. This gives snapshot isolation, zero-copy clones (share partitions) and time travel for free, at the cost of garbage collecting old files after retention.` },
    ],
    tradeoffs: [`Always-on clusters (fast, costly) vs auto-suspend (cold cache)`, `Fine clustering maintenance cost vs scan savings`, `Shared multi-tenant pools vs dedicated hardware isolation`],
    followUps: [`How do you stop one huge query from starving others?`, `How would you implement result caching safely with changing data?`, `How do you support semi-structured JSON columns efficiently?`] }),

  hld({ category, slug: `etl-pipeline`, title: `Design an ETL Pipeline Platform`, difficulty: `Medium`, companies: [`Airbnb`, `Uber`, `Netflix`, `Fivetran`], tags: [`etl`, `batch`, `idempotency`, `backfill`],
    summary: `Reliably move and transform data from many sources into analytics stores on a schedule, with retries, backfills and clear lineage, without producing duplicates or partial outputs.`,
    functional: [`Define pipelines as DAGs of extract, transform and load steps`, `Run on schedule or on upstream data arrival`, `Retry failed tasks and backfill historical ranges`, `Validate outputs before publishing`, `Alert owners on failure or lateness`],
    nonFunctional: [`Every task is idempotent so retries are safe`, `Daily pipelines finish within an SLA window of 2 hours`, `Exactly-once effect in the destination`, `Scale to 10k pipelines and 200k tasks/day`],
    estimation: [`10k pipelines × 20 tasks = 200k task runs/day ≈ 2.3 runs/s average, with a burst at midnight maybe 50x = 115 runs/s`, `Data: 20 TB/day processed across tasks; at 8 hours effective that is about 0.7 GB/s sustained`, `Run metadata: 200k runs × 1 KB = 200 MB/day, 73 GB/year, fits in one SQL database`],
    api: [`POST /v1/pipelines {dag, schedule, owner}`, `POST /v1/pipelines/{id}/backfill {from, to, parallelism}`, `GET /v1/runs/{id}/tasks`],
    dataModel: [`pipeline(id, dag_json, schedule, owner)`, `run(pipeline_id, logical_date, state) unique on (pipeline_id, logical_date)`, `task_instance(run_id, task_id, attempt, state, output_uri)`],
    diagram: `flowchart LR
  SCH[Scheduler] --> Q[Task Queue]
  Q --> W[Worker Pool]
  W --> SRC[(Source Systems)]
  W --> STG[(Staging Storage)]
  STG --> VAL[Data Validation]
  VAL --> DST[(Warehouse Tables)]
  SCH --> META[(Run Metadata DB)]
  W --> META
  META --> ALR[Alerting]`,
    deepDives: [
      { title: `Idempotency by design`, body: `Each task writes to a deterministic path keyed by logical date and attempt, then publishes by atomically swapping a partition or running a MERGE keyed on a natural key. A retry then overwrites its own output instead of appending duplicates. This is why the logical date, not the wall clock, parameterizes every run.` },
      { title: `Backfills and dependencies`, body: `A backfill is just many runs with past logical dates, throttled by a parallelism limit so it does not starve live pipelines. Dependency tracking should be data-aware, so a downstream task waits for the upstream partition to exist rather than for a clock time, which removes fragile sleeps.` },
      { title: `Validate before publish`, body: `Transform into a staging table, run checks on row counts, null rates and key uniqueness, and only then swap into production. A failed check leaves yesterday's good data in place, which is better than serving silently wrong numbers.` },
    ],
    tradeoffs: [`Full reload (simple) vs incremental load (cheap but needs watermarks)`, `Centralized scheduler vs per-team schedulers`, `ELT in the warehouse vs ETL in external compute`],
    followUps: [`A source delivers late data after the run succeeded, what do you do?`, `How do you keep a runaway task from blocking the cluster?`, `How would you version pipeline code and reproduce an old run?`] }),

  hld({ category, slug: `change-data-capture`, title: `Design a Change Data Capture System`, difficulty: `Hard`, companies: [`Debezium`, `Uber`, `Airbnb`, `LinkedIn`], tags: [`cdc`, `binlog`, `replication`, `ordering`],
    summary: `Stream every committed row change from operational databases to downstream systems in order and without loss, including the initial snapshot and schema changes.`,
    functional: [`Read the database transaction log and emit change events`, `Take a consistent initial snapshot then switch to streaming`, `Preserve per-row ordering and transaction boundaries`, `Handle schema evolution`, `Resume after failure from the last committed position`],
    nonFunctional: [`End-to-end lag under 2 s at p99`, `At-least-once delivery with idempotent consumers, no lost changes`, `Negligible load on the source database`, `Survive connector restarts and database failover`],
    estimation: [`Source with 20k writes/s, each change event about 1 KB with before/after images = 20 MB/s ≈ 1.7 TB/day`, `Topic with 64 partitions: 20k/s / 64 ≈ 310 events/s per partition, trivial for a single consumer`, `Snapshot of 2 TB table at 100 MB/s throttled read takes 2 TB / 100 MB/s ≈ 20,000 s ≈ 5.6 hours`],
    api: [`POST /v1/connectors {source, tables[], snapshotMode}`, `GET /v1/connectors/{id}/status (position, lag)`, `Event: {table, op, key, before, after, lsn, txId, ts}`],
    dataModel: [`Offset store: connector_id → log position (LSN or binlog file+pos)`, `Topic per table keyed by primary key so a row always maps to one partition`, `Schema history topic: ordered DDL events for decoding old log entries`],
    diagram: `flowchart LR
  DB[(Source Database)] --> LOG[Transaction Log]
  LOG --> CON[CDC Connector]
  CON --> OFF[(Offset Store)]
  CON --> K[[Event Stream Topics]]
  CON --> SR[Schema Registry]
  K --> C1[Search Indexer]
  K --> C2[Cache Invalidator]
  K --> C3[Warehouse Sink]`,
    deepDives: [
      { title: `Log-based over polling`, body: `Reading the write-ahead log captures every change including deletes, in commit order, with almost no query load. Polling an updated_at column misses deletes and hard-to-order same-timestamp updates. The price is coupling to each database log format and keeping the log retained long enough for a slow connector.` },
      { title: `Snapshot then stream without gaps`, body: `Record the log position first, then read the table in chunks, then replay the log from that position and de-duplicate by primary key and position. Incremental snapshot algorithms interleave chunks with log events using watermarks so the table is never locked and the stream never pauses.` },
      { title: `Ordering and delivery`, body: `Key events by primary key so all changes to one row land in one partition in order. Delivery is at-least-once because the offset is committed after publish, so consumers apply changes idempotently using the log position as a version and drop older ones.` },
    ],
    tradeoffs: [`Log-based CDC vs application-level dual writes or outbox`, `Full before/after images (large events) vs keys plus changed columns`, `One connector per database vs shared connector fleet`],
    followUps: [`The source fails over and log positions differ, how do you resume?`, `A column type changes mid-stream, what do consumers see?`, `How do you guarantee transaction atomicity across tables downstream?`] }),

  hld({ category, slug: `stream-processing-engine`, title: `Design a Stream Processing Engine`, difficulty: `Hard`, companies: [`Google`, `LinkedIn`, `Uber`, `Alibaba`], tags: [`streaming`, `windowing`, `checkpointing`, `exactly-once`],
    summary: `Run continuous stateful computations over unbounded event streams with event-time windows, fault tolerance and exactly-once results across failures.`,
    functional: [`Define dataflow jobs with map, filter, join and aggregate operators`, `Event-time windows (tumbling, sliding, session) with watermarks`, `Keyed state with fault-tolerant recovery`, `Rescale a running job`, `Exactly-once output to sinks`],
    nonFunctional: [`Process 5M events/s with p99 latency under 500 ms`, `Recovery from a worker crash within 30 s`, `Exactly-once state effects`, `State sizes up to several TB per job`],
    estimation: [`5M events/s × 500 B = 2.5 GB/s ingest; 100 worker slots handle 50k events/s each`, `Keyed state: 100M keys × 200 B = 20 GB per window of state, spread over 100 slots = 200 MB each`, `Checkpoint every 60 s of incremental state deltas about 5% of 20 GB = 1 GB per checkpoint to object storage`],
    api: [`POST /v1/jobs {dagSpec, parallelism, checkpointInterval}`, `POST /v1/jobs/{id}/savepoint`, `POST /v1/jobs/{id}/rescale {parallelism}`],
    dataModel: [`Operator state: keyed by (operator, key group) in an embedded LSM store`, `Checkpoint: snapshot id → state file manifest + source offsets`, `Watermark per source partition, job-wide minimum drives window firing`],
    diagram: `flowchart LR
  SRC[Event Stream Partitions] --> OP1[Source and Parse]
  OP1 -->|hash by key| OP2[Keyed Aggregate Operator]
  OP2 --> ST[(Local State Store)]
  OP2 --> OP3[Sink Operator]
  OP3 --> OUT[(Output Store)]
  JM[Job Coordinator] --> OP2
  ST --> CK[(Checkpoint Storage)]
  JM --> CK`,
    deepDives: [
      { title: `Event time and watermarks`, body: `Windows are defined by when events happened, not when they arrived, so out-of-order data lands in the right window. A watermark asserts that no events older than time T are expected, and a window fires when the watermark passes its end. Allowed lateness and side outputs handle stragglers instead of silently dropping them.` },
      { title: `Consistent checkpoints`, body: `The coordinator injects barriers into the stream; each operator snapshots its state when a barrier arrives and forwards it, giving a globally consistent cut without pausing the job. On failure all operators restore the last snapshot and sources rewind to the recorded offsets, so state reflects each event exactly once.` },
      { title: `Exactly-once sinks`, body: `Internal state is exactly-once, but external writes can repeat on replay. Use transactional sinks that commit on checkpoint completion (two-phase commit) or make writes idempotent by key. Without one of these, the guarantee degrades to at-least-once at the edge.` },
    ],
    tradeoffs: [`Frequent checkpoints (fast recovery) vs steady-state overhead`, `Low watermark delay (low latency) vs completeness of late data`, `Micro-batching throughput vs true record-at-a-time latency`],
    followUps: [`One partition is idle and stalls the watermark, how do you fix it?`, `How do you rescale a job with TB of keyed state?`, `How would you handle a hot key?`] }),

  hld({ category, slug: `realtime-analytics-dashboard`, title: `Design a Real-Time Analytics Dashboard`, difficulty: `Medium`, companies: [`Twitter`, `Shopify`, `Uber`, `Datadog`], tags: [`rollups`, `pre-aggregation`, `websocket`, `time-series`],
    summary: `Show live counters and charts over a firehose of events with seconds of freshness and sub-second query latency for thousands of viewers.`,
    functional: [`Ingest events and compute metrics by dimension`, `Dashboards with time-range and filter controls`, `Live updates pushed to open dashboards`, `Drill down by dimension`, `Alert thresholds on metrics`],
    nonFunctional: [`Data freshness under 5 s end to end`, `Dashboard query p99 under 300 ms`, `Support 50k concurrent viewers`, `Approximate counts acceptable with under 1 percent error`],
    estimation: [`500k events/s ingested; pre-aggregated by minute and 5 dimensions with 10k distinct combos = 10k rows/min = 14.4M rows/day`, `Row of 100 B: 14.4M × 100 B ≈ 1.4 GB/day for rollups versus 500k × 86,400 × 300 B ≈ 13 TB/day raw`, `50k viewers polling every 5 s = 10k QPS, served from cache, or pushed via 50k WebSockets`],
    api: [`GET /v1/metrics/query?metric=&from=&to=&groupBy=&filter=`, `WS /v1/live?dashboard={id} (push deltas)`, `POST /v1/alerts {metric, threshold, window}`],
    dataModel: [`rollup(metric, dim_hash, minute_bucket) → count, sum, hll_sketch`, `Raw events in object storage for rebuilds (partition by hour)`, `Dashboard definition: id, widgets[], default filters`],
    diagram: `flowchart LR
  EV[Event Producers] --> K[[Event Stream]]
  K --> AGG[Stream Aggregator]
  AGG --> TS[(Time-Series Rollup Store)]
  K --> RAW[(Raw Event Archive)]
  TS --> QS[Query Service]
  QS --> CACHE[Result Cache]
  CACHE --> WS[Push Gateway]
  WS --> UI[Dashboards]
  AGG --> ALR[Alert Evaluator]`,
    deepDives: [
      { title: `Pre-aggregate at write time`, body: `Computing counts on every query over raw events cannot meet 300 ms at this volume. A stream job rolls events into minute buckets per dimension combination, shrinking data by roughly four orders of magnitude. Keep raw events in cheap storage so rollups can be rebuilt when a metric definition changes.` },
      { title: `Sketches for distinct counts`, body: `Unique users cannot be summed across buckets, so store HyperLogLog sketches that merge exactly across time and dimensions with about 1 percent error. Percentiles use t-digest or histogram buckets for the same mergeability reason.` },
      { title: `Fan-out of live updates`, body: `Instead of every client polling, the aggregator emits changed buckets that a push gateway sends to subscribers of that dashboard over WebSockets. Coalesce updates to once per second per dashboard, and fall back to polling with a shared cache for clients that cannot hold a socket.` },
    ],
    tradeoffs: [`Pre-aggregation speed vs flexibility of ad-hoc dimensions`, `Exact counts vs sketches`, `Push updates vs polling with caching`],
    followUps: [`A late event arrives for a closed minute, how do you correct it?`, `How do you limit dimension cardinality explosion?`, `How would you let users add a brand new dimension to old data?`] }),

  hld({ category, slug: `olap-engine`, title: `Design a Real-Time OLAP Engine`, difficulty: `Hard`, companies: [`LinkedIn`, `Uber`, `Apache Druid users`, `ClickHouse`], tags: [`olap`, `columnar`, `bitmap-index`, `segments`],
    summary: `Answer slice-and-dice aggregations over billions of fresh events in tens of milliseconds by combining columnar segments, indexes and scatter-gather execution.`,
    functional: [`Ingest from streams and batch with rows queryable within seconds`, `Group-by, filter and time-range aggregations`, `Approximate distinct and quantile functions`, `Retention and tiering by age`, `Multi-tenant query isolation`],
    nonFunctional: [`p95 query latency under 100 ms at 1000 QPS`, `Ingestion of 1M events/s per cluster`, `Freshness under 10 s`, `Horizontally scalable with segment replication for availability`],
    estimation: [`1M events/s × 200 B = 200 MB/s; columnar compression 8x gives 25 MB/s ≈ 2.2 TB/day stored`, `90 days retained ≈ 200 TB; with 2 replicas 400 TB across nodes holding 8 TB each = 50 nodes`, `A query touching one day of 2.2 TB, pruned by time and filters to 1%, scans about 22 GB spread over 50 nodes = 440 MB per node, about 0.2 s at 2 GB/s`],
    api: [`POST /v1/query {dataSource, interval, filter, groupBy[], aggregations[]}`, `POST /v1/ingest/supervisors {stream, schema, granularity}`, `GET /v1/segments?dataSource=&interval=`],
    dataModel: [`Segment: time-chunked immutable columnar file with dictionary-encoded columns and bitmap inverted indexes`, `Segment metadata: (datasource, interval, version, shard, location)`, `Realtime buffer: in-memory rows per partition, flushed to a segment periodically`],
    diagram: `flowchart TB
  K[[Event Stream]] --> RT[Realtime Ingest Nodes]
  RT --> DEEP[(Deep Storage Segments)]
  DEEP --> HIST[Historical Nodes]
  CO[Coordinator] --> HIST
  CO --> META[(Segment Metadata)]
  Q[Query Client] --> BR[Broker]
  BR --> RT
  BR --> HIST
  BR --> CACHE[Result Cache]`,
    deepDives: [
      { title: `Columnar segments with indexes`, body: `Each time-chunked segment stores columns separately with dictionary encoding, so a filter on country becomes a bitmap lookup and an AND of bitmaps instead of a row scan. Only columns named in the query are read. Time partitioning lets the broker skip every segment outside the query interval.` },
      { title: `Scatter-gather`, body: `The broker maps the query to segments, sends partial queries to the nodes holding them, and merges partial aggregates. Aggregations must be decomposable (sum, count, mergeable sketches) so partial results combine correctly. Replicas of hot segments absorb read load and give failover.` },
      { title: `Rollup at ingest`, body: `Pre-aggregating rows with identical dimensions at the truncated timestamp can cut stored rows 10x or more for metrics workloads. The trade is losing the ability to query individual events, so keep an optional raw datasource for the cases that need it.` },
    ],
    tradeoffs: [`Rollup (small, fast) vs raw event fidelity`, `More indexes (fast reads) vs ingest cost and storage`, `Real-time ingest nodes vs batch-only segment building`],
    followUps: [`How do you update or delete rows in immutable segments?`, `How do you prevent one tenant's heavy query from hurting others?`, `How does a join with a large dimension table work?`] }),

  hld({ category, slug: `event-sourcing-platform`, title: `Design an Event Sourcing Platform`, difficulty: `Hard`, companies: [`Walmart`, `Capital One`, `Microsoft`, `ING`], tags: [`event-sourcing`, `cqrs`, `snapshots`, `projections`],
    summary: `Persist state as an immutable sequence of domain events per aggregate, and derive read models from them, while keeping writes consistent and replays tractable.`,
    functional: [`Append events to an aggregate stream with optimistic concurrency`, `Rebuild aggregate state by replaying events`, `Subscribe projections that build read models`, `Take snapshots to bound replay time`, `Upcast old event versions`],
    nonFunctional: [`Append latency under 10 ms p99`, `Strict ordering within an aggregate stream`, `Zero event loss, durable replication`, `Projection lag under 1 s in steady state`],
    estimation: [`10k appends/s × 400 B = 4 MB/s ≈ 345 GB/day of events`, `Aggregate with 1000 events replayed at 5 µs each = 5 ms; a snapshot every 100 events caps replay at about 100 events = 0.5 ms`, `20 projections each reading the global log at 10k events/s = 200k reads/s, served from sequential log reads`],
    api: [`POST /v1/streams/{aggregateId}/events {expectedVersion, events[]}`, `GET /v1/streams/{aggregateId}?from=version`, `GET /v1/all?afterPosition= (subscription feed)`],
    dataModel: [`events(stream_id, version, global_position, type, payload, metadata, ts) with unique (stream_id, version)`, `snapshots(stream_id, version, state)`, `projection_checkpoint(projection, global_position)`],
    diagram: `flowchart LR
  CMD[Command Handler] --> ES[(Event Store)]
  CMD --> SNAP[(Snapshot Store)]
  ES --> SUB[Subscription Dispatcher]
  SUB --> P1[Projection Orders]
  SUB --> P2[Projection Search]
  SUB --> P3[Projection Reports]
  P1 --> RM[(Read Models)]
  Q[Query API] --> RM`,
    deepDives: [
      { title: `Optimistic concurrency on streams`, body: `A command loads the aggregate at version N and appends with expectedVersion N. The unique key on (stream_id, version) makes a concurrent writer fail, so the handler reloads and retries or rejects. This gives per-aggregate serializability without cross-aggregate locks, which is what lets the store scale by sharding on stream id.` },
      { title: `Projections and rebuilds`, body: `Projections are pure functions of the event log tracked by a checkpoint, so they are idempotent and can be rebuilt from zero by replay when a bug is fixed. Rebuild in parallel with the live one, then switch reads, to avoid downtime. Eventual consistency means the UI may need to read its own write from the command result.` },
      { title: `Schema evolution`, body: `Events are immutable facts, so old versions live forever. Handle changes with upcasters that transform v1 events into v2 at read time, and avoid rewriting history. Store explicit event types and versions, not serialized class names, so code refactors cannot break replay.` },
    ],
    tradeoffs: [`Full audit and temporal queries vs complexity of eventual consistency`, `Snapshot frequency (replay speed vs storage)`, `Global ordering for projections vs per-stream sharded scale`],
    followUps: [`How do you handle GDPR erasure in an immutable log?`, `How do you do a cross-aggregate transaction?`, `What happens if a projection handler throws on one event?`] }),

  hld({ category, slug: `schema-registry`, title: `Design a Schema Registry`, difficulty: `Easy`, companies: [`Confluent`, `LinkedIn`, `Uber`, `Netflix`], tags: [`schema`, `compatibility`, `avro`, `governance`],
    summary: `Centrally version event and table schemas and enforce compatibility rules so producers and consumers can evolve independently without breaking each other.`,
    functional: [`Register schemas under a subject and assign versions`, `Check compatibility against earlier versions before accepting`, `Fetch a schema by global id or by subject and version`, `Configure compatibility mode per subject`, `Soft delete and deprecate versions`],
    nonFunctional: [`Schema lookup by id under 5 ms p99 after client caching`, `Registry read availability 99.99%`, `Global ids unique and never reused`, `Strong consistency for registration, so two writers cannot fork versions`],
    estimation: [`50k subjects × 10 versions × 5 KB = 2.5 GB of schemas, which fits in one replicated store`, `Producers cache id by schema, so lookups happen once per process: 20k producer instances × 5 schemas = 100k lookups on restart storms, absorbed by caching and 10 read replicas`, `Wire overhead per message: 5 bytes (magic byte plus 4 byte id) instead of a 5 KB schema, saving 99.9% on 5 KB payload headers`],
    api: [`POST /subjects/{s}/versions {schema}`, `POST /compatibility/subjects/{s}/versions/latest {schema}`, `GET /schemas/ids/{id}`],
    dataModel: [`schemas(id, fingerprint, definition, format) unique on fingerprint`, `subject_versions(subject, version, schema_id, state)`, `config(subject, compatibility_mode)`],
    diagram: `flowchart LR
  PROD[Producer] --> SRC[Registry Client Cache]
  SRC --> API[Registry API]
  API --> CHK[Compatibility Checker]
  API --> DB[(Replicated Schema Store)]
  PROD --> K[[Event Stream]]
  K --> CONS[Consumer]
  CONS --> CC[Registry Client Cache]
  CC --> API
  CI[CI Pipeline] --> CHK`,
    deepDives: [
      { title: `Compatibility modes`, body: `Backward compatibility means new consumers can read old data, so adding a field with a default is allowed but removing a required one is not. Forward means old consumers can read new data. Choose per use case: topics replayed from the start need backward, long-lived consumers that upgrade last need forward, and full gives both at the cost of flexibility.` },
      { title: `Single-writer consistency`, body: `Registration must be serialized per subject or two producers could create the same version number with different schemas. Use a leader that writes to a consensus-backed store or a compare-and-swap on the subject version. Reads can be served by any replica because versions are immutable once written.` },
      { title: `Shift-left enforcement`, body: `Run compatibility checks in CI so a breaking change fails the pull request, not production. Disable auto-registration at runtime for production producers, otherwise a typo can publish an incompatible schema to a shared topic.` },
    ],
    tradeoffs: [`Strict compatibility vs developer velocity`, `Registry as a runtime dependency vs embedding schemas in messages`, `Avro or Protobuf compactness vs JSON readability`],
    followUps: [`What happens to producers if the registry is down?`, `How do you roll out a breaking change safely?`, `How do you handle a schema reference to another schema?`] }),

  hld({ category, slug: `data-catalog-lineage`, title: `Design a Data Catalog with Lineage`, difficulty: `Medium`, companies: [`LinkedIn`, `Lyft`, `Airbnb`, `Amundsen users`], tags: [`metadata`, `lineage`, `graph`, `search`],
    summary: `Index every dataset, column and pipeline into a searchable metadata graph so people can discover data, understand its origin, and see the impact of changes.`,
    functional: [`Ingest metadata from warehouses, lakes, BI tools and pipelines`, `Search datasets by name, description, tag and owner`, `Column-level lineage upstream and downstream`, `Ownership, glossary terms and classifications`, `Usage statistics and popularity ranking`],
    nonFunctional: [`Search latency under 200 ms p95`, `Metadata freshness under 15 minutes`, `Lineage traversal of 10 hops under 1 s`, `Handle 5M assets and 50M lineage edges`],
    estimation: [`5M assets × 5 KB = 25 GB of metadata`, `50M edges × 100 B = 5 GB graph; average fan-out 10 means 10 hops can touch up to 10^10 paths, so traversal needs depth limits and de-duplication of visited nodes`, `Query logs 20M queries/day parsed for lineage at 500 B = 10 GB/day, about 230 queries/s parsed`],
    api: [`GET /v1/search?q=&filters=`, `GET /v1/assets/{urn}/lineage?direction=up&depth=5`, `PUT /v1/assets/{urn}/owners`],
    dataModel: [`asset(urn, type, properties_json, version)`, `edge(src_urn, dst_urn, kind, source) indexed both ways`, `Search index document per asset with name, tags, popularity score`],
    diagram: `flowchart LR
  SRC[Warehouses and Pipelines] --> ING[Metadata Crawlers]
  QL[Query Logs] --> PARSE[SQL Lineage Parser]
  ING --> K[[Metadata Change Stream]]
  PARSE --> K
  K --> GRAPH[(Graph Store)]
  K --> IDX[(Search Index)]
  UI[Catalog UI] --> API[Catalog API]
  API --> GRAPH
  API --> IDX`,
    deepDives: [
      { title: `Push and pull ingestion`, body: `Crawlers poll systems on a schedule, while hooks in orchestrators and warehouses push events immediately. Normalize all of them to metadata change events on a stream, with a stable URN for each asset, so the store is a deterministic fold of events and can be rebuilt by replay.` },
      { title: `Extracting lineage`, body: `Parse SQL from query logs and job definitions to map output columns to input columns, which gives column-level edges with confidence labels. Parsers fail on dynamic SQL, so allow explicit lineage declared by the pipeline as a higher-priority source. Store edge provenance so users can judge trust.` },
      { title: `Impact analysis`, body: `Downstream traversal is a bounded breadth-first search with a visited set, cached for popular assets. Before a column is dropped, the API returns dashboards and owners affected, which turns lineage from documentation into a safety check.` },
    ],
    tradeoffs: [`Graph database vs relational edge tables with recursive queries`, `Automated lineage coverage vs accuracy`, `Centralized catalog vs federated per-domain metadata`],
    followUps: [`How do you keep metadata fresh when a table is renamed?`, `How would you rank search results?`, `How do you enforce access control on metadata itself?`] }),

  hld({ category, slug: `data-quality-monitoring`, title: `Design a Data Quality Monitoring System`, difficulty: `Medium`, companies: [`Netflix`, `Airbnb`, `Monte Carlo`, `Uber`], tags: [`data-quality`, `observability`, `anomaly`, `sla`],
    summary: `Detect broken, late or silently wrong data before analysts and models consume it, combining declared rules with learned baselines and routing alerts to owners.`,
    functional: [`Declarative checks on freshness, volume, nullability, uniqueness and ranges`, `Automatic profiling and baselines per table`, `Run checks inline in pipelines or on schedule`, `Block downstream publication on critical failures`, `Incident workflow with owner routing and lineage context`],
    nonFunctional: [`Freshness alerts within 5 minutes of SLA breach`, `Checks add under 10 percent cost to warehouse spend`, `Under 5 percent false-positive alert rate`, `Scale to 100k tables and 1M check results/day`],
    estimation: [`100k tables × 8 checks = 800k checks/day ≈ 9 checks/s average`, `Metrics pushed down as SQL aggregates scanning partitions only: 1 TB daily scan budget vs 500 TB table total means partition-scoped checks`, `Results: 1M rows/day × 200 B = 200 MB/day, 73 GB/year time-series`],
    api: [`PUT /v1/tables/{t}/checks {type, params, severity}`, `POST /v1/runs {table, partition}`, `GET /v1/incidents?status=open&owner=`],
    dataModel: [`check(id, table, type, params, severity, owner)`, `result(check_id, partition, value, passed, ts) time-series`, `baseline(table, metric, seasonal_profile, updated_at)`],
    diagram: `flowchart LR
  ORC[Pipeline Orchestrator] --> RUN[Check Runner]
  SCH[Scheduler] --> RUN
  RUN --> WH[(Warehouse)]
  RUN --> RES[(Result Store)]
  RES --> DET[Anomaly Detector]
  DET --> INC[Incident Manager]
  INC --> NOTIF[Alerts to Owners]
  LIN[(Lineage Graph)] --> INC
  INC --> GATE[Publish Gate]`,
    deepDives: [
      { title: `Rules plus learned baselines`, body: `Rules catch known invariants such as unique keys and non-null ids with zero ambiguity. Learned baselines catch unknown unknowns such as row count dropping 40 percent, using seasonal models keyed by day of week so a quiet Sunday is not an incident. Combine both and let owners tune sensitivity.` },
      { title: `Cheap execution`, body: `Compute metrics as one aggregate query per partition and store only the numbers, never copying data. Use incremental checks on new partitions, and sample for expensive distribution checks. Pushing compute to the warehouse keeps data in place and respects access controls.` },
      { title: `Alert quality`, body: `Group failures by upstream root cause using lineage, so one broken source produces one incident instead of fifty. Attach impacted downstream assets and recent changes. Severity decides whether the publish gate quarantines the partition, which prevents bad data spreading.` },
    ],
    tradeoffs: [`Blocking publish on failure vs alert-only to avoid stalling pipelines`, `Sensitive detection (more incidents) vs alert fatigue`, `Inline checks (fresh) vs scheduled (cheaper)`],
    followUps: [`How do you detect that a column is silently all zeros?`, `How do you handle expected changes like a promotion spike?`, `Who owns a failing check on a shared table?`] }),

  hld({ category, slug: `ml-feature-store`, title: `Design an ML Feature Store`, difficulty: `Hard`, companies: [`Uber`, `Airbnb`, `DoorDash`, `Databricks`], tags: [`features`, `online-offline`, `point-in-time`, `low-latency`],
    summary: `Serve the same feature definitions consistently for training and for low-latency online inference, avoiding training-serving skew and label leakage.`,
    functional: [`Define features once with transformations and entities`, `Backfill historical values for training sets`, `Point-in-time correct joins for training data`, `Serve latest features online by entity key`, `Materialize from batch and streaming sources`],
    nonFunctional: [`Online read p99 under 10 ms for 50 features`, `100k online QPS`, `Offline and online values identical for the same timestamp`, `Feature freshness from seconds (streaming) to a day (batch)`],
    estimation: [`100M entities × 200 features × 8 B = 160 GB online store, 3 replicas = 480 GB, fits in memory-backed KV across about 10 nodes of 64 GB`, `100k QPS × 1 batched read each of 50 features = 100k KV calls/s, or 10k/s per node over 10 nodes`, `Offline: 100M entities × daily snapshots × 200 features × 8 B = 160 GB/day, 58 TB/year in columnar storage`],
    api: [`POST /v1/feature-views {entity, features[], source, ttl}`, `POST /v1/online/get {entity, keys[], features[]}`, `POST /v1/offline/training-set {entityDf, features[], timestampCol}`],
    dataModel: [`Offline: feature_view tables partitioned by event_ts in columnar storage`, `Online: KV with key (entity_id) → map of feature → (value, event_ts), TTL`, `Registry: feature definitions, versions, owners, data source`],
    diagram: `flowchart LR
  BAT[Batch Source] --> TR[Transformation Jobs]
  STR[Event Stream] --> SJ[Stream Transform]
  TR --> OFF[(Offline Store)]
  SJ --> OFF
  TR --> MAT[Materializer]
  SJ --> ON[(Online KV Store)]
  MAT --> ON
  REG[(Feature Registry)] --> TR
  MODEL[Model Server] --> ON
  TRAIN[Training Job] --> OFF`,
    deepDives: [
      { title: `Training-serving skew`, body: `If the training pipeline and the serving code compute a feature differently, accuracy silently drops in production. A single declarative definition compiled to both batch and streaming runtimes, plus automated comparison of online logged values against offline recomputation, catches drift early.` },
      { title: `Point-in-time joins`, body: `For each training example at time t, join the latest feature value with event_ts at or before t, never after, otherwise future information leaks into the label. This is an as-of join over large tables, implemented with sort-merge on (entity, timestamp) or partitioned time buckets, and it dominates training set build cost.` },
      { title: `Online serving`, body: `Writes go to a KV store keyed by entity with a feature map so one read fetches all features. Batch materialization is incremental and idempotent per partition, while streaming features update values in place with the event timestamp as version to ignore out-of-order writes. TTLs drop stale entities.` },
    ],
    tradeoffs: [`Dual stores (offline plus online) vs one unified store`, `Streaming features (fresh, complex) vs batch (simple, stale)`, `Pre-computed vs on-demand features at request time`],
    followUps: [`How do you backfill a new feature for two years of history?`, `A feature source goes down, what does the model receive?`, `How do you share features across teams safely?`] }),

  hld({ category, slug: `ml-training-platform`, title: `Design an ML Training Platform`, difficulty: `Hard`, companies: [`Google`, `Meta`, `Uber`, `OpenAI`], tags: [`gpu-scheduling`, `distributed-training`, `checkpointing`, `gang-scheduling`],
    summary: `Let many teams run large distributed training jobs on shared GPU clusters with fair scheduling, fault tolerance via checkpoints, and reproducible runs.`,
    functional: [`Submit jobs with container image, code, data and resource spec`, `Gang-schedule multi-GPU multi-node jobs`, `Checkpoint and resume after failure or preemption`, `Stream logs and metrics`, `Quota and priority per team`],
    nonFunctional: [`GPU utilization above 80 percent`, `Job start queue time under 10 minutes for normal priority`, `Lose at most 15 minutes of work on failure`, `Support 10k GPU clusters and 1000 concurrent jobs`],
    estimation: [`Model with 10B parameters in bf16 plus optimizer state about 16 bytes/param = 160 GB per checkpoint`, `Checkpoint every 15 minutes: 160 GB / 900 s ≈ 180 MB/s sustained write to shared storage, fine for one job but 100 such jobs need 18 GB/s, so shard and write asynchronously`, `Failure rate of 1 per 1000 GPU-days per GPU on 1024 GPUs ≈ 1 failure per day, so resume is routine`],
    api: [`POST /v1/jobs {image, command, gpus, nodes, priority, dataset, checkpointDir}`, `POST /v1/jobs/{id}/preempt`, `GET /v1/jobs/{id}/metrics`],
    dataModel: [`job(id, team, spec, state, attempt, priority)`, `checkpoint(job_id, step, uri, created_at, complete_flag)`, `quota(team, gpu_hours_per_week, burst_limit)`],
    diagram: `flowchart TB
  U[Researchers] --> API[Job API]
  API --> Q[Priority Queue and Quota]
  Q --> SCH[Gang Scheduler]
  SCH --> C1[GPU Node Group A]
  SCH --> C2[GPU Node Group B]
  C1 --> CK[(Checkpoint Storage)]
  C2 --> CK
  C1 --> DS[(Dataset Cache)]
  C1 --> MET[Metrics and Logs]
  C2 --> MET`,
    deepDives: [
      { title: `Gang scheduling and topology`, body: `A synchronous data-parallel job needs all workers at once, so the scheduler reserves the full set or none, otherwise partial allocations deadlock the cluster. It places workers on the same rack or network island because all-reduce speed depends on interconnect bandwidth. Backfilling small jobs into gaps raises utilization without delaying large reservations.` },
      { title: `Checkpointing for resilience`, body: `Each rank writes its shard asynchronously from host memory so GPUs keep training, and a checkpoint is marked complete only after all shards land, so a crash during write never produces a corrupt restore point. Preemption sends a signal giving the job time to save, which makes low priority backfill safe.` },
      { title: `Fair sharing`, body: `Teams have guaranteed quota and can burst into idle capacity, but burst jobs are preemptible when the owner needs the GPUs back. Priority classes and aging prevent starvation. Accounting by GPU-hours drives chargeback and discourages idle reservations.` },
    ],
    tradeoffs: [`Strict gang scheduling (efficient jobs) vs elastic training (flexible but complex)`, `Frequent checkpoints (less rework) vs I/O overhead`, `Dedicated clusters per team vs shared pool utilization`],
    followUps: [`A single slow GPU degrades a whole job, how do you detect it?`, `How do you ensure the dataset is not a bottleneck?`, `How do you make a run reproducible?`] }),

  hld({ category, slug: `model-serving-platform`, title: `Design a Model Serving Platform`, difficulty: `Hard`, companies: [`Google`, `Uber`, `Netflix`, `Amazon`], tags: [`inference`, `batching`, `autoscaling`, `gpu`],
    summary: `Host many models behind low-latency endpoints with efficient GPU use through batching, autoscaling and safe versioned deployments.`,
    functional: [`Deploy a model artifact as a versioned endpoint`, `Online inference over REST or gRPC`, `Dynamic request batching`, `Autoscale replicas on load`, `Per-model metrics and traffic routing`],
    nonFunctional: [`p99 latency under 100 ms for standard models`, `99.95% availability per endpoint`, `Scale from zero to N replicas in under 2 minutes`, `GPU utilization above 60 percent`],
    estimation: [`20k requests/s total; a replica serves 400 req/s at batch size 16 so 20k / 400 = 50 replicas, plus 30% headroom = 65`, `Model of 2 GB in fp16 loads in about 2 GB / 1 GB/s = 2 s from local disk, 20 s from remote storage at 100 MB/s, which dominates cold start`, `Dynamic batching with 5 ms max wait adds at most 5 ms latency while boosting throughput 5-10x over batch size 1`],
    api: [`POST /v1/models/{name}/versions/{v}:predict {inputs}`, `PUT /v1/endpoints/{name} {modelVersion, minReplicas, maxReplicas}`, `GET /v1/endpoints/{name}/metrics`],
    dataModel: [`model_version(name, version, artifact_uri, framework, signature)`, `endpoint(name, traffic_split map version → percent, scaling_policy)`, `Model cache on node: artifact checksum → local path`],
    diagram: `flowchart LR
  C[Clients] --> GW[Inference Gateway]
  GW --> RT[Router and Traffic Split]
  RT --> B1[Batcher]
  B1 --> R1[Model Replica GPU]
  RT --> R2[Model Replica CPU]
  REG[(Model Registry)] --> R1
  AS[Autoscaler] --> R1
  R1 --> MON[Metrics and Drift Logs]
  GW --> MON`,
    deepDives: [
      { title: `Dynamic batching`, body: `GPUs are efficient at matrix operations over many rows, so the server holds requests briefly up to a maximum batch size or a small timeout, then runs them together. The timeout bounds added latency while throughput rises sharply. Separate queues per model and priority keep a slow model from blocking a fast one.` },
      { title: `Autoscaling and cold start`, body: `Scale on queue depth or in-flight requests rather than CPU, since GPU workloads do not saturate CPU. Cold start is dominated by pulling and loading weights, so pre-warm node caches, keep a minimum replica count for latency-critical models, and use predictive scaling for daily patterns.` },
      { title: `Multi-model hosting`, body: `Many small or rarely used models can share a GPU with memory isolation, loading and evicting weights by LRU. Hot models get dedicated replicas. This raises utilization but needs admission control so a load spike on one tenant does not evict another's weights.` },
    ],
    tradeoffs: [`Batching throughput vs per-request latency`, `Dedicated replicas vs shared multi-model hosts`, `Warm minimum replicas (cost) vs scale-to-zero cold starts`],
    followUps: [`How do you serve a large model that does not fit on one GPU?`, `How do you roll back a bad model version instantly?`, `How do you meter usage per tenant?`] }),

  hld({ category, slug: `model-rollout-shadow`, title: `Design a Model Rollout System with Shadow and Canary`, difficulty: `Medium`, companies: [`Uber`, `Netflix`, `Spotify`, `Meta`], tags: [`shadow-traffic`, `canary`, `ab-testing`, `rollback`],
    summary: `Safely promote a new ML model to production by replaying live traffic in shadow mode, then ramping real exposure with automated guardrails and instant rollback.`,
    functional: [`Mirror production requests to a candidate model without affecting responses`, `Compare candidate and baseline outputs and latency`, `Canary with gradual traffic percentage ramps`, `Automated guardrail checks that halt or roll back`, `Online A/B experiments with assignment by user`],
    nonFunctional: [`Shadow traffic adds under 1 ms to the user path`, `Rollback within 30 s`, `Deterministic user assignment, same user sees same variant`, `Metrics decision latency under 10 minutes for guardrails`],
    estimation: [`Production 10k req/s; shadowing 100% doubles inference load, so the candidate needs capacity for 10k req/s, or sample 10% = 1k req/s`, `Detect a 1 percent drop in click rate with baseline 5 percent: roughly 16 × p(1-p)/δ² per arm = 16 × 0.0475 / (0.0005)² ≈ 3M exposures per arm`, `Logged comparison records at 1k/s × 2 KB = 2 MB/s ≈ 170 GB/day`],
    api: [`POST /v1/rollouts {model, stages[{percent, minDuration, guardrails}]}`, `POST /v1/rollouts/{id}/abort`, `GET /v1/rollouts/{id}/comparison`],
    dataModel: [`rollout(id, baseline, candidate, stage, state)`, `assignment: hash(user_id + experiment_salt) mod 10000 → variant`, `comparison_log(request_id, baseline_out, candidate_out, latencies)`],
    diagram: `flowchart LR
  REQ[Requests] --> RT[Rollout Router]
  RT --> BASE[Baseline Model]
  RT -.->|mirror| SH[Shadow Candidate]
  RT -->|small percent| CAN[Canary Candidate]
  BASE --> RESP[Response]
  CAN --> RESP
  SH --> LOG[(Comparison Log)]
  BASE --> LOG
  LOG --> GUARD[Guardrail Evaluator]
  GUARD --> RT`,
    deepDives: [
      { title: `Shadow mode`, body: `The router copies the request to the candidate asynchronously with a fire-and-forget call and a strict timeout, so a slow or crashing candidate cannot delay the response. Compare outputs offline: score disagreement, latency distribution and error rate. Shadow cannot measure user behavior effects, only technical equivalence, so it gates the canary but does not replace it.` },
      { title: `Canary ramp with guardrails`, body: `Ramp 1 percent, 5, 25, 100 with a minimum soak per stage. Guardrail metrics such as error rate, p99 latency and a business proxy are compared to the control using statistical tests with sequential corrections, since peeking repeatedly inflates false alarms. Any breach triggers automatic rollback by setting traffic back to baseline.` },
      { title: `Consistent assignment`, body: `Hash the user id with a per-experiment salt to bucket users, so a user keeps the same variant across sessions and independent experiments do not correlate. Log the assigned variant with every impression so the analysis joins exactly the exposed population.` },
    ],
    tradeoffs: [`Longer soak (safer) vs faster iteration`, `Full shadow (complete signal) vs sampled shadow (cheaper)`, `Per-request vs per-user assignment (consistency vs even load)`],
    followUps: [`The new model needs a feature the old one does not, how do you shadow it?`, `How do you handle models with delayed labels, like fraud?`, `How do you avoid interference between concurrent experiments?`] }),

  hld({ category, slug: `vector-database`, title: `Design a Vector Database`, difficulty: `Hard`, companies: [`Pinecone`, `Google`, `Meta`, `Elastic`], tags: [`ann`, `hnsw`, `embeddings`, `sharding`],
    summary: `Store hundreds of millions of embeddings and answer nearest-neighbor queries in milliseconds with metadata filtering, trading a little recall for large speedups.`,
    functional: [`Upsert vectors with ids and metadata`, `Top-k similarity search (cosine, dot, L2)`, `Filter by metadata predicates`, `Delete and update vectors`, `Namespaces for multi-tenancy`],
    nonFunctional: [`Query p99 under 50 ms at recall above 95 percent`, `Upsert visible within 5 seconds`, `Scale to 1B vectors`, `99.9% availability with replication`],
    estimation: [`1B vectors × 768 dims × 4 B = 3 TB raw; product quantization to 64 B per vector = 64 GB for codes`, `HNSW graph with 32 links × 4 B = 128 B per vector adds 128 GB, so quantized in-memory index is about 192 GB, split over 6 nodes of 64 GB`, `Queries 5k/s; each shard of 20 shards handles 5k/s because every query fans out to all shards, so size each for 5k QPS`],
    api: [`PUT /v1/collections/{c}/vectors [{id, values, metadata}]`, `POST /v1/collections/{c}/query {vector, topK, filter}`, `DELETE /v1/collections/{c}/vectors/{id}`],
    dataModel: [`Shard: ANN index (HNSW or IVF-PQ) over a vector subset + metadata inverted index`, `Write-ahead log per shard, with periodic immutable segments`, `Router map: collection → shard list (by hash of id)`],
    diagram: `flowchart LR
  C[Client] --> GW[Query Gateway]
  GW --> RT[Shard Router]
  RT --> S1[Shard 1 ANN Index]
  RT --> S2[Shard 2 ANN Index]
  RT --> S3[Shard 3 ANN Index]
  W[Writer] --> WAL[(Write-Ahead Log)]
  WAL --> S1
  S1 --> OBJ[(Segment Storage)]
  GW --> MERGE[Top-k Merge]`,
    deepDives: [
      { title: `ANN index choices`, body: `Exact search is O(N) per query, hopeless at a billion vectors. HNSW builds a navigable layered graph giving high recall at low latency but uses lots of RAM. IVF-PQ clusters vectors and compresses them to short codes, cutting memory 50x at some recall loss, often followed by re-ranking the top candidates with full vectors from disk.` },
      { title: `Filtered search`, body: `Post-filtering the top-k can return too few results when the filter is selective, while pre-filtering by scanning is slow. Practical systems use the metadata index to estimate selectivity: for broad filters traverse the graph and skip non-matching nodes, for very selective ones brute-force the small candidate set.` },
      { title: `Updates and segments`, body: `Graph indexes are expensive to modify in place. Write to a small in-memory buffer searched by brute force plus immutable index segments, then merge segments in the background. Deletes set tombstone bits that queries skip, and compaction rebuilds segments to reclaim space.` },
    ],
    tradeoffs: [`Recall vs latency vs memory (the ANN triangle)`, `Sharding by id (every query fans out) vs by cluster (routing complexity)`, `In-memory index speed vs disk-based index cost`],
    followUps: [`How do you handle a model change that re-embeds all data?`, `How do you do hybrid keyword plus vector search?`, `How do you measure recall in production?`] }),

  hld({ category, slug: `semantic-search`, title: `Design a Semantic Search System`, difficulty: `Medium`, companies: [`Google`, `Microsoft`, `Notion`, `Elastic`], tags: [`embeddings`, `hybrid-search`, `reranking`, `retrieval`],
    summary: `Return results by meaning rather than exact keywords by embedding documents and queries, combining vector retrieval with lexical search and reranking for precision.`,
    functional: [`Ingest and chunk documents, generating embeddings`, `Natural-language query returns ranked passages`, `Hybrid lexical plus vector retrieval`, `Permission-aware filtering`, `Incremental updates when documents change`],
    nonFunctional: [`Query latency under 300 ms p95 including reranking`, `Index freshness under 1 minute`, `Recall at 100 above 90 percent before reranking`, `Scale to 500M chunks`],
    estimation: [`10M documents × 50 chunks = 500M chunks; 384-dim int8 embedding = 384 B, so 500M × 384 B = 192 GB of vectors`, `Embedding on ingest: 500M chunks at 2k chunks/s per GPU is 250,000 s ≈ 70 GPU-hours for the initial build`, `Query path: embed 15 ms + ANN 30 ms + BM25 20 ms in parallel + rerank top 50 with cross-encoder 100 ms ≈ 150 ms total`],
    api: [`GET /v1/search?q=&k=&filters=`, `POST /v1/documents {id, text, acl}`, `DELETE /v1/documents/{id}`],
    dataModel: [`chunk(id, doc_id, text, embedding, acl_groups, updated_at)`, `Vector index over embeddings + inverted index over text`, `doc_state(doc_id, content_hash, embedding_model_version)`],
    diagram: `flowchart LR
  DOC[Documents] --> CH[Chunker]
  CH --> EMB[Embedding Service]
  EMB --> VI[(Vector Index)]
  CH --> LI[(Lexical Index)]
  Q[User Query] --> QE[Query Embedder]
  QE --> VI
  Q --> LI
  VI --> FUS[Rank Fusion]
  LI --> FUS
  FUS --> RR[Cross-Encoder Reranker]`,
    deepDives: [
      { title: `Chunking and embeddings`, body: `Whole documents dilute meaning, so split into passages of a few hundred tokens with overlap and attach the title and heading path to each chunk. Store a content hash so unchanged chunks are not re-embedded. Changing the embedding model requires re-indexing everything, so version the index and build the new one side by side before switching.` },
      { title: `Hybrid retrieval and fusion`, body: `Vector search handles paraphrase but misses exact identifiers and rare terms, while BM25 does the opposite. Run both in parallel and merge with reciprocal rank fusion, which needs no score calibration. A cross-encoder then reads the query and each candidate together to rerank the top 50 or so, trading latency for precision.` },
      { title: `Permissions`, body: `Leaking a restricted document through a snippet is a serious failure. Store ACL groups on each chunk and filter inside the index query, not after retrieval, so top-k is not emptied by filtering. Propagate permission changes through the same incremental update path with a freshness SLA.` },
    ],
    tradeoffs: [`Larger embedding dims (quality) vs memory and latency`, `Reranker precision vs latency and GPU cost`, `Chunk size: precise matches vs lost context`],
    followUps: [`How do you evaluate search quality offline?`, `How do you handle multilingual queries?`, `How would you add query understanding such as filters from text?`] }),

  hld({ category, slug: `recommendation-pipeline`, title: `Design a Recommendation Pipeline`, difficulty: `Hard`, companies: [`Netflix`, `YouTube`, `Spotify`, `Amazon`], tags: [`candidate-generation`, `ranking`, `two-tower`, `feedback-loop`],
    summary: `Pick a personalized handful of items from a catalog of millions in under 200 ms using staged candidate generation, ranking and re-ranking, trained from implicit feedback.`,
    functional: [`Generate candidates from multiple sources`, `Rank candidates with a learned model`, `Apply business rules, diversity and freshness`, `Log impressions and clicks for training`, `Handle cold-start users and items`],
    nonFunctional: [`End-to-end p99 under 200 ms`, `Serve 50k requests/s`, `Models refreshed at least daily, features within minutes`, `Graceful fallback to popular items`],
    estimation: [`Catalog 50M items; two-tower retrieval returns 1000 candidates via ANN in 20 ms`, `Ranker scores 1000 candidates with 200 features each: 200k feature values per request × 50k req/s = 10G feature values/s, so use a lighter first-stage ranker to cut to 200 before the heavy model`, `Impression logs: 50k req/s × 20 items × 100 B = 100 MB/s ≈ 8.6 TB/day`],
    api: [`GET /v1/recommendations?userId=&surface=&n=`, `POST /v1/events {userId, itemId, type, ts}`, `GET /v1/items/{id}/similar`],
    dataModel: [`User embedding and item embedding tables in ANN index and KV`, `Feature store: user and item features, online plus offline`, `Event log: (user, item, impression_id, action, ts) partitioned by day`],
    diagram: `flowchart LR
  U[Request] --> API[Rec API]
  API --> CG1[Embedding Retrieval]
  API --> CG2[Popular and Trending]
  API --> CG3[Recent Behavior]
  CG1 --> RK[Ranker Model]
  CG2 --> RK
  CG3 --> RK
  FS[(Feature Store)] --> RK
  RK --> RR[Re-rank Diversity and Rules]
  RR --> API
  API --> LOG[[Event Log]]`,
    deepDives: [
      { title: `Funnel architecture`, body: `Scoring millions of items with a heavy model is impossible, so a funnel narrows the set: cheap retrieval returns about 1000 items, a light ranker trims to a few hundred, a heavy ranker scores those, and a re-ranker enforces diversity and business rules. Each stage trades recall for cost, and recall at the first stage caps final quality.` },
      { title: `Training from implicit feedback`, body: `Clicks are biased by position and by what the previous model chose to show. Log the impression with position, train with position features or inverse propensity weighting, and reserve a small exploration slice of random or bandit-chosen items so the system can learn about items it never shows. Without exploration the loop reinforces itself.` },
      { title: `Cold start`, body: `New items have no interactions, so use content embeddings from text or images to place them in the retrieval space and boost them via an exploration quota. New users get popular and context-based items, then personalization takes over after a few interactions, tracked by session features that update in seconds.` },
    ],
    tradeoffs: [`Relevance vs diversity and fairness`, `Exploration cost vs long-term catalog learning`, `Real-time features (fresh) vs batch (stable and cheap)`],
    followUps: [`How do you evaluate a new ranker offline and online?`, `How do you prevent filter bubbles?`, `How do you avoid showing the same item repeatedly?`] }),

  hld({ category, slug: `search-ranking-ltr`, title: `Design a Search Ranking System with Learning to Rank`, difficulty: `Hard`, companies: [`Google`, `Amazon`, `Airbnb`, `Etsy`], tags: [`ltr`, `ranking`, `click-models`, `relevance`],
    summary: `Reorder retrieved search candidates with a learned model trained on click and purchase signals, while correcting for position bias and keeping serving fast.`,
    functional: [`Retrieve candidates from an inverted index`, `Score candidates with a learned ranking model`, `Combine relevance with business signals`, `Collect interaction logs and build training data`, `Evaluate offline with NDCG and online with A/B tests`],
    nonFunctional: [`Ranking stage adds under 50 ms p99 for 500 candidates`, `Model retrained weekly, features refreshed hourly`, `Serve 20k queries/s`, `No regression in guardrail metrics when launching`],
    estimation: [`500 candidates × 100 features × 4 B = 200 KB of features per query; at 20k QPS that is 4 GB/s of feature data, so features must be co-located or cached in the index node`, `Gradient boosted model with 500 trees × 6 levels = 3000 comparisons per doc × 500 docs = 1.5M ops ≈ 2 ms`, `Training data: 100M queries/day × 10 shown results × 100 B = 100 GB/day of logs`],
    api: [`GET /v1/search?q=&userId=&page=`, `POST /v1/feedback {queryId, itemId, action, position}`, `POST /v1/models/{id}/evaluate {dataset}`],
    dataModel: [`Index doc: text fields, static quality features, popularity counters`, `Training example: (query_id, doc_id, features, label, position)`, `Model registry: version, feature schema, offline metrics`],
    diagram: `flowchart LR
  Q[Query] --> QU[Query Understanding]
  QU --> RET[Candidate Retrieval Index]
  RET --> L1[First Pass Scorer]
  L1 --> L2[LTR Model Scorer]
  FS[(Feature Cache)] --> L2
  L2 --> BIZ[Business Rules and Blending]
  BIZ --> RES[Results]
  RES --> LOG[[Interaction Logs]]
  LOG --> TRN[Training Pipeline]
  TRN --> L2`,
    deepDives: [
      { title: `Labels from clicks`, body: `Clicks are noisy and biased toward top positions, so an item shown first gets clicks regardless of quality. Estimate examination probability per position, for example with a randomized swap experiment, and weight clicks by its inverse. Use stronger signals like purchases or long dwell as higher-grade labels, and train with a listwise or pairwise loss such as LambdaMART that optimizes ranking order.` },
      { title: `Two-stage ranking`, body: `Scoring everything with the heavy model is wasteful. Retrieval returns thousands by BM25 or embeddings, a cheap model trims to hundreds, and the full model with expensive features runs on those. Precompute query-independent features into the index so only query-document features are computed at request time.` },
      { title: `Evaluation`, body: `Offline NDCG on held-out judged or logged data filters bad models quickly but misleads on bias, so confirm every candidate model with an online interleaving or A/B test. Watch guardrails such as latency, zero-result rate and revenue per search, not just click rate.` },
    ],
    tradeoffs: [`Pointwise vs pairwise vs listwise training`, `Model complexity vs serving latency`, `Personalization lift vs privacy and cache hit rate`],
    followUps: [`How do you deal with queries that have almost no click data?`, `How would you add freshness for breaking news?`, `Interleaving vs A/B: when do you use each?`] }),

  hld({ category, slug: `ads-ctr-prediction`, title: `Design an Ads Click-Through Prediction System`, difficulty: `Hard`, companies: [`Google`, `Meta`, `Amazon`, `Criteo`], tags: [`ctr`, `calibration`, `online-learning`, `auction`],
    summary: `Predict click probability for thousands of ad candidates per request in a few milliseconds, with calibrated outputs that feed an auction and a model that keeps learning from delayed feedback.`,
    functional: [`Score candidate ads with pCTR for each request`, `Feed pCTR into the auction as bid times pCTR`, `Ingest impressions and clicks into training data`, `Retrain and deploy models frequently`, `Monitor calibration and revenue impact`],
    nonFunctional: [`Scoring p99 under 20 ms for 500 candidates`, `Calibration error under 2 percent`, `Handle 1M requests/s globally`, `New model deployed within hours of training`],
    estimation: [`1M req/s × 500 candidates = 500M predictions/s; a model costing 20 µs per prediction needs 10,000 CPU-seconds per second, so about 10k cores or batch on GPUs`, `Embedding tables: 1B sparse ids × 64 dims × 4 B = 256 GB, sharded across parameter servers`, `Click rate 1 percent: 1M req/s × 10 shown × 1 percent = 100k clicks/s positive labels out of 10M impressions/s`],
    api: [`POST /v1/score {requestContext, candidates[]}`, `POST /v1/events/impression and /click`, `POST /v1/models/{version}/promote`],
    dataModel: [`Feature vector: sparse ids (user, ad, context) + dense features`, `Training row: impression_id, features, label, click_delay`, `Embedding shard: id → vector, sharded by hash`],
    diagram: `flowchart LR
  REQ[Ad Request] --> RET[Candidate Selection]
  RET --> FEAT[Feature Assembly]
  FEAT --> PRED[pCTR Model Server]
  PRED --> AUC[Auction and Pricing]
  AUC --> SERVE[Ad Served]
  SERVE --> LOG[[Impression and Click Log]]
  LOG --> JOIN[Label Join with Delay Window]
  JOIN --> TRN[Online Training]
  TRN --> PRED`,
    deepDives: [
      { title: `Sparse features and embeddings`, body: `Inputs are mostly high-cardinality categorical ids like ad id and user segment, represented as embeddings with a feature-cross or deep component. Embedding tables dominate memory, so shard them across servers, hash rare ids into buckets and prune low-count ids. Serving co-locates hot embeddings in cache to hit the latency target.` },
      { title: `Calibration`, body: `The auction multiplies bid by predicted probability, so a pCTR that is 20 percent too high overcharges or misallocates. Ranking metrics like AUC ignore absolute scale, so add a calibration layer such as isotonic regression or Platt scaling per slice and monitor predicted over actual click ratio continuously.` },
      { title: `Delayed feedback and freshness`, body: `A click arrives seconds after the impression but conversions arrive days later. Join labels after a window, treating unlabeled recent impressions as negatives with correction, or train models that predict delay. Frequent incremental training keeps the model fresh for new campaigns but needs safeguards like validation on a holdout stream before promotion.` },
    ],
    tradeoffs: [`Model complexity vs the millisecond serving budget`, `Online learning freshness vs stability risk`, `Revenue now (exploit) vs learning about new ads (explore)`],
    followUps: [`How do you handle a brand new ad with no history?`, `A bad model ships and overspends advertisers, how do you contain it?`, `How do you train when labels are only partly observed?`] }),

  hld({ category, slug: `anomaly-detection-system`, title: `Design an Anomaly Detection System`, difficulty: `Medium`, companies: [`Datadog`, `Amazon`, `Uber`, `Twitter`], tags: [`time-series`, `seasonality`, `alerting`, `streaming`],
    summary: `Automatically flag unusual behavior across millions of metric series with low false-alarm rates, handling seasonality and trends without per-series manual thresholds.`,
    functional: [`Ingest metric time series with dimensions`, `Learn per-series baselines with daily and weekly seasonality`, `Score new points in near real time`, `Group related anomalies into incidents`, `Collect user feedback to tune sensitivity`],
    nonFunctional: [`Detection delay under 1 minute from data arrival`, `Support 5M active series at 1-minute resolution`, `False positive rate under 1 alert per 1000 series per day`, `Model cold start under 1 hour of data`],
    estimation: [`5M series × 1 point/min = 83k points/s; each point 24 B with tags hashed = 2 MB/s ingest`, `Model state per series (seasonal profile 1440 minutes × 7 days compressed to 200 floats) = 800 B × 5M = 4 GB, fits in memory across a few stream workers`, `Retained history: 5M × 1440 × 24 B = 173 GB/day raw; keep 14 days hot = 2.4 TB`],
    api: [`POST /v1/series/{id}/points [{ts, value}]`, `PUT /v1/monitors {selector, sensitivity, notify}`, `POST /v1/anomalies/{id}/feedback {label}`],
    dataModel: [`series(id, tags_hash) → time-ordered values in TSDB`, `model_state(series_id, seasonal_profile, level, variance, updated_at)`, `anomaly(id, series_id, start, end, score, incident_id, feedback)`],
    diagram: `flowchart LR
  M[Metric Sources] --> K[[Ingest Stream]]
  K --> TSDB[(Time-Series Store)]
  K --> SC[Streaming Scorer]
  ST[(Model State Store)] --> SC
  SC --> AN[Anomaly Events]
  AN --> GRP[Incident Grouper]
  GRP --> AL[Alert Router]
  TRN[Batch Model Trainer] --> ST
  TSDB --> TRN
  AL --> FB[User Feedback]
  FB --> TRN`,
    deepDives: [
      { title: `Seasonal baselines`, body: `Fixed thresholds fail because traffic at 3 a.m. and noon differ, and weekdays differ from weekends. Decompose each series into trend, seasonality and residual, then alert on residuals beyond a multiple of the robust standard deviation, such as median absolute deviation. Robust statistics keep past anomalies from poisoning the baseline.` },
      { title: `Controlling false positives`, body: `Require persistence, such as 3 of the last 5 points anomalous, to ignore single-point noise. Correlate anomalies across series of the same service or deployment and send one grouped incident. Use feedback labels to adjust per-monitor thresholds, since a cost of a missed anomaly differs between a revenue metric and a debug metric.` },
      { title: `Scaling the scorer`, body: `Partition series by hash across stream workers so each keeps model state in memory and scores points incrementally in O(1) with exponentially weighted updates. A batch job retrains richer models nightly and ships new parameters to the state store, so heavy learning stays off the hot path.` },
    ],
    tradeoffs: [`Sensitivity (catch more) vs alert fatigue`, `Simple statistical models (explainable) vs deep models (flexible, costly)`, `Per-series models vs shared models for sparse series`],
    followUps: [`How do you handle a planned event like a sale that looks anomalous?`, `How do you treat brand-new series with no history?`, `How would you detect an anomaly in a multi-dimensional breakdown?`] }),

  hld({ category, slug: `federated-query-engine`, title: `Design a Federated Query Engine`, difficulty: `Hard`, companies: [`Facebook (Presto)`, `Starburst`, `Google`, `Dremio`], tags: [`federation`, `pushdown`, `distributed-sql`, `connectors`],
    summary: `Run one SQL query across heterogeneous sources such as lakes, relational databases and APIs by planning pushdown, moving only the minimum data, and joining in a distributed engine.`,
    functional: [`Connector SPI for each data source`, `Single SQL dialect across catalogs`, `Join tables from different systems`, `Predicate and aggregation pushdown`, `Per-source credentials and access control`],
    nonFunctional: [`Interactive queries over lake data in seconds`, `No overload of source operational databases`, `Scale workers horizontally to hundreds of nodes`, `Fault tolerance for long queries`],
    estimation: [`Join of a 10 B row lake table with a 1M row Postgres table: broadcasting 1M × 100 B = 100 MB to each of 100 workers = 10 GB network, vs shuffling 10 B × 100 B = 1 TB, so broadcast wins`, `Pushing a filter that keeps 1 percent of a 500 GB source table reduces transfer from 500 GB to 5 GB, 100x less`, `Coordinator tracks 100 workers × 8 splits each = 800 concurrent splits per stage with sub-ms scheduling`],
    api: [`POST /v1/statement {sql, catalog, user}`, `GET /v1/statement/{queryId}/nextUri (paged results)`, `Connector SPI: getSplits, createPageSource, pushdownPredicate`],
    dataModel: [`Catalog: connector name → properties and credentials reference`, `Table statistics: row count, distinct values, min/max for cost-based planner`, `Split: unit of work (file range or DB key range) assigned to a worker`],
    diagram: `flowchart TB
  CL[SQL Client] --> CO[Coordinator]
  CO --> PL[Parser and Cost-Based Planner]
  PL --> STAT[(Statistics Store)]
  CO --> W1[Worker 1]
  CO --> W2[Worker 2]
  W1 --> LK[(Data Lake Connector)]
  W2 --> PG[(Relational DB Connector)]
  W1 --> W2
  CO --> AC[Access Control]`,
    deepDives: [
      { title: `Pushdown`, body: `Each connector advertises what it can evaluate: filters, projections, limits, sometimes aggregations. The planner pushes the maximum down so the source discards rows before network transfer, which is usually the dominant cost. Fall back to engine execution for unsupported functions, and be careful that semantics such as collation and null handling match between systems.` },
      { title: `Cross-source joins and statistics`, body: `Cost-based planning needs table cardinalities, and remote sources may offer none, so collect and cache statistics asynchronously. With them the planner chooses broadcast for a small side and partitioned shuffle for two large sides, and can reorder joins to reduce intermediates. Without stats, default to conservative plans that bound memory.` },
      { title: `Protecting sources`, body: `Parallel splits against an operational database can look like a denial-of-service attack. Cap concurrent connections per connector, prefer read replicas, and throttle scan rate. For fault tolerance on long queries, spool intermediate exchange data to object storage so a failed worker retries only its tasks.` },
    ],
    tradeoffs: [`Federation convenience vs moving data into one engine for speed`, `Broadcast vs shuffle joins (memory vs network)`, `Pushdown richness vs cross-source semantic consistency`],
    followUps: [`How do you enforce row-level security across sources?`, `Source schemas change under you, how do plans stay valid?`, `How would you cache hot remote data?`] }),

  hld({ category, slug: `workflow-orchestrator`, title: `Design a Durable Workflow Orchestrator`, difficulty: `Hard`, companies: [`Uber (Cadence)`, `Temporal`, `Netflix`, `Amazon`], tags: [`workflow`, `durable-execution`, `state-machine`, `retries`],
    summary: `Run long-lived multi-step business processes that survive crashes and deploys by persisting every decision as history and resuming deterministically.`,
    functional: [`Define workflows as code or state machines`, `Durable timers and waiting on external signals`, `Activity execution with retries and timeouts`, `Query workflow state and cancel or signal runs`, `Versioning of running workflows`],
    nonFunctional: [`No lost or double-executed workflow steps (at-least-once activities, exactly-once decisions)`, `Workflow start latency under 50 ms`, `Support 10M open workflows and 20k state transitions/s`, `Recover automatically from worker or node failure`],
    estimation: [`20k transitions/s × 1 KB event = 20 MB/s ≈ 1.7 TB/day of history`, `10M open workflows × 20 KB average history = 200 GB active state, partitioned into 1024 shards of about 200 MB`, `Timers: 10M workflows each with a timer, fire rate averaging 1 per workflow per day = 115 timers/s`],
    api: [`POST /v1/workflows {type, id, input}`, `POST /v1/workflows/{id}/signal {name, payload}`, `Worker poll: PollTask(taskQueue) returns decision or activity task`],
    dataModel: [`history(workflow_id, event_id, type, payload) append-only, sharded by workflow_id`, `timers(shard, fire_at, workflow_id)`, `task_queue(name, task_id, workflow_id, kind)`],
    diagram: `flowchart LR
  CL[Client] --> FE[Frontend Service]
  FE --> HS[History Service Shards]
  HS --> DB[(History and State Store)]
  HS --> TQ[Task Queues]
  TQ --> WK[Worker Fleet]
  WK --> ACT[Activities External Calls]
  WK --> HS
  HS --> TM[Timer Service]
  TM --> HS`,
    deepDives: [
      { title: `Event-sourced history and replay`, body: `Every decision and activity result is appended to the workflow history. After a crash, a worker replays the workflow code against the history to rebuild local variables, skipping already-recorded activities. This requires workflow code to be deterministic: no random numbers, wall-clock reads or direct IO, which are replaced by recorded side-effect APIs.` },
      { title: `Sharding and ownership`, body: `Workflows are hash-partitioned onto shards, each owned by one history node at a time via a lease, so state transitions for a workflow are serialized without distributed locks. On node failure another node takes the shard lease and continues from the database, and fencing tokens reject writes from a stale owner.` },
      { title: `Activities and retries`, body: `Activities may run more than once, so they must be idempotent, usually by deriving an idempotency key from the workflow id and activity id. Retry policy with exponential backoff, heartbeat timeouts for detecting stuck workers and start-to-close timeouts give bounded failure handling without blocking the workflow.` },
    ],
    tradeoffs: [`Code-defined workflows (flexible, determinism rules) vs declarative DSL (simple, limited)`, `Long histories (full replay cost) vs continue-as-new checkpoints`, `Centralized orchestration vs choreography with events`],
    followUps: [`How do you deploy new workflow code while old runs are open?`, `How do you implement a saga with compensations?`, `How would you handle a workflow with a million child workflows?`] }),

  hld({ category, slug: `data-deduplication`, title: `Design a Large-Scale Data Deduplication System`, difficulty: `Medium`, companies: [`Dropbox`, `Google`, `Meta`, `Backblaze`], tags: [`dedup`, `hashing`, `bloom-filter`, `minhash`],
    summary: `Detect and remove exact and near-duplicate records or files across billions of items without comparing every pair, balancing precision, recall and cost.`,
    functional: [`Exact duplicate detection via content hash`, `Near-duplicate detection for text or records`, `Choose a canonical record and merge or link the rest`, `Streaming dedup at ingest and batch dedup of history`, `Audit and undo of merges`],
    nonFunctional: [`Ingest-time check under 5 ms p99`, `Dedup 10B records in a nightly batch within 4 hours`, `False-positive merge rate under 0.01 percent`, `Memory efficient lookups for 10B keys`],
    estimation: [`10B keys × 16 B hash = 160 GB; a Bloom filter at 1 percent false positive needs about 9.6 bits per key = 12 GB, small enough for memory on a few nodes`, `Naive pairwise comparison of 10B records is 5×10^19 pairs, impossible; MinHash with LSH buckets compares only candidates sharing a band, typically around 100 per record, = 10^12 comparisons`, `Chunk-level file dedup with 8 KB average chunks: 1 PB / 8 KB = 125B chunk hashes × 32 B = 4 TB of index, so use a sharded KV with a Bloom filter in front`],
    api: [`POST /v1/records {payload} returns {id, duplicateOf?}`, `POST /v1/jobs/dedup {dataset, similarityThreshold}`, `POST /v1/merges/{id}/undo`],
    dataModel: [`hash_index(content_hash) → canonical_id, refcount`, `lsh_bucket(band_id, band_hash) → list of record_ids`, `merge_log(canonical_id, merged_id, score, ts) for audit`],
    diagram: `flowchart LR
  IN[Incoming Records] --> BF[Bloom Filter Check]
  BF --> HX[(Hash Index KV)]
  HX --> DEC[Duplicate Decision]
  IN --> SIG[MinHash Signature]
  SIG --> LSH[(LSH Bucket Store)]
  LSH --> CAND[Candidate Pairs]
  CAND --> VER[Pairwise Verifier]
  VER --> DEC
  DEC --> MRG[Merge and Audit Log]`,
    deepDives: [
      { title: `Exact dedup`, body: `Hash content with a strong function and look it up in a sharded KV store keyed by hash. A Bloom filter in front answers most definitely-new items from memory, so only probable matches hit the store. Always compare bytes or a second hash on a match before deleting anything, since a collision would be data loss.` },
      { title: `Near-duplicates with MinHash and LSH`, body: `Represent each document as a set of shingles and compute a MinHash signature that approximates Jaccard similarity. Locality-sensitive hashing splits the signature into bands, and items sharing any band bucket become candidate pairs. Tune bands and rows to set the similarity threshold, then verify candidates exactly so precision stays high.` },
      { title: `Safe merging`, body: `Merge by linking to a canonical record with reference counts and a merge log rather than deleting immediately, so a wrong merge can be undone. Pick the canonical by quality rules such as most complete or most recent. Run merges as a batch job with dry-run reports before enabling destructive cleanup.` },
    ],
    tradeoffs: [`Precision vs recall in near-duplicate thresholds`, `Inline dedup latency vs offline batch savings`, `Fixed-size vs content-defined chunking for files`],
    followUps: [`How do you dedup across tenants without leaking information?`, `How do you delete a chunk that many files reference?`, `How do you handle records that are similar but legitimately distinct?`] }),

  hld({ category, slug: `clickstream-analytics`, title: `Design a Clickstream Analytics Platform`, difficulty: `Medium`, companies: [`Google`, `Adobe`, `Amplitude`, `Mixpanel`], tags: [`clickstream`, `sessionization`, `funnels`, `event-ingestion`],
    summary: `Collect billions of user interaction events from web and mobile, then turn them into sessions, funnels and retention reports with seconds-to-hours freshness.`,
    functional: [`SDK event collection with batching and offline buffering`, `Sessionization and user identity stitching`, `Funnel and retention queries`, `Segment events by properties`, `Raw event export`],
    nonFunctional: [`Ingestion endpoint p99 under 50 ms and 99.99% availability`, `Dashboards query in under 2 s over 90 days`, `No more than 0.1 percent event loss`, `Handle 300k events/s peak`],
    estimation: [`300k events/s peak × 1 KB = 300 MB/s; average 100k/s × 86,400 = 8.6B events/day ≈ 8.6 TB/day raw`, `Columnar compression 6x ≈ 1.4 TB/day, 90 days hot = 130 TB`, `Sessionization: 30-minute inactivity gap; 100k events/s across 20M active users needs keyed state of 20M × 500 B = 10 GB`],
    api: [`POST /v1/collect [{anonId, userId?, event, props, ts}] (batched)`, `POST /v1/query/funnel {steps[], window, filter}`, `GET /v1/users/{id}/timeline`],
    dataModel: [`events(project, event_date, user_key, ts, name, props) columnar, partitioned by date, clustered by user_key`, `identity_map(anon_id → user_id, first_seen)`, `sessions(session_id, user_key, start, end, entry, exit)`],
    diagram: `flowchart LR
  SDK[Web and Mobile SDK] --> EDGE[Collection Edge]
  EDGE --> K[[Event Stream]]
  K --> ENR[Enrichment and Identity]
  ENR --> SES[Sessionizer]
  ENR --> STORE[(Columnar Event Store)]
  SES --> STORE
  K --> RAW[(Raw Archive)]
  Q[Query Service] --> STORE
  UI[Reports] --> Q`,
    deepDives: [
      { title: `Reliable cheap ingestion`, body: `The edge does minimal work: validate, stamp server time and append to a durable stream, returning 200 quickly. SDKs batch and retry with event ids so the pipeline de-duplicates retries. Client clocks are unreliable, so store both client and server timestamps and use server time to correct skew.` },
      { title: `Sessionization and identity`, body: `Group events per user key into sessions that end after 30 minutes of inactivity, using keyed streaming state with late-event handling. Anonymous ids merge to a user id on login via an identity graph; because merging rewrites history, resolve at query time with the map or reprocess affected users in a batch.` },
      { title: `Funnel queries`, body: `A funnel finds users who did step A then B then C within a window. Clustering events by user and sorting by time makes it a single scan per user using window functions, instead of self-joins that explode. Pre-aggregating common funnels and caching results keeps dashboards fast.` },
    ],
    tradeoffs: [`Precomputed reports (fast) vs ad-hoc exploration (flexible)`, `Client-side vs server-side event tracking (blocking vs accuracy)`, `Sampling for cost vs exact counts`],
    followUps: [`How do you handle ad blockers dropping events?`, `How do you respect user opt-out and consent?`, `How would you detect bot traffic?`] }),

  hld({ category, slug: `user-segmentation`, title: `Design a User Segmentation System`, difficulty: `Medium`, companies: [`Braze`, `Segment`, `Airbnb`, `Spotify`], tags: [`segmentation`, `bitmaps`, `rules-engine`, `audiences`],
    summary: `Let marketers define audiences by behavior and attributes, evaluate them over hundreds of millions of users, and keep memberships fresh enough to trigger campaigns.`,
    functional: [`Define segments with boolean rules over attributes and events`, `Batch evaluate all users and incrementally update on events`, `Count audience size and preview samples`, `Export membership to campaign and ad systems`, `Membership change notifications (enter or exit)`],
    nonFunctional: [`Segment size estimate under 2 s`, `Real-time rule segments update within 30 s of an event`, `Support 100M users and 50k active segments`, `Consistent membership snapshot for campaign sends`],
    estimation: [`100M users × 50k segments = 5×10^12 bits = 625 GB as bitmaps, compressed roaring bitmaps often 10x smaller, about 60 GB`, `Events 50k/s; each event affects on average 5 candidate segments = 250k rule evaluations/s`, `Batch recompute of 1000 complex segments scanning 100M × 1 KB profiles = 100 GB takes about 100 s per scan at 1 GB/s if segments are evaluated in one pass`],
    api: [`POST /v1/segments {name, rule}`, `GET /v1/segments/{id}/count`, `GET /v1/segments/{id}/members?cursor=`],
    dataModel: [`user_profile(user_id, attributes, computed traits)`, `segment_bitmap(segment_id, version) → compressed bitmap of user ordinals`, `membership_changes(segment_id, user_id, enter_or_exit, ts)`],
    diagram: `flowchart LR
  EV[[Event Stream]] --> RE[Rule Evaluator]
  PR[(Profile Store)] --> RE
  DEF[(Segment Definitions)] --> RE
  RE --> BM[(Segment Bitmaps)]
  BATCH[Batch Recompute Job] --> BM
  PR --> BATCH
  BM --> CNT[Count and Preview API]
  BM --> DIFF[Membership Diff Publisher]
  DIFF --> OUT[Campaign and Ads Systems]`,
    deepDives: [
      { title: `Bitmap membership`, body: `Assign each user a dense integer ordinal and store each segment as a compressed bitmap. Combining segments with AND, OR and NOT becomes fast bitwise operations, and counts are population counts, so audience size comes back in milliseconds. A mapping table translates ordinals back to user ids at export.` },
      { title: `Streaming plus batch`, body: `Rules based on current attributes or recent events are re-evaluated per event for only the segments that reference the changed attribute, found via an inverted index from attribute to segments. Time-window rules such as purchased in last 30 days need expiry events or a periodic batch pass, because a user can leave a segment without any new event.` },
      { title: `Consistent snapshots`, body: `A campaign send must see one stable audience, not membership changing mid-send. Version bitmaps and have the sender pin a version, while diffs between versions drive enter and exit triggers exactly once by recording the last delivered version per segment.` },
    ],
    tradeoffs: [`Real-time evaluation cost vs batch simplicity`, `Bitmaps (fast set math) vs row-level membership tables (easy joins)`, `Consistency of snapshots vs freshness`],
    followUps: [`How do you compute lookalike audiences?`, `A rule references another segment, how do you avoid cycles?`, `How do you handle consent and suppression lists?`] }),

  hld({ category, slug: `gdpr-deletion-pipeline`, title: `Design a GDPR Data Deletion Pipeline`, difficulty: `Hard`, companies: [`Google`, `Meta`, `Spotify`, `Uber`], tags: [`privacy`, `deletion`, `compliance`, `data-lineage`],
    summary: `Guarantee that a user's personal data is erased from every store, backup, derived dataset and log within the legal deadline, with proof, despite immutable files and copies everywhere.`,
    functional: [`Accept verified deletion requests and track their status`, `Discover all systems holding the user's data via a data map`, `Fan out deletion tasks to each system`, `Handle immutable stores such as lake files and backups`, `Produce an auditable completion certificate`],
    nonFunctional: [`Complete within 30 days of the request, internal target 7 days`, `Every deletion verified, with retries until success`, `No deletion of other users data (zero collateral)`, `Handle 100k requests/day`],
    estimation: [`100k requests/day × 200 systems = 20M deletion tasks/day ≈ 230 tasks/s`, `Lake rewrite: if 1 percent of 100 PB must be rewritten per week to remove rows, 1 PB/week ≈ 1.65 GB/s sustained rewrite capacity, so batch deletions and apply them in bulk`, `Request ledger: 100k/day × 2 KB = 200 MB/day, kept for years for audit`],
    api: [`POST /v1/deletion-requests {subjectId, scope, verification}`, `GET /v1/deletion-requests/{id} (per-system status)`, `Connector contract: delete(subjectKey) and verify(subjectKey)`],
    dataModel: [`request(id, subject_id, received_at, deadline, state)`, `task(request_id, system, state, attempts, verified_at)`, `data_map(system, dataset, subject_key_column, retention_policy)`],
    diagram: `flowchart TB
  U[User or Support] --> REQ[Request Intake and Identity Check]
  REQ --> LED[(Request Ledger)]
  LED --> ORCH[Deletion Orchestrator]
  MAP[(Data Map and Lineage)] --> ORCH
  ORCH --> OLTP[Operational Databases]
  ORCH --> SEARCH[Search and Cache]
  ORCH --> BATCH[Lake Compaction Deleter]
  ORCH --> ML[Feature and Model Stores]
  OLTP --> VER[Verifier]
  BATCH --> VER
  VER --> CERT[Audit Certificate]`,
    deepDives: [
      { title: `Knowing where data lives`, body: `Deletion is only as complete as your data map. Maintain a catalog of every dataset with a subject-key column and propagate through lineage to derived tables, caches, search indexes and ML features. New datasets must register before launch, enforced in CI, otherwise untracked copies make the guarantee false.` },
      { title: `Immutable storage`, body: `Columnar lake files cannot delete a row in place. Collect pending deletions and run periodic bulk rewrites that filter out subjects, which amortizes the cost over many users and finishes within the deadline. Backups are handled by short retention plus a suppression list re-applied after any restore, and crypto-shredding with per-user keys is an alternative for append-only logs.` },
      { title: `Reliability and proof`, body: `The orchestrator is idempotent and retries each task with backoff until a verification query confirms the data is gone. Unresolved tasks escalate before the deadline. The ledger records timestamps and outcomes but not the deleted data itself, so the audit record does not become new personal data.` },
    ],
    tradeoffs: [`Hard delete vs anonymization (analytics value vs strict erasure)`, `Per-user encryption keys (cheap delete) vs key management complexity`, `Immediate deletion vs batched rewrites (cost vs speed)`],
    followUps: [`How do you handle data already used to train a model?`, `A restored backup resurrects deleted users, how do you prevent it?`, `How do you verify a third-party processor deleted data?`] }),

  hld({ category, slug: `ml-experiment-tracking`, title: `Design an ML Experiment Tracking System`, difficulty: `Easy`, companies: [`Weights and Biases`, `Databricks`, `Google`, `Netflix`], tags: [`experiments`, `metrics`, `artifacts`, `reproducibility`],
    summary: `Record parameters, metrics, code versions and artifacts for every training run so researchers can compare, reproduce and promote models with confidence.`,
    functional: [`Create runs with parameters, tags and git commit`, `Log metrics over time at high frequency`, `Store artifacts such as checkpoints and plots`, `Compare runs side by side and query by parameter`, `Link a run to a registered model version`],
    nonFunctional: [`Metric logging overhead under 1 ms and never blocks training`, `Dashboard loads 10k-point curves in under 1 s`, `Durable artifact storage`, `Support 10k concurrent runs`],
    estimation: [`10k concurrent runs × 50 metrics × 1 point/s = 500k points/s, 16 B each = 8 MB/s ingest`, `Per day 500k × 86,400 = 43B points ≈ 690 GB raw; downsample to 1 point per 10 s after 7 days to cut 10x`, `Artifacts: 1000 runs/day × 2 GB checkpoint = 2 TB/day in object storage`],
    api: [`POST /v1/runs {experiment, params, tags, gitCommit}`, `POST /v1/runs/{id}/metrics [{key, step, value, ts}]`, `GET /v1/experiments/{id}/runs?filter=&orderBy=`],
    dataModel: [`run(id, experiment_id, params, status, git_commit, start, end)`, `metric(run_id, key, step, value, ts) partitioned by run_id`, `artifact(run_id, path, uri, size, checksum)`],
    diagram: `flowchart LR
  TR[Training Script SDK] --> BUF[Async Local Buffer]
  BUF --> API[Tracking API]
  API --> K[[Metric Stream]]
  K --> TS[(Metric Store)]
  API --> DB[(Run Metadata DB)]
  TR --> ART[(Artifact Object Store)]
  UI[Comparison UI] --> API
  API --> REG[Model Registry]`,
    deepDives: [
      { title: `Non-blocking logging`, body: `The SDK writes metrics into an in-memory queue and a background thread flushes batches, so a slow network never stalls the GPU job. If the server is unreachable, spill to local disk and replay later using the run id and step as an idempotency key, so retried batches do not create duplicate points.` },
      { title: `Metric storage and queries`, body: `Metrics are append-only time series keyed by run and name, a good fit for columnar or time-series storage partitioned by run. Rendering curves with millions of points needs server-side downsampling such as min-max bucketing, which preserves spikes that naive striding would hide.` },
      { title: `Reproducibility`, body: `A run is reproducible only if you capture code version, parameters, dataset version, environment and random seed. Snapshot the git commit and diff, container image digest and dataset hash automatically in the SDK, since relying on researchers to enter them manually leaves gaps.` },
    ],
    tradeoffs: [`Rich automatic capture vs privacy and storage cost`, `Hosted multi-tenant service vs self-hosted control`, `Raw metric retention vs downsampled history`],
    followUps: [`How do you support hyperparameter sweeps across hundreds of runs?`, `How do you handle a run that crashes without a final status?`, `How do you enforce access control per project?`] }),
];
