import { hld } from '../helpers';
const category = `Storage and Databases`;
export const batch6 = [
  hld({ category, slug: `distributed-sql-database`, title: `Design a Distributed SQL Database`, difficulty: `Hard`, companies: [`Google`, `Cockroach Labs`, `PingCAP`, `Amazon`], tags: [`newsql`, `consensus`, `transactions`, `sharding`],
    summary: `Build a horizontally scalable relational database that keeps SQL semantics and serializable transactions across shards and regions.`,
    functional: [`Execute SQL with joins, secondary indexes and ACID transactions`, `Automatically split and rebalance data across nodes`, `Online node add/remove with no downtime`, `Consistent reads at a chosen timestamp`],
    nonFunctional: [`Serializable isolation by default`, `99.99% availability surviving one node or zone loss`, `Single-row read p99 under 10 ms in-region`, `Zero data loss on failure (RPO 0) via majority replication`],
    estimation: [`100k transactions/s peak, avg 5 row writes of 200 B each = 100 MB/s of logical writes`, `Replication factor 3 = 300 MB/s cluster write bandwidth, about 26 TB/day`, `Range size 512 MB: 100 TB of data / 512 MB is about 200k ranges, each a Raft group`],
    api: [`SQL over the PostgreSQL wire protocol: BEGIN, SELECT, UPDATE, COMMIT`, `Admin: POST /v1/nodes/{id}/drain`, `Admin: GET /v1/ranges/{id}/status`],
    dataModel: [`Ordered key-value space: table and index rows encoded as (table_id, index_id, pk) to value`, `Range descriptor: (start_key, end_key, replicas, leaseholder) in a meta index`, `Transaction record: (txn_id, status, commit_ts) on the first written range`],
    diagram: `flowchart LR
  C[SQL Client] --> GW[SQL Gateway Node]
  GW --> PL[Planner and Executor]
  PL --> TC[Txn Coordinator]
  TC --> R1[Range Leader A]
  TC --> R2[Range Leader B]
  R1 --> F1[Raft Followers A]
  R2 --> F2[Raft Followers B]
  PL --> MD[(Range Metadata)]
  PD[Placement Scheduler] --> MD`,
    deepDives: [
      { title: `Ranges and Raft`, body: `The key space is cut into contiguous ranges, each replicated by its own Raft group. Small ranges let the scheduler move load in small units and keep leader election local, so one hot range never stalls the rest. Reads go to a leaseholder so they avoid a consensus round.` },
      { title: `Cross-range transactions`, body: `A transaction writes intents on each range and commits by flipping a single transaction record, a form of two-phase commit where the record is the atomic point. Timestamps come from hybrid logical clocks, with read refresh or restart when a conflicting write lands inside the uncertainty window. This avoids a central timestamp oracle at the cost of occasional retries.` },
      { title: `Distributed query execution`, body: `The planner pushes filters and partial aggregates down to the ranges and streams results back, rather than pulling rows to the gateway. Locality-aware placement keeps a table's leaseholders near its users to avoid cross-region latency on the hot path.` },
    ],
    tradeoffs: [`Serializable isolation vs. lower latency from weaker isolation levels`, `Small ranges (flexible balancing) vs. metadata and Raft overhead`, `Atomic clocks (tight bounds) vs. hybrid clocks (commodity hardware, more restarts)`],
    followUps: [`How do you split a range while it is taking writes?`, `How would you survive loss of an entire region?`, `How do you run a schema change without blocking queries?`],
  }),
  hld({ category, slug: `document-database`, title: `Design a Document Database`, difficulty: `Medium`, companies: [`MongoDB`, `Amazon`, `Google`, `Microsoft`], tags: [`document-store`, `sharding`, `indexing`, `replication`],
    summary: `Store flexible JSON-like documents with rich secondary indexes and horizontal scaling while giving single-document atomicity by default.`,
    functional: [`Insert, update and delete schemaless documents by id`, `Query by arbitrary fields using secondary indexes`, `Partial updates of nested fields`, `Optional multi-document transactions`],
    nonFunctional: [`Single-document operations atomic and linearizable on the primary`, `99.99% availability with automatic failover under 15 s`, `Reads p99 under 20 ms on indexed queries`, `Tunable durability via write concern`],
    estimation: [`20k writes/s and 100k reads/s, average document 2 KB`, `Writes: 20k x 2 KB = 40 MB/s; 3.5 TB/day before indexes, about 5 TB/day with indexes at 40 percent overhead`, `1 TB per shard working set: 500 TB of data needs about 500 shards, or fewer with 4 TB shards`],
    api: [`POST /v1/collections/{c}/documents`, `GET /v1/collections/{c}/documents?filter=&sort=&limit=`, `PATCH /v1/collections/{c}/documents/{id} with set/unset operators`],
    dataModel: [`Document: _id, version, body stored as binary JSON in a B-tree or LSM keyed by _id`, `Secondary index: (field_value, _id) entries, optionally multikey for arrays`, `Shard map: shard key ranges or hash buckets to replica sets`],
    diagram: `flowchart LR
  C[Client] --> RT[Query Router]
  RT --> CFG[(Config and Shard Map)]
  RT --> S1[Shard 1 Primary]
  RT --> S2[Shard 2 Primary]
  S1 --> S1R[Shard 1 Secondaries]
  S2 --> S2R[Shard 2 Secondaries]
  S1 --> OP[Oplog]
  OP --> S1R`,
    deepDives: [
      { title: `Shard key choice`, body: `A monotonically increasing key sends all inserts to one shard, so hash the key or use a compound key whose prefix spreads writes. Range sharding keeps range scans cheap but needs auto-splitting and a balancer for hot chunks. The shard key also fixes which queries are single-shard, so pick it from the dominant access pattern.` },
      { title: `Replication via oplog`, body: `The primary appends every change to an ordered operation log, and secondaries tail and apply it idempotently. Elections use a Raft-like protocol with terms so a stale primary cannot commit once a majority has moved on. Write concern majority waits for replication to a quorum, which prevents rollback of acknowledged writes.` },
      { title: `Secondary indexes`, body: `Local indexes live with each shard, so a query without the shard key must scatter-gather to all shards. Embedding related data in one document avoids joins and keeps updates atomic, but unbounded arrays grow documents past size limits and hurt rewrites.` },
    ],
    tradeoffs: [`Embedding vs. referencing related documents`, `Local secondary indexes (cheap writes, scatter reads) vs. global indexes (single-shard reads, costlier writes)`, `Write concern majority (safe) vs. w=1 (faster, can lose data on failover)`],
    followUps: [`How do you change the shard key of a live collection?`, `How would you implement multi-document transactions across shards?`, `How do you stop one large document from causing latency spikes?`],
  }),
  hld({ category, slug: `graph-database`, title: `Design a Graph Database`, difficulty: `Hard`, companies: [`Neo4j`, `Meta`, `LinkedIn`, `Amazon`], tags: [`graph`, `traversal`, `partitioning`, `indexing`],
    summary: `Store billions of nodes and edges and answer multi-hop traversals in milliseconds, even though graphs resist clean partitioning.`,
    functional: [`Create nodes, edges and properties with labels and types`, `Traverse neighbors up to N hops with filters`, `Shortest path and pattern-match queries`, `Index nodes by property for entry points`],
    nonFunctional: [`1-hop neighbor lookup p99 under 5 ms`, `2-3 hop traversals p99 under 100 ms with bounded fan-out`, `99.95% availability with replicated partitions`, `Eventual consistency across replicas, ACID per partition`],
    estimation: [`10B nodes and 100B edges; edge record 32 B plus ids gives about 3.2 TB of edges, 1 TB of node data`, `Adjacency list average degree 10: 1-hop reads 10 edges, 3 hops about 1000 edges visited`, `50k queries/s x average 500 edge visits = 25M edge reads/s across the cluster`],
    api: [`POST /v1/nodes and POST /v1/edges {from, to, type, props}`, `POST /v1/query {pattern, startNode, maxHops, limit}`, `GET /v1/nodes/{id}/neighbors?type=&dir=out&limit=`],
    dataModel: [`Node store: node_id to (labels, property pointer, first edge pointer)`, `Edge store as adjacency lists keyed (node_id, edge_type, direction) sorted by target id`, `Property index: (label, property, value) to node_id list`],
    diagram: `flowchart LR
  C[Client] --> QP[Query Planner]
  QP --> IX[(Property Index)]
  QP --> TE[Traversal Engine]
  TE --> P1[Partition 1]
  TE --> P2[Partition 2]
  TE --> P3[Partition 3]
  P1 --> RP[Replicas]
  PM[Partition Manager] --> P1
  PM --> P2`,
    deepDives: [
      { title: `Index-free adjacency`, body: `Each node stores direct pointers to its edges, so a hop costs O(degree) rather than an index join over a huge edge table. That keeps traversal time proportional to the part of the graph touched, not total size. Sort adjacency lists by edge type so filtered hops skip irrelevant edges.` },
      { title: `Partitioning`, body: `Hash partitioning balances load but turns most hops into network calls, while locality-based partitioning (community detection, replicating hub neighbors) cuts remote hops. Batch frontier expansion per partition so each level of a BFS costs one round trip per partition, not one per node.` },
      { title: `Supernodes`, body: `A celebrity node with millions of edges makes any traversal through it explode. Cap fan-out with sampling or limits, shard the node's adjacency list into chunks, and precompute counts or aggregates so queries rarely scan the full list.` },
    ],
    tradeoffs: [`Native graph storage vs. graph layer over a key-value store`, `Hash partitioning (balance) vs. locality partitioning (fewer hops, hotspots)`, `Strict ACID across partitions vs. per-partition transactions`],
    followUps: [`How do you handle a node with 50M followers?`, `How would you execute shortest path between two distant nodes efficiently?`, `How do you keep a property index consistent with edge writes?`],
  }),
  hld({ category, slug: `time-series-database`, title: `Design a Time-Series Database`, difficulty: `Medium`, companies: [`InfluxData`, `Datadog`, `Google`, `Uber`], tags: [`time-series`, `compression`, `downsampling`, `ingestion`],
    summary: `Ingest millions of timestamped samples per second and serve range and aggregate queries cheaply, using the append-mostly nature of the data.`,
    functional: [`Write samples as (series, timestamp, value)`, `Range queries with aggregation and group-by on tags`, `Retention policies and automatic downsampling`, `Alert-friendly recent-window queries`],
    nonFunctional: [`Ingest 5M samples/s sustained`, `Queries over the last hour p99 under 200 ms`, `Writes durable within 1 s via WAL`, `Storage cost low through compression (10x or better)`],
    estimation: [`5M samples/s x 16 B raw = 80 MB/s, about 6.9 TB/day raw`, `Delta-of-delta plus XOR compression to about 1.5 B per sample gives roughly 650 GB/day`, `30 days hot retention is about 20 TB; downsampled 1-minute rollups are 60x smaller for long-term`],
    api: [`POST /v1/write with batched lines (series, ts, value)`, `GET /v1/query?expr=avg(cpu)by(host)&start=&end=&step=`, `PUT /v1/retention/{policy} {raw_days, rollup_interval}`],
    dataModel: [`Series id = hash of metric name plus sorted tag set; inverted index tag to series ids`, `Chunk: (series_id, 2-hour block) holding compressed timestamps and values`, `Partitioned by time window then series hash`],
    diagram: `flowchart LR
  A[Agents] --> IG[Ingest Gateway]
  IG --> WAL[(Write Ahead Log)]
  IG --> MT[In-Memory Head Block]
  MT --> BL[Compactor to Blocks]
  BL --> OBJ[(Block Storage)]
  Q[Query Engine] --> MT
  Q --> OBJ
  Q --> IX[(Tag Inverted Index)]
  BL --> DS[Downsampler]`,
    deepDives: [
      { title: `Compression`, body: `Timestamps arrive at near-regular intervals, so storing the delta of deltas is almost always zero and takes a bit or two. Floating values that change slowly XOR with the previous value to leave many leading and trailing zero bits. Together these make each sample cost a couple of bytes.` },
      { title: `Cardinality`, body: `Every unique tag combination creates a series, so an unbounded tag like user id or request id explodes the index and memory. Enforce per-tenant series limits, track cardinality per metric, and reject or drop high-cardinality labels at ingest.` },
      { title: `Compaction and downsampling`, body: `Recent data stays in an in-memory head block backed by a WAL, then is cut into immutable time blocks. Compaction merges small blocks into larger ones and rolls old data into min, max, sum and count aggregates so long queries read far fewer points. Because blocks are immutable and time-bounded, retention is just deleting whole blocks.` },
    ],
    tradeoffs: [`Raw resolution retention vs. storage cost of downsampling`, `Push ingestion vs. pull scraping`, `Rich tag indexing vs. memory cost of high cardinality`],
    followUps: [`How do you handle samples that arrive hours late?`, `How would you shard one very large tenant?`, `How do you make queries over a year of data fast?`],
  }),
  hld({ category, slug: `columnar-database`, title: `Design a Columnar Analytics Database`, difficulty: `Hard`, companies: [`Snowflake`, `Google`, `ClickHouse`, `Amazon`], tags: [`olap`, `columnar`, `vectorized`, `compression`],
    summary: `Scan billions of rows in seconds for analytical queries by storing columns separately, compressing aggressively and executing in vectorized batches.`,
    functional: [`Bulk and streaming ingestion into tables`, `SQL aggregations, joins and group-by over large tables`, `Partition pruning by date and other keys`, `Materialized views for hot dashboards`],
    nonFunctional: [`Scan 1B rows in under 5 s on a mid-size cluster`, `Ingest 1M rows/s with data visible within 10 s`, `Compression ratio at least 5x versus row format`, `Concurrent 200 queries with workload isolation`],
    estimation: [`100 B rows x 20 columns x 8 B average = 16 TB raw; at 5x compression about 3.2 TB`, `A query touching 3 of 20 columns reads 15 percent of the data: about 480 GB`, `At 40 nodes x 2 GB/s scan each = 80 GB/s, so that query takes about 6 s before pruning`],
    api: [`POST /v1/tables/{t}/insert with batched rows`, `POST /v1/sql {query, warehouse}`, `POST /v1/tables/{t}/partitions/{p}/drop`],
    dataModel: [`Part: immutable segment holding one file per column, sorted by the sort key, with sparse min/max index`, `Partition key: day of event time; parts merged in the background`, `Catalog: table to list of parts with column stats and zone maps`],
    diagram: `flowchart LR
  I[Ingest Stream] --> BUF[Write Buffer]
  BUF --> SEG[Segment Writer]
  SEG --> ST[(Object Storage Columns)]
  Q[SQL Client] --> CO[Coordinator]
  CO --> CAT[(Catalog and Zone Maps)]
  CO --> W1[Worker 1]
  CO --> W2[Worker 2]
  W1 --> ST
  W2 --> ST
  MG[Merge Service] --> ST`,
    deepDives: [
      { title: `Why columns win`, body: `Analytics queries touch a few columns of many rows, so reading only those columns cuts I/O by an order of magnitude. Values in a column share a type and are often repetitive, so dictionary, run-length and bit-packing encodings compress them far better than mixed rows. The cost is that single-row lookups and updates are expensive.` },
      { title: `Vectorized execution and pruning`, body: `Operators process batches of thousands of values with tight loops that use CPU caches and SIMD, avoiding per-row function call overhead. Zone maps (min and max per segment) let the planner skip segments that cannot match a filter, and sorting by a common filter column makes those ranges tight.` },
      { title: `Ingestion path`, body: `Small inserts are buffered then written as many small immutable parts, which a background merge combines into larger sorted parts. This LSM-like design keeps writes sequential but needs throttling when merges lag, or reads must open too many parts.` },
    ],
    tradeoffs: [`Compute-storage separation (elastic, remote reads) vs. local disks (faster scans)`, `Many small parts (fresh data) vs. fewer large parts (faster queries)`, `Sort key tuned for one query pattern vs. flexibility`],
    followUps: [`How would you support updates and deletes on immutable parts?`, `How do you do a large distributed join efficiently?`, `How do you isolate a runaway query from dashboards?`],
  }),
  hld({ category, slug: `lsm-storage-engine`, title: `Design an LSM-Tree Storage Engine`, difficulty: `Hard`, companies: [`Google`, `Meta`, `Amazon`, `Apple`], tags: [`lsm-tree`, `compaction`, `write-amplification`, `bloom-filter`],
    summary: `Build a single-node key-value engine optimized for high write throughput by buffering in memory and merging sorted files, while keeping reads and space usage under control.`,
    functional: [`Put, get, delete and range scan by key`, `Atomic write batches`, `Consistent snapshots for iterators`, `Crash recovery with no acknowledged write lost`],
    nonFunctional: [`Sustain 200k writes/s per node on SSD`, `Point read p99 under 2 ms with at most a few disk reads`, `Write amplification under 20x`, `Recover from crash in seconds by replaying a bounded WAL`],
    estimation: [`200k writes/s x 1 KB = 200 MB/s ingest; with write amplification 10x the disk writes 2 GB/s, near SSD limits`, `Memtable 64 MB fills in 0.32 s at 200 MB/s so about 3 flushes/s`, `Bloom filter at 10 bits per key: 1B keys = 1.25 GB for under 1 percent false positives`],
    api: [`put(key, value) and delete(key) as tombstone`, `get(key, snapshot) returns value or not found`, `scan(startKey, endKey, snapshot) as an iterator`],
    dataModel: [`WAL: append-only records (seq, key, value) with checksums`, `Memtable: sorted skiplist; immutable memtable awaiting flush`, `SSTable: sorted data blocks, index block, bloom filter, footer; organized in levels with a manifest`],
    diagram: `flowchart TB
  W[Write] --> WAL[(WAL)]
  W --> MEM[Memtable]
  MEM --> IM[Immutable Memtable]
  IM --> L0[Level 0 SSTables]
  L0 --> L1[Level 1]
  L1 --> L2[Level 2]
  R[Read] --> MEM
  R --> BF[Bloom Filters]
  BF --> L0
  CP[Compaction] --> L1`,
    deepDives: [
      { title: `Write path`, body: `Each write is appended to the WAL and inserted in the memtable, so disk writes are sequential. When the memtable fills, it becomes immutable and a background thread flushes it as a sorted SSTable, after which its WAL segment can be dropped. Group commit batches fsyncs so durability does not cap throughput.` },
      { title: `Compaction strategies`, body: `Leveled compaction keeps one sorted run per level, giving low read and space amplification at the price of higher write amplification. Size-tiered merges similar-size files with lower write cost but more files to check per read and more temporary space. Choose by workload, and throttle compaction to avoid write stalls.` },
      { title: `Reads and deletes`, body: `A read checks the memtable, then L0 files newest first, then one file per deeper level, using bloom filters to skip files that cannot contain the key. Deletes write tombstones that must survive until they have been compacted to the bottom level, or deleted data could reappear from older files.` },
    ],
    tradeoffs: [`Leveled vs. size-tiered compaction (read/space vs. write amplification)`, `Larger memtables (fewer flushes) vs. longer crash recovery`, `Bloom filter memory vs. false positive rate`],
    followUps: [`What causes a write stall and how do you prevent it?`, `How would you implement snapshots and iterators safely during compaction?`, `How do you handle very large values?`],
  }),
  hld({ category, slug: `btree-index-engine`, title: `Design a B-Tree Storage Engine`, difficulty: `Medium`, companies: [`Oracle`, `PostgreSQL`, `MySQL`, `Microsoft`], tags: [`b-tree`, `buffer-pool`, `wal`, `concurrency`],
    summary: `Build a page-based storage engine with a B+tree index that supports fast point and range reads and crash-safe in-place updates.`,
    functional: [`Insert, lookup, delete and ordered range scan`, `Transactions with commit and rollback`, `Crash recovery to a consistent state`, `Concurrent readers and writers on the same tree`],
    nonFunctional: [`Point lookup in at most 3-4 page reads on a 1 TB table`, `Commit durable after fsync of the WAL`, `Recovery bounded by checkpoint interval (under 1 minute of log)`, `Reads never blocked by long writers`],
    estimation: [`8 KB pages with 16 B keys and 8 B pointers hold about 300 children per internal page`, `Height 4 covers 300^3 x 100 rows per leaf = 2.7B rows, so about 4 page reads cold, 1 with cached upper levels`, `10k commits/s with 1 KB WAL each = 10 MB/s of log writes, with group commit cutting fsyncs to hundreds per second`],
    api: [`get(key) and put(key, value) inside begin/commit`, `scan(lowKey, highKey, limit)`, `checkpoint() to flush dirty pages and truncate the log`],
    dataModel: [`Page: header with LSN, slot directory, keys and values or child pointers`, `Buffer pool: page_id to frame with pin count, dirty bit and page LSN`, `WAL record: (LSN, txn, page_id, before/after image or redo delta)`],
    diagram: `flowchart LR
  API[Engine API] --> TM[Transaction Manager]
  TM --> BT[B-Tree Index]
  BT --> BP[Buffer Pool]
  BP --> DF[(Data File Pages)]
  TM --> LG[WAL Writer]
  LG --> WL[(Log File)]
  CK[Checkpointer] --> BP
  RC[Recovery] --> WL
  RC --> BP`,
    deepDives: [
      { title: `Write-ahead logging`, body: `A page may only be written to disk after the log records that describe its changes are durable, and a transaction commits when its commit record is fsynced. This lets the buffer pool use no-force, steal policies so dirty pages flush lazily, and recovery redoes committed work and undoes uncommitted changes using LSNs on each page to stay idempotent.` },
      { title: `Concurrency`, body: `Latch coupling walks down the tree holding a parent latch only until the child is latched and known to be safe from splitting. B-link trees add a right-sibling pointer so a reader that raced with a split can follow the link instead of retrying from the root. Logical transaction locks are separate from short physical latches.` },
      { title: `Splits and fragmentation`, body: `A full page splits in two and pushes a separator key up, so random inserts leave pages around 70 percent full, while sequential inserts can use a rightmost-split optimization. Variable-length keys use prefix compression and overflow pages for large values to keep fan-out high.` },
    ],
    tradeoffs: [`B-tree (read-optimized, in-place updates) vs. LSM (write-optimized)`, `Larger pages (fewer levels) vs. more write amplification per small update`, `Physical vs. logical logging`],
    followUps: [`How do you do an online index rebuild?`, `What happens if a crash occurs mid page split?`, `How would MVCC change the page layout?`],
  }),
  hld({ category, slug: `distributed-file-system`, title: `Design a Distributed File System`, difficulty: `Hard`, companies: [`Google`, `Hadoop`, `Meta`, `Microsoft`], tags: [`dfs`, `replication`, `metadata`, `large-files`],
    summary: `Store petabytes of large files across commodity machines with a single metadata service coordinating chunk placement, replication and failure recovery.`,
    functional: [`Create, append, read and delete files in a directory namespace`, `Split files into large chunks across many servers`, `Re-replicate chunks automatically after failures`, `Snapshots of directories`],
    nonFunctional: [`Tolerate multiple disk and node failures per day with no data loss`, `Aggregate read throughput scaling linearly with nodes`, `Metadata operations p99 under 10 ms from memory`, `Master failover under 30 s`],
    estimation: [`50 PB of data with 128 MB chunks = about 400M chunks; 3x replication stores 150 PB raw`, `Chunk metadata about 100 B each = 40 GB, fits in master RAM`, `Disk failure rate: 10k disks x 3 percent per year = 300 failures/year, nearly one a day, each with up to 10 TB to re-replicate`],
    api: [`create(path), open(path), append(path, bytes), delete(path)`, `Master RPC: getChunkLocations(path, chunkIndex) returns replica list and lease holder`, `Chunkserver RPC: readChunk(handle, offset, len), writeChunk(handle, data)`],
    dataModel: [`Namespace tree in master memory with operation log and checkpoints`, `File to ordered list of chunk handles; chunk handle to (version, replicas)`, `Chunk on chunkserver: data file plus per-64KB checksums`],
    diagram: `flowchart LR
  C[Client] --> M[Master Metadata Server]
  M --> OL[(Operation Log and Checkpoint)]
  C --> CS1[Chunkserver 1]
  C --> CS2[Chunkserver 2]
  C --> CS3[Chunkserver 3]
  CS1 --> CS2
  CS2 --> CS3
  CS1 --> M
  SH[Standby Master] --> OL`,
    deepDives: [
      { title: `Control and data separation`, body: `Clients ask the master only where a chunk lives, then stream data directly to chunkservers, so the single master is not on the data path and handles only small metadata RPCs. Clients cache chunk locations, and big chunks keep the metadata small enough to hold in memory.` },
      { title: `Write pipeline`, body: `Data is pushed along a chain of replicas to use each machine's full outbound bandwidth, and the primary replica, chosen by a time-limited lease, assigns the order of mutations. Secondaries apply the same order, so replicas stay consistent without the master involved per write.` },
      { title: `Failure handling`, body: `Chunkservers heartbeat with chunk lists, and the master prioritizes re-replication of chunks with the fewest remaining copies. Chunk version numbers detect stale replicas that missed mutations, and checksums catch silent disk corruption on reads and by background scrubbing.` },
    ],
    tradeoffs: [`Single master (simple, consistent) vs. sharded metadata (scales past RAM)`, `Large chunks (small metadata) vs. hotspots on small files`, `Relaxed consistency for appends vs. strict POSIX semantics`],
    followUps: [`How would you scale the metadata layer beyond one machine?`, `How do you handle a million small files?`, `How do you decide where to place replicas?`],
  }),
  hld({ category, slug: `block-storage-service`, title: `Design a Block Storage Service`, difficulty: `Hard`, companies: [`Amazon`, `Google`, `Microsoft`, `Alibaba`], tags: [`block-storage`, `volumes`, `replication`, `snapshots`],
    summary: `Provide network-attached virtual disks with low-latency random I/O, durability across failures and cheap point-in-time snapshots.`,
    functional: [`Create, attach, detach and resize volumes`, `Read and write fixed-size blocks at byte offsets`, `Point-in-time snapshots and restore to new volumes`, `Provisioned IOPS and throughput limits`],
    nonFunctional: [`Read/write latency p99 under 2 ms for SSD volumes`, `Durability 99.999% annual via replication`, `No lost acknowledged writes on node failure`, `Strict per-volume IOPS isolation between tenants`],
    estimation: [`1M volumes, average 200 GB = 200 PB logical; 2 replicas gives 400 PB raw`, `A 16k IOPS volume at 16 KB I/O = 256 MB/s; 100k hot volumes can reach 25 TB/s aggregate peak spread over thousands of servers`, `Volume cut into 10 GB extents: 200 PB / 10 GB = 20M extents tracked by the metadata layer`],
    api: [`POST /v1/volumes {sizeGb, type, iops}`, `POST /v1/volumes/{id}/attach {instanceId}`, `POST /v1/volumes/{id}/snapshots`],
    dataModel: [`Volume: (vol_id, size, owner, iops_limit, attachment)`, `Extent map: (vol_id, extent_index) to replica set of storage servers and epoch`, `Snapshot: (snap_id, vol_id, extent index to immutable object ref)`],
    diagram: `flowchart LR
  VM[Compute Instance] --> CL[Block Client Driver]
  CL --> EM[(Extent Map Service)]
  CL --> P1[Primary Storage Server]
  P1 --> R1[Replica Server]
  P1 --> JR[(Write Journal)]
  SN[Snapshot Service] --> OBJ[(Object Store)]
  P1 --> SN
  CP[Control Plane] --> EM`,
    deepDives: [
      { title: `Replication and consistency`, body: `The client sends writes to a primary which replicates to a second server and acknowledges only when both are durable, using a journal so small writes are sequential. Each extent has an epoch number so a stale primary after a partition cannot accept writes once the control plane promotes another.` },
      { title: `Snapshots`, body: `Snapshots are incremental: only blocks changed since the previous snapshot are copied to object storage, and the extent map records which blocks belong to which snapshot. Copy-on-write means taking a snapshot is a metadata operation, and restores can lazy-load blocks from object storage on first read.` },
      { title: `Noisy neighbors`, body: `Token buckets enforce provisioned IOPS and throughput at the client and again at the storage server, and placement spreads a tenant's volumes across servers. Without both layers a burst on one volume can raise latency for everyone sharing its disks.` },
    ],
    tradeoffs: [`Synchronous replication (durable, higher latency) vs. asynchronous`, `Small extents (fine-grained balancing) vs. larger metadata`, `Local NVMe speed vs. network-attached durability`],
    followUps: [`How do you resize a volume online?`, `How do you do multi-attach with consistency?`, `How would you migrate a volume between servers without downtime?`],
  }),
  hld({ category, slug: `cold-storage-archive`, title: `Design a Cold Storage Archive Service`, difficulty: `Medium`, companies: [`Amazon`, `Google`, `Microsoft`, `Backblaze`], tags: [`archive`, `tiering`, `erasure-coding`, `retrieval`],
    summary: `Store rarely accessed data at the lowest possible cost with very high durability, trading away retrieval speed with explicit, asynchronous restores.`,
    functional: [`Archive objects from hot storage by lifecycle rules`, `Initiate asynchronous retrieval with an urgency tier`, `Notify and expose restored data for a limited window`, `Inventory listing of archived objects`],
    nonFunctional: [`Durability 99.999999999% with erasure coding`, `Retrieval within 1 minute (expedited) to 12 hours (bulk)`, `Cost per GB-month a fraction of hot storage`, `Ingest throughput matching tier-in bursts of 10 GB/s`],
    estimation: [`50 PB archive; erasure code 10+4 gives 70 PB raw versus 150 PB at 3x replication`, `Bulk restore of 1 PB over 12 h needs 1 PB / 43,200 s about 23 GB/s of read bandwidth`, `Metadata 50 PB / 100 MB average = 500M archives x 200 B = 100 GB, easily held in a database`],
    api: [`PUT /v1/vaults/{v}/archives (multipart upload)`, `POST /v1/vaults/{v}/restore {archiveId, tier, days}`, `GET /v1/vaults/{v}/inventory`],
    dataModel: [`Archive: (vault, archive_id, size, checksum, tier, state)`, `Restore job: (job_id, archive_id, tier, status, expiry)`, `Placement: archive to tape or dense disk group with fragments list`],
    diagram: `flowchart LR
  C[Client] --> API[Archive API]
  API --> MD[(Metadata Store)]
  API --> ST[Staging Disk Cache]
  ST --> EC[Erasure Encoder]
  EC --> D1[Dense Disk Pool A]
  EC --> D2[Dense Disk Pool B]
  RQ[Restore Queue] --> SC[Batch Scheduler]
  SC --> D1
  SC --> ST
  SC --> NT[Notification]`,
    deepDives: [
      { title: `Why asynchronous restore`, body: `Cold media such as powered-down disks or tape cannot serve random reads cheaply, so the API makes the wait explicit. A queue lets the scheduler batch requests that hit the same media group and read them sequentially in one spin-up, which is far cheaper than serving each request immediately.` },
      { title: `Durability at low cost`, body: `Wide erasure codes across failure domains give high durability at about 1.4x overhead. Since data is rarely read, scrubbing runs on a schedule: read fragments, verify checksums and rebuild any bad ones before a second failure can occur in the same stripe.` },
      { title: `Power and placement`, body: `Placing data written together on the same disk group lets most of the fleet stay powered down. Small objects are bundled into larger archives to cut per-object overhead, with an index to extract individual items.` },
    ],
    tradeoffs: [`Retrieval latency vs. storage cost per tier`, `Wide erasure codes (cheap) vs. repair cost and read fan-out`, `Minimum storage duration charges vs. flexibility`],
    followUps: [`How do you prevent expensive thrashing when users restore and re-archive?`, `How do you verify integrity of data nobody reads?`, `How would you let users query archived data without a full restore?`],
  }),
  hld({ category, slug: `deduplicating-backup`, title: `Design a Deduplicating Backup System`, difficulty: `Medium`, companies: [`Dropbox`, `Veeam`, `Dell EMC`, `Google`], tags: [`dedup`, `chunking`, `hashing`, `backup`],
    summary: `Back up many machines daily while storing each unique piece of data once, using content-defined chunking and a fast fingerprint index.`,
    functional: [`Full and incremental backups of file trees`, `Restore single files or full machines to a point in time`, `Retention policies and garbage collection of unreferenced data`, `Client-side encryption option`],
    nonFunctional: [`Dedup ratio 10x or better on typical fleets`, `Backup throughput 500 MB/s per cluster node`, `Restore of a 100 GB machine under 30 minutes`, `Integrity verified end to end by hashes`],
    estimation: [`10k machines x 500 GB = 5 PB logical; dedup 10x leaves about 500 TB stored`, `Average chunk 8 KB: 500 TB / 8 KB = about 62.5B chunks; fingerprint entry 40 B = 2.5 TB of index`, `Daily change 2 percent: 100 TB scanned per day, 10 TB after dedup, over 8 h about 350 MB/s`],
    api: [`POST /v1/backups {clientId, manifest}: server returns which chunk hashes are missing`, `PUT /v1/chunks/{sha256}`, `GET /v1/backups/{id}/files/{path}`],
    dataModel: [`Chunk index: sha256 to (container_id, offset, length, refcount)`, `Manifest: (backup_id, file path to ordered list of chunk hashes)`, `Containers: large append-only files grouping chunks written together`],
    diagram: `flowchart LR
  A[Backup Agent] --> CH[Chunker and Hasher]
  CH --> API[Backup Server]
  API --> BI[(Chunk Index)]
  API --> CT[Container Writer]
  CT --> ST[(Object Storage)]
  API --> MF[(Manifest Store)]
  GC[Garbage Collector] --> BI
  GC --> ST
  RS[Restore Service] --> MF
  RS --> ST`,
    deepDives: [
      { title: `Content-defined chunking`, body: `Fixed-size blocks shift entirely when a byte is inserted, ruining dedup. A rolling hash picks boundaries where the hash matches a pattern, so an insert changes only nearby chunks and the rest keep the same fingerprints. Min and max chunk sizes bound the variance.` },
      { title: `Fast index lookups`, body: `The fingerprint index is too big for RAM, so a Bloom filter answers most is-it-new checks without disk, and chunks written together are stored together so one index fetch pulls in neighbors likely needed next, a locality-preserving cache. Clients can also send hashes first and upload only missing chunks.` },
      { title: `Garbage collection`, body: `Deleting a backup decrements chunk reference counts, but counts are fragile under concurrent backups. A mark-and-sweep over live manifests is safer: mark referenced chunks, then rewrite containers that are mostly dead. Never delete a chunk newer than the oldest in-flight backup.` },
    ],
    tradeoffs: [`Small chunks (better dedup) vs. larger index and metadata`, `Client-side dedup (saves bandwidth) vs. server-side (simpler, side-channel risk)`, `Refcounting vs. mark-and-sweep GC`],
    followUps: [`How does dedup work with client-side encryption?`, `How do you restore quickly when chunks are scattered across containers?`, `What happens if the index is lost?`],
  }),
  hld({ category, slug: `cache-consistency-service`, title: `Design a Cache Consistency Service`, difficulty: `Hard`, companies: [`Meta`, `Twitter`, `Amazon`, `Netflix`], tags: [`cache`, `invalidation`, `consistency`, `cdc`],
    summary: `Keep a large distributed cache consistent with its source database despite races between reads, writes and invalidations.`,
    functional: [`Read-through caching of database rows and queries`, `Invalidate or update cache entries on every database write`, `Protect the database from thundering herds on miss`, `Detect and repair stale entries`],
    nonFunctional: [`Cache hit rate above 95 percent`, `Staleness bound under 1 s at p99 and no permanent stale entries`, `Read p99 under 2 ms from cache`, `Survive loss of a cache node without a database overload`],
    estimation: [`500k reads/s with 97 percent hits sends 15k reads/s to the database`, `20k writes/s each producing one invalidation, delivered to 3 regional cache clusters = 60k deliveries/s`, `100M hot items x 1 KB = 100 GB; 10 nodes with 16 GB usable each hold it with headroom`],
    api: [`get(key) read-through with lease token on miss`, `set(key, value, leaseToken)`, `invalidate(key, version) delivered from the change stream`],
    dataModel: [`Cache entry: key to (value, version, ttl)`, `Lease: (key, token, expiry) to allow one refill at a time`, `Invalidation stream: partitioned by key, records (key, version, ts) from the database log`],
    diagram: `flowchart LR
  APP[App Server] --> CA[Cache Cluster]
  CA --> DB[(Primary Database)]
  DB --> LG[Replication Log]
  LG --> CDC[Change Capture]
  CDC --> IV[Invalidation Stream]
  IV --> IW[Invalidation Workers]
  IW --> CA
  RC[Reconciler] --> CA
  RC --> DB`,
    deepDives: [
      { title: `The stale-set race`, body: `A reader misses, reads the old value from the database, a writer updates and invalidates, and then the reader sets the old value, which stays stale indefinitely. Leases fix this: the miss returns a token that the invalidation voids, so the later set is rejected. Alternatively, versioned entries refuse a set older than the cached or tombstoned version.` },
      { title: `Invalidate from the log`, body: `Having the application delete cache keys after commit can fail between the database write and the delete. Tailing the database change log guarantees every committed write produces an invalidation, in commit order, with retries. Reordering is handled by carrying versions in invalidations.` },
      { title: `Herds and repair`, body: `Leases also let only one client refill a hot key while others wait briefly or take a slightly stale value. A background reconciler samples keys, compares versions with the database and fixes drift, bounding how long any bug can leave stale data.` },
    ],
    tradeoffs: [`Invalidate (simple, causes misses) vs. update-in-place (hot, needs ordering)`, `Short TTL as safety net vs. database load`, `Strong consistency via bypass vs. cache benefit`],
    followUps: [`How do you keep caches consistent across regions?`, `What happens when the invalidation stream lags by a minute?`, `How do you handle cached negative results?`],
  }),
  hld({ category, slug: `write-ahead-log-service`, title: `Design a Distributed Write-Ahead Log Service`, difficulty: `Hard`, companies: [`Apache BookKeeper`, `Amazon`, `Meta`, `Google`], tags: [`log`, `durability`, `quorum`, `ordering`],
    summary: `Provide a shared, durable, strictly ordered append-only log as a building block for databases and queues, with low-latency appends and fast failover.`,
    functional: [`Append records and get back a log sequence number`, `Read from any offset in order`, `Truncate the prefix after checkpoints`, `Fence old writers after failover`],
    nonFunctional: [`Append p99 under 5 ms, acknowledged only when durable`, `Zero acknowledged record loss with any single node failure`, `Throughput 1 GB/s aggregate across many logs`, `Writer failover in seconds without split brain`],
    estimation: [`1000 logs, each 1 MB/s = 1 GB/s of appends; with 3 replicas the cluster writes 3 GB/s`, `Segment of 1 GB per log: 1 MB/s fills one in about 17 minutes, giving about 85 new segments/min across 1000 logs`, `Retention 24 h: 1 GB/s x 86,400 s = 86 TB, 259 TB with replication`],
    api: [`append(logId, bytes) returns LSN`, `read(logId, fromLsn, maxBytes)`, `truncate(logId, uptoLsn) and fence(logId, epoch)`],
    dataModel: [`Log metadata: logId to ordered list of segments (segment_id, start_lsn, ensemble, state)`, `Segment on storage node: entries (entry_id, payload, crc) with last-add-confirmed marker`, `Epoch per log writer stored with the metadata`],
    diagram: `flowchart LR
  W[Log Writer] --> LC[Log Client]
  LC --> N1[Storage Node 1]
  LC --> N2[Storage Node 2]
  LC --> N3[Storage Node 3]
  LC --> MD[(Metadata Store)]
  R[Reader] --> N1
  R --> MD
  TR[Truncation and GC] --> N2
  TR --> MD`,
    deepDives: [
      { title: `Quorum appends`, body: `The writer sends each entry to all nodes in a segment's ensemble and acknowledges once a write quorum (e.g. 2 of 3) has persisted it, so one slow disk does not add tail latency. The writer assigns sequence numbers itself, so ordering needs no coordination on the hot path.` },
      { title: `Fencing on failover`, body: `A new writer first bumps the epoch in metadata and tells the ensemble to reject the older epoch, then determines the last committed entry and closes the old segment. Fencing before recovery guarantees the old writer cannot append behind its back, which prevents split brain even if the old one is merely slow.` },
      { title: `Segments and I/O isolation`, body: `A log is a chain of bounded segments placed on different ensembles, so storage spreads evenly and a new segment after failure avoids the failed node. Storage nodes keep journal writes on a dedicated device and sort entries into read-friendly files in the background, so tailing readers do not slow appenders.` },
    ],
    tradeoffs: [`Ack on quorum (latency) vs. all replicas (stronger durability)`, `Smaller segments (balanced) vs. more metadata operations`, `Fsync per entry vs. group commit`],
    followUps: [`How do you recover the log when the metadata store is down?`, `How do you guarantee readers never see uncommitted entries?`, `How would you offload old segments to object storage?`],
  }),
  hld({ category, slug: `raft-consensus-service`, title: `Design a Raft-Based Consensus Service`, difficulty: `Hard`, companies: [`HashiCorp`, `CoreOS`, `Google`, `Cockroach Labs`], tags: [`raft`, `consensus`, `leader-election`, `replicated-state-machine`],
    summary: `Replicate a state machine across nodes with Raft so a small cluster stays linearizable and available while a majority is alive.`,
    functional: [`Linearizable key-value reads and writes`, `Leader election and automatic failover`, `Membership changes without downtime`, `Log compaction through snapshots`],
    nonFunctional: [`Tolerate f failures with 2f+1 nodes (3 or 5)`, `Write commit latency one round trip to a majority, about 2-10 ms`, `Failover within a few seconds of leader loss`, `No committed write ever lost or reordered`],
    estimation: [`Single leader with 10k writes/s at 1 KB = 10 MB/s; a 5 node cluster ships 40 MB/s from the leader`, `Election timeout 150-300 ms randomized with 50 ms heartbeats: failover about 300-600 ms plus detection`, `Snapshot every 100k entries: 100 MB log chunks, so recovery replays at most 100 MB`],
    api: [`Client: put(key, value), get(key, linearizable), cas(key, expected, new)`, `Peer RPC: AppendEntries(term, prevIndex, prevTerm, entries, commitIndex)`, `Peer RPC: RequestVote(term, lastLogIndex, lastLogTerm)`],
    dataModel: [`Persistent: currentTerm, votedFor, log of (index, term, command)`, `Volatile: commitIndex, lastApplied, per-follower nextIndex and matchIndex on the leader`, `Snapshot: state machine image with lastIncludedIndex and term`],
    diagram: `flowchart LR
  C[Client] --> L[Leader]
  L --> LG[(Leader Log)]
  L --> F1[Follower 1]
  L --> F2[Follower 2]
  F1 --> FL1[(Log 1)]
  F2 --> FL2[(Log 2)]
  L --> SM[State Machine]
  F1 --> SM1[State Machine 1]
  F2 --> SM2[State Machine 2]`,
    deepDives: [
      { title: `Safety rules`, body: `A candidate wins only with votes from a majority, and a voter grants its vote only if the candidate log is at least as up to date, so any elected leader already holds every committed entry. A leader commits an entry only when it is stored on a majority and, for old terms, only indirectly by committing a current-term entry, which avoids the figure-8 anomaly of overwriting a majority-stored entry.` },
      { title: `Linearizable reads`, body: `Serving reads from a leader without checking can return stale data if it was deposed. Safe options are to push the read through the log, to confirm leadership with a heartbeat round (read index), or to use leader leases that rely on bounded clock drift. Each trades latency against clock assumptions.` },
      { title: `Membership and snapshots`, body: `Adding or removing one server at a time guarantees old and new majorities overlap, so there is never two leaders in one term. Snapshots let the log be truncated, and a far-behind follower is caught up by sending the snapshot, not millions of entries.` },
    ],
    tradeoffs: [`3 nodes (cheap) vs. 5 nodes (tolerates 2 failures, more replication traffic)`, `Lease reads (fast, clock dependent) vs. read index (safe, one round trip)`, `Short election timeouts (fast failover) vs. spurious elections on a noisy network`],
    followUps: [`What happens during a network partition that isolates the leader?`, `How would you add a learner replica to catch up before voting?`, `How would you scale beyond one Raft group?`],
  }),
  hld({ category, slug: `distributed-transactions-2pc`, title: `Design a Distributed Transaction Coordinator with 2PC`, difficulty: `Hard`, companies: [`Google`, `Oracle`, `Microsoft`, `Amazon`], tags: [`2pc`, `transactions`, `atomic-commit`, `recovery`],
    summary: `Commit a transaction atomically across multiple databases using two-phase commit, while handling coordinator crashes and blocked participants.`,
    functional: [`Begin a global transaction and enlist participants`, `Prepare, then commit or abort at all participants atomically`, `Recover in-doubt transactions after crashes`, `Timeouts and deadlock handling`],
    nonFunctional: [`All-or-nothing across participants`, `Durable decision log with no lost commit decisions`, `Commit latency under 50 ms for 3 participants in one region`, `Throughput 5k global transactions/s`],
    estimation: [`5k txns/s x 3 participants x 2 phases = 30k participant RPCs/s`, `Each commit costs 2 forced log writes per participant plus 1 at the coordinator, so 5k x 7 = 35k fsyncs/s, needing group commit`, `Lock hold time equals about 2 round trips plus fsync, say 20 ms; at 5k txns/s that is about 100 transactions holding locks at once`],
    api: [`begin() returns txnId`, `Participant: prepare(txnId) returns vote yes/no; commit(txnId); abort(txnId)`, `Coordinator: status(txnId) used by participants to resolve in-doubt state`],
    dataModel: [`Coordinator log: (txn_id, participants, state, decision) forced before phase 2`, `Participant log: prepared record with write set and locks held`, `In-doubt table: txn_id to last known state for recovery queries`],
    diagram: `flowchart LR
  APP[Application] --> CO[Coordinator]
  CO --> CL[(Decision Log)]
  CO --> P1[Participant DB 1]
  CO --> P2[Participant DB 2]
  CO --> P3[Participant DB 3]
  P1 --> PL1[(Prepare Log)]
  RC[Recovery Process] --> CL
  RC --> P1`,
    deepDives: [
      { title: `The commit point`, body: `Phase 1 asks each participant to durably prepare and promise it can commit. Once all vote yes, the coordinator forces the commit decision to its log; that single write is the atomic commit point. Phase 2 just spreads the decision, and anyone can learn it later from the log, so lost messages are harmless.` },
      { title: `Blocking and recovery`, body: `A prepared participant must keep its locks until it hears the decision, so if the coordinator dies after prepare, participants block, an inherent weakness of 2PC. Mitigate by replicating the coordinator with consensus, giving participants a status query, and using timeouts that abort unprepared transactions only. Three-phase commit reduces blocking but fails under partitions.` },
      { title: `Performance`, body: `Latency comes from forced log writes and lock holding, so use group commit and read-only optimization: a participant that only read can vote read-only and drop out of phase 2. Presumed abort lets the coordinator skip logging aborts entirely.` },
    ],
    tradeoffs: [`2PC (strong atomicity, blocking) vs. sagas (available, eventual)`, `Single coordinator (simple) vs. consensus-replicated (no blocking)`, `Hold locks through prepare vs. optimistic validation`],
    followUps: [`What does a participant do when it times out after voting yes?`, `How does Spanner avoid a single point of failure in 2PC?`, `When would you pick sagas over 2PC?`],
  }),
  hld({ category, slug: `saga-orchestrator`, title: `Design a Saga Orchestrator`, difficulty: `Medium`, companies: [`Uber`, `Netflix`, `Amazon`, `Airbnb`], tags: [`saga`, `workflow`, `compensation`, `idempotency`],
    summary: `Coordinate multi-service business transactions as a sequence of local steps with compensating actions, durable state and safe retries.`,
    functional: [`Define workflows as ordered steps with compensations`, `Run steps against services, persisting state after each`, `Automatically compensate completed steps on failure`, `Query and manually intervene in stuck sagas`],
    nonFunctional: [`Survive orchestrator crash and resume exactly where it left off`, `At-least-once step execution with idempotent handlers`, `Handle 20k concurrent sagas`, `Step dispatch latency p99 under 50 ms`],
    estimation: [`2k new sagas/s with 5 steps each = 10k step dispatches/s, plus up to 10k compensation dispatches/s in a failure storm`, `Saga state 2 KB x 20k active = 40 MB hot, tiny; history 2k/s x 5 KB x 86,400 = 864 GB/day`, `Retries: 5 percent step failures x 3 retries adds 1.5k extra calls/s`],
    api: [`POST /v1/sagas {definition, input, idempotencyKey}`, `GET /v1/sagas/{id} returns step states`, `POST /v1/sagas/{id}/retry and POST /v1/sagas/{id}/cancel`],
    dataModel: [`saga(id, definition_version, state, current_step, input, version)`, `step_log(saga_id, step, attempt, status, result, ts) append-only`, `timers(saga_id, fire_at) for retries and deadlines, indexed by fire_at`],
    diagram: `flowchart LR
  C[Client] --> OR[Orchestrator]
  OR --> SS[(Saga State Store)]
  OR --> Q[[Command Queue]]
  Q --> S1[Order Service]
  Q --> S2[Payment Service]
  Q --> S3[Inventory Service]
  S1 --> RQ[[Reply Queue]]
  S2 --> RQ
  S3 --> RQ
  RQ --> OR
  TM[Timer Service] --> OR`,
    deepDives: [
      { title: `Durable state machine`, body: `The orchestrator persists the new state and the next command in one transaction before sending it, so a crash replays at worst a duplicate send. Step handlers must be idempotent via a step-specific idempotency key, because at-least-once delivery means duplicates are normal, not rare.` },
      { title: `Compensation design`, body: `Each step has a semantic undo such as refund payment or release stock, which must be retryable until success and tolerate being called when the original step never completed. Some steps cannot be undone (an email sent), so order them last or make them pivot steps after which the saga must go forward only.` },
      { title: `Orchestration vs. choreography`, body: `Orchestration keeps the flow in one place, which makes it observable and easier to change, but adds a central component to scale. Choreography via events avoids that but spreads the logic and makes cycles and debugging hard. Sagas lack isolation, so use semantic locks or reservation states to prevent others reading half-done data.` },
    ],
    tradeoffs: [`Orchestration (visibility) vs. choreography (decoupling)`, `Backward recovery (compensate) vs. forward recovery (retry until done)`, `Sagas (available, no isolation) vs. 2PC (isolation, blocking)`],
    followUps: [`What if the compensation itself keeps failing?`, `How do you version a workflow with sagas already in flight?`, `How do you prevent two users buying the last item mid-saga?`],
  }),
  hld({ category, slug: `transactional-outbox`, title: `Design a Transactional Outbox Event Publisher`, difficulty: `Easy`, companies: [`Uber`, `Shopify`, `Netflix`, `Debezium`], tags: [`outbox`, `cdc`, `messaging`, `dual-write`],
    summary: `Publish events reliably whenever a database row changes, solving the dual-write problem without distributed transactions.`,
    functional: [`Write business data and an event atomically in one local transaction`, `Relay outbox rows to a message broker`, `Preserve per-aggregate ordering`, `Clean up published events`],
    nonFunctional: [`No lost events and no phantom events for rolled-back transactions`, `At-least-once delivery with consumer-side dedup`, `Publish lag p99 under 1 s`, `Throughput 20k events/s`],
    estimation: [`20k events/s x 1 KB = 20 MB/s into the outbox table, 1.7 TB/day if never purged`, `Polling relay every 100 ms with batch 500 caps at 5k events/s per poller, so partition into 4+ pollers for 20k/s`, `Log-based CDC reads the replication log at 20 MB/s with no extra query load on the table`],
    api: [`Application: INSERT INTO outbox in the same transaction as the business write`, `Relay: poll(batchSize) or stream from the database log`, `Broker: publish(topic, key=aggregateId, payload, eventId)`],
    dataModel: [`outbox(id, aggregate_id, type, payload, created_at, published_at) with index on (published_at, id)`, `Broker topic partitioned by aggregate_id`, `Consumer inbox: processed_event_ids(event_id) with unique constraint`],
    diagram: `flowchart LR
  SV[Service] --> DB[(Database)]
  DB --> BT[Business Tables]
  DB --> OB[Outbox Table]
  OB --> RL[Relay or CDC Connector]
  RL --> BR[[Message Broker]]
  BR --> C1[Consumer A]
  BR --> C2[Consumer B]
  C1 --> IN[(Inbox Dedup Table)]`,
    deepDives: [
      { title: `The dual-write problem`, body: `Writing to the database and then publishing to a broker can fail between the two steps, leaving state changed with no event, or an event for a rolled-back change. Putting the event in an outbox table inside the same transaction makes both succeed or both fail, and a separate relay moves it to the broker afterwards.` },
      { title: `Polling vs. log tailing`, body: `A polling relay is simple but adds query load and latency, and concurrent pollers need locking such as skip-locked to avoid duplicates and ordering inversions. Change data capture tails the database write-ahead log, which gives commit order with low overhead, but needs connector operations and handling of schema changes.` },
      { title: `Ordering and duplicates`, body: `The relay can crash after publishing but before marking the row, so duplicates are unavoidable and consumers must dedup by event id with an inbox table. Keying messages by aggregate id keeps events for one entity in order on one partition.` },
    ],
    tradeoffs: [`Polling relay (simple) vs. CDC (efficient, more infrastructure)`, `Delete published rows vs. keep for audit and replay`, `Per-aggregate ordering vs. parallelism`],
    followUps: [`How do you keep the outbox table from growing without bound?`, `How do you retire or reprocess poison events?`, `What changes if the service uses a NoSQL store with no transactions across items?`],
  }),
  hld({ category, slug: `shard-manager`, title: `Design a Shard Manager`, difficulty: `Hard`, companies: [`Meta`, `Google`, `Uber`, `Amazon`], tags: [`sharding`, `rebalancing`, `placement`, `coordination`],
    summary: `Assign shards to servers, balance load, and move shards safely during failures and scaling, with clients always able to find the current owner.`,
    functional: [`Maintain a shard to server assignment map`, `Detect failures and reassign shards`, `Rebalance by load, not just shard count`, `Split and merge shards, and expose routing to clients`],
    nonFunctional: [`Failover reassigns shards within 10 s of server death`, `At most one active owner per shard (no split brain)`, `Routing lookups from client cache with less than 1 ms overhead`, `Manager itself highly available through a replicated store`],
    estimation: [`1M shards across 2,000 servers = 500 shards per server average`, `Assignment map 1M x 50 B = 50 MB, small enough to push whole to every client`, `Server loss moves 500 shards; if each moves in 100 ms with 50 in parallel, recovery is about 1 s plus data warmup`],
    api: [`Server: register(serverId), heartbeat(serverId, loadReport)`, `Client: getRoute(shardId) and subscribe to map version updates`, `Admin: moveShard(shardId, target), splitShard(shardId, splitKey)`],
    dataModel: [`assignment(shard_id, owner, epoch, state)`, `server(server_id, zone, capacity, load, last_heartbeat)`, `Shard load stats: shard_id to qps, bytes, cpu`],
    diagram: `flowchart LR
  SV[Storage Servers] --> HB[Heartbeat Receiver]
  HB --> SM[Shard Manager Leader]
  SM --> CS[(Consensus Store)]
  SM --> BL[Balancer]
  BL --> SM
  SM --> RT[Routing Publisher]
  RT --> CL[Clients and Routers]
  SM --> SV`,
    deepDives: [
      { title: `Safe ownership transfer`, body: `Moving a shard uses leases or epoch numbers: the manager tells the old owner to stop, waits for its ack or lease expiry, then grants the new owner a higher epoch. Servers and clients reject requests carrying a stale epoch, so two owners can never both serve writes.` },
      { title: `Balancing`, body: `Balance on measured load such as QPS, CPU and bytes, not shard counts, because shards differ in heat. Move the fewest shards needed and rate-limit moves to avoid thrash. Place replicas in different zones, and split hot shards instead of just moving them.` },
      { title: `Routing consistency`, body: `Clients cache the map and send the map version, so servers that disagree reply with a redirect. Pushing deltas keeps caches fresh, and a transient wrong route costs one extra hop. The manager is off the request path, so its outage only blocks rebalancing.` },
    ],
    tradeoffs: [`Hash ranges (even spread) vs. range shards (scans, hotspots)`, `Aggressive failover (fast) vs. false positives from slow servers`, `Centralized manager (global view) vs. decentralized gossip`],
    followUps: [`How do you split a shard being written at high rate?`, `What happens when the manager loses its leader mid-move?`, `How do you drain a server for deployment?`],
  }),
  hld({ category, slug: `online-schema-migration`, title: `Design an Online Schema Migration System`, difficulty: `Medium`, companies: [`GitHub`, `Meta`, `Stripe`, `Shopify`], tags: [`migrations`, `zero-downtime`, `backfill`, `ddl`],
    summary: `Change the schema of a huge live table without locking it or losing writes, and with the ability to roll back safely.`,
    functional: [`Add, drop and alter columns and indexes on live tables`, `Backfill existing rows in the background`, `Cut over atomically and support rollback`, `Throttle on replica lag and load`],
    nonFunctional: [`Zero or sub-second write blocking`, `No lost or duplicated rows`, `Migrate a 5 TB table in hours without breaching latency SLO`, `Pause and resume safely`],
    estimation: [`5 TB table, 20B rows at 250 B; copying at 50 MB/s throttled takes 5 TB / 50 MB/s = 100,000 s, about 28 h`, `Live write rate 5k rows/s must be mirrored: 1.25 MB/s, trivial next to the copy`, `50 MB/s at 250 B per row is about 200k rows/s, so batches of 10,000 rows with roughly 50 ms per batch hit the target; batches of only 1,000 rows would give about 20k rows/s and stretch the copy to about 11.5 days`],
    api: [`POST /v1/migrations {table, ddl, strategy}`, `POST /v1/migrations/{id}/throttle {maxLagSeconds}`, `POST /v1/migrations/{id}/cutover and POST /v1/migrations/{id}/rollback`],
    dataModel: [`migration(id, table, state, progress_pk, started_at)`, `Shadow table with the new schema plus changelog table fed by triggers or binlog`, `Checkpoint: last copied primary key for resumable chunks`],
    diagram: `flowchart LR
  OP[Operator] --> MC[Migration Controller]
  MC --> SH[(Shadow Table)]
  MC --> CP[Chunk Copier]
  CP --> OT[(Original Table)]
  CP --> SH
  OT --> LG[Change Log Stream]
  LG --> AP[Change Applier]
  AP --> SH
  MC --> TH[Throttler on Replica Lag]
  MC --> CU[Atomic Rename Cutover]`,
    deepDives: [
      { title: `Shadow table and change capture`, body: `Create an empty table with the new schema, copy existing rows in primary-key chunks, and concurrently apply every insert, update and delete from the original via triggers or the replication log. Applying the change stream after copying a chunk makes the result converge, since later writes always win.` },
      { title: `Cutover`, body: `Once the copy is done and the applier is nearly caught up, take a brief lock or write pause, drain the last changes and atomically swap table names. Keeping the old table and optionally reverse-replicating to it makes rollback a rename, not a restore.` },
      { title: `Application compatibility`, body: `Use expand-contract: deploy code that works with both schemas, migrate, then remove old fields in a later release. Dropping a column the running code still reads is the common cause of outages, so the system should check for use before final removal.` },
    ],
    tradeoffs: [`Trigger-based capture (simple, adds write overhead) vs. log-based (cheap, needs log access)`, `Fast copy vs. replication lag impact`, `Instant rename cutover vs. gradual dual-read validation`],
    followUps: [`How do you verify the shadow table matches the original?`, `How do foreign keys complicate this?`, `How do you run this across a sharded fleet?`],
  }),
  hld({ category, slug: `database-proxy-pooler`, title: `Design a Database Proxy and Connection Pooler`, difficulty: `Medium`, companies: [`Meta`, `Amazon`, `Airbnb`, `Vitess`], tags: [`proxy`, `connection-pooling`, `routing`, `failover`],
    summary: `Sit between thousands of application instances and the database to multiplex connections, route queries and make failover invisible.`,
    functional: [`Pool and multiplex client connections over a few server connections`, `Route reads to replicas and writes to the primary`, `Transparent failover to a promoted primary`, `Query limits, kill switches and statement stats`],
    nonFunctional: [`Added latency under 0.5 ms p99`, `Proxy tier available even when a node fails`, `Cap database connections at 500 regardless of client count`, `Drain connections gracefully on deploy`],
    estimation: [`10k app instances x 10 connections = 100k client connections, versus a database limit of about 500 usable connections`, `Pool multiplexing at 5 percent concurrency: 100k x 0.05 = 5k busy, still above 500, so queue and use transaction pooling with 200 server connections`, `Proxy fleet of 20 nodes handling 200k queries/s = 10k queries/s each, well within one core pool`],
    api: [`Database wire protocol (PostgreSQL or MySQL) on the client side`, `Admin: SHOW POOLS, PAUSE db, RESUME db`, `Control plane: PUT /v1/clusters/{c}/topology {primary, replicas}`],
    dataModel: [`Pool: (db, user) to idle and busy server connections with limits`, `Topology: cluster to primary, replicas with health and lag`, `Session state cache: prepared statements and settings per client`],
    diagram: `flowchart LR
  A[App Instances] --> LB[Load Balancer]
  LB --> PX[Proxy Node]
  PX --> PL[Connection Pools]
  PL --> PR[(Primary)]
  PL --> RP1[(Replica 1)]
  PL --> RP2[(Replica 2)]
  HC[Health Checker] --> PR
  HC --> TP[Topology Config]
  TP --> PX`,
    deepDives: [
      { title: `Pooling modes`, body: `Session pooling gives each client a server connection for its whole session and saves little. Transaction pooling reuses a server connection after each transaction commits, so a few hundred connections serve tens of thousands of clients, but session features such as temp tables, advisory locks and some prepared statements break unless the proxy tracks and replays them.` },
      { title: `Failover handling`, body: `On primary failure, the proxy pauses new queries, queues them briefly, waits for the control plane to announce the promoted node, then resumes, so apps see a latency blip rather than errors. In-flight transactions fail and must be retried by the app, and a fencing check prevents routing to the old primary after it recovers.` },
      { title: `Read routing`, body: `Send reads to replicas by round robin or least load, but exclude replicas beyond a lag threshold. For read-your-writes, pin a session to the primary or to a replica that has applied the session's last commit position for a short window after a write.` },
    ],
    tradeoffs: [`Transaction pooling (efficiency) vs. session pooling (compatibility)`, `Proxy tier (extra hop, central control) vs. client-side pooling libraries`, `Parsing queries to route (smart) vs. passthrough (fast)`],
    followUps: [`How do you handle prepared statements under transaction pooling?`, `How would you throttle one noisy tenant?`, `How do you make the proxy tier itself not a single point of failure?`],
  }),
  hld({ category, slug: `read-replica-routing`, title: `Design a Read Replica Routing Layer`, difficulty: `Medium`, companies: [`Amazon`, `Instagram`, `GitHub`, `Shopify`], tags: [`replication`, `read-your-writes`, `lag`, `routing`],
    summary: `Offload reads to asynchronous replicas while preserving read-your-writes and monotonic reads despite replication lag.`,
    functional: [`Route reads to replicas and writes to the primary`, `Guarantee a user sees their own recent writes`, `Skip unhealthy or lagging replicas`, `Per-query override to force the primary`],
    nonFunctional: [`Offload at least 80 percent of reads from the primary`, `Replica lag bound enforced, e.g. under 2 s or excluded`, `Routing decision overhead under 100 microseconds`, `Replica failure causes no user-visible errors`],
    estimation: [`100k reads/s and 5k writes/s: reads are 95 percent of traffic`, `With 80 percent routed to replicas, primary serves 20k reads + 5k writes = 25k/s instead of 105k/s`, `Replication stream at 5k writes/s x 1 KB = 5 MB/s per replica, 6 replicas = 30 MB/s outbound from the primary`],
    api: [`Router: execute(sql, consistency=eventual|session|strong)`, `Session token: x-commit-position returned after writes`, `Admin: GET /v1/replicas with lag and health`],
    dataModel: [`Replica registry: (replica_id, az, lag_ms, last_applied_position, healthy)`, `Session cache: session_id to last_write_position with 30 s TTL`, `Routing policy per table or query pattern`],
    diagram: `flowchart LR
  APP[Application] --> RR[Routing Layer]
  RR --> SC[(Session Position Cache)]
  RR --> PR[(Primary)]
  RR --> R1[(Replica 1)]
  RR --> R2[(Replica 2)]
  PR --> LG[Replication Stream]
  LG --> R1
  LG --> R2
  MN[Lag Monitor] --> RR`,
    deepDives: [
      { title: `Read-your-writes`, body: `After a write, return the primary's commit position (a log sequence number) in a token and remember it per session. A later read goes to a replica only if that replica has applied at least that position, otherwise to the primary. A simpler variant routes a user to the primary for a few seconds after any write, trading precision for no per-replica position tracking.` },
      { title: `Monotonic reads`, body: `If a user's successive reads hit different replicas with different lag, they can see data go back in time. Pin a session to one replica or carry the highest position seen so far and never route to a replica behind it.` },
      { title: `Lag and health`, body: `Measure lag as time and log-position distance from heartbeats written on the primary, since idle replicas show zero lag misleadingly. Remove replicas over the threshold and re-add with hysteresis to avoid flapping, and watch for a thundering herd on the primary if too many are removed at once.` },
    ],
    tradeoffs: [`Position-aware routing (precise) vs. sticky-to-primary window (simple)`, `Strict lag bound (fresh) vs. replica utilization`, `Synchronous replicas (no lag, slower writes) vs. async`],
    followUps: [`How do you handle a replica that is slowly falling behind?`, `How does this change with multi-region replicas?`, `How do you test that read-your-writes holds in production?`],
  }),
  hld({ category, slug: `multi-region-replication`, title: `Design Multi-Region Database Replication`, difficulty: `Hard`, companies: [`Amazon`, `Google`, `Microsoft`, `Netflix`], tags: [`multi-region`, `replication`, `conflict-resolution`, `disaster-recovery`],
    summary: `Replicate data across continents for low latency and disaster survival, choosing between single-writer and multi-writer designs and handling conflicts.`,
    functional: [`Replicate writes asynchronously or synchronously across regions`, `Regional failover and failback`, `Conflict detection and resolution for multi-writer mode`, `Per-table region placement and residency rules`],
    nonFunctional: [`Cross-region replication lag p99 under 1 s`, `RPO under 5 s for async, 0 for sync-mode tables`, `RTO under 2 minutes for regional failover`, `Local reads under 10 ms in every region`],
    estimation: [`Write rate 10k/s x 1 KB = 10 MB/s per direction per region pair; 3 regions fully meshed = 6 streams = 60 MB/s`, `Inter-region RTT US-EU about 80 ms, so synchronous commit adds at least 80 ms per write`, `RPO 5 s at 10 MB/s means up to 50 MB of acknowledged data at risk in an async failover`],
    api: [`Write: put(key, value, consistency=local|global)`, `Admin: POST /v1/regions/{r}/failover {promote}`, `Replication: stream(fromPosition) returns ordered change records`],
    dataModel: [`Change record: (region, seq, key, value, version vector or hybrid timestamp)`, `Replication position per (source, destination) pair`, `Table placement: table to home region and replica regions`],
    diagram: `flowchart LR
  U1[Users US] --> RA[Region A Cluster]
  U2[Users EU] --> RB[Region B Cluster]
  RA --> LA[(Region A Store)]
  RB --> LB[(Region B Store)]
  LA --> RS1[Replication Stream A to B]
  RS1 --> LB
  LB --> RS2[Replication Stream B to A]
  RS2 --> LA
  GL[Global Traffic Manager] --> RA
  GL --> RB`,
    deepDives: [
      { title: `Single-writer vs. multi-writer`, body: `A single home region per record serializes writes, avoiding conflicts, but remote users pay cross-region latency on writes. Multi-writer lets every region accept writes locally, so conflicts must be resolved; this is reasonable for data like profiles with last-writer-wins or CRDTs, and dangerous for balances or inventory.` },
      { title: `Conflict resolution`, body: `Last-writer-wins by hybrid logical timestamp is simple but silently drops one concurrent update. Version vectors detect true concurrency so the application can merge, and CRDTs such as counters and sets merge automatically. Choose per data type, and pin invariant-heavy entities to one home region.` },
      { title: `Failover discipline`, body: `Async replication means a promoted region may lack the last seconds of writes, so record the replication position and reconcile or surface lost writes afterwards. Fence the old primary to prevent split brain, and make failback a controlled resync, not automatic, to avoid flapping.` },
    ],
    tradeoffs: [`Sync replication (RPO 0, high latency) vs. async (fast, data loss window)`, `Multi-writer (low latency) vs. single-writer (no conflicts)`, `LWW (simple) vs. CRDT or app-level merge (correct, complex)`],
    followUps: [`How do you handle data residency laws for EU users?`, `What happens to in-flight writes when a region is partitioned but not down?`, `How do you test regional failover safely?`],
  }),
  hld({ category, slug: `geo-distributed-kv`, title: `Design a Geo-Distributed Key-Value Store`, difficulty: `Hard`, companies: [`Amazon`, `Apple`, `Meta`, `Azure`], tags: [`key-value`, `quorum`, `consistent-hashing`, `tunable-consistency`],
    summary: `Build a leaderless key-value store spanning regions with consistent hashing, quorum reads and writes, and per-request consistency choices.`,
    functional: [`get, put and delete by key with optional TTL`, `Choose consistency level per request`, `Automatic replication across regions and zones`, `Add and remove nodes without downtime`],
    nonFunctional: [`Local-region reads under 5 ms p99`, `99.999% availability for local-quorum operations`, `Tunable consistency from eventual to quorum`, `Convergence of replicas within seconds after partitions heal`],
    estimation: [`1M ops/s, 90 percent reads; 1 KB values; 100 TB logical data with 3 regions x 3 replicas = 900 TB raw`, `Per-node capacity 5 TB leaves about 180 nodes before headroom, so about 250 with 30 percent spare`, `Local quorum write (2 of 3) of 1 KB at 100k writes/s = 100 MB/s into each region`],
    api: [`PUT /v1/kv/{key}?consistency=one|local_quorum|each_quorum`, `GET /v1/kv/{key}?consistency=`, `DELETE /v1/kv/{key} writing a tombstone`],
    dataModel: [`Ring: token range to node via virtual nodes, replicas placed in distinct racks and zones`, `Row: key to (value, timestamp, tombstone flag, ttl)`, `Hinted handoff queue and Merkle trees per token range for repair`],
    diagram: `flowchart LR
  C[Client] --> CO[Coordinator Node]
  CO --> RG[(Ring Metadata)]
  CO --> N1[Replica Node 1]
  CO --> N2[Replica Node 2]
  CO --> N3[Replica Node 3]
  N1 --> XR[Remote Region Replica Set]
  HH[Hinted Handoff] --> N3
  AE[Anti-Entropy Repair] --> N1
  AE --> N2`,
    deepDives: [
      { title: `Quorum math`, body: `With N replicas, writes acknowledged by W and reads consulting R replicas overlap and see the latest write when R + W > N, so N=3, R=2, W=2 tolerates one failure. Using local quorums per region keeps latency off the wide-area path, at the cost of weaker cross-region guarantees until replication catches up.` },
      { title: `Repair`, body: `Replicas diverge through missed writes, so three mechanisms converge them: read repair writes the newest value back to stale replicas during a read, hinted handoff stores writes for a down node and replays them, and Merkle tree comparison finds ranges that differ and streams only those. Without anti-entropy, stale replicas can linger forever.` },
      { title: `Deletes and ordering`, body: `Concurrent writes are ordered by timestamp, so clock skew can make an older write win, and deployments rely on NTP bounds or hybrid clocks. A delete writes a tombstone that must be retained longer than the maximum repair interval, or a replica that missed it can resurrect the data.` },
    ],
    tradeoffs: [`Leaderless quorum (available) vs. leader-based consensus (linearizable)`, `Virtual nodes (smooth balance) vs. repair and metadata cost`, `Each-quorum cross-region (safe, slow) vs. local-quorum (fast)`],
    followUps: [`How would you offer compare-and-set on top of this?`, `How do you rebalance when you add 20 percent more nodes?`, `How do you set the tombstone retention period?`],
  }),
  hld({ category, slug: `versioned-object-store`, title: `Design a Versioned Object Store`, difficulty: `Medium`, companies: [`Amazon`, `Google`, `Dropbox`, `GitHub`], tags: [`versioning`, `object-storage`, `immutability`, `lifecycle`],
    summary: `Keep every version of every object so users can restore, audit and recover from deletion, while controlling storage growth.`,
    functional: [`Every overwrite creates a new immutable version with an id`, `Delete adds a delete marker and keeps history`, `Read, list and restore a specific version`, `Lifecycle rules expiring old versions`],
    nonFunctional: [`Read-after-write consistency for latest version`, `Durability 99.999999999% across versions`, `List versions of a key p99 under 100 ms`, `Version storage overhead bounded by policy`],
    estimation: [`10B objects, average 5 versions, average 1 MB: 50 PB if all versions are full copies`, `With delta or block-level sharing for 70 percent unchanged data, storage falls to about 15 PB plus changed blocks, 25 PB total`, `Metadata 50B version records x 300 B = 15 TB, partitioned by (bucket, key)`],
    api: [`PUT /bucket/key returns versionId`, `GET /bucket/key?versionId=`, `GET /bucket?versions&prefix=`, `DELETE /bucket/key?versionId= for permanent removal`],
    dataModel: [`Version index: (bucket, key, version_id descending) to (blob_id, size, checksum, is_delete_marker, is_latest)`, `Blob store: blob_id to content-addressed chunks`, `Lifecycle rules: (bucket, prefix, noncurrent_days, max_versions)`],
    diagram: `flowchart LR
  C[Client] --> API[Object API]
  API --> VI[(Version Index)]
  API --> BS[Blob Store]
  BS --> CK[(Chunk Storage)]
  LC[Lifecycle Engine] --> VI
  LC --> GC[Garbage Collector]
  GC --> BS
  AU[Audit Log] --> API`,
    deepDives: [
      { title: `Version ordering and latest pointer`, body: `Version ids are time-ordered, such as a timestamp plus a unique suffix, and sorted descending in the index so the latest version is the first entry under the key prefix. A write inserts the new version and flips the latest flag in one partition transaction, which gives read-after-write for the current version.` },
      { title: `Delete markers`, body: `A normal delete inserts a marker version, so a GET returns not found while older versions remain restorable. Permanently deleting a specific version removes its entry, and removing the marker restores the object. For compliance, an immutable mode or legal hold can block permanent delete.` },
      { title: `Space control`, body: `Chunk-level content addressing shares unchanged blocks between versions, so a small edit to a large file stores only changed chunks. Lifecycle rules expire non-current versions after N days or keep the last K, and a garbage collector decrements chunk references and reclaims space only after a safety delay.` },
    ],
    tradeoffs: [`Full-copy versions (simple) vs. delta or chunk sharing (cheap, complex GC)`, `Unlimited history vs. cost and listing performance`, `Delete as marker (recoverable) vs. true delete (privacy)`],
    followUps: [`How do you handle GDPR erasure when every version must be purged?`, `How do you paginate a key with a million versions?`, `How would you implement an atomic restore to a point in time for a whole bucket?`],
  }),
  hld({ category, slug: `bloom-filter-service`, title: `Design a Bloom Filter Service`, difficulty: `Easy`, companies: [`Google`, `Meta`, `Medium`, `Akamai`], tags: [`bloom-filter`, `probabilistic`, `membership`, `memory`],
    summary: `Provide a shared, memory-efficient membership check that never gives false negatives and a bounded rate of false positives, scaled across many nodes.`,
    functional: [`Add keys and test membership`, `Create named filters sized by expected items and error rate`, `Merge or rebuild filters from a source of truth`, `Scale out as the filter fills`],
    nonFunctional: [`Lookup p99 under 1 ms`, `False positive rate under 1 percent at design capacity`, `Zero false negatives`, `Survive node restarts without losing added keys`],
    estimation: [`For n=1B keys and p=1 percent: m = -n ln p / (ln 2)^2 = about 9.6 bits per key = 9.6B bits = 1.2 GB, with k about 7 hashes`, `Compare with storing 1B 16 B keys exactly: 16 GB, so the filter is 13x smaller`, `100k lookups/s x 7 random bit reads = 700k memory accesses/s, easily single-node`],
    api: [`POST /v1/filters {name, expectedItems, falsePositiveRate}`, `POST /v1/filters/{name}/add {keys[]}`, `POST /v1/filters/{name}/check {keys[]} returns maybe or definitely-not per key`],
    dataModel: [`Filter metadata: (name, m_bits, k, item_count, shard_count, created_at)`, `Bit array segmented into blocks held in memory and snapshotted to disk or object storage`, `Add log: append-only write-ahead record of keys since last snapshot`],
    diagram: `flowchart LR
  C[Client] --> RT[Router]
  RT --> S1[Filter Shard 1]
  RT --> S2[Filter Shard 2]
  S1 --> WL[(Add Log)]
  S2 --> WL
  S1 --> SN[(Snapshot Storage)]
  S2 --> SN
  MT[(Filter Metadata)] --> RT
  RB[Rebuilder] --> SN`,
    deepDives: [
      { title: `Sizing and error rate`, body: `False positives rise as bits get set, reaching the design rate only at the planned item count; overfilling a filter makes it useless, since the rate climbs toward 100 percent. Track item count and, when it reaches capacity, add a larger filter and check all of them, which is how scalable Bloom filters keep error bounded.` },
      { title: `Sharding and blocked layout`, body: `Hash the key to pick a shard, then a block inside it, and set all k bits within one cache-line-sized block so a lookup costs one cache miss instead of k. This slightly raises the false positive rate for the same memory but cuts latency a lot. Adds are idempotent and commutative, so replicas can merge by bitwise OR.` },
      { title: `Deletes and rebuild`, body: `Standard Bloom filters cannot delete, because clearing a bit may drop other keys. Counting Bloom filters use small counters at 4x memory, and cuckoo filters support deletion with better space at low error rates. Often simpler is rebuilding periodically from the source of truth and swapping atomically.` },
    ],
    tradeoffs: [`Bloom (smallest, no delete) vs. cuckoo or counting filters (delete, more memory)`, `Lower false positive rate vs. more bits per key`, `Central service (shared, extra hop) vs. embedded in each client`],
    followUps: [`When would a false positive be unacceptable?`, `How do you keep two replicas of a filter in sync?`, `How would you use this in front of an LSM storage engine?`],
  }),
  hld({ category, slug: `snapshot-isolation-mvcc`, title: `Design an MVCC Snapshot Isolation Engine`, difficulty: `Hard`, companies: [`PostgreSQL`, `Oracle`, `Google`, `Microsoft`], tags: [`mvcc`, `snapshot-isolation`, `transactions`, `vacuum`],
    summary: `Let readers see a consistent snapshot without blocking writers by keeping multiple row versions, and detect write conflicts at commit.`,
    functional: [`Begin transactions that read a consistent snapshot`, `Writes create new row versions, never overwriting in place`, `Detect first-committer-wins write-write conflicts`, `Garbage-collect versions no snapshot can see`],
    nonFunctional: [`Readers never block writers and writers never block readers`, `Snapshot acquisition under 10 microseconds`, `Prevent unbounded version bloat from long transactions`, `Commit throughput 50k txns/s per node`],
    estimation: [`50k txns/s x 4 writes = 200k new versions/s x 150 B = 30 MB/s of version data, 2.6 TB/day before cleanup`, `A transaction open for 1 hour pins all versions created since: 200k x 3,600 = 720M versions = 108 GB bloat`, `Snapshot of active-transaction list with 500 concurrent transactions = 500 x 8 B = 4 KB per snapshot`],
    api: [`begin(isolation=snapshot) returns startTs and active set`, `read(table, key) returns the visible version`, `write(table, key, value) then commit() which validates and assigns commitTs`],
    dataModel: [`Version: (key, xmin = creating txn, xmax = deleting txn, value) chained newest to oldest`, `Transaction table: (txn_id, status active|committed|aborted, commit_ts)`, `Snapshot: (start_ts, list of active txn ids)`],
    diagram: `flowchart LR
  T[Transaction] --> TM[Txn Manager]
  TM --> TS[(Transaction Status Table)]
  T --> RD[Read Path Visibility Check]
  RD --> VS[(Version Store)]
  T --> WR[Write Path Conflict Check]
  WR --> VS
  WR --> LK[Row Lock Table]
  VC[Vacuum Worker] --> VS
  VC --> TM`,
    deepDives: [
      { title: `Visibility rules`, body: `A version is visible to a snapshot if its creator committed before the snapshot started and its deleter did not, or committed after. Readers apply this rule while walking the version chain, so they need no locks. Commit status is looked up in the transaction table, and hint bits cached on the row avoid repeated lookups.` },
      { title: `Write conflicts and anomalies`, body: `If two concurrent transactions update the same row, the second to commit aborts (first-committer-wins) or waits on a row lock, preventing lost updates. Snapshot isolation still allows write skew, where two transactions read overlapping data and write disjoint rows; serializable snapshot isolation tracks read-write dependencies and aborts dangerous structures.` },
      { title: `Vacuum`, body: `Old versions can be removed once no active snapshot can see them, determined by the oldest active snapshot's horizon. A long-running transaction holds the horizon back and bloats storage and indexes, so enforce timeouts, expose the oldest transaction in monitoring, and keep version chains short with in-page pruning.` },
    ],
    tradeoffs: [`Store old versions in the table (simple, bloat) vs. in an undo log (compact, slower old reads)`, `Snapshot isolation (fast) vs. serializable (no write skew, more aborts)`, `Eager vacuum (less bloat) vs. background load`],
    followUps: [`Give an example of write skew and how to prevent it.`, `How do you implement MVCC in a distributed setting with timestamps?`, `How do you keep indexes from bloating when versions are updated?`],
  }),
];
