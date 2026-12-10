import type { Problem } from '@/lib/types';
type E = Pick<Problem, 'twists' | 'scaleLadder' | 'failureModes'>;

export const e3: Record<string, E> = {
  'data-warehouse': {
    twists: [
      { text: `Two hundred analysts open the same morning dashboard at 9:00 and the cluster queue backs up. What do you change?`, hint: `Result cache keyed by normalized SQL plus table versions, multi-cluster auto-scaling per warehouse, workload isolation, materialized views for hot aggregates.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing. A few analysts run queries over a few TB.`, fix: `One compute cluster reading columnar files from object storage, with a small transactional metadata store.` },
      { users: `1M users`, breaks: `Concurrent queries contend for one cluster, and repeated dashboard queries redo identical scans.`, fix: `Separate clusters per workload, local SSD cache keyed by file, and a result cache keyed by hash of SQL and table versions.` },
      { users: `100M users`, breaks: `Metadata lookups for about 6M micro-partitions per 100 TB and full scans dominate latency.`, fix: `Partition-level min/max pruning, clustering keys, a sharded replicated metadata service, and auto-scaling multi-cluster warehouses.` },
      { users: `1B users`, breaks: `Cross-region data access, tenant noisy neighbors and storage cost from old versions and clones.`, fix: `Regional deployments with replicated shares, per-tenant quotas and admission control, tiered storage and garbage collection after the time-travel retention window.` },
    ],
    failureModes: [
      { component: `Compute cluster`, question: `A compute cluster node dies halfway through a 60 s query that scans 10 TB. What should happen?`, options: [`Return partial results from the surviving nodes with a warning`, `Re-run only the lost node's work on a replacement, since inputs are immutable files on object storage`, `Roll back the table to the last metadata version and ask the user to resubmit`], answer: 1, why: `Source data is immutable and shared, so lost work can be re-executed elsewhere without any state recovery. Partial results would silently give wrong aggregates, and a table rollback is irrelevant because a read query changed nothing.` },
      { component: `Metadata service`, question: `Two loaders commit to the same table at the same moment, and both based their change on table version 41. What should the metadata service do?`, options: [`Accept both and merge the partition lists, letting readers see whichever arrived last`, `Lock the table for the whole load so only one loader can ever stage files`, `Commit one as version 42 and make the other retry against 42, rejecting it if it conflicts on the same partitions`], answer: 2, why: `Commits are an atomic compare-and-swap on the table version, which keeps snapshot isolation. Blind merging can duplicate or lose data, and long table locks would serialize loads that touch disjoint partitions.` },
    ],
  },
  'change-data-capture': {
    twists: [
      { text: `A DBA runs a backfill that updates 500M rows in one night. Your lag goes from 2 s to 4 hours. What now?`, hint: `Backpressure and throttle on the source, parallel partitions by key, compact or drop redundant events, separate priority lane for live traffic, alert on lag.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing. A few hundred writes per second on one database.`, fix: `One connector reading the transaction log, publishing to one topic per table, with offsets in a small store.` },
      { users: `1M users`, breaks: `A single connector is a single point of failure and the initial snapshot of big tables takes hours.`, fix: `Standby connector with offset-based resume, throttled chunked incremental snapshots interleaved with log events using watermarks.` },
      { users: `100M users`, breaks: `Around 20k changes/s (about 20 MB/s) saturates one reader, and hot rows create skew in a partition.`, fix: `Keyed topics with 64 or more partitions, one connector per database shard, compact topics for latest-state consumers, and schema registry for DDL evolution.` },
      { users: `1B users`, breaks: `Hundreds of source databases, log retention pressure on slow connectors, and cross-region delivery lag.`, fix: `Connector fleet managed by a control plane, replication slot monitoring with lag alerts, regional mirrored topics, and idempotent consumers keyed by log position.` },
    ],
    failureModes: [
      { component: `Connector offsets`, question: `The connector publishes a batch of 1,000 events, then crashes before committing its offset. On restart it replays the batch. What is the right handling?`, options: [`Treat it as a bug and enforce exactly-once by deleting the duplicates from the topic`, `Accept at-least-once delivery and have consumers apply events idempotently, dropping any with a log position at or below what they have applied`, `Skip ahead to the newest position so duplicates are never emitted`], answer: 1, why: `Committing the offset after publishing guarantees no loss, at the price of possible duplicates. Skipping ahead loses changes, and topics are append-only so duplicates cannot simply be deleted.` },
      { component: `Source database failover`, question: `The primary fails over to a replica whose log position numbering differs from the old primary. The connector holds an old position. What should happen?`, options: [`Resume from the stored position number on the new primary because positions are universal`, `Resolve the equivalent position on the new primary, for example through global transaction IDs, and if it cannot be resolved, re-snapshot and flag a gap`, `Restart from the newest position on the new primary to minimize lag`], answer: 1, why: `Positions are only meaningful within one log lineage, so a mapping such as GTIDs is needed. Jumping to the newest position silently drops changes, and blindly reusing the old number can skip or replay the wrong events.` },
    ],
  },
  'stream-processing-engine': {
    twists: [
      { text: `One key receives 40 percent of all events and its operator slot is the bottleneck. How do you fix it?`, hint: `Two-stage aggregation with a salted key then a merge step, local pre-aggregation before shuffle, key-group rebalancing, split hot key detection.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing. A few thousand events per second.`, fix: `A single-process pipeline with in-memory state and periodic state dumps to disk.` },
      { users: `1M users`, breaks: `One process cannot hold the state or survive a crash without losing windows.`, fix: `Parallel operators with keyed state partitioned by hash into key groups, barrier-based checkpoints to object storage, replayable source offsets.` },
      { users: `100M users`, breaks: `Around 5M events/s means 2.5 GB/s ingest, with TB of state and slow full checkpoints.`, fix: `Embedded LSM state backend with incremental checkpoints (about 1 GB per 60 s), about 100 slots, and watermarks per source partition with idle-partition handling.` },
      { users: `1B users`, breaks: `Rescaling with TB of state, hot keys, stragglers and checkpoint alignment delay under backpressure.`, fix: `Key-group based rescale from savepoints, unaligned checkpoints, two-stage hot-key aggregation, and transactional sinks that commit on checkpoint completion.` },
    ],
    failureModes: [
      { component: `Checkpointing`, question: `A worker crashes 40 s after the last completed checkpoint. What does recovery do?`, options: [`Restart only the failed worker from empty state and let it catch up from the stream`, `Replay only the failed worker's events since the crash, keeping other operators as they are`, `Restore every operator to the last completed checkpoint and rewind sources to the offsets recorded in it`], answer: 2, why: `The checkpoint is a consistent cut across all operators and offsets, so restoring everything together keeps state exactly-once. Restoring only one worker leaves its state inconsistent with downstream operators that already saw its output.` },
      { component: `Watermark`, question: `One of 32 source partitions goes idle because the upstream producer has no traffic. Windows stop firing everywhere. What should you do?`, options: [`Mark partitions idle after a timeout so they are excluded from the minimum watermark`, `Disable watermarks and fire windows on processing time instead`, `Take the maximum watermark across partitions so one idle partition is ignored`], answer: 0, why: `The job watermark is the minimum over inputs, so an idle partition holds it back. An idle timeout fixes this while keeping event-time semantics. Using the maximum would declare windows complete while slower partitions still have earlier events, dropping them as late.` },
    ],
  },
  'ml-feature-store': {
    twists: [
      { text: `A data scientist changes a feature definition after a model is already in production. How do you avoid breaking it?`, hint: `Versioned feature views, immutable definitions, parallel materialization of the new version, lineage in the registry, canary the model against the new version.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing. A few models and small tables.`, fix: `Batch features in a warehouse table, copied to a simple KV or database table for serving.` },
      { users: `1M users`, breaks: `Training and serving code compute features differently, causing skew, and training sets leak future data.`, fix: `A registry with one declarative definition for both paths, and as-of joins on (entity, event timestamp) for training sets.` },
      { users: `100M users`, breaks: `Online reads at 100k QPS and 160 GB of hot features, with batch features too stale for some models.`, fix: `In-memory KV store keyed by entity with a feature map, sharded over about 10 nodes, incremental idempotent materialization, plus streaming updates versioned by event time.` },
      { users: `1B users`, breaks: `Offline storage growth near 58 TB per year per 100M entities, cross-region serving latency and backfill cost.`, fix: `Tiered columnar storage with partition pruning, regional online replicas, TTLs on stale entities, and incremental backfills scoped to changed partitions.` },
    ],
    failureModes: [
      { component: `Online store`, question: `The online KV store is missing a feature for an entity because the streaming job lagged for 10 minutes. What should the serving layer return?`, options: [`The stale value with its timestamp, or a defined default if it is past the feature TTL, with the staleness exposed to the model`, `Fail the request so the model never sees stale data`, `A value computed on the fly from the offline store at request time`], answer: 0, why: `Inference must degrade gracefully inside a 10 ms budget, so serve the last value or a documented default and record staleness metrics. Querying the offline store would blow the latency budget and failing requests turns a small feature gap into an outage.` },
      { component: `Training set builder`, question: `A training set is built by joining each label with the latest feature value in the table, and offline accuracy is far better than production. What went wrong?`, options: [`The online store has too small a TTL`, `The join used the newest value instead of the value as of each label timestamp, leaking future information`, `The model server batches reads and returns stale values`], answer: 1, why: `Features must be joined as of the example time, never after it. Using the latest value lets the model see the future, which inflates offline metrics and collapses in production, unlike a TTL or batching issue that would hurt both environments.` },
    ],
  },
  'vector-database': {
    twists: [
      { text: `The embedding model is upgraded and all 1B vectors must be re-embedded. Search must stay up. What is the plan?`, hint: `Build a new collection or index version alongside, dual-write new data, backfill in batches, compare recall, then cut over with an alias and delete the old index.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing. Under a million vectors.`, fix: `Brute-force exact search on one node, or a single in-memory HNSW index.` },
      { users: `1M users`, breaks: `Memory for the index and rising query latency.`, fix: `HNSW with tuned ef and M, a replica for availability, a small write buffer plus immutable segments.` },
      { users: `100M users`, breaks: `Raw vectors exceed one machine (768 dims x 4 B = 3 KB each) and filtered queries lose recall.`, fix: `Shard by id hash with fan-out and top-k merge, product quantization with re-ranking, and a metadata index choosing pre- or post-filter by selectivity.` },
      { users: `1B users`, breaks: `3 TB raw (about 192 GB quantized) across nodes, fan-out tail latency on all 20 shards, and segment merge cost.`, fix: `Replicated shards with hedged requests, disk-based IVF-PQ for cold data, background compaction with tombstones, and per-tenant namespaces.` },
    ],
    failureModes: [
      { component: `Shard router`, question: `One of 20 shards is slow (p99 800 ms) while the others answer in 20 ms. Every query fans out to all shards. What should the gateway do?`, options: [`Wait for all shards so recall is never reduced`, `Query a replica of the slow shard in parallel (hedge) and return the first answer, with a deadline after which it returns partial results flagged as partial`, `Remove the slow shard from the router permanently`], answer: 1, why: `Fan-out makes tail latency the max of all shards, so hedging and deadlines protect p99. Waiting on every shard ties your latency to the worst one, and permanently dropping a shard loses a slice of the corpus.` },
      { component: `Index segments`, question: `A user deletes a document, but it still appears in similarity results a minute later. What is the likely cause and fix?`, options: [`Deletes were applied to the source data but not the graph, so rebuild the whole HNSW index after every delete`, `Replication is lagging, so switch to synchronous replication of every write`, `The delete was only recorded as a tombstone in the log and not applied as a filter bit on the segments queried, so check tombstones at query time until compaction removes the node`], answer: 2, why: `Graph indexes cannot cheaply remove nodes, so deletes mark tombstone bits that queries must honor immediately, and compaction later reclaims space. Rebuilding the index per delete is far too expensive, and replication lag would not explain a delete missing on every replica.` },
    ],
  },
  'distributed-sql-database': {
    twists: [
      { text: `A single customer row is updated 5,000 times per second and its range becomes a hotspot. What do you do?`, hint: `Load-based range splitting, move the leaseholder, change key design (hash-sharded or composite keys), buffer or batch writes, split counters.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing. A single node with SQL.`, fix: `One Postgres-like node with a write-ahead log and a standby.` },
      { users: `1M users`, breaks: `Single node write limit and failover time.`, fix: `Each range replicated by a Raft group of 3, leaseholder reads, automatic failover with no data loss.` },
      { users: `100M users`, breaks: `100k txns/s and about 200k ranges at 512 MB each, with cross-range transactions and hot ranges.`, fix: `Range metadata with a placement scheduler, load-based splits, transaction records with intents (a form of 2PC) and hybrid logical clocks.` },
      { users: `1B users`, breaks: `Cross-region commit latency (80 ms RTT) and regional compliance.`, fix: `Locality-aware leaseholders, regional tables pinned by row, follower reads for stale-tolerant queries, and survival goals chosen per database.` },
    ],
    failureModes: [
      { component: `Range leader`, question: `The Raft leader of a range loses power while a transaction has an uncommitted write intent on it. What should happen?`, options: [`A follower with the up-to-date log is elected, intents survive in the replicated log, and the transaction record decides whether they commit or abort`, `The transaction is lost and the intent is deleted by the next leader without any check`, `The cluster halts all writes until the old leader returns`], answer: 0, why: `Intents are replicated through Raft like any other write, so a new leader already has them, and the transaction record is the single source of truth for the outcome. Deleting them blindly could break a transaction that has already committed.` },
      { component: `Transaction coordinator`, question: `A gateway node dies after setting the transaction record to COMMITTED but before cleaning up the intents on 3 ranges. What should readers do when they hit those intents?`, options: [`Block until the original gateway comes back and cleans them`, `Treat the data as uncommitted and return the older value`, `Look up the transaction record, see it is committed, and resolve the intent themselves, treating its value as visible`], answer: 2, why: `The record flip is the atomic commit point, so any reader can resolve intents lazily using it. Returning the old value would violate atomicity and blocking on a dead node would make data unavailable forever.` },
    ],
  },
  'raft-consensus-service': {
    twists: [
      { text: `You must replace one node of a 5-node cluster with a new machine without losing availability. How?`, hint: `Single-server membership change or joint consensus, add as a non-voting learner first and catch up via snapshot, then promote, then remove the old node.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing. A single node holding state.`, fix: `One server with a log and a state machine, writing to disk before acknowledging.` },
      { users: `1M users`, breaks: `A single node is a single point of failure, so a crash blocks all clients.`, fix: `3 or 5 node Raft group with randomized election timeouts (150-300 ms) and majority commit.` },
      { users: `100M users`, breaks: `One leader's throughput (10k writes/s, 40 MB/s outbound at 5 nodes) and a log that grows without bound.`, fix: `Batching and pipelining AppendEntries, periodic snapshots every 100k entries with log truncation, and read index for follower-assisted reads.` },
      { users: `1B users`, breaks: `One group cannot hold all data, and cross-region quorums add latency.`, fix: `Multi-Raft with many small groups sharded by key range, leader placement near writers, and learners or witness replicas in remote regions.` },
    ],
    failureModes: [
      { component: `Leader`, question: `A partition isolates the old leader with one follower in a 5-node cluster, and a client writes to the old leader. The other 3 nodes elect a new leader. What happens to that write?`, options: [`It is committed because the old leader accepted it and replicated to one follower`, `It is never committed because it lacks a majority, and when the partition heals the old leader steps down and its uncommitted entry is overwritten`, `Both leaders keep their writes, then the logs are merged by timestamp after healing`], answer: 1, why: `Commit needs a majority (3 of 5), which the minority side cannot reach, so the client never gets an ack and the entry is later truncated. Merging by timestamp would break the single-log guarantee that Raft depends on.` },
      { component: `Read path`, question: `A client reads from a node that believes it is the leader, but a newer leader exists elsewhere. How do you keep reads linearizable?`, options: [`Have the leader confirm it still holds a majority via a heartbeat round (read index) or use a lease with bounded clock drift before answering`, `Always read from followers because they cannot be deposed`, `Cache the last known value on the client and refresh it every minute`], answer: 0, why: `A deposed leader can serve stale data unless it verifies leadership at read time or holds a valid lease. Followers can lag behind the commit index, and client caching adds even more staleness.` },
    ],
  },
  'distributed-transactions-2pc': {
    twists: [
      { text: `The coordinator is a single machine and its crash blocks every in-flight transaction. How do you remove that weakness?`, hint: `Replicate the decision log with Raft or Paxos, a participant status query, takeover by a recovery coordinator, presumed abort for unprepared transactions.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing. A single database handles transactions locally.`, fix: `Keep related data in one database so ACID needs no coordination.` },
      { users: `1M users`, breaks: `Data is split across 2-3 databases, so writes must commit atomically across them.`, fix: `Coordinator with a durable decision log, prepare then commit phases, participants keep a prepare log.` },
      { users: `100M users`, breaks: `About 5k txns/s means 30k participant RPCs/s and 35k fsyncs/s, and locks are held for two round trips.`, fix: `Group commit, read-only participant optimization, presumed abort, and timeouts that abort only unprepared transactions.` },
      { users: `1B users`, breaks: `A coordinator crash blocks prepared participants, and cross-region round trips lengthen lock hold times.`, fix: `Consensus-replicated coordinator, a recovery process scanning the decision log, partitioning to keep most transactions single-shard, and a fallback to sagas for long cross-service flows.` },
    ],
    failureModes: [
      { component: `Coordinator`, question: `The coordinator crashes after all participants voted yes but before writing its decision. Participants hold locks. What is correct?`, options: [`Participants time out and abort on their own since they cannot reach the coordinator`, `Participants commit on their own because everyone voted yes`, `Participants stay blocked until the coordinator or its replica recovers and answers, or until they learn the outcome from another participant that already received it`], answer: 2, why: `After voting yes a participant gave up the right to decide alone, because the outcome may be abort or commit elsewhere. Unilateral abort can contradict a commit that others applied, and this blocking is the known weakness of 2PC.` },
      { component: `Participant`, question: `A participant crashes after logging PREPARED and restarts. What should it do before accepting new work on those rows?`, options: [`Recover the prepared transaction and its locks from its log, then ask the coordinator for the outcome`, `Roll back all in-flight transactions as it would after a normal crash`, `Wait for the coordinator to contact it first`], answer: 0, why: `The prepare record is durable precisely so a participant can keep its promise across crashes, so it restores locks and asks for the decision. A blanket rollback might undo a transaction the coordinator already committed on other participants.` },
    ],
  },
  'saga-orchestrator': {
    twists: [
      { text: `A compensation step itself keeps failing, for example refunding a payment while the payment service is down. What do you do?`, hint: `Retry with exponential backoff and a durable retry queue, idempotent compensation, dead-letter plus manual review, alerting, never mark the saga done until compensation succeeds.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing. A few flows a minute.`, fix: `One service calls the others in sequence and calls undo endpoints on failure, with state in one table.` },
      { users: `1M users`, breaks: `A crash mid-flow leaves orders half done, and retries cause duplicate charges.`, fix: `Orchestrator persisting state before each command (transactional outbox), idempotency keys per step, timers for timeouts.` },
      { users: `100M users`, breaks: `About 2k sagas/s at 5 steps is 10k dispatches/s, and a failure storm can double it with compensations.`, fix: `Partitioned state store by saga ID, command and reply queues with consumer groups, retry budgets with backoff, and a dead-letter queue.` },
      { users: `1B users`, breaks: `History of about 864 GB/day, multi-region ownership of a saga and long-running flows spanning days.`, fix: `Tiered archive of completed sagas, regional orchestrators with a home region per saga, versioned saga definitions, and visibility tooling.` },
    ],
    failureModes: [
      { component: `Orchestrator`, question: `The orchestrator crashes right after sending the charge-card command but before recording that it did. On restart it resends the command. What prevents a double charge?`, options: [`The orchestrator checks the queue and deletes the earlier message`, `The payment service deduplicates using a step-specific idempotency key and returns the original result`, `Nothing needs to be done because the queue guarantees exactly-once delivery`], answer: 1, why: `Delivery is at-least-once, so duplicates are normal and the step handler must be idempotent. Queues cannot guarantee exactly-once across a crash, and deleting a message that may already have been consumed is not safe.` },
      { component: `Timer service`, question: `The inventory service does not reply within the step timeout, and later it turns out the reservation did succeed. What should the saga do?`, options: [`Treat the timeout as a failure and compensate, sending a release for that reservation which is safe even if the original already applied`, `Ignore the timeout and wait forever, since the reservation may still succeed`, `Mark the saga failed without compensation because the step never confirmed`], answer: 0, why: `A timeout is ambiguous, so the safe path is to compensate with an idempotent release that works whether or not the reservation happened. Skipping compensation can leave stock held forever, and waiting forever blocks the customer.` },
    ],
  },
  'multi-region-replication': {
    twists: [
      { text: `Users in two regions edit the same document at the same time, and last-writer-wins is silently dropping edits. What do you change?`, hint: `Version vectors to detect concurrency, CRDTs or operational transforms for merge, per-field resolution, or pin the document to a single home region.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing. One region with a primary and a replica.`, fix: `Single primary with a local standby and backups in another region.` },
      { users: `1M users`, breaks: `Distant users see high read latency, and a regional outage means downtime.`, fix: `Async read replicas in other regions, a global traffic manager routing reads locally, and a documented failover procedure.` },
      { users: `100M users`, breaks: `Cross-region writes cost 80 ms RTT, and a 5 s RPO can mean 50 MB of acknowledged data lost on failover.`, fix: `Home region per record, with replicated log shipping, replication position tracking, and fencing of the old primary during failover.` },
      { users: `1B users`, breaks: `Multi-writer conflicts, mesh replication streams (6 for 3 regions), and a regional failover that causes flapping.`, fix: `Multi-writer for conflict-tolerant data using HLC timestamps or CRDTs, strictly pinned home regions for balances, and controlled failback with resync.` },
    ],
    failureModes: [
      { component: `Failover`, question: `The primary region goes dark and the secondary is promoted. It is 6 s behind. Later the old primary comes back. What should you do?`, options: [`Fence the old primary, reconcile or surface its unreplicated writes, and make failback a controlled resync`, `Let it rejoin immediately as primary since it has the most recent data`, `Discard everything it wrote while it was isolated without recording it`], answer: 0, why: `Two primaries cause split brain, so the old one must be fenced and its lost tail reconciled deliberately. Automatically restoring it risks overwriting newer writes accepted by the promoted region, and silent discarding hides data loss from the business.` },
      { component: `Conflict resolution`, question: `Two regions both decrement the stock of one item from 5 using multi-writer replication, and both end with 4 after merging. What was the design mistake?`, options: [`The replication stream was too slow and needs more bandwidth`, `Clocks were slightly skewed, so use more precise timestamps`, `Last-writer-wins on an invariant-bearing counter loses one update, so use a counter CRDT or pin that item to a single home region`], answer: 2, why: `LWW keeps one value and drops the concurrent decrement, so stock is overstated. Better clocks or bandwidth do not change that, because the writes were truly concurrent and need a merge or a single writer.` },
    ],
  },
  'nearby-friends': {
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing. A handful of active users.`, fix: `Clients poll an API that reads friends' last locations from one database and computes distances.` },
      { users: `1M users`, breaks: `Polling load and per-request graph scans.`, fix: `WebSocket gateways, last-known location in a cache, and pub-sub channel per user so friends subscribe instead of polling.` },
      { users: `100M users`, breaks: `10M concurrent sharers at one update per 30 s is 333k updates/s, and 40 friends each means 13.3M fan-out checks/s.`, fix: `Client-side movement thresholds, server-side distance-bucket filtering, sharded pub-sub, and sticky routing of connections.` },
      { users: `1B users`, breaks: `Cross-region friends, pub-sub memory for channels, and privacy deletion latency.`, fix: `Regional deployments with cross-region relay for friend pairs, channels created only for online users, coarse grids for precision limits, and instant revocation of subscriptions.` },
    ],
    failureModes: [
      { component: `Pub-sub layer`, question: `A pub-sub node fails and 200k user channels it hosted vanish. Clients still hold open sockets. What should happen?`, options: [`Rebuild the channels from the friend graph and each client's subscription list on the new node, and clients resubscribe on reconnect, with location refreshed within one update interval`, `Disconnect all users and ask them to log in again`, `Persist every location update in a durable log so nothing is ever lost`], answer: 0, why: `Location data is ephemeral and refreshed every 30 s, so channels can be rebuilt quickly and a brief gap is acceptable. A durable log for every update is costly overkill, and forcing a re-login adds user pain.` },
      { component: `Privacy service`, question: `A user turns off location sharing. Friends' apps still show their position for the next few minutes. What should happen?`, options: [`Let the cache entry expire naturally after its TTL`, `Wait for friends to refresh and then hide it client-side`, `Delete the cache entry, remove their channel subscriptions and publish a stop-sharing event immediately`], answer: 2, why: `Revocation must take effect immediately for safety, so the server removes stored location and subscriptions and tells live sessions to drop the entry. Relying on TTLs or clients leaves the position visible and exposes the user.` },
    ],
  },
};
