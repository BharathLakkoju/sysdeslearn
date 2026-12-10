export type LearnChapter = {
  slug: string;
  part: string;
  number: number;
  title: string;
  minutes: number;
  summary: string;
  sections: { heading: string; body: string[] }[];
  interviewUse: string[];
  relatedSlugs: string[];
};

export const LEARN_CHAPTERS: LearnChapter[] = [
  {
    slug: 'reliable-scalable-maintainable',
    part: 'Foundations',
    number: 1,
    title: 'Reliable, Scalable, and Maintainable Applications',
    minutes: 6,
    summary: 'State the user-visible promise, the load that stresses it, and the change a teammate can make next month.',
    sections: [
      {
        heading: 'The promise you make',
        body: [
          'Reliability is a promise a user can check. A write stays stored. A read is fresh enough. A failed request is visible, and it does not pretend to succeed.',
          'Name the promise before you name a component. Then name the piece that can be wrong and the mechanism that keeps the promise anyway. A retry, a second copy, and a clear error are different tools.',
        ],
      },
      {
        heading: 'Name the load',
        body: [
          'Scalability is a claim about a specific load. Pick one or two measures for the problem. Requests per second, writes per second, or bytes retained per day are enough to start.',
          'Say which resource runs out first. CPU, disk, network, or a single hot key. When the interviewer multiplies the load, change that resource and leave the rest of the picture alone.',
        ],
      },
      {
        heading: 'Percentiles, not averages',
        body: [
          'An average hides the slow requests. Give a latency target as a percentile under the load you named. The 99th percentile is the usual interview target.',
          'A cache can make the common path faster and make the miss path worse. Say whose latency moves, and what you do when many misses hit the database together.',
        ],
      },
      {
        heading: 'Designs a teammate can change',
        body: [
          'A maintainable design is one a new teammate can operate, debug, and change. Give each component one job and one name.',
          'When you add a store or an event, say how existing data moves. A dual-write, a backfill, and a cutover are the pieces. Say which piece is safe to rerun.',
        ],
      },
      {
        heading: 'How you open the interview',
        body: [
          'Spend the first minutes on the promise, the load, and the tradeoff you are making on purpose. Draw boxes only after those three are spoken.',
          'If the interviewer pushes scale, split the resource you already said would saturate. Do not redraw the system from scratch.',
        ],
      },
    ],
    interviewUse: [
      'Open with the user-visible promise and one load number.',
      'Give latency as a percentile, and say what happens on a miss.',
      'Name the fault you absorb and the fault you surface as an error.',
      'Describe the migration before you add a second datastore.',
    ],
    relatedSlugs: ['load-balancer', 'metrics-monitoring', 'dns-system', 'circuit-breaker'],
  },
  {
    slug: 'data-models-and-query-languages',
    part: 'Foundations',
    number: 2,
    title: 'Data Models and Query Languages',
    minutes: 6,
    summary: 'Choose rows, documents, or a graph from the access path, then name the query and the index that serves it.',
    sections: [
      {
        heading: 'Rows, documents, and graphs',
        body: [
          'A row model is a set of tables with a declared shape. A document stores a nested record you usually fetch as a whole. A graph stores entities and links, and the query walks those links.',
          'Start from the access path. One aggregate loaded by id fits a document or a key-value record. Many filters and aggregations fit tables. A product that is the relationships fits a graph.',
        ],
      },
      {
        heading: 'Who pays for the join',
        body: [
          'A many-to-many link can live in any of these models. The difference is who assembles the pieces and when you pay.',
          'In a document store you often copy data into the record that the screen needs, and a write updates several copies. In a relational store the database joins at read time. Say which cost you accept.',
        ],
      },
      {
        heading: 'Say the query',
        body: [
          'A query language is either a description of the steps or a description of the result. A declarative query lets the engine pick an index and a join order. It can also hide a bad plan.',
          'In the interview, write the query in words and name the index. The product name of the database is not a query plan.',
        ],
      },
      {
        heading: 'Data you read together',
        body: [
          'Keep data you read together close together. A wide document serves one screen in one fetch, and an unrelated field change rewrites a large blob.',
          'Normalized tables make a partial update small, and one screen may take several reads. Split or merge when you can point at the query that hurts.',
        ],
      },
      {
        heading: 'Changing the contract',
        body: [
          'A schema is a contract with every reader. Adding an optional field is usually safe. Renaming a field, or changing what it means, is a migration.',
          'Describe the backfill. Write both shapes, move readers, then drop the old field. Say what a reader does if it has not upgraded yet.',
        ],
      },
    ],
    interviewUse: [
      'Pick the model from one primary query, not from a product slogan.',
      'Say whether the join happens on write or on read.',
      'Name the index for each query you called fast.',
      'Describe a schema change as a sequence a rollback can survive.',
    ],
    relatedSlugs: ['key-value-store', 'in-memory-database', 'search-engine', 'news-feed'],
  },
  {
    slug: 'storage-and-retrieval',
    part: 'Foundations',
    number: 3,
    title: 'Storage and Retrieval',
    minutes: 6,
    summary: 'Match the on-disk layout to the question you ask. Point reads, range scans, and large analytics do not want the same layout.',
    sections: [
      {
        heading: 'Start from the question',
        body: [
          'A point read by primary key wants a hash index or a tree. A range scan wants keys in order. A scan over a few fields and many rows wants those fields stored together.',
          'Say the question before you name an engine. The engine is how you answer that question at the load you already named.',
        ],
      },
      {
        heading: 'Logs and ordered trees',
        body: [
          'An append-only log turns writes into sequential I/O. If you flush the log before you acknowledge, a crash loses only what you did not acknowledge.',
          'A B-tree keeps keys ordered, so a range is a short walk of pages. Updates touch pages in place, and a write-ahead log keeps a torn page from becoming the durable state.',
        ],
      },
      {
        heading: 'Write a new version',
        body: [
          'A log-structured layout writes a new version of a key instead of editing the old page. A read checks newer layers first, and a filter skips files that cannot hold the key.',
          'Compaction rewrites those layers into fewer sorted files and drops values that were overwritten. You pay write amplification and temporary disk so that writes stay sequential. Say that cost if you choose this layout.',
        ],
      },
      {
        heading: 'Transactions and scans',
        body: [
          'A transaction store is tuned for many small reads and writes of the current row. An analytical store is tuned for scans over history.',
          'Column layout helps when a query reads a few fields across many rows. Put the serving path and the scan path in different stores when one load would wreck the other.',
        ],
      },
      {
        heading: 'Indexes you can justify',
        body: [
          'A secondary index speeds one read and slows every write that must maintain it. An index you cannot tie to a query is noise.',
          'List the two queries that must be fast and the index for each. If a query is rare, scan it or precompute it on a schedule.',
        ],
      },
    ],
    interviewUse: [
      'Name the primary question, then the layout that answers it.',
      'Contrast an in-place tree with an append-only layout in one tradeoff.',
      'Separate the serving store from the scan store when their loads fight.',
      'Justify each secondary index with a query.',
    ],
    relatedSlugs: ['lru-cache', 'distributed-cache', 'key-value-store', 'object-store'],
  },
  {
    slug: 'encoding-and-evolution',
    part: 'Foundations',
    number: 4,
    title: 'Encoding and Evolution',
    minutes: 6,
    summary: 'Bytes outlive the process that wrote them. A change is safe only if old and new code can both read the data they will meet.',
    sections: [
      {
        heading: 'Bytes between processes',
        body: [
          'Two processes share data only as bytes. JSON is easy to inspect and loose about types. A schema-backed binary format is smaller and rejects more mistakes at decode time.',
          'Use text at the edge when browsers and humans are the clients. Use a schema between your own services when the volume is high and the contract is explicit.',
        ],
      },
      {
        heading: 'Deploys do not land together',
        body: [
          'Writers and readers do not upgrade in one instant. Old bytes will meet new code. New bytes will meet old code.',
          'Adding a field with a default is the usual compatible change. Changing what an existing field means is a break, even when the type stays the same.',
        ],
      },
      {
        heading: 'Data that sits still',
        body: [
          'A rolling deploy is a short compatibility window. A row or a log record can be a window of years.',
          'Version the record and keep a decoder for every version you still store. Decide when you stop reading the oldest version, and make that rewrite a job you can rerun.',
        ],
      },
      {
        heading: 'How long a byte must decode',
        body: [
          'A compatible change covers the oldest bytes a new reader will still meet. A request payload lives for the versions running now. A queued message or a stored row can outlive several releases.',
          'Write the rule for that oldest byte. A rule that only covers today\'s two deployed versions will break a consumer that is a week behind.',
        ],
      },
      {
        heading: 'Expand, then contract',
        body: [
          'Change a schema without a lockstep outage. First widen the contract. Then deploy readers that understand both shapes. Then switch writers. Then remove the old shape.',
          'If rollback is allowed, the old code must tolerate the new bytes. If it cannot, say that rollback is blocked until a reverse migration has run.',
        ],
      },
    ],
    interviewUse: [
      'Say who encodes the bytes and how long those bytes live.',
      'Give one compatible change and one breaking change.',
      'Walk expand, migrate readers, switch writers, then contract.',
      'Call out a consumer that lags the writers by days.',
    ],
    relatedSlugs: ['feature-flags', 'message-queue', 'notification-system', 'google-docs'],
  },
  {
    slug: 'replication',
    part: 'Distributed data',
    number: 5,
    title: 'Replication',
    minutes: 7,
    summary: 'Copy data for survival and for read capacity. Decide who accepts writes, how long you wait, and what a reader can observe while a copy lags.',
    sections: [
      {
        heading: 'A copy is not a restore point',
        body: [
          'Replication keeps a write available when a node dies, and it lets reads scale past one machine. The copies apply the same writes.',
          'A backup is a restore point you can return to after a bad write. Replication will copy the bad write everywhere. If the problem needs both survival and undo, say so as two mechanisms.',
        ],
      },
      {
        heading: 'One node accepts writes',
        body: [
          'In single-leader replication, one node takes writes and ships a log to followers. Followers can serve reads.',
          'Synchronous shipping waits until a follower has the write. You can lose the leader and keep the data, and every write pays that wait. Asynchronous shipping stays fast and can lose the tail of the log if the leader dies first. Choose one and say what a crash loses.',
        ],
      },
      {
        heading: 'More than one writer',
        body: [
          'Multi-leader replication lets more than one node accept writes. You use it for multi-region writes or for a client that writes while disconnected.',
          'Those writes will conflict. Last-write-wins is a rule only with a clock you trust, and it drops the other write. If the domain cannot drop a write, keep both versions and resolve them with a rule from the product.',
        ],
      },
      {
        heading: 'Readers and lag',
        body: [
          'A follower applies the log later than the leader. A user can write, then read from a follower that does not have the write yet.',
          'You can send that user to the leader for a short time, pin the session to one replica, or tag the write with a log position and wait until the replica reaches it. Pick one. Say the extra load or the extra wait.',
        ],
      },
      {
        heading: 'Overlapping quorums',
        body: [
          'Leaderless replication writes to several nodes and reads from several. If the write set and the read set must overlap, a quorum read sees a write that reached a quorum.',
          'Stale copies still exist. Repair them on read, or with a background pass that compares replicas. If too few nodes are up to form a quorum, reject the operation or accept a write that a later quorum might miss. Say which.',
        ],
      },
    ],
    interviewUse: [
      'Separate replication from backup in one sentence.',
      'Choose sync or async replication and name the loss on leader death.',
      'Explain one way a client avoids reading a stale copy of its own write.',
      'State the quorum condition and the behavior when a quorum is impossible.',
    ],
    relatedSlugs: ['key-value-store', 'distributed-cache', 'object-store', 'message-queue', 'file-storage'],
  },
  {
    slug: 'partitioning',
    part: 'Distributed data',
    number: 6,
    title: 'Partitioning',
    minutes: 7,
    summary: 'Split keys so one node does not hold the world. Plan for a hot key, a secondary lookup, and a node you add later.',
    sections: [
      {
        heading: 'Cut the key space',
        body: [
          'Partitioning divides records so each node stores a slice. A range slice keeps neighboring keys together. A hash slice spreads keys across nodes.',
          'Ranges help a range scan and can put every hot key on one node. Hashes spread load and turn a range scan into a request to many nodes. Pick the slice that matches the query you named.',
        ],
      },
      {
        heading: 'One key can still melt a node',
        body: [
          'A hash does not save you when one key is a large fraction of traffic. A celebrity, a flash-sale sku, or a single tenant can do that.',
          'Split that key on purpose. Write to several sub-keys and assemble on read. Do it for keys you have measured. Splitting every key makes every read a fan-out.',
        ],
      },
      {
        heading: 'Lookups that are not the partition key',
        body: [
          'A query on some other field needs a secondary index. A local index sits with the row. The write touches one partition, and the query visits every partition.',
          'A global index is partitioned by the lookup key. The query hits one partition, and the write updates the data partition and the index partition. Those updates land at different times. Say how stale the index may be.',
        ],
      },
      {
        heading: 'Adding a node',
        body: [
          'When you add a node, move a small fraction of the data. Remapping every key with a modulo of the node count moves almost everything.',
          'Keep many more partitions than nodes, and move whole partitions. A hash ring or a partition directory can name the owner. The directory must be small, cached, and updated when ownership changes.',
        ],
      },
      {
        heading: 'Send the request to the owner',
        body: [
          'A client or a proxy must learn which node owns the key. A routing tier, gossip among nodes, or a small coordination service can hold that map.',
          'A stale map will happen. A request to the wrong node should be redirected or retried against the current owner. It should not come back as an empty result.',
        ],
      },
    ],
    interviewUse: [
      'Choose range or hash from the query, and name the hotspot each one creates.',
      'Describe a measured hot key and the sub-key split.',
      'Say whether a secondary index is local or global, and how fresh it is.',
      'Explain how ownership moves when you add a node, and how a stale route is corrected.',
    ],
    relatedSlugs: ['instagram', 'chat-system', 'message-queue', 'search-engine', 'key-value-store'],
  },
  {
    slug: 'transactions',
    part: 'Distributed data',
    number: 7,
    title: 'Transactions',
    minutes: 7,
    summary: 'A transaction is a promise about what concurrent clients observe. Name the invariant, the isolation that protects it, and the retry.',
    sections: [
      {
        heading: 'One sentence of invariant',
        body: [
          'A transaction groups reads and writes so you can say what other clients are allowed to observe. If you do not need that sentence, do not pay for it.',
          'Write the invariant in product words. Money that leaves one account arrives in another. A seat is sold at most once. The transaction exists to protect that sentence.',
        ],
      },
      {
        heading: 'Name the isolation',
        body: [
          'Read committed hides writes that later roll back, and it blocks one open write from clobbering another. Snapshot isolation gives a transaction a stable view from its start.',
          'That stable view stops many read anomalies. It does not by itself stop two transactions from deciding on the same premise and both committing. Say the level by name. "We use transactions" is not an isolation level.',
        ],
      },
      {
        heading: 'Lost updates and write skew',
        body: [
          'A lost update is two read-modify-writes where one result disappears. Stop it with an atomic update, a compare-and-swap, or a row lock.',
          'Write skew is two transactions that each read a condition and each write a different row, so the condition becomes false only when you look at both. A seat check followed by a separate insert can do this. Close it with a constraint, a lock on the parent row, or an isolation level that detects the pattern.',
        ],
      },
      {
        heading: 'Across services',
        body: [
          'Inside one database, use its transaction. Across services, a distributed transaction asks several resource managers to vote, then commits. If the coordinator stops after the votes and before the decision, participants wait.',
          'Prefer a local transaction plus an outbox, or a saga of steps you can undo, when each service can commit its own data. Say what the user sees between the steps.',
        ],
      },
      {
        heading: 'Abort and try again',
        body: [
          'A transaction can abort because of a conflict or a crash. The client retries. The retry must not double the side effect.',
          'Put an idempotency key on any effect outside the database, such as a charge or a sent message. Commit the business write and the idempotency record in one local transaction.',
        ],
      },
    ],
    interviewUse: [
      'State the invariant in one sentence before you pick isolation.',
      'Name read committed or snapshot isolation and one anomaly that remains.',
      'Show a lost update and the atomic write that prevents it.',
      'Refuse a cross-service two-phase commit unless you can describe the blocked coordinator.',
    ],
    relatedSlugs: ['payment-system', 'ticket-booking', 'ledger-system', 'flash-sale-checkout', 'bank-account-ledger-lld'],
  },
  {
    slug: 'trouble-with-distributed-systems',
    part: 'Distributed data',
    number: 8,
    title: 'The Trouble with Distributed Systems',
    minutes: 7,
    summary: 'A remote call can be lost, late, or duplicated, and a timeout does not tell you which. Bound the wait, make the work safe to repeat, and fence a stale leader.',
    sections: [
      {
        heading: 'Silence has several causes',
        body: [
          'A response that never arrives is ambiguous. The request may never have reached the other process, the process may still be working, or the result may have been lost on the way back.',
          'The caller sees the same silence in each case. Make the operation safe to repeat, bound the wait, and store enough to reconcile afterward.',
        ],
      },
      {
        heading: 'Clocks disagree',
        body: [
          'A wall clock can jump backward, and two nodes can disagree by more than your timeout. A monotonic clock only moves forward, and only on the machine that owns it.',
          'Do not use wall-clock order as the source of correctness unless you have a bound on skew and the algorithm uses that bound. For ids and log order, prefer a counter or a sequence assigned by one leader.',
        ],
      },
      {
        heading: 'A timeout is local',
        body: [
          'A timeout means you stopped waiting. The other side may still be doing the work.',
          'Set the timeout from the latency you expect, with a cap so callers do not pile up. On timeout, retry somewhere else or return an error. Unbounded retries against the same node turn one slow dependency into a traffic spike.',
        ],
      },
      {
        heading: 'Fence the old leader',
        body: [
          'A lease says other nodes will wait until it expires before they take over. The lease is only as good as the clock and the failure check.',
          'After a new leader is chosen, the old one might still send writes. Give each generation a token that storage rejects when the token is older than the one it has stored. The stale leader then fails closed.',
        ],
      },
      {
        heading: 'Detection is not the action',
        body: [
          'You can assert what you have seen and what you have promised. You cannot assert that a silent node is dead.',
          'Separate the check from the action. The check is a timeout or a failed health probe. The action is a retry, a failover, or a rejection. Say what you do on a false alarm.',
        ],
      },
    ],
    interviewUse: [
      'List what a lost response can mean, and make the write safe to repeat.',
      'Refuse wall-clock ordering unless you state a skew bound.',
      'Put a cap on retries and say what the caller returns on timeout.',
      'Add a fencing token when two leaders might overlap.',
    ],
    relatedSlugs: ['distributed-lock', 'unique-id-generator', 'circuit-breaker', 'job-scheduler', 'telemetry-ingestion'],
  },
  {
    slug: 'consistency-and-consensus',
    part: 'Distributed data',
    number: 9,
    title: 'Consistency and Consensus',
    minutes: 7,
    summary: 'Name the read guarantee in words a user could test. Use a majority log when one order of history is the product, and refuse the call when the majority is gone.',
    sections: [
      {
        heading: 'Say what a read may return',
        body: [
          '"Strong consistency" is not a spec. A spec says what a read is allowed to return after a given write.',
          'Often the product needs less than a single global order. The user who just wrote should see that write. A session should not observe time moving backward. An effect should not appear before its cause. Say which of these you require.',
        ],
      },
      {
        heading: 'One order that matches time',
        body: [
          'Linearizability means operations line up in one order that respects real time. After a write completes, a later read sees that write or a newer one.',
          'Use it for a lock, a uniqueness check, or leader election. The write waits for a quorum. If the quorum is down, the operation is refused. Do not claim this guarantee for a cache.',
        ],
      },
      {
        heading: 'Cause, then a total order',
        body: [
          'If A caused B, a system that shows B should already show A. That is an order of cause. A total order is stronger. Every replica applies the same sequence, including writes that never caused each other.',
          'A single leader log totally orders the writes that reached the leader. It does not order events that stayed on a client and were never sent. Say which events are in the log.',
        ],
      },
      {
        heading: 'Agree on the next value',
        body: [
          'Consensus lets a set of nodes pick the next value when some nodes are slow or dead. The usual shape is a leader and a log replicated to a majority.',
          'Use an implementation that already exists. Your interview job is to put consensus on membership, locks, and the next log index. Leave ordinary data writes off that round trip unless the write itself needs the majority.',
        ],
      },
      {
        heading: 'Refusal is a result',
        body: [
          'If a majority is unreachable, a linearizable system refuses the operation. The refusal is the guarantee holding.',
          'Say what the user sees. A queued attempt, a read-only mode, or a hard error. Match that choice to the promise you stated at the start.',
        ],
      },
    ],
    interviewUse: [
      'Replace the word strong with a statement about one read and one write.',
      'Place linearizability only on locks, uniqueness, or election.',
      'Point consensus at the control plane and say what the data plane does instead.',
      'Describe the user-visible result when a majority is unavailable.',
    ],
    relatedSlugs: ['distributed-lock', 'key-value-store', 'google-docs', 'job-scheduler'],
  },
  {
    slug: 'batch-processing',
    part: 'Derived data',
    number: 10,
    title: 'Batch Processing',
    minutes: 6,
    summary: 'Read a finite input, write a new output, and run the job again if it fails. Publish the output by swapping a pointer after the job succeeds.',
    sections: [
      {
        heading: 'The input stays put',
        body: [
          'A batch job reads a finite input and writes a new output. If the job fails, you run it again. The input is still there.',
          'That is why you keep raw events. Derived files can be rebuilt. Name the dataset that is the source, and name the files that are derived from it.',
        ],
      },
      {
        heading: 'Map, group, reduce',
        body: [
          'A map step handles each record on its own and emits keyed intermediate records. A shuffle groups those records by key. A reduce step reads one key.',
          'The shuffle moves bytes across the network, and it spills to disk when a group does not fit in memory. Cut the key cardinality, or pre-aggregate in the map, before you add machines.',
        ],
      },
      {
        heading: 'Joining two large inputs',
        body: [
          'A large join is a batch job whose inputs share a key. If one side is small, send a copy to every worker. If both sides are large, partition both on the join key so each worker joins a local slice.',
          'Say which side is large. That sentence is the plan.',
        ],
      },
      {
        heading: 'Publish a finished file',
        body: [
          'Write the output to a new path. When the job succeeds, point readers at it with an atomic rename or a swapped pointer.',
          'A reader then never sees a half-written result. A failed job leaves the previous output in place. Use this for a daily index, a rollup, or a backfill.',
        ],
      },
      {
        heading: 'Minutes late is the point',
        body: [
          'Use batch when the answer can be minutes or hours late and the input can be replayed. Index builds, daily aggregates, and backfills fit.',
          'Do not put a batch job on the path of a user who is waiting for the response. When the product needs a result within seconds, move that path to a stream.',
        ],
      },
    ],
    interviewUse: [
      'Name the immutable input and the derived output.',
      'Say what the shuffle moves, and how you shrink it.',
      'Publish output by swapping a pointer after success.',
      'Keep batch off the user-facing request path.',
    ],
    relatedSlugs: ['search-engine', 'web-crawler', 'log-aggregation', 'ad-click-aggregator', 'metrics-monitoring'],
  },
  {
    slug: 'stream-processing',
    part: 'Derived data',
    number: 11,
    title: 'Stream Processing',
    minutes: 6,
    summary: 'Treat the log as the input. Store the consumer position with its output, decide which clock a window uses, and absorb duplicates on purpose.',
    sections: [
      {
        heading: 'A log and a position',
        body: [
          'A stream is a growing log. Producers append. Consumers read at their own position.',
          'The position is the contract. Store it with the consumer output so a crash resumes from the last finished record. A position that lives only in memory is a position you will lose.',
        ],
      },
      {
        heading: 'When it happened, when you saw it',
        body: [
          'An event has a time it happened and a time you received it. They differ when a client is offline or a network delays the send.',
          'A windowed count must say which clock it uses. Event time matches what the user did. Processing time matches what your pipeline is doing. Late events need a bound. After that bound, drop them or emit a correction.',
        ],
      },
      {
        heading: 'State next to the partition',
        body: [
          'A processor that counts, joins, or removes duplicates holds state. If that state dies with the process, the count starts over.',
          'Give each stream partition to one worker and keep that worker\'s state with the partition. Checkpoint the state and the input position together. Restore both, then resume.',
        ],
      },
      {
        heading: 'Where the duplicate dies',
        body: [
          'At-least-once delivery can show you a record twice. At-most-once delivery can drop one. A network does not give you a magical third option on the wire.',
          'Build an effect that happens once. Deduplicate with an idempotency key, or commit the output and the consumer position together. Say where the duplicate is absorbed. Do not say "exactly once" and stop.',
        ],
      },
      {
        heading: 'Current state and history',
        body: [
          'A database holds current state. A log holds the history of changes. You can rebuild one from the other if you kept the log.',
          'Change data capture reads the database log and emits a stream. Consumers build search indexes, caches, and warehouse tables from it. The database stays the source of truth. The consumers are rebuildable.',
        ],
      },
    ],
    interviewUse: [
      'Store the consumer offset with the output it produced.',
      'Pick event time or processing time for a window, and bound lateness.',
      'Checkpoint processor state with the log position.',
      'Say where a duplicate is absorbed instead of claiming exactly-once delivery.',
    ],
    relatedSlugs: ['message-queue', 'ad-click-aggregator', 'fraud-detection', 'top-k', 'news-feed'],
  },
  {
    slug: 'future-of-data-systems',
    part: 'Derived data',
    number: 12,
    title: 'The Future of Data Systems',
    minutes: 6,
    summary: 'Split storage by job. Keep one source of truth, treat the other copies as rebuildable, and check the outcome the user was promised.',
    sections: [
      {
        heading: 'One job per store',
        body: [
          'A single database that tries to be the search index, the cache, the queue, and the warehouse will be mediocre at each job.',
          'Split by job. A transactional store for invariants. A log for change. A cache for hot reads. A columnar store for scans. A search index for text. The design is the contract between those pieces.',
        ],
      },
      {
        heading: 'Copies you can throw away',
        body: [
          'Treat every secondary store as derived. You should be able to delete the search index or the cache and rebuild it from the source.',
          'A bug in a consumer is fixed by replaying the log. A bug in the source is a migration. Decide which one you are looking at before you propose a backfill.',
        ],
      },
      {
        heading: 'Check the outcome',
        body: [
          'A check inside one service does not prove the user outcome. The write can commit, and the event can still fail to reach the reader that matters.',
          'Check the outcome on a schedule. For a payment, reconcile the ledger with the processor statement. For a feed, measure how long an accepted post takes to appear, and alert on the gap.',
        ],
      },
      {
        heading: 'One writer',
        body: [
          'Each record has one service that is allowed to write it. Other services keep copies they do not author.',
          'When two services update the same row, the coupling is silent. Move the write behind one API. Publish the change. Let the others react.',
        ],
      },
      {
        heading: 'Close the interview',
        body: [
          'You do not need every store on the first drawing. Start from the promise and the load. Add a specialized store when a path you measured requires it.',
          'End by naming the source of truth, the derived views, and the one failure you designed for. That is a complete answer.',
        ],
      },
    ],
    interviewUse: [
      'Assign each store one job and one contract.',
      'Name the source of truth and the views you can rebuild.',
      'Add an end-to-end check on the user outcome, not only a local metric.',
      'Close with the source of truth, the derived views, and one designed failure.',
    ],
    relatedSlugs: ['news-feed', 'payment-system', 'feature-flags', 'ab-testing', 'metrics-monitoring'],
  },
];

export function chapterBySlug(slug: string): LearnChapter | undefined {
  return LEARN_CHAPTERS.find(chapter => chapter.slug === slug);
}
