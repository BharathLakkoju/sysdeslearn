import type { Problem } from '@/lib/types';
type E = Pick<Problem, 'twists' | 'scaleLadder' | 'failureModes'>;

export const e2: Record<string, E> = {
  'payment-gateway': {
    twists: [
      { text: `Your acquirer starts timing out on 30% of authorizations during a peak sale. Merchants are retrying. What do you do?`, hint: `Idempotency keys, a pending state with status queries by reference, per-acquirer circuit breaker and fallback routing, retry budgets, and backpressure to merchants.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing. A few merchants and under 1 payment per second.`, fix: `One service, one Postgres, a single acquirer integration, and a unique constraint on merchant_id plus idempotency key.` },
      { users: `1M users`, breaks: `Acquirer timeouts leave payments in an unknown state, and merchants retry and double charge.`, fix: `Explicit payment state machine with a pending state, stored idempotency records, status queries to the acquirer by reference, and an outbox feeding webhook delivery.` },
      { users: `100M users`, breaks: `About 580 payments/s average and 2.9k/s at peak: one payments database and one acquirer are a bottleneck and a single point of failure.`, fix: `Shard payments by merchant_id, add a second acquirer with a routing engine using rolling success rates and circuit breakers, and an isolated token vault so card data stays out of most services.` },
      { users: `1B users`, breaks: `Event volume (160 GB/day at 50M payments, several times more here), regional regulation, and webhook storms to slow merchant endpoints.`, fix: `Regional cells with data residency, append-only event streams into an analytics store, per-merchant webhook queues with backoff and rate caps, and automated daily three-way reconciliation.` },
    ],
    failureModes: [
      { component: `Acquirer call`, question: `The acquirer call times out after 10 s. You do not know if the card was charged. What should the gateway do?`, options: [`Return a failure and let the merchant retry with a new payment reference`, `Mark the payment pending, query the acquirer by your original reference or await its callback, and let reconciliation close any remaining unknowns`, `Immediately retry the authorization against a second acquirer to maximize the success rate`], answer: 1, why: `Only a status check on the original reference resolves the unknown without risking a duplicate charge. A new reference or a second acquirer can charge the cardholder twice.` },
      { component: `Webhook dispatcher`, question: `A merchant's webhook endpoint has been returning 500 for 6 hours while thousands of events queue up for it. What should happen?`, options: [`Retry every event continuously until the endpoint recovers so no event is delayed`, `Drop events after three failed attempts and rely on merchants to poll for status`, `Retry with exponential backoff and jitter in a per-merchant queue, keep events ordered, expose them through a status API, and alert the merchant`], answer: 2, why: `Per-merchant queues with backoff isolate one bad endpoint from everyone else and preserve delivery. Hot retry loops waste capacity, and dropping events silently loses state changes merchants depend on.` },
    ],
  },
  'digital-wallet': {
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `One Postgres database where a transfer is a single transaction that debits, credits and inserts two ledger entries.` },
      { users: `1M users`, breaks: `Retried requests double-apply transfers, and balance reads compete with writes.`, fix: `Idempotency on txn_id, conditional balance check inside the transaction, a read replica or cache for balance reads, and a nightly job that recomputes balances from the ledger.` },
      { users: `100M users`, breaks: `About 3.5k TPS at peak with 35k balance reads/s, and the ledger grows by roughly 4.4 TB per year on one database. Transfers now span shards.`, fix: `Shard wallets by user_id, use a saga with a pending hold for cross-shard transfers, cache balances with version checks, and archive old ledger partitions.` },
      { users: `1B users`, breaks: `Hot merchant or platform accounts receive thousands of credits per second, and bank rails differ by region.`, fix: `Split hot accounts into sub-balances that are summed on read, batch postings, regional wallet cells, and daily reconciliation against each bank file with an exceptions queue.` },
    ],
    failureModes: [
      { component: `Cross-shard transfer`, question: `A transfer debits wallet A on shard 1, then the service crashes before crediting wallet B on shard 2. What should happen on recovery?`, options: [`A recovery job reads the persisted saga state and either completes the credit or releases the hold on A, driven by the same txn_id`, `Leave the funds debited and ask the user to contact support, because automatic changes risk errors`, `Re-run the whole transfer from the start with a fresh txn_id to make sure both sides apply`], answer: 0, why: `The saga state and the txn_id make each step safe to retry or compensate. A fresh txn_id would debit A a second time because the first debit is not recognized as the same transfer.` },
      { component: `Balance cache`, question: `The cached balance for a wallet is stale and shows 100 when the true balance is 20. A user submits a payment of 80. What should the system do?`, options: [`Trust the cache because it was recently updated and approve if the cached value is high enough`, `Enforce the balance check inside the ledger transaction on the authoritative row, and reject the payment if it would go negative`, `Lock the cache entry for the user until it is refreshed and block all of their requests`], answer: 1, why: `The cache is only a hint for display, and the authoritative conditional update prevents overdrafts. Approving from the cache would spend money the user does not have.` },
    ],
    twists: [
      { text: `A viral merchant account receives 5,000 small credits per second and its row becomes a lock hotspot.`, hint: `Split the balance into sub-balances (sharded counters), batch postings, and sum on read; keep the ledger entries exact.` },
    ],
  },
  'instant-bank-transfer-upi': {
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `A switch service calling two or three bank simulators synchronously, with a txn table recording state.` },
      { users: `1M users`, breaks: `A slow or silent bank leaves transactions hanging and customers unsure whether money moved.`, fix: `Persist state before each leg, strict per-leg timeouts, status-check APIs, automatic reversal after a deadline, and txn_id on every message for bank-side idempotency.` },
      { users: `100M users`, breaks: `Roughly 5.8k TPS average and 23k at peak, with 46k address lookups/s; one bank brownout can eat all switch threads.`, fix: `Shard the transaction store by txn_id, cache the 50 GB address mapping, per-bank queues, rate limits and circuit breakers, and decline-fast for unhealthy banks.` },
      { users: `1B users`, breaks: `Around 3 TB/day of message logs, multi-region failover, and a growing exceptions queue after every settlement cycle.`, fix: `Stream message logs to cold storage, active-active switch cells with sequence-fenced txn ownership, automated file-based reconciliation and net settlement positions between banks.` },
    ],
    failureModes: [
      { component: `Payee bank leg`, question: `The payer bank confirmed the debit, but the payee bank does not answer the credit request before the deadline. What should the switch do?`, options: [`Return success to the payer, since the money has already left their account`, `Retry the credit forever with a new txn_id until the payee bank answers`, `Hold the transaction pending, query the payee bank status, and if the deadline passes without a credit, issue an automatic reversal to the payer bank`], answer: 2, why: `The outcome is unknown, so the switch must resolve it through status checks and a deterministic reversal. Reporting success could leave the payee unpaid, and a new txn_id on retry can credit twice.` },
      { component: `Bank health routing`, question: `One large bank starts responding in 8 s instead of 300 ms during peak hours. What should the switch do?`, options: [`Apply a per-bank circuit breaker and queue limit so transactions to that bank decline fast, while other banks are unaffected`, `Raise the timeout for all banks so that the slow bank can finish its responses`, `Spread that bank's requests across more switch threads until latency recovers`], answer: 0, why: `Isolating the degraded bank protects thread and connection capacity for everyone else. Raising timeouts or adding threads only lets the slow bank consume more shared resources.` },
    ],
    twists: [
      { text: `A bank's system restarts and replays 40,000 debit confirmations from the last hour, some already settled.`, hint: `Idempotency by txn_id and reference number at the switch and in reconciliation; ignore duplicates and flag mismatches.` },
    ],
  },
  'crypto-exchange': {
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `One matching process per market with an in-memory order book, a SQL ledger and a hot wallet.` },
      { users: `1M users`, breaks: `A crash loses the in-memory book, and market data fan-out starves the matching path.`, fix: `A sequenced, replicated input log so a standby replays to identical state, pre-trade balance holds, and a separate gateway tier for market data snapshots plus deltas.` },
      { users: `100M users`, breaks: `100k orders/s across 500 markets with a hot market at 20k orders/s; ledger settlement lags and 1 GB/s of market data fan-out.`, fix: `One single-threaded engine per market on pinned cores, markets spread across hosts, async ledger settlement from the ordered trade log, and batched, conflated WebSocket feeds.` },
      { users: `1B users`, breaks: `Withdrawal and custody risk grows with assets held, chain reorganizations, and regional compliance.`, fix: `Mostly cold storage with multi-signature approval and a small hot wallet, confirmation thresholds per chain, tiered withdrawal limits and delays, and regional entities with their own books.` },
    ],
    failureModes: [
      { component: `Matching engine`, question: `The primary matching engine for a hot market crashes mid-session. What should happen?`, options: [`Start a new engine from the last database snapshot of balances and ask users to resubmit open orders`, `Promote the standby that has been replaying the same sequenced input log, which holds identical order book state, and resume at the next sequence number`, `Route the market's orders to a second engine instance and merge the two order books afterward`], answer: 1, why: `A deterministic engine fed by a replicated log lets a standby take over with the same state and no lost orders. Two live books for one market would break price-time priority and match inconsistently.` },
      { component: `Deposit crediting`, question: `A user deposit shows 1 confirmation on a chain, and the user demands to trade with it immediately. A reorganization is possible. What should the exchange do?`, options: [`Credit it right away, since customer experience matters and reorganizations are rare`, `Wait for 12 hours regardless of the chain so that every case is safe`, `Credit only after the chain-specific confirmation threshold, optionally allowing limited trading or a hold on withdrawals for low-risk accounts`], answer: 2, why: `A deposit can disappear in a reorganization, so crediting early exposes the exchange to loss. A per-chain threshold balances safety and speed, and a fixed long wait is unnecessary for fast-finality chains.` },
    ],
    twists: [
      { text: `A market maker floods one market with 30,000 order cancel and replace messages per second, and other traders see delayed acknowledgements.`, hint: `Per-participant rate limits and message throttles at the gateway, fair queueing before the sequencer, and cancel-on-disconnect.` },
    ],
  },
  'subscription-billing': {
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `A cron job that selects due subscriptions and charges each in turn, with an invoices table.` },
      { users: `1M users`, breaks: `A rerun or crash mid-batch double bills, and failed cards are lost.`, fix: `Unique invoice key of subscription and period, advance next_bill_at in the same transaction as invoice creation, and a dunning schedule of retries with notifications.` },
      { users: `100M users`, breaks: `If renewals align on the 1st, millions are due at once: 5M charges in a 4-hour window is about 350 charges/s against the payment provider.`, fix: `Partition due work by subscription id across workers, spread bill dates with jitter, rate-limit provider calls, and queue retries with backoff.` },
      { users: `1B users`, breaks: `Invoice storage and proration disputes, multi-currency taxes, and provider outages during peak billing days.`, fix: `Immutable invoices with line items archived to cheap storage, a currency-aware tax service, multiple payment providers with failover, and automatic catch-up runs after an outage.` },
    ],
    failureModes: [
      { component: `Billing worker`, question: `A billing worker crashes after charging the card but before saving the invoice as paid. The batch is re-run. What prevents a double charge?`, options: [`Retry the charge, since the payment provider will reject any duplicates on its own`, `Skip subscriptions whose batch was already started, accepting that some customers may not be billed`, `Send the charge with an idempotency key derived from subscription and period, so the re-run returns the original result`], answer: 2, why: `A deterministic idempotency key makes the repeated call return the first outcome. Relying on the provider without a key can double charge, and skipping loses revenue.` },
      { component: `Dunning`, question: `A customer's renewal fails with a hard decline because the card has been closed. How should the retry logic respond?`, options: [`Stop automatic retries, notify the customer to update the payment method, and move the subscription to past due with a grace period`, `Keep retrying on the normal schedule in case the issue clears up`, `Cancel the subscription immediately and delete the customer's data`], answer: 0, why: `Hard declines will not succeed on retry and extra attempts can hurt issuer reputation. Immediate cancellation and deletion are too harsh, since customers often fix the card within a few days.` },
    ],
    twists: [
      { text: `A customer upgrades twice and downgrades once within the same billing cycle. Finance wants every invoice line to be explainable.`, hint: `Proration lines computed in smallest currency units by time remaining, stored as separate immutable lines, plus credit notes.` },
    ],
  },
  'api-gateway': {
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `One reverse proxy with a static routing config, TLS termination and API key checks.` },
      { users: `1M users`, breaks: `A single proxy is a point of failure and auth lookups add latency to every call.`, fix: `Several stateless gateway nodes behind a load balancer, JWT validation with cached JWKS keys, and a per-route rate limiter backed by Redis.` },
      { users: `100M users`, breaks: `About 200k RPS, roughly 1 GB/s of traffic across 30 nodes; config pushes and a remote rate-limit call become hot paths.`, fix: `Control plane that pushes versioned snapshots to nodes, trie-based route matching in memory, local token buckets synced periodically, and per-upstream circuit breakers and retry budgets.` },
      { users: `1B users`, breaks: `Multi-region latency, large fleets of gateway nodes receiving config updates, and attacks at the edge.`, fix: `Regional gateway fleets with anycast or geo-DNS entry, staged config rollout by region, edge caching of safe GET responses, and WAF or bot filtering in front.` },
    ],
    failureModes: [
      { component: `Control plane`, question: `The config store that holds routing rules goes down for 30 minutes. What should the gateway fleet do?`, options: [`Reject all requests with 503 until the store is available, so routes are never stale`, `Fall back to a default route that sends everything to a single backend`, `Keep serving traffic using the last good in-memory snapshot, and resume applying updates once the control plane returns`], answer: 2, why: `Data plane nodes should not depend on the control plane per request. Rejecting traffic turns a config-store outage into a full outage, and a default route would misroute requests.` },
      { component: `Rate limit plugin`, question: `The Redis cluster used for rate limiting becomes unreachable. What should the rate limit plugin do for a public read API?`, options: [`Fail open with a local approximate limit per node, and alert, so that legitimate traffic continues`, `Fail closed and reject everything until Redis recovers, to protect the backends at all costs`, `Block the request thread until Redis answers so that limits are exact`], answer: 0, why: `For most read APIs, availability matters more than exact counts, and a local fallback still bounds abuse. Failing closed or blocking threads would create a self-inflicted outage, though a sensitive endpoint such as login might choose to fail closed.` },
    ],
    twists: [
      { text: `One backend starts returning 503 for 30% of requests and clients retry aggressively. The gateway's retries now triple the load on it.`, hint: `Retry budgets (cap retries to a small percentage), outlier ejection, circuit breakers, and only retry idempotent requests.` },
    ],
  },
  'service-discovery': {
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `Static config or DNS records edited by hand for a handful of services.` },
      { users: `1M users`, breaks: `Instances come and go, and stale entries send traffic to dead hosts.`, fix: `A registry with TTL heartbeats, health probes, and client-side caching with retries and failure ejection.` },
      { users: `100M users`, breaks: `50k instances heartbeating every 10 s means 5,000 writes/s, and polling clients create 1,667 lookups/s.`, fix: `Replicated registry nodes with in-memory state, watch streams so clients receive only changes, jittered refreshes, and subsetting for very large services.` },
      { users: `1B users`, breaks: `Cross-region discovery, mass expiry during partitions, and coordinated client refreshes that overload one backend.`, fix: `Regional registries that replicate summaries to each other, self-preservation mode that stops evictions when too many instances expire at once, and locality-aware endpoint ordering.` },
    ],
    failureModes: [
      { component: `Registry partition`, question: `A network partition cuts the registry from half of the instances. Their heartbeats stop and 50% of entries are about to expire. What should happen?`, options: [`Evict all expired entries immediately so that clients never get stale endpoints`, `Enter self-preservation mode, stop mass eviction, keep serving the last known list, and rely on client retries and probes to eject truly dead instances`, `Block lookups for those services until heartbeats return, to avoid wrong answers`], answer: 1, why: `A sudden mass expiry looks like a partition, not real failures. Evicting everything would turn a network blip into a total outage, whereas a slightly stale list is tolerable.` },
      { component: `Client cache`, question: `Thousands of clients refresh their instance list at exactly the same second every 30 s, causing spikes on the registry. What is the fix?`, options: [`Shorten the refresh interval so that each spike is smaller`, `Move the registry to a larger machine type to absorb every spike`, `Add random jitter to refresh timers and use watch streams so that clients receive deltas instead of full lists`], answer: 2, why: `Jitter spreads load over time and watches reduce payloads to changes. A shorter interval makes spikes more frequent, and more hardware does not remove the synchronization.` },
    ],
    twists: [
      { text: `A service with 20,000 instances is called by 50,000 clients, and each client opens connections to every instance.`, hint: `Subsetting (each client uses a deterministic or random subset), connection pooling, and load-aware balancing such as power of two choices.` },
    ],
  },
  'kubernetes-scheduler': {
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `A loop that picks the first node with enough free CPU and memory.` },
      { users: `1M users`, breaks: `Pods pile onto a few nodes, and constraints such as taints, volume zones and affinity are ignored.`, fix: `Filter then score pipeline with least-allocated and spread scoring, node state cached in memory, and a pending queue with retry backoff.` },
      { users: `100M users`, breaks: `With 5,000 nodes and 100 pods/s, checking every node is about 5M checks/s; binding calls to the API server add latency.`, fix: `Score only a sample of feasible nodes (about 10%), assume placement in the cache and bind asynchronously, and use a single active leader to avoid double booking.` },
      { users: `1B users`, breaks: `Multiple clusters, large gang jobs, and starvation of low-priority work during contention.`, fix: `Per-cluster schedulers behind a federation layer, gang scheduling with timeouts, priority preemption respecting disruption budgets, and per-tenant quotas for fairness.` },
    ],
    failureModes: [
      { component: `Bind step`, question: `The scheduler assumed pod P fits on node N, but the asynchronous bind fails because another pod took the space. What should happen?`, options: [`Roll back the assumed placement in the cache, return P to the queue, and reschedule it with fresh node state`, `Force the bind anyway and let the kubelet evict whichever pod does not fit`, `Drop P permanently and report an error to the user`], answer: 0, why: `The assume step is optimistic, so a failed bind must undo the cache change and retry. Forcing the bind overcommits the node, and dropping the pod loses a legitimate workload.` },
      { component: `Preemption`, question: `A critical pod cannot fit anywhere, and the preemption logic can evict victims on several nodes. Which node should be chosen?`, options: [`The node with the most free memory, because it needs the least change`, `The node where evicting the fewest and lowest-priority pods makes it fit while honoring disruption budgets`, `The node with the most pods, to free up the largest number of slots at once`], answer: 1, why: `Minimizing the number and priority of victims limits collateral damage, and disruption budgets protect availability. Choosing the busiest node evicts the most work and may violate budgets.` },
    ],
  },
  'serverless-platform': {
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `Containers started per invocation on a few hosts, with code pulled from object storage.` },
      { users: `1M users`, breaks: `Cold starts dominate latency, and tenant code needs a stronger boundary than a shared kernel.`, fix: `MicroVM sandboxes, warm sandbox reuse for minutes, a placement table that routes to workers holding a warm instance, and per-function concurrency limits.` },
      { users: `100M users`, breaks: `About 1,000 concurrent executions on average and 5,000 at peak, needing roughly 1.25 TB RAM; 500 cold starts/s would swamp boot time.`, fix: `Snapshot restore of initialized runtimes, pre-warmed pools of about 10% extra, code layers cached on workers, and durable queues with retries for async events.` },
      { users: `1B users`, breaks: `Fleet-wide idle memory cost, noisy tenants, and regional capacity shortfalls.`, fix: `Cell-based worker fleets per region, predictive pool sizing from invocation history, reserved concurrency for critical functions, and fast throttling with 429 for runaway accounts.` },
    ],
    failureModes: [
      { component: `Worker host`, question: `A worker host holding 200 warm sandboxes loses power. Invocations in flight were mid-execution. What should the platform do?`, options: [`Mark the worker dead in the placement table, retry idempotent or async invocations on another worker, and return an error for non-retryable sync calls`, `Wait for the host to come back so the warm sandboxes can be reused`, `Silently re-run every in-flight invocation elsewhere, because functions are stateless`], answer: 0, why: `Placement must stop routing to the dead host, and retry policy depends on whether the invoke is async or safe to repeat. Functions can have side effects, so blindly re-running them can duplicate work.` },
      { component: `Concurrency limits`, question: `A buggy function in one account recurses and requests 20,000 concurrent executions. What protects other tenants?`, options: [`Let it scale freely and add more workers, since the platform is elastic`, `Kill the account's data and credentials until the owner responds`, `A per-function and per-account concurrency limit that returns fast throttle errors, with reserved capacity for critical functions of other accounts`], answer: 2, why: `Limits and reservations contain the blast radius and keep capacity available for others. Unlimited scaling drains the fleet and the cost lands on the platform.` },
    ],
    twists: [
      { text: `A new popular runtime version is released and traffic shifts to it, so your pre-warmed pool for the old version is idle while the new one has none.`, hint: `Adaptive pool sizing from invocation history, snapshot images built at publish time, and lazy layer caching.` },
    ],
  },
  'autoscaling-service': {
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `A fixed number of instances, or a single rule that adds one instance when CPU is above 70%.` },
      { users: `1M users`, breaks: `Flapping from noisy metrics, and new instances take minutes to warm up.`, fix: `Target tracking with desired = ceil(current x metric / target), cooldowns, a slow scale-in window, and warmup exclusion for new instances.` },
      { users: `100M users`, breaks: `1M instances send 66.7k metric samples/s, and 20k groups need evaluating every 30 s.`, fix: `A stream ingestion pipeline with per-group aggregation, evaluation shards partitioned by group, and rate-limited calls to the compute API.` },
      { users: `1B users`, breaks: `Cost runaway, capacity shortages in a zone, and metric pipeline outages.`, fix: `Hard min and max plus budget guards, predictive scaling from weekly patterns with reactive scaling as backup, multi-zone and multi-instance-type fallbacks, and hold-steady behavior when metrics are missing.` },
    ],
    failureModes: [
      { component: `Metrics pipeline`, question: `The metrics pipeline is down for 10 minutes and no CPU samples arrive for any group. What should the autoscaler do?`, options: [`Treat missing data as zero load and scale in to the minimum`, `Treat missing data as unknown, hold the current capacity (and allow scale-out only if other signals say so), and alert`, `Scale every group out to the maximum to be safe`], answer: 1, why: `Missing metrics are not low load, and scaling in on them can cause an outage when traffic is actually high. Scaling to max wastes money and may exhaust compute quota.` },
      { component: `Scale-out action`, question: `A scale-out request calls the compute API and the API returns a capacity error for the chosen instance type. What should happen?`, options: [`Retry the same instance type in a tight loop until capacity returns`, `Mark the action failed and keep the old size until the next evaluation, with no other attempts`, `Fall back to alternate instance types or zones in the group configuration, with backoff, and alert if desired capacity stays unmet`], answer: 2, why: `Diversified instance types and zones keep scale-out working when one pool is exhausted. A tight loop adds API load without helping, and giving up leaves the service under-provisioned.` },
    ],
    twists: [
      { text: `A new release makes instances take 6 minutes to become healthy, and the autoscaler overshoots and then scales in sharply, repeating every 15 minutes.`, hint: `Warmup-aware metrics, longer stabilization windows, step limits per period, and using the maximum of recent recommendations for scale-in.` },
    ],
  },
  'multi-tenant-saas': {
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `One database and one app deployment with a tenant_id column on every table.` },
      { users: `1M users`, breaks: `One heavy tenant slows everyone, and a missing tenant filter could leak data.`, fix: `tenant_id first in every key, enforced through a data access layer or row-level security, and per-tenant rate limits at the gateway.` },
      { users: `100M users`, breaks: `50k tenants with 100 TB total and heavy skew where the top 100 tenants create about half of the load.`, fix: `Shards of about 500 tenants each (roughly 100 shards), a cached tenant-to-shard directory, weighted fair queuing for background jobs, and promoting hot tenants to dedicated shards.` },
      { users: `1B users`, breaks: `Schema migrations across 100+ shards, tenant moves, data residency and enterprise isolation demands.`, fix: `Expand-and-contract migrations shard by shard with canary tenants, snapshot plus CDC catch-up for tenant moves, dedicated cells for large or regulated customers, and regional deployments.` },
    ],
    failureModes: [
      { component: `Noisy neighbor`, question: `One tenant launches a huge export that saturates the shared job workers, and other tenants' jobs queue for an hour. What fixes this?`, options: [`Add more workers to the shared pool each time a large tenant appears`, `Use weighted fair queuing or per-tenant concurrency caps for background jobs, and move the tenant to an isolated pool if it persists`, `Disable exports for all tenants during business hours`], answer: 1, why: `Per-tenant fairness limits the effect of a single customer, and isolation handles chronic heavy users. More workers just shifts the bottleneck and costs more, while punishing all tenants is unnecessary.` },
      { component: `Tenant move`, question: `You are moving a large tenant to a new shard while it is actively writing. How do you avoid losing writes?`, options: [`Copy a snapshot, stream changes with CDC until caught up, briefly pause writes for that tenant, flip the directory entry, and resume on the new shard`, `Take the whole shard offline for the duration of the copy`, `Copy the data once while the tenant keeps writing, and flip the directory entry afterward`], answer: 0, why: `Snapshot plus CDC with a short write freeze gives seconds of downtime for one tenant and no lost writes. A single copy under live writes misses changes made after the copy started.` },
    ],
    twists: [
      { text: `The largest customer wants its data kept in a specific country and dedicated compute, but still wants the same product release cadence.`, hint: `Cell-based architecture with a dedicated cell per tenant, the same codebase and deployment pipeline, and a routing directory entry.` },
    ],
  },
};
