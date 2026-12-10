import type { Problem } from '@/lib/types';
type E = Pick<Problem, 'twists' | 'scaleLadder' | 'failureModes'>;

export const e4: Record<string, E> = {
  'proximity-service': {
    twists: [
      { text: `A search near a stadium returns 40,000 businesses in one geohash cell while a rural search returns none. How do you keep both fast and useful?`, hint: `Adaptive cells: quadtree or S2 with a max points per cell, precision fallback for sparse areas, cap and rank within dense cells.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing. A few thousand businesses and a handful of searches per second.`, fix: `One Postgres table with lat/lng and a bounding-box query, or PostGIS with a spatial index.` },
      { users: `1M users`, breaks: `Distance queries scan too many rows and read load dominates (read to write above 1000 to 1).`, fix: `Geohash column with a prefix index, read replicas, and a cache for popular cells in front of the Search Service.` },
      { users: `100M users`, breaks: `About 35k peak QPS and 100M businesses; uneven density makes some geohash cells huge and others empty.`, fix: `Keep the 2.4 GB index fully in memory on replicated search nodes, shard by region, and use a quadtree or S2 cells that split by density.` },
      { users: `1B users`, breaks: `Global read latency, index rebuild time, and hot cells in big cities during events.`, fix: `Regional index replicas fed by a change stream, delta updates instead of nightly rebuilds, per-cell caching with short TTL, and result caching at the edge.` },
    ],
    failureModes: [
      { component: `Geo index cache`, question: `One Geo Index Cache node restarts and comes back empty during peak. Searches for its regions start hitting the Business DB replicas directly. What should happen?`, options: [`Serve searches from the DB with a limited concurrency budget and rebuild the node from the index builder snapshot plus the change stream before routing full traffic`, `Return empty results for those regions until the node is warm so the database is protected from any load`, `Fail over by pointing all search traffic to the Primary DB because it holds the freshest data`], answer: 0, why: `The index is derived data, so it can be rebuilt from a snapshot plus deltas, and bounded DB fallback keeps search available. Empty results violate the 99.99 percent read availability goal, and sending reads to the primary risks taking down the write path.` },
      { component: `Index update stream`, question: `The change stream that updates the geo index lags by 2 hours after an incident. Owners report that closed or moved businesses still appear. What is the right behavior?`, options: [`Pause all searches until the index catches up so users never see stale data`, `Block business writes on the primary until the stream drains so the lag cannot grow`, `Keep serving the slightly stale index, filter by a status check at result hydration, and alert and scale consumers until the lag drops`], answer: 2, why: `Search tolerates minutes of staleness by design, so the right move is to keep serving and cheaply correct the worst cases at hydration time. Pausing search or blocking writes turns a freshness problem into an outage.` },
    ],
  },

  'flight-booking': {
    twists: [
      { text: `A fare sale triggers a 20x spike in searches for 50 popular routes, and two airlines start timing out. How does the page stay fast?`, hint: `Per-supplier timeouts with circuit breakers, progressive partial results, longer TTL on hot route-dates, request coalescing so identical searches share one supplier call.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing. One or two airline integrations called synchronously.`, fix: `One service calls suppliers inline and stores bookings in a single relational DB.` },
      { users: `1M users`, breaks: `Search latency is set by the slowest airline and supplier call costs grow.`, fix: `Parallel supplier fan-out with per-supplier timeouts, partial results, and an offer cache with a 5 to 15 minute TTL.` },
      { users: `100M users`, breaks: `About 50k search QPS; even at an 80 percent hit rate that is 10k supplier calls/s, and bookings can leave seat holds or charges half done.`, fix: `Offline cache population from fare-change feeds, request coalescing, and a persisted booking saga (revalidate, hold, authorize, ticket, capture) with idempotency keys.` },
      { users: `1B users`, breaks: `Cache size beyond 100 GB, regional latency, and supplier rate limits and cost.`, fix: `Regional search clusters with a sharded offer cache keyed by route and date, supplier quota budgeting, and booking DB partitioned by booking id with regional saga orchestrators.` },
    ],
    failureModes: [
      { component: `Booking saga`, question: `Ticketing times out after the seat hold and payment authorization succeeded. The airline may or may not have issued the ticket. What should the saga do?`, options: [`Void the authorization immediately and tell the user the booking failed, because a timeout means failure`, `Mark the booking pending, query the supplier by PNR or reference with the same idempotency key, then ticket and capture or release the hold and void the authorization based on the answer`, `Retry ticketing in a loop with new requests until one succeeds, then capture payment`], answer: 1, why: `A timeout is an unknown state, so the saga must resolve it by querying the supplier before compensating. Voiding blindly risks a ticket with no payment, and fresh retries without an idempotency key risk duplicate tickets.` },
      { component: `Offer cache`, question: `A user clicks a cached 240 dollar fare, but revalidation at booking shows the airline now charges 285 dollars. What should happen?`, options: [`Show the new price, stop, and ask the user to confirm before any hold or charge`, `Charge the cached price and let the airline absorb the difference`, `Charge the new price silently since the supplier price is authoritative`], answer: 0, why: `Search results are allowed to be stale, but the booking path must revalidate and never charge more than the user saw without consent. Charging the cached price is not something the system can guarantee, and a silent increase breaks trust and consumer rules.` },
    ],
  },

  'driver-dispatch': {
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing. A few hundred drivers and a handful of requests per second.`, fix: `A single service keeps driver locations in memory or a DB table and picks the nearest by a simple distance scan.` },
      { users: `1M users`, breaks: `Location writes and nearby scans overload the DB, and two dispatchers can offer the same driver.`, fix: `In-memory geo index keyed by cell, location gateway, and a compare-and-set status flip (available to offered with a TTL) before every offer.` },
      { users: `100M users`, breaks: `About 125k location writes/s from 500k online drivers and 5k ride requests/s, each querying about 50 candidates.`, fix: `Shard the index by S2 or geohash cell with consistent hashing and small cells, memory-only location state with periodic snapshots, and ETA-based ranking instead of straight distance.` },
      { users: `1B users`, breaks: `Multi-city hotspots, regional failures, and global dispatch coordination.`, fix: `Independent regional cells per metro, batch assignment in dense zones, hot-cell splitting, and cell-level failover with last-known snapshots.` },
    ],
    failureModes: [
      { component: `Driver lock store`, question: `A dispatcher crashes after flipping a driver to offered but before sending the push. The driver sits in that state. What should happen?`, options: [`Leave the driver as offered until an operator clears it, since only the dispatcher knows the real state`, `Delete every offered flag on any dispatcher restart so the drivers become available immediately`, `Let the short TTL on the offered state expire so the driver returns to available, and have the ride request be re-dispatched to the next candidate`], answer: 2, why: `A TTL on the compare-and-set makes the state self-healing, so a crashed dispatcher cannot strand a driver. Clearing flags globally on restart could release drivers who are mid-offer with another healthy dispatcher and reintroduce double offers.` },
      { component: `Location gateway`, question: `The location gateway for one region starts dropping half of driver pings, so many positions are 30 seconds old while requests keep arriving. What is the best response?`, options: [`Dispatch using the newest data available and ignore timestamps because older pings are still better than none`, `Use the timestamps to discount or exclude stale drivers, widen the search radius, and verify with a fresh ping or ETA check before sending the offer`, `Stop dispatching in that region until the gateway is fully healthy again`], answer: 1, why: `Stale points cause bad matches, so freshness must be part of candidate selection, while widening and re-verifying keeps the region usable. Ignoring timestamps sends offers to drivers who have moved, and halting dispatch makes a partial failure a full outage.` },
    ],
  },

  'authentication-service': {
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `One service, a users table with an Argon2id or bcrypt hash and a per-user salt, and signed session tokens.` },
      { users: `1M users`, breaks: `Login CPU cost from hashing and credential stuffing from the open internet.`, fix: `Per-IP and per-account rate limits in Redis, breached-password checks, a separate pool of hashing workers, and JWT access tokens with rotating refresh tokens.` },
      { users: `100M users`, breaks: `About 2,500 logins/s at peak needing roughly 500 cores of hashing, and the auth service sits in every request path.`, fix: `Downstream services verify JWTs locally from cached JWKS, scale hashing workers horizontally, shard credentials by user id with an email lookup index, and rate limit at the edge before hashing.` },
      { users: `1B users`, breaks: `Multi-region login latency, signing key distribution, and fast revocation of compromised accounts.`, fix: `Regional auth clusters with replicated credential stores, key rotation via overlapping JWKS keys, short token lifetimes plus a revocation list, and device reputation scoring before the expensive hash.` },
    ],
    failureModes: [
      { component: `Hashing workers`, question: `A credential stuffing attack at 200k attempts per second saturates the hashing workers, and real users cannot log in. What should happen?`, options: [`Reject obviously abusive traffic cheaply at the edge by IP, device and account velocity before it reaches Argon2id, and add CAPTCHA or delays for suspicious attempts`, `Lower the Argon2id cost during the attack so the workers can keep up`, `Add a global cap on logins per second so the workers never exceed capacity`], answer: 0, why: `The expensive step must sit behind cheap filters so attackers cannot spend your CPU. Lowering the cost weakens every stored password for the duration, and a global cap lets the attacker consume the whole budget and lock out legitimate users.` },
      { component: `Refresh token store`, question: `A refresh token is presented twice, once from the user's phone and once from a different country, after one rotation already happened. What should the service do?`, options: [`Accept the second request because the token looks valid and the signature checks out`, `Reject only the second request and leave the family intact so the user is not disturbed`, `Treat the reuse as likely theft, revoke the whole token family and force re-authentication on those sessions`], answer: 2, why: `A rotated refresh token should never be seen again, so reuse is a strong theft signal and revoking the family limits the attacker. Rejecting only the second call leaves the thief holding a live newer token if they won the race.` },
    ],
  },

  'oauth-openid-provider': {
    twists: [
      { text: `A partner app is compromised and its client secret leaks. Thousands of users have active grants with it. What do you do?`, hint: `Rotate and revoke the client secret, bulk-revoke tokens by client id, enforce PKCE and exact redirect URI matching, notify users, and use an index on grants by client_id.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing. A few registered clients.`, fix: `Authorization code flow with PKCE, one DB for clients, codes and tokens, and one signing key.` },
      { users: `1M users`, breaks: `Resource servers call introspection on every request and codes need safe single use.`, fix: `Short-lived JWT access tokens validated locally via cached JWKS, auth codes in a TTL store, and rotating refresh tokens.` },
      { users: `100M users`, breaks: `100M grants and about 5k token requests/s with 99.99 percent availability expected by every partner.`, fix: `Shard grants by user id with an index on client_id, stateless token endpoints behind a load balancer, an introspection cache of a few seconds, and a revocation list for high-risk cases.` },
      { users: `1B users`, breaks: `Global latency, key rotation across regions, and revoking all of one app's access at once.`, fix: `Regional token endpoints with replicated grants, overlapping JWKS keys on a rotation schedule, sender-constrained tokens, and a revocation event stream consumed by resource servers.` },
    ],
    failureModes: [
      { component: `Auth code store`, question: `The auth code store is briefly partitioned and two token requests present the same authorization code within a second. What should happen?`, options: [`Issue tokens for both since each request carried a valid code and verifier`, `Allow exactly one redemption through an atomic consume of the code, reject the other, and if a replay is detected revoke tokens issued from that code`, `Reject both requests and make the user sign in again so the system stays safe`], answer: 1, why: `Codes are single-use, so redemption must be an atomic consume, and a replay should also invalidate anything already issued from it. Issuing for both breaks the single-use rule, and rejecting both punishes the legitimate client.` },
      { component: `Signing keys`, question: `The signing key is rotated, but some resource servers still hold the old JWKS and start rejecting valid tokens. How should rotation be designed to prevent this?`, options: [`Rotate the key and ask all resource servers to restart within a few minutes`, `Switch instantly and reissue every active token with the new key`, `Publish the new key in JWKS ahead of time, sign with it only after caches refresh, and keep the old public key available until old tokens expire`], answer: 2, why: `Overlapping keys let caches converge and let tokens signed by the old key remain verifiable until they expire. Instant switches depend on coordinating every consumer perfectly, which cannot be guaranteed.` },
    ],
  },

  'spam-detection': {
    twists: [
      { text: `A spammer starts generating 10 million slightly varied messages per hour with unicode tricks, and your model has never seen the pattern. How do you react within minutes?`, hint: `Text normalization, near-duplicate clustering with shingling or LSH, campaign-level scoring, sender velocity rules pushed by analysts with fast rollout.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing. Spam is rare and obvious.`, fix: `A small rule set and a blocklist in the application, with reports reviewed by hand.` },
      { users: `1M users`, breaks: `Rules cannot keep up with new tactics and analysts need safe rollout.`, fix: `A scoring service combining rules with a simple ML model, a rule engine with staged rollout, and a sender reputation table.` },
      { users: `100M users`, breaks: `About 100k messages/s peak with a 50 ms budget; model inference needs about 100 cores and features must be fast.`, fix: `Layered detection (hashes and velocity first, model only for ambiguous traffic), a low-latency feature store, and a labeled feedback pipeline with shadow-tested model versions.` },
      { users: `1B users`, breaks: `About 8.6 TB/day of logged features, coordinated campaigns, and report abuse.`, fix: `Sampled and compacted feature logs, campaign clustering with LSH, reporter reputation weighting, regional scoring clusters, and a random sample of allowed traffic to measure missed spam.` },
    ],
    failureModes: [
      { component: `Model server`, question: `The model server times out for 10 minutes during peak. Messages are still arriving at 100k/s. What should the scoring service do?`, options: [`Hold every message until the model returns so no spam slips through`, `Allow all messages unscored for the duration to keep latency low`, `Fall back to rules, blocklists and sender reputation, mark messages as unscored for async rescoring, and remove spam later`], answer: 2, why: `The design says to degrade to rules, which still catch the cheap majority while the model is out, and async rescoring recovers the rest. Holding messages breaks the 50 ms budget and allowing everything exposes users for the whole window.` },
      { component: `Training pipeline`, question: `A newly trained model passes offline tests but starts flagging a large legitimate newsletter after promotion. What should have prevented this and what do you do now?`, options: [`Nothing could have prevented it; accept the loss and wait for the next training cycle`, `Shadow-test and canary new models against live traffic with a false positive guardrail, and roll back to the previous version on breach`, `Raise the spam threshold globally so fewer messages are blocked going forward`], answer: 1, why: `Shadow and canary stages measure false positives on real traffic before full rollout, and the model registry makes rollback fast. Raising the threshold globally trades away recall on all traffic and does not fix the underlying regression.` },
    ],
  },

  'multiplayer-game-server': {
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing. About 100 concurrent matches.`, fix: `A few game server hosts, a single allocator, and a simple lobby that hands out host and port.` },
      { users: `1M users`, breaks: `About 100k concurrent matches; cold starts make allocation slow and noisy matches hurt neighbours.`, fix: `A warm pool of idle processes per region, a fleet registry for allocation by capacity, bin-packing on CPU headroom, and heartbeats to detect crashes.` },
      { users: `100M users`, breaks: `About 2,500 hosts and 30 GB/s of egress per million players; deploys and drains disrupt live matches.`, fix: `Delta-compressed snapshots with area-of-interest culling, graceful drains that stop allocation and let matches finish, and regional allocator shards.` },
      { users: `1B users`, breaks: `Global latency fairness, capacity during launches, and cost of idle warm pools.`, fix: `Many regions with edge relay points, autoscaling warm pools from queue forecasts, spot or burst capacity, and results flowing through events to a sharded progress DB.` },
    ],
    failureModes: [
      { component: `Game server process`, question: `A game server process crashes mid-match with 10 players connected. What should the platform do?`, options: [`Detect the missed heartbeat, mark the match failed, release the host slot, notify players, and refund or void the match results`, `Have the allocator spin up a new process and resume the match from the last client-reported state`, `Do nothing until players disconnect on timeout and report the issue themselves`], answer: 0, why: `Heartbeats let the allocator mark the failure quickly and clean up. The authoritative state lived in the dead process, and rebuilding it from client-reported state is unsafe because clients are untrusted and can cheat.` },
      { component: `Match result events`, question: `The match ends and the server publishes the result, but the progress DB is down for 5 minutes. What should happen?`, options: [`Drop the event after a few retries because the match is over and players will not notice`, `Keep the game server process alive until the DB returns so it can write directly`, `Keep the event durably in the queue, retry the consumer with idempotency on match id, and apply progression when the DB returns`], answer: 2, why: `A durable event stream decouples process lifetime from DB availability and idempotency makes redelivery safe. Holding the process wastes host capacity and blocks recycling, and dropping events loses results.` },
    ],
  },

  'matchmaking-service': {
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `One in-memory queue, a loop that pairs players by nearest rating, and ratings in a single DB.` },
      { users: `1M users`, breaks: `Multiple modes and regions in one queue make loops slow and waits unpredictable.`, fix: `Shard queues by region and mode with a router, single-threaded tick loops, and windows that widen as wait time grows.` },
      { users: `100M users`, breaks: `About 560 enqueues/s and 200k tickets in queue; shard crashes lose state and parties complicate matching.`, fix: `Per-shard Redis snapshots for fast recovery, party-aware matching with combined ratings, latency filters, and idempotent rating updates by match id.` },
      { users: `1B users`, breaks: `Low-population hours fragment queues and global fairness suffers; smurf accounts distort ratings.`, fix: `Dynamic shard merging across regions at off-peak, uncertainty-based Bayesian ratings, offline tuning from replayed queue logs, and bots or wider windows when the population is thin.` },
    ],
    failureModes: [
      { component: `Queue shard`, question: `A queue shard crashes with 5,000 tickets in memory. What should happen to those players?`, options: [`Ask all affected players to re-queue manually and show an error`, `Restore tickets from the latest Redis snapshot on a replacement shard, keep original enqueue times so waits are preserved, and drop tickets whose clients disconnected`, `Redirect the players to a random other shard and rebuild their tickets from scratch`], answer: 1, why: `Snapshots allow recovery within the 10 second goal, and preserving enqueue time keeps fairness. Moving tickets to random shards risks a ticket living on two shards and double-booking a player.` },
      { component: `Server allocator`, question: `A match is formed, but the allocator cannot find a game server in the region for 20 seconds. What should the matchmaker do?`, options: [`Cancel the match and drop all ten players from the queue`, `Reassign the players to the next available match in a different mode`, `Return the tickets to the front of the queue with their original wait time, retry allocation or try a nearby region within the ping cap, and keep the players informed`], answer: 2, why: `The match is formed but not started, so the safe path is to preserve the players' priority and retry elsewhere within latency limits. Cancelling and dropping players wastes their wait and hurts retention.` },
    ],
  },

  'online-judge': {
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `A web app that runs submissions in a sandbox on the same machine and stores verdicts in one DB.` },
      { users: `1M users`, breaks: `Judging steals CPU from the web tier and a crashed run loses submissions.`, fix: `Persist submission, enqueue a job, separate judge workers with a visibility timeout, and cached test data on workers.` },
      { users: `100M users`, breaks: `Contest spikes of 500 submissions/s, each about 15 s of CPU, plus noisy timing across shared machines.`, fix: `Priority queues for contest versus practice, autoscaling on queue wait, dedicated cores with CPU time measurement, and stop-on-first-failure.` },
      { users: `1B users`, breaks: `Scoreboard read load, rejudges, and submission storage in the hundreds of GB per year.`, fix: `Incremental scoreboard in Redis sorted sets with frozen and live views, rejudge as a low-priority queue, regional judge pools, and tiered code storage.` },
    ],
    failureModes: [
      { component: `Judge worker`, question: `A judge worker dies halfway through running a submission. What should happen to that submission?`, options: [`The visibility timeout expires, the job returns to the queue, and another worker reruns the full submission, with the verdict write being idempotent by submission id`, `Mark the submission as runtime error since it did not finish`, `Resume from the last test case the dead worker completed, trusting its partial results`], answer: 0, why: `The submission is persisted before enqueue, so redelivery is safe and a full rerun keeps verdicts deterministic. Marking runtime error blames the user for an infrastructure fault, and trusting partial results from a dead machine is risky.` },
      { component: `Sandbox runtime`, question: `A submission forks thousands of processes and consumes all memory on the judge host. What should the platform have in place?`, options: [`Rely on the queue timeout to kill the job eventually and the OS to recover`, `Enforce cgroup limits on processes, memory and CPU time, kill on breach with the right verdict, and isolate each run so other submissions are untouched`, `Run only one submission per host with no limits and restart the host after each run`], answer: 1, why: `Resource limits and isolation per run bound the damage, and breaches map to clean verdicts. Waiting for a timeout lets the host degrade for others, and one run per host with no limits is wasteful and still unsafe within the run.` },
    ],
  },

  'llm-serving-platform': {
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `One GPU replica running a single model with simple request batching and streaming responses.` },
      { users: `1M users`, breaks: `Static batching wastes GPU time and long and short requests interfere.`, fix: `Continuous batching, a gateway with per-tenant rate limits, a model router, and max context and output limits per plan.` },
      { users: `100M users`, breaks: `About 160 GPU nodes at 10k concurrent requests; KV cache memory of about 650 MB per sequence limits batch size.`, fix: `Paged KV cache with prefix sharing, routing by least outstanding tokens, prefix-aware routing, and autoscaling on queue depth and time to first token with a warm buffer.` },
      { users: `1B users`, breaks: `GPU supply and cost, long-context starvation, and multi-region failure.`, fix: `Separate prefill and decode pools, a pool for long contexts, multi-region capacity with priority shedding via 429 and retry-after, and quantized variants for cheap tiers.` },
    ],
    failureModes: [
      { component: `GPU replica`, question: `A GPU replica runs out of KV cache memory while 64 sequences are mid-generation. What should the scheduler do?`, options: [`Kill the replica and let all 64 clients retry from the start`, `Reject all new requests on that replica until every sequence finishes naturally`, `Preempt the lowest-priority sequences by swapping or recomputing their cache, keep the rest running, and route new requests to other replicas`], answer: 2, why: `Preemption frees memory with limited impact and keeps the GPU busy, while load shifts elsewhere. Killing the replica throws away completed work for every client at once.` },
      { component: `Usage metering`, question: `A client cancels a stream after 200 of 300 generated tokens. How should metering and billing treat it?`, options: [`Bill the full max_tokens that was requested because the capacity was reserved`, `Bill only the tokens actually generated and delivered, taken from the replica's final usage event, and release the batch slot immediately on cancel`, `Bill nothing since the request did not finish`], answer: 1, why: `Metering should reflect work actually done, and the cancel must stop generation promptly so the GPU slot is freed. Billing the full reservation overcharges, and billing nothing lets users consume free capacity by cancelling.` },
    ],
  },

  'autonomous-vehicle-data-pipeline': {
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing. A handful of test cars and engineers copying disks by hand.`, fix: `Cars write logs locally, upload over depot Wi-Fi to object storage, and a small catalog DB tracks them.` },
      { users: `1M users`, breaks: `Uploads fail midway on flaky links and nobody can find the interesting clips.`, fix: `Resumable chunked uploads with per-chunk checksums, extraction workers that emit event rows, and a searchable event index.` },
      { users: `100M users`, breaks: `About 960 TB/day raw from 500 vehicles; uploading everything is impossible.`, fix: `On-vehicle triage keeping about 10 percent plus a random baseline, an upload queue on disk, and partitioned event tables by day with indexes on type and geohash.` },
      { users: `1B users`, breaks: `Reproducibility, retention deletes, and re-extraction when an event definition changes.`, fix: `Immutable dataset manifests of chunk ids, versioned indexes, idempotent batch extraction over chunk manifests, and tiered storage with privacy deletion by manifest.` },
    ],
    failureModes: [
      { component: `Upload gateway`, question: `A vehicle loses cellular connection after uploading 60 percent of a 190 GB log and reconnects 20 minutes later. What should happen?`, options: [`Restart the upload from zero to guarantee a clean file`, `Ask the server which chunks it has by checksum, send only the missing ones, and make completion idempotent`, `Skip the rest and index only the 60 percent that was uploaded`], answer: 1, why: `Content-addressed chunks make resume cheap and retries idempotent, which satisfies the no-log-lost goal. Restarting wastes link time and may never finish on a flaky connection.` },
      { component: `On-vehicle recorder`, question: `The upload queue disk on a vehicle is nearly full because Wi-Fi was unavailable for days. What must not happen and what should?`, options: [`Pause recording until uploads catch up so no data is dropped`, `Overwrite the oldest logs automatically with no priority`, `Recording must keep running, and the vehicle should evict the lowest-value data first by triage priority, keep flagged events, and alert fleet operations`], answer: 2, why: `Vehicle recording must never be blocked by upload activity, so the vehicle needs a priority-aware eviction policy. Blindly overwriting the oldest data can discard the rare flagged events while keeping baseline filler.` },
    ],
  },
};
