import type { Problem } from '@/lib/types';
type E = Pick<Problem, 'twists' | 'scaleLadder' | 'failureModes'>;

export const e1: Record<string, E> = {
  'tiktok-short-video': {
    twists: [
      { text: `A video from a small creator goes viral and gets 5M views in 20 minutes. What breaks first and how do you react?`, hint: `Hot-object CDN caching, origin shielding with request collapsing, pre-warming first segments, and a popularity signal that pushes the video into more candidate pools.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `Upload to object storage, transcode in a single worker, serve MP4 from one server, and pick the feed with a SQL query ordered by recency and likes.` },
      { users: `1M users`, breaks: `Time to first frame and bandwidth from a single origin; transcoding blocks uploads.`, fix: `Put a CDN in front of object storage, produce HLS renditions via a transcode queue, and prefetch the first segment of the next videos on the client.` },
      { users: `100M users`, breaks: `About 70k views/s of watch events and 100 TB/day of renditions; SQL ranking cannot personalize in 200 ms.`, fix: `Two-stage feed (embedding candidate retrieval then ranking model), watch events through a log stream into a feature store, sharded videos table, tiered storage for old renditions.` },
      { users: `1B users`, breaks: `Roughly 34 PB/day of egress per 100M DAU becomes tens of PB/day; regional latency and egress cost dominate; cold start for new videos at scale.`, fix: `Multi-CDN and edge cache pre-positioning by region popularity, regional recommender replicas, per-title encoding with better codecs, and an exploration budget for new videos.` },
    ],
    failureModes: [
      { component: `Transcode pipeline`, question: `The transcode queue backs up and new uploads sit in processing for 40 minutes. What should happen for creators and viewers?`, options: [`Publish the original upload immediately to all viewers so nothing is delayed`, `Keep the video unpublished, show the creator a processing state, autoscale workers, and prioritize the first rendition so it can go live early`, `Drop the queue and ask creators to re-upload when load is lower`], answer: 1, why: `Publishing an unprocessed original gives viewers stalls and huge files on mobile networks. Decoupling publish from full transcode (one fast rendition first, rest later) keeps the experience good while workers catch up.` },
      { component: `Recommender`, question: `The ranking service times out for 5% of feed requests. What should the feed API return?`, options: [`A fallback list from cached candidates or trending pools for that user, marked as degraded`, `An error, so the client retries until ranking responds`, `An empty feed, because unranked videos would hurt engagement metrics`], answer: 0, why: `A feed that always returns something keeps sessions alive; a stale or generic list is far better than an error. Retrying against a struggling ranker adds load and makes the timeouts worse.` },
    ],
  },

  'reddit': {
    twists: [
      { text: `A post hits the front page and gets 20,000 votes per minute plus 50,000 comments in an hour. How do you keep it from hurting the rest of the site?`, hint: `Vote queue with batched aggregation, per-thing counters rather than row updates, cached comment tree pages, and sort that loads top comments first with lazy 'load more'.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `One Postgres with posts, comments, votes; compute hot ranking in SQL at read time.` },
      { users: `1M users`, breaks: `Listing queries sort the whole subreddit on every view; vote updates lock hot rows.`, fix: `Precomputed listings in a cache per subreddit and sort, votes written to a queue and applied by an aggregator, CDN for logged-out reads.` },
      { users: `100M users`, breaks: `About 17k listing reads/s average and 50k/s peak; one DB cannot hold posts and comments; deep comment trees are slow.`, fix: `Shard posts and comments (hot subs get dedicated shards), materialized path for comment trees, read replicas, async search indexing.` },
      { users: `1B users`, breaks: `Hot subreddits concentrate load on single shards; vote manipulation and spam scale with traffic; global read latency.`, fix: `Edge caching of listings with short TTLs, regional read replicas, ML-based abuse scoring on the vote stream, splitting very hot listings across cache keys.` },
    ],
    failureModes: [
      { component: `Vote aggregator`, question: `The vote aggregator falls 10 minutes behind during a spike. What do users see and what should you do?`, options: [`Block voting until the aggregator catches up so scores stay exact`, `Let votes keep queueing, show slightly stale scores and rankings, and scale consumers; the votes table dedupes so replays are safe`, `Apply votes directly to the post row from the API to bypass the queue`], answer: 1, why: `Scores are allowed to be eventually consistent, so the queue absorbs the spike. Writing straight to hot rows recreates the lock contention the queue was introduced to avoid.` },
      { component: `Listing cache`, question: `The cache for a very popular subreddit expires and thousands of requests miss at once. What protects the database?`, options: [`Lower the TTL so the entry refreshes more often`, `Remove the cache for that subreddit so every request computes fresh results`, `Request coalescing with one rebuild per key, serve stale data while it refreshes, and jitter TTLs`], answer: 2, why: `A stampede is solved by letting one request rebuild while others get the stale copy. Shorter TTLs make expiry events more frequent and the stampede worse.` },
    ],
  },

  'slack-workspace': {
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `One app server with WebSockets and a single Postgres holding messages and channels.` },
      { users: `1M users`, breaks: `Connections exceed one server; messages must reach clients on other nodes; unread queries get slow.`, fix: `WebSocket gateways with a pub-sub bus, per-channel subscriptions, last_read_ts per member, and a search index fed from changes.` },
      { users: `100M users`, breaks: `About 4.6k writes/s average (15k/s peak) and 200 GB/day of messages; 3M concurrent sockets across about 30 gateways per 10M DAU.`, fix: `Shard messages by channel clustered by ts, tenant-aware search clusters, presence in a separate cache, push coalescing for active users.` },
      { users: `1B users`, breaks: `Huge workspaces with giant channels, cross-region data residency, and presence fan-out dominate.`, fix: `Workspace-to-region placement, fan-out on read for very large channels, lazy presence (subscribe only to visible users), per-workspace cell isolation.` },
    ],
    failureModes: [
      { component: `WebSocket gateway`, question: `A gateway node with 100k connections crashes. Clients reconnect within seconds. What keeps messages from being lost or duplicated?`, options: [`Messages are stored first with a per-channel timestamp; clients reconnect and request everything after their last seen ts, deduping by clientMsgId`, `The new gateway replays the last 5 minutes of all channels to every reconnecting client`, `Clients keep a local copy of unsent messages and the server trusts that no messages arrived during the gap`], answer: 0, why: `Durable storage plus a client cursor makes reconnect a precise catch-up. Replaying a fixed window either misses long outages or floods clients with duplicates.` },
      { component: `Search indexer`, question: `The search indexer is down for 2 hours. Messages keep flowing. What should happen on recovery?`, options: [`Rebuild the entire index from scratch before serving any search`, `Drop the missed messages from search since they are recent chat noise`, `Resume from the stored change stream offset and backfill, serving slightly stale results meanwhile`], answer: 2, why: `Indexing is derived from the message store, so replaying from a saved offset is cheap and correct. A full rebuild takes search offline for far longer than the actual gap.` },
    ],
  },

  'zoom-video-conferencing': {
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `A single media server (SFU) and a signaling server; direct peer-to-peer for two-person calls with a TURN fallback.` },
      { users: `1M users`, breaks: `Mesh calls blow up past 4 participants; NAT traversal failures; one media server is a single point of failure.`, fix: `Regional SFU clusters, simulcast so the SFU forwards the right quality per receiver, TURN relays, a meeting manager assigning meetings to servers.` },
      { users: `100M users`, breaks: `10M concurrent participants at 2 Mbps is about 20 Tbps, roughly 2,000 media servers at 10 Gbps; recording load.`, fix: `Autoscaled SFU fleets per region, server placement near the majority of participants, recording workers consuming from the SFU, last-N video forwarding in large meetings.` },
      { users: `1B users`, breaks: `Cross-region meetings suffer latency; very large webinars; capacity planning for synchronized peaks at the top of the hour.`, fix: `Cascaded SFUs linking regions, webinar mode with CDN-style distribution for viewers, predictive pre-scaling from calendar data, regional signaling.` },
    ],
    failureModes: [
      { component: `SFU node`, question: `The SFU hosting a 30-person meeting crashes mid-call. What is the best recovery?`, options: [`End the meeting and ask the host to start a new one`, `Have the meeting manager pick a new SFU, tell clients via signaling to re-run ICE and republish, keeping meeting state in the metadata store`, `Switch all participants to peer-to-peer mesh until the SFU returns`], answer: 1, why: `Meeting state lives outside the media node, so clients can rejoin a replacement SFU in a few seconds. A 30-person mesh needs hundreds of streams per client and collapses immediately.` },
      { component: `Recording worker`, question: `A recording worker dies 20 minutes into a one-hour meeting. What should happen to the recording?`, options: [`Mark it failed and delete the partial segments to avoid corrupted files`, `Resume on a new worker from the last stored segment boundary and stitch segments together afterwards`, `Ask participants to each upload their local recording instead`], answer: 1, why: `Writing recording in small segments to object storage means progress is durable, so only seconds are lost. Deleting the partial file throws away 20 minutes that could be recovered.` },
    ],
  },

  'calendar-scheduling': {
    twists: [
      { text: `A daylight saving transition happens next Sunday. Thousands of recurring weekly meetings were created in different time zones. What goes wrong and how do you prevent it?`, hint: `Store local wall time plus an IANA zone with the RRULE, expand instances using the zone rules at read or materialization time, and re-materialize busy intervals when tz data updates.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `One SQL events table with an rrule column; expand recurrences in the app on read.` },
      { users: `1M users`, breaks: `Free/busy lookups across many attendees are slow; reminders via cron scanning get expensive.`, fix: `Busy interval index per user, change stream feeding invitations and reminders, time-bucketed reminder queue.` },
      { users: `100M users`, breaks: `About 3.5k reads/s and 6.9k reminders/s; 100B events is about 50 TB at 500 B each; recurrence expansion cost on every view.`, fix: `Partition events by calendar_id, materialize instances for a rolling window, shard the reminder scheduler by fire time, cache day views.` },
      { users: `1B users`, breaks: `Large shared calendars and resources (rooms) become hot; sync to many devices; cross-org free/busy.`, fix: `Incremental sync tokens, separate hot-calendar handling with cached busy summaries, federated free/busy protocols, regional placement.` },
    ],
    failureModes: [
      { component: `Reminder scheduler`, question: `The reminder scheduler is down for 15 minutes and comes back. What should it do with reminders that were due during the outage?`, options: [`Discard them, since delivering late reminders is worse than none`, `Fire all due reminders at once regardless of the event, including events that already ended`, `Scan the buckets for the missed window, send reminders whose events have not started yet, and skip the ones that are obsolete`], answer: 2, why: `A time-bucketed queue lets you rescan the missed window deterministically. Blindly sending everything produces notifications for past meetings, while discarding hides upcoming ones.` },
      { component: `Busy interval index`, question: `A bug leaves the busy index stale for some users, so scheduling suggestions show people as free when they have meetings. How do you fix it?`, options: [`Replay the change stream for the affected range to rebuild the index, and have invites validate against the event store before confirming`, `Stop using the index and compute free/busy directly from events for every request permanently`, `Wait for each user to edit their calendar so the index refreshes itself`], answer: 0, why: `The index is derived, so it can be rebuilt from the source of truth, and a final check at booking time stops double-booking while it is stale. Dropping the index permanently makes multi-attendee queries too slow.` },
    ],
  },

  'push-notification-platform': {
    twists: [
      { text: `A bug in a marketing job sends the same promotion to 100M users twice in an hour. How do you stop it now and make sure it cannot happen again?`, hint: `Idempotency key per notification and device in the send log, a kill switch on the queue, per-user frequency caps enforced in the filter stage, and canary sends before full audience.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `Store device tokens in a table and call APNs and FCM directly from one worker.` },
      { users: `1M users`, breaks: `Synchronous sends block the producer; invalid tokens pile up; provider rate limits and retries.`, fix: `Queue between API and senders, result processor that prunes dead tokens, persistent provider connections, basic per-user preferences.` },
      { users: `100M users`, breaks: `A 100M campaign in 600 s needs about 167k sends/s; audience resolution is a huge scan; bulk traffic delays transactional pushes.`, fix: `Partitioned queues with separate priority lanes, parallel audience expansion into batches, sender pools per provider, frequency caps and quiet hours in the filter.` },
      { users: `1B users`, breaks: `500M-plus devices of token state; provider throttling and regional endpoints; multi-device users and analytics volume.`, fix: `Sharded device store by user_id, regional sender fleets, send_log with TTL and sampled analytics, per-user rather than per-device dedupe across channels.` },
    ],
    failureModes: [
      { component: `Provider sender pool`, question: `APNs starts returning throttling errors for your sender pool during a big campaign. What should the senders do?`, options: [`Retry immediately in a tight loop so notifications still arrive quickly`, `Honor the provider's signals with exponential backoff and jitter, slow the bulk lane, and keep the transactional lane flowing`, `Drop the failed notifications to avoid growing the queue`], answer: 1, why: `Backing off respects provider limits, and separate lanes keep critical pushes like one-time codes moving. Tight retries deepen the throttling and can get the sender blocked.` },
      { component: `Device token store`, question: `A provider reports that a token is unregistered after an app uninstall. What should the result processor do?`, options: [`Keep retrying the token for 30 days in case the user reinstalls`, `Delete all tokens for that user because one device failed`, `Mark that specific token invalid or remove it, leaving the user's other devices intact; a reinstall registers a fresh token`], answer: 2, why: `Unregistered is a permanent signal for that token only. Removing the user's other devices would silently stop notifications that still work.` },
    ],
  },

  'webhook-delivery': {
    twists: [
      { text: `One big customer's endpoint starts timing out after 30 seconds and their backlog is growing to millions of events. How do you protect other customers?`, hint: `Per-endpoint queues and concurrency limits, circuit breaker with exponential backoff, short timeouts, and disabling or pausing the endpoint with notification while retaining events for replay.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `Send the HTTP POST inline from a worker after the event is written, with a few retries.` },
      { users: `1M users`, breaks: `Slow customer endpoints stall workers; retries are lost on crash; no visibility into failures.`, fix: `Persist events and deliveries, queue per endpoint, retry scheduler indexed by next_at, delivery log with a dashboard.` },
      { users: `100M users`, breaks: `About 5.8k events/s peak and 15M retries/day; one slow endpoint monopolizes shared workers; payload retention is about 6 TB per month.`, fix: `Per-endpoint concurrency caps and circuit breakers, HMAC signatures with event IDs for dedupe, tiered retention, replay API.` },
      { users: `1B users`, breaks: `Millions of endpoints with long-tail failures; retry storms after customer outages; DNS and TLS overhead per delivery.`, fix: `Sharded queues by endpoint hash, adaptive backoff with jitter, connection reuse, auto-disable after sustained failure, regional delivery workers.` },
    ],
    failureModes: [
      { component: `Delivery workers`, question: `A worker crashes after the customer returned 200 but before the delivery was marked successful. What happens on retry?`, options: [`The event is delivered again; receivers dedupe using the stable event ID, so at-least-once is the contract`, `The platform guarantees exactly-once, so the retry is suppressed automatically`, `The event is marked failed forever because the outcome is unknown`], answer: 0, why: `Without distributed transactions across the customer boundary you cannot get exactly-once; you document at-least-once with an event ID header. Suppressing the retry would risk losing events instead.` },
      { component: `Retry scheduler`, question: `A customer's endpoint was down for 6 hours and is now healthy again. Thousands of queued retries are due. What should the scheduler do?`, options: [`Fire everything now at full speed to clear the backlog quickly`, `Drain the backlog gradually under the endpoint's concurrency and rate limits, with jitter, so it is not knocked over again`, `Discard retries older than one hour and tell the customer to replay manually`], answer: 1, why: `A thundering herd right after recovery often takes the endpoint down again. Rate-limited draining protects the customer while still delivering everything within the retention window.` },
    ],
  },

  'product-catalog': {
    twists: [
      { text: `A seller uploads a feed that changes the price of 10 million products at once. What happens to your cache and search index?`, hint: `Throttle bulk ingestion into batches, event-driven partial invalidation, prioritize interactive edits over feed traffic, and version fields so out-of-order updates are ignored.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `One relational DB with products and categories; SQL LIKE for search.` },
      { users: `1M users`, breaks: `Search is slow and category pages do heavy joins; product page reads dominate.`, fix: `Dedicated search index fed by change events, Redis cache for product pages, read replicas.` },
      { users: `100M users`, breaks: `About 11.6k QPS average (35k peak) of reads; attribute variety across categories fights a rigid schema; 200M products is about 3 TB.`, fix: `Document store partitioned by product_id, category schemas validating attributes, CDN for product pages, event-driven cache invalidation.` },
      { users: `1B users`, breaks: `Search index size and freshness; bulk seller feeds; localization and duplicate listings at global scale.`, fix: `Sharded search clusters with denormalized documents, regional read caches, feed ingestion pipelines with dedupe, versioned writes with history.` },
    ],
    failureModes: [
      { component: `Search index`, question: `The change stream consumer for search fails and the index falls 3 hours behind the catalog. What should shoppers and sellers experience?`, options: [`Search shows slightly stale results while the consumer resumes from its saved offset; product pages still read the source of truth`, `Catalog writes are blocked until search is current so both systems always match`, `Search is rebuilt from a full database scan with live reads suspended`], answer: 0, why: `Search is a derived view, so lag is acceptable and writes should not depend on it. Blocking writes turns a search issue into a seller-facing outage.` },
      { component: `Product cache`, question: `A price update succeeds in the database but the cache invalidation message is lost. Shoppers see the old price. What is the robust fix?`, options: [`Disable caching on price fields entirely`, `Set very long TTLs so the issue is rare, and ignore small mismatches`, `Publish invalidations via the change stream (CDC) from the database commit plus a bounded TTL as a safety net, and verify price at checkout`], answer: 2, why: `CDC ties invalidation to committed writes and TTL bounds the damage if one is missed. Long TTLs make stale prices last longer, and checkout validation protects the actual charge.` },
    ],
  },

  'shopping-cart': {
    twists: [
      { text: `A shopper adds an item on their phone while logged out, then logs in on a laptop that already has a cart. What should the final cart look like?`, hint: `Merge guest and user carts per SKU (sum or max quantity with a defined rule), idempotent merge endpoint, clear the guest cart after success, and show what changed.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `A carts table in the main DB with a row per item.` },
      { users: `1M users`, breaks: `Cart reads and writes hit the main DB on every page; guest carts need an identity.`, fix: `Key-value store keyed by user or guest id with TTL, signed cookie for guests, merge on login.` },
      { users: `100M users`, breaks: `About 20k ops/s at 2M concurrent shoppers; concurrent edits from two devices; stale prices in carts.`, fix: `Sharded KV store (20 GB of cart data is small), per-item merge semantics, prices looked up at view time and snapshotted only at checkout.` },
      { users: `1B users`, breaks: `Flash-sale traffic spikes, cross-region carts for travelers, abandoned cart event volume.`, fix: `Regional KV replicas with last-writer-wins per item, event stream feeding abandoned-cart jobs, rate limits per user, stock checks deferred to checkout.` },
    ],
    failureModes: [
      { component: `Cart key-value store`, question: `The KV node holding a shard of carts fails and a replica takes over with a few seconds of lost writes. What should shoppers experience?`, options: [`Carts on that shard are permanently emptied and they must start again`, `Checkout is blocked on every cart until the node is repaired`, `Carts are mostly intact; a recent add may be missing, and the UI re-validates the cart at view and checkout time`], answer: 2, why: `Cart data is low-value and replicated, so losing a few seconds is acceptable if the experience degrades gracefully. Blocking all checkouts for one shard failure is a disproportionate response.` },
      { component: `Pricing service`, question: `The pricing service is slow and times out while rendering the cart. What should the cart service do?`, options: [`Show the cart without prices and prevent checkout until pricing responds, rather than showing a possibly wrong price`, `Show cached last-known prices as a guess and let checkout charge those prices`, `Return a 500 for the whole cart page so the client retries`], answer: 0, why: `Displaying or charging a stale price creates real money and trust problems, and a hard error hides the items the user chose. Showing items with a pending price and checking the price at checkout is the safe degradation.` },
    ],
  },

  'order-management': {
    twists: [
      { text: `A payment authorization succeeds but the inventory step fails afterwards. The customer sees a spinner. What happens and what do they see?`, hint: `Saga compensation: void the authorization, move the order to a failed state with a reason, idempotent compensating steps, and an event so notifications tell the customer.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `One DB transaction creates the order, charges payment, and decrements stock.` },
      { users: `1M users`, breaks: `Payment and inventory are separate systems; retries create duplicate orders; partial failures leave inconsistent state.`, fix: `Idempotency-Key on order creation, explicit order state machine, saga with compensation, outbox for events.` },
      { users: `100M users`, breaks: `About 580 orders/s at 10x peak and 12k status reads/s; 8 TB/year of orders and events; long-running orders.`, fix: `Shard orders by user_id, append-only order_events, cached status reads, orchestrated saga with timeouts and retries.` },
      { users: `1B users`, breaks: `Split shipments across warehouses, regional compliance, support tooling for stuck orders at volume.`, fix: `Regional order cells, per-line-item fulfillment sagas, replay and repair tooling over the event log, event-bus fan-out to downstream systems.` },
    ],
    failureModes: [
      { component: `Order service`, question: `A client times out creating an order and retries the same request three times. What prevents three orders?`, options: [`Rely on the client to disable the submit button after the first click`, `An Idempotency-Key stored with the resulting order id, so repeats return the original response`, `Check whether the user has an order with the same total in the last minute and reject it`], answer: 1, why: `A key tied to the request makes retries safe regardless of client behavior. A total-and-time heuristic blocks legitimate repeat purchases and misses duplicates with changed carts.` },
      { component: `Saga orchestrator`, question: `The orchestrator crashes after authorizing payment but before reserving inventory. What should happen on restart?`, options: [`Start the order from the beginning, authorizing the payment again`, `Mark the order complete since payment already succeeded`, `Load the persisted saga state, continue at the inventory step, and compensate by voiding the payment if it cannot complete`], answer: 2, why: `Durable saga state lets the orchestrator resume exactly where it stopped, with every step idempotent. Restarting from the beginning risks double-charging the customer.` },
    ],
  },

  'inventory-management': {
    twists: [
      { text: `Warehouse staff do a physical count and find 40 fewer units than the system says for a hot SKU that is currently being reserved. How do you correct it safely?`, hint: `Append an adjustment movement to the ledger rather than overwriting, recompute on_hand through the projector, honor existing reservations, and alert on large shrinkage.` },
    ],
    scaleLadder: [
      { users: `1K users`, breaks: `Nothing.`, fix: `A stock table with a conditional UPDATE decrementing on_hand when enough remains.` },
      { users: `1M users`, breaks: `Abandoned carts and unpaid orders hold stock forever; product pages need availability fast.`, fix: `Reservations with TTL and an expiry worker, committed on payment; availability cache read by product pages.` },
      { users: `100M users`, breaks: `About 500M stock rows (50 GB) across locations; 20k movements/s of ledger writes; a flash-sale SKU gets 50k attempts/s on one key.`, fix: `Shard stock by SKU, append-only movement ledger with projections, sharded counters or token buckets for hot SKUs, event-driven availability updates.` },
      { users: `1B users`, breaks: `Multi-warehouse allocation, regional availability, and reconciliation against physical counts at global scale.`, fix: `Regional stock cells, location-aware reservation and routing, periodic reconciliation jobs comparing ledger to counts, safety stock tuning per SKU.` },
    ],
    failureModes: [
      { component: `Reservation service`, question: `Two checkouts reserve the last unit of a SKU at the same instant. What guarantees only one succeeds?`, options: [`Check availability in the cache first, then write the reservation if it shows stock`, `A conditional update on the stock row (reserved + qty <= on_hand) with version check, executed atomically in the owning shard`, `A short in-app lock held by each checkout server while it validates`], answer: 1, why: `The database or shard must make the check and the update one atomic step. A cache read followed by a write has a race window, and per-server locks do not coordinate across servers.` },
      { component: `Expiry worker`, question: `The expiry worker stops for an hour during a sale, so unpaid reservations never release. Customers see items as sold out. What is the best response?`, options: [`Treat expires_at as authoritative when computing availability, so expired reservations stop counting even before the worker cleans them`, `Manually increase on_hand for all affected SKUs until the worker returns`, `Remove reservation TTLs so there is nothing to expire`], answer: 0, why: `Computing availability from the expiry time makes correctness independent of the cleanup job. Adjusting on_hand by hand corrupts counts and removing TTLs would strand stock permanently.` },
    ],
  },
};
