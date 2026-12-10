import { hld } from '../helpers';
const category = `Social and Media`;
export const batch1 = [
  hld({ category, slug: `twitter-search`, title: `Design Twitter Search`, difficulty: `Hard`, companies: [`Twitter`, `Meta`, `Reddit`], tags: [`search`, `inverted-index`, `real-time`, `ranking`], summary: `Make a firehose of short posts searchable within seconds of publishing while serving low-latency keyword queries ranked by relevance and recency.`,
    functional: [`Search posts by keyword, hashtag, user or phrase`, `New posts become searchable within seconds`, `Rank results by recency and engagement`, `Filter by language, date range and media type`],
    nonFunctional: [`p99 query latency under 300 ms`, `Indexing lag under 5 seconds at p95`, `99.95 percent search availability`, `Eventual consistency on engagement signals is acceptable`],
    estimation: [`500M posts/day = 500M / 86400 ≈ 5.8k posts/s average, ~3x peak ≈ 17k/s`, `Index entry ~300 B per post so 500M x 300 B = 150 GB/day; 30 days hot = 4.5 TB before replication`, `Search 100k QPS peak; at 3 replicas and 2k QPS per node needs about 150 query nodes`],
    api: [`GET /v1/search?q=&since=&lang=&cursor=&limit=`, `GET /v1/search/suggest?prefix=`, `Internal: IndexWriter.Ingest(postEvent)`],
    dataModel: [`Inverted index: term -> posting list of (postId, timestamp, quality score), partitioned by time slice`, `Forward store: postId -> text, author, entities, counters`, `Shard key: time bucket for recent tier, hash of postId for older tier`],
    diagram: `flowchart LR
  P[Post Service] --> K[[Post Event Stream]]
  K --> IDX[Indexer]
  IDX --> RT[Realtime Index Tier]
  IDX --> BT[Batch Index Tier]
  Q[Client] --> GW[Search API]
  GW --> BR[Broker]
  BR --> RT
  BR --> BT
  BR --> RK[Ranker]
  RK --> GW`,
    deepDives: [
      { title: `Tiered index by recency`, body: `Keep the last few days in an in-memory real-time tier with append-only posting lists so a new post is visible in seconds, and older data in compacted on-disk segments. Most queries want recent posts, so the broker queries the hot tier first and fans out to cold tiers only when needed.` },
      { title: `Scatter-gather and early termination`, body: `Time-partitioned shards are queried in parallel by the broker, and each returns its top K by a cheap score. Posting lists are stored newest-first so a shard can stop scanning once it has enough high-quality hits, bounding tail latency.` },
      { title: `Ranking`, body: `Retrieval uses a cheap score such as recency plus author quality, then a lightweight second-stage model re-ranks the top few hundred using engagement counters. Counters are updated asynchronously and read from a side store to avoid re-indexing a post on every like.` },
    ],
    tradeoffs: [`Fresh index visibility vs. indexing throughput and segment merge cost`, `Time-partitioned shards (cheap recency) vs. hash shards (even load)`, `Rich ranking features vs. query latency budget`],
    followUps: [`How do you handle a hashtag that suddenly gets 100x traffic?`, `How do you delete a post or suspended account from the index quickly?`, `How would you add typeahead suggestions?`],
    twists: [{ text: `Product wants results to reflect likes within one second.`, hint: `Separate counters from the index and merge them at rank time instead of re-indexing.` }] }),

  hld({ category, slug: `tiktok-short-video`, title: `Design a Short-Video Platform like TikTok`, difficulty: `Hard`, companies: [`TikTok`, `YouTube`, `Meta`, `Snap`], tags: [`video`, `recommendation`, `cdn`, `feed`], summary: `Serve an endless, personalized vertical video feed with instant playback start while ingesting a huge volume of user uploads.`,
    functional: [`Upload and publish short videos with captions and sounds`, `Personalized infinite feed`, `Like, comment, share and follow`, `Playback with adaptive bitrate`],
    nonFunctional: [`Time to first frame under 500 ms on the next video`, `Feed API p99 under 200 ms`, `Upload durability 99.999999 percent`, `Availability 99.95 percent for playback`],
    estimation: [`100M DAU x 60 videos viewed/day = 6B views/day ≈ 70k views/s average`, `Average 15 s video at 3 Mbps ≈ 5.6 MB; 6B x 5.6 MB ≈ 34 PB/day egress, mostly CDN`, `5M uploads/day x 4 renditions x 5 MB ≈ 100 TB/day stored`],
    api: [`POST /v1/videos/upload-url then PUT chunks to object store`, `GET /v1/feed?cursor=&limit=10`, `POST /v1/videos/{id}/like`],
    dataModel: [`videos(videoId, authorId, manifestUrl, soundId, createdAt, state) partitioned by videoId`, `watch_events(userId, videoId, watchMs, liked, ts) in log stream`, `user_embedding(userId) and video_embedding(videoId) in feature store`],
    diagram: `flowchart LR
  U[Creator App] --> UP[Upload Service]
  UP --> OS[(Object Store)]
  UP --> TQ[[Transcode Queue]]
  TQ --> TC[Transcoders]
  TC --> OS
  OS --> CDN[CDN]
  V[Viewer App] --> FS[Feed Service]
  FS --> RC[Recommender]
  FS --> CDN
  V --> EV[[Engagement Events]]
  EV --> RC`,
    deepDives: [
      { title: `Candidate generation then ranking`, body: `A feed request pulls a few thousand candidates from embedding nearest-neighbour search, followed videos and trending pools, then ranks them with a model predicting watch time and likes. Splitting the stages keeps ranking cost manageable while still personalizing within a few hundred milliseconds.` },
      { title: `Prefetch for instant start`, body: `The client prefetches the first segment of the next two or three videos while the current one plays, and the CDN keeps first segments of popular videos in edge cache. Short segments and low initial bitrate cut time to first frame, trading a little bandwidth for perceived speed.` },
      { title: `Cold start`, body: `New videos get an exploration budget shown to a small random audience, and engagement from that sample decides whether to widen distribution. This avoids both starving new creators and flooding users with unproven content.` },
    ],
    tradeoffs: [`Prefetch bandwidth waste vs. instant playback`, `Exploration of new videos vs. exploiting known good content`, `Real-time feature updates vs. pipeline complexity`],
    followUps: [`How would you detect and limit re-uploaded or copyrighted content?`, `How do you keep the feed from repeating videos a user already saw?`, `How would you roll out a new ranking model safely?`] }),

  hld({ category, slug: `reddit`, title: `Design Reddit`, difficulty: `Medium`, companies: [`Reddit`, `Quora`, `Meta`], tags: [`forum`, `ranking`, `comment-tree`, `voting`], summary: `Support communities with posts, nested comment trees and voting, where ranked listings must stay fresh under heavy read traffic and bursty vote writes.`,
    functional: [`Create subreddits, posts and nested comments`, `Upvote and downvote posts and comments`, `Listings sorted by hot, new, top and controversial`, `Subscribe to communities and see a home feed`],
    nonFunctional: [`Listing reads p99 under 150 ms`, `Vote acknowledgement under 100 ms, counts eventually consistent within seconds`, `Availability 99.95 percent`, `Read to write ratio around 100 to 1`],
    estimation: [`50M DAU x 30 listing views = 1.5B reads/day ≈ 17k/s average, 50k/s peak`, `5M votes/hour at peak ≈ 1.4k votes/s`, `Posts 1M/day x 2 KB = 2 GB/day; comments 10M/day x 500 B = 5 GB/day`],
    api: [`GET /r/{sub}/{sort}?after=&limit=`, `POST /v1/posts/{id}/comments {parentId, body}`, `POST /v1/vote {thingId, direction}`],
    dataModel: [`posts(postId, subId, authorId, title, body, score, createdAt) partitioned by subId`, `comments(commentId, postId, parentId, path, body, score) with materialized path for tree reads`, `votes(userId, thingId, direction) keyed by thingId to dedupe`],
    diagram: `flowchart LR
  C[Client] --> CDN[CDN and Edge Cache]
  CDN --> API[API Servers]
  API --> LC[(Listing Cache)]
  API --> DB[(Post and Comment DB)]
  API --> VQ[[Vote Queue]]
  VQ --> VA[Vote Aggregator]
  VA --> DB
  VA --> LC
  DB --> SR[Search Index]`,
    deepDives: [
      { title: `Precomputed listings`, body: `Each subreddit and sort order is a cached sorted list of post ids rebuilt or incrementally updated by the vote aggregator. Reads become a cache lookup plus a batch fetch of post bodies, which suits the heavily read-skewed workload.` },
      { title: `Vote pipeline`, body: `Votes are written to a queue and de-duplicated per user and item, then aggregated in small batches so a viral post does not cause row contention. The hot score formula decays with age, so the aggregator only needs to recompute ranking for items whose score changed meaningfully.` },
      { title: `Comment trees`, body: `Store a materialized path or parent id per comment and load a tree in one range query, ordered by score. Very large threads load the top levels first and use a load-more cursor for collapsed branches.` },
    ],
    tradeoffs: [`Stale rankings for a few seconds vs. write amplification on every vote`, `Materialized path vs. adjacency list for comment trees`, `Per-subreddit sharding (hot subs) vs. hash sharding by post id`],
    followUps: [`How do you stop vote manipulation?`, `How would you design the home feed from subscriptions?`, `How do you handle a post with 500k comments?`] }),

  hld({ category, slug: `quora-qa`, title: `Design a Q&A Platform like Quora`, difficulty: `Medium`, companies: [`Quora`, `Stack Overflow`, `Reddit`], tags: [`qa`, `search`, `ranking`, `notifications`], summary: `Match questions to the people most likely to answer them and rank answers by quality, while keeping questions searchable and deduplicated.`,
    functional: [`Ask questions with topics`, `Write and edit answers`, `Upvote answers and follow topics or users`, `Search questions and see duplicates before posting`, `Route questions to likely experts`],
    nonFunctional: [`Question page p99 under 200 ms`, `Search results in under 300 ms`, `Answer durability, no lost writes`, `Availability 99.9 percent`],
    estimation: [`20M DAU x 10 page views = 200M/day ≈ 2.3k/s average, 8k/s peak`, `100k new answers/day x 3 KB = 300 MB/day`, `Total 100M questions x 1 KB + 300M answers x 3 KB ≈ 1 TB of text`],
    api: [`POST /v1/questions {title, topics}`, `GET /v1/questions/{id}?sort=quality`, `GET /v1/search?q=`, `POST /v1/answers/{id}/vote`],
    dataModel: [`questions(qId, title, topics, authorId, createdAt) with canonical qId for merged duplicates`, `answers(aId, qId, authorId, body, score) partitioned by qId`, `user_topic_affinity(userId, topicId, score) for routing`],
    diagram: `flowchart LR
  C[Client] --> API[API Gateway]
  API --> QS[Question Service]
  API --> AS[Answer Service]
  QS --> DB[(Question DB)]
  AS --> DB2[(Answer DB)]
  QS --> SI[Search Index]
  QS --> DD[Duplicate Detector]
  QS --> RT[Routing Service]
  RT --> N[[Notification Queue]]`,
    deepDives: [
      { title: `Duplicate detection`, body: `At ask time, run the title through search plus an embedding nearest-neighbour lookup and show likely matches before the user submits. Confirmed duplicates are merged into a canonical question so answers and ranking signals accumulate on one page.` },
      { title: `Answer ranking`, body: `Rank by a blend of votes, author expertise in the topic, recency and answer length, with votes weighted by the voter reliability to resist brigading. The score is recomputed asynchronously and stored on the answer row so reads are a simple sort.` },
      { title: `Question routing`, body: `Candidate experts come from topic affinity and past answer quality, filtered by availability and recent notification load. Capping how many requests a user receives per day keeps the channel valuable and avoids spam.` },
    ],
    tradeoffs: [`Aggressive duplicate merging vs. losing nuance in distinct questions`, `Vote-only ranking vs. quality models that are harder to explain`, `Notification volume vs. answer latency`],
    followUps: [`How do you handle an answer edit war?`, `How would you index and serve long-tail pages for SEO?`, `How do you detect low-quality or AI-spam answers?`] }),

  hld({ category, slug: `pinterest`, title: `Design Pinterest`, difficulty: `Medium`, companies: [`Pinterest`, `Instagram`, `Etsy`], tags: [`image`, `graph`, `recommendation`, `feed`], summary: `Let users save images into boards and serve a visually driven, interest-based home feed and related-pin recommendations.`,
    functional: [`Upload or save pins to boards`, `Follow users, boards and interests`, `Home feed of recommended pins`, `Related pins and visual search`],
    nonFunctional: [`Feed p99 under 250 ms`, `Image first byte from CDN under 100 ms`, `Pin and board writes durable`, `Availability 99.95 percent`],
    estimation: [`100M DAU x 20 feed requests x 25 pins = 50B pin impressions/day`, `10M new pins/day x 3 renditions x 300 KB ≈ 9 TB/day of images`, `Feed requests 100M x 20 = 2B/day ≈ 23k/s average`],
    api: [`GET /v1/feed?cursor=&limit=25`, `POST /v1/pins {imageRef, boardId, link}`, `GET /v1/pins/{id}/related`],
    dataModel: [`pins(pinId, ownerId, imageId, link, createdAt) sharded by pinId`, `boards(boardId, ownerId) and board_pins(boardId, pinId, ts) sharded by boardId`, `follows(userId, targetType, targetId) for the interest graph`],
    diagram: `flowchart LR
  C[Client] --> API[API Servers]
  API --> PS[Pin Service]
  PS --> DB[(Sharded Pin DB)]
  PS --> OS[(Image Object Store)]
  OS --> CDN[CDN]
  PS --> K[[Event Stream]]
  K --> FE[Feature and Embedding Pipeline]
  FE --> CG[Candidate Generator]
  API --> FD[Feed Service]
  FD --> CG
  FD --> RK[Ranker]`,
    deepDives: [
      { title: `Interest graph and candidates`, body: `Candidates come from several sources at once, such as pins from followed boards, pins co-saved with items the user saved, and embedding neighbours. Blending sources hedges against any one being sparse for a new user.` },
      { title: `Image pipeline`, body: `Uploads are resized into a few widths and formats asynchronously and stored under content-hash keys, so identical images dedupe and CDN caching is permanent. Dominant colour and a blur placeholder are stored in the pin row to avoid layout shifts.` },
      { title: `Sharding pins and boards`, body: `Shard pins by id for even spread and boards by board id so that listing a board is a single-shard range read. Cross-shard lookups such as which boards contain a pin use a secondary index table maintained asynchronously.` },
    ],
    tradeoffs: [`Content-hash dedupe vs. per-pin metadata complexity`, `Precomputed feed vs. on-demand blending`, `Strong board consistency vs. async secondary indexes`],
    followUps: [`How would you implement visual search for a photo the user uploads?`, `How do you delete an image that was saved by a million boards?`, `How do you handle a new user with no signals?`] }),

  hld({ category, slug: `linkedin-feed`, title: `Design the LinkedIn Feed`, difficulty: `Hard`, companies: [`LinkedIn`, `Meta`, `Twitter`], tags: [`feed`, `fan-out`, `ranking`, `graph`], summary: `Build a professional home feed that blends posts from connections, followed pages and recommendations, ranked for relevance rather than time.`,
    functional: [`Create text, image and article posts`, `Feed combining connections, followed entities and recommended posts`, `React, comment and reshare`, `Dedupe content already seen`],
    nonFunctional: [`Feed load p99 under 400 ms including ranking`, `Posts visible to followers within 30 seconds`, `Availability 99.95 percent`, `Eventual consistency for counters`],
    estimation: [`300M MAU, 60M DAU x 10 feed loads = 600M/day ≈ 7k/s average`, `1M posts/day x average 500 connections = 500M fan-out writes/day ≈ 5.8k/s`, `Feed cache 60M users x 200 ids x 8 B ≈ 96 GB`],
    api: [`GET /v1/feed?cursor=&limit=20`, `POST /v1/posts {text, media, audience}`, `POST /v1/posts/{id}/reactions`],
    dataModel: [`posts(postId, authorId, body, audience, createdAt) partitioned by authorId`, `feed_cache(userId) -> list of candidate postIds in Redis`, `connections(userId, otherId) adjacency in graph store`],
    diagram: `flowchart LR
  A[Author] --> PS[Post Service]
  PS --> DB[(Post Store)]
  PS --> K[[Post Events]]
  K --> FO[Fan-out Workers]
  FO --> FC[(Feed Candidate Cache)]
  U[Member] --> FS[Feed Service]
  FS --> FC
  FS --> RC[Recommended Content Source]
  FS --> RK[Ranking Service]
  RK --> FS`,
    deepDives: [
      { title: `Hybrid fan-out`, body: `Push post ids to the cache of active connections for most authors, but skip fan-out for accounts with very large audiences and merge their recent posts at read time. This caps write amplification from celebrities while keeping common reads cheap.` },
      { title: `Two-stage ranking`, body: `A first pass scores a few hundred candidates with a cheap model and a second pass applies a heavier model for engagement and relevance. Features such as author affinity and post age come from a feature store with precomputed aggregates to meet the latency budget.` },
      { title: `Seen-state and diversity`, body: `Track recently shown post ids per member in a compact filter to avoid repeats, and apply diversity rules so one author or content type does not dominate the first screen.` },
    ],
    tradeoffs: [`Push fan-out vs. pull at read time for high-follower authors`, `Heavier ranking models vs. latency budget`, `Strict dedupe state cost vs. occasional repeats`],
    followUps: [`How do you handle reshares of the same post by many connections?`, `How would you apply audience privacy rules at read time?`, `How do you rebuild a feed cache after a cache cluster loss?`] }),

  hld({ category, slug: `social-graph-service`, title: `Design a Social Graph Service`, difficulty: `Hard`, companies: [`Meta`, `Twitter`, `LinkedIn`, `Pinterest`], tags: [`graph`, `sharding`, `adjacency`, `caching`], summary: `Store billions of follow and friend edges and answer adjacency, mutual-friend and count queries at millisecond latency.`,
    functional: [`Add and remove follow or friend edges`, `List followers and followees with pagination`, `Check whether an edge exists`, `Mutual connections and counts`],
    nonFunctional: [`Edge check p99 under 10 ms`, `Read-your-writes for the acting user`, `Availability 99.99 percent`, `Eventual consistency across regions within seconds`],
    estimation: [`1B users x average 200 edges = 200B directed edges`, `Edge row 16 B x 2 for forward and reverse = 6.4 TB before replication, ~20 TB at 3x`, `Reads 1M edge checks/s; cache hit 95 percent leaves 50k/s to storage`],
    api: [`PUT /v1/edges/{from}/{to}`, `GET /v1/users/{id}/followers?cursor=`, `GET /v1/edges/{from}/{to}`, `GET /v1/users/{a}/mutual/{b}`],
    dataModel: [`edges_out(fromId, toId, ts) partitioned by fromId`, `edges_in(toId, fromId, ts) partitioned by toId, kept in sync`, `counts(userId, followers, following) as counters`],
    diagram: `flowchart LR
  C[Callers] --> GW[Graph API]
  GW --> CA[(Edge Cache)]
  GW --> S1[(Shard Out Edges)]
  GW --> S2[(Shard In Edges)]
  GW --> WQ[[Write Log]]
  WQ --> RP[Replicator]
  RP --> S1
  RP --> S2
  RP --> CT[Counter Updater]
  CT --> CA`,
    deepDives: [
      { title: `Dual edge tables`, body: `Store each edge twice, once keyed by source and once by target, so both who-do-I-follow and who-follows-me are single-shard range scans. A write log drives both inserts so a failure between them can be retried idempotently.` },
      { title: `Hot nodes`, body: `Accounts with tens of millions of followers make one partition huge, so split their in-edge list into sub-shards keyed by hash of follower id and read them in parallel. Counts are kept as separate counters rather than computed with a scan.` },
      { title: `Mutual and multi-hop queries`, body: `Mutual friends intersect two sorted adjacency lists, which is fast when lists are capped or bitmap-compressed. Deeper traversals are precomputed offline or limited to two hops, since online fan-out grows explosively.` },
    ],
    tradeoffs: [`Dual writes with async repair vs. a single table with a global secondary index`, `Exact counters vs. approximate counters`, `Graph database vs. sharded key-value store with custom query layer`],
    followUps: [`How do you rebalance shards when one grows too large?`, `How do you support blocked users in all queries?`, `How would you compute friends of friends for suggestions?`],
    twists: [{ text: `A celebrity with 100M followers posts and everyone queries their follower list at once.`, hint: `Sub-shard the hot list and cache pages aggressively with request coalescing.` }] }),

  hld({ category, slug: `stories-feature`, title: `Design a Stories Feature`, difficulty: `Medium`, companies: [`Instagram`, `Snap`, `WhatsApp`, `Facebook`], tags: [`ephemeral`, `ttl`, `media`, `fan-out`], summary: `Serve ephemeral photo and video stories that expire after 24 hours, with a tray that ranks friends by recency and tracks who has viewed what.`,
    functional: [`Post a photo or video story visible for 24 hours`, `Story tray of friends with unseen stories first`, `Mark stories as viewed and show viewer list to the author`, `Audience controls such as close friends`],
    nonFunctional: [`Tray load p99 under 200 ms`, `Story media start under 400 ms`, `Expiry enforced within a minute of 24 hours`, `Availability 99.95 percent`],
    estimation: [`500M DAU, 20 percent post: 100M stories/day x 2 MB = 200 TB/day, 200 TB retained for the 24 hour window plus archive`, `Tray loads 500M x 15 = 7.5B/day ≈ 87k/s average`, `View events 500M x 40 = 20B/day ≈ 230k/s into a log`],
    api: [`POST /v1/stories {mediaRef, audience}`, `GET /v1/stories/tray`, `POST /v1/stories/{id}/seen`, `GET /v1/stories/{id}/viewers`],
    dataModel: [`stories(authorId, storyId, mediaKey, expiresAt) with TTL, partitioned by authorId`, `seen(viewerId, authorId, lastSeenStoryId) for tray ordering`, `story_views(storyId, viewerId, ts) for the author viewer list`],
    diagram: `flowchart LR
  A[Author App] --> UP[Upload Service]
  UP --> OS[(Media Store)]
  UP --> SS[Story Service]
  SS --> DB[(Story DB with TTL)]
  V[Viewer App] --> TS[Tray Service]
  TS --> DB
  TS --> SN[(Seen State Cache)]
  V --> CDN[CDN]
  CDN --> OS
  V --> VQ[[View Events]]
  VQ --> SN`,
    deepDives: [
      { title: `Pull-based tray`, body: `Because stories are few per author and short lived, fetch the tray at read time by looking up the active story for each followed author rather than fanning out writes. A per-author last-posted timestamp in cache lets the tray skip authors with nothing new.` },
      { title: `Expiry`, body: `Rows carry an expiresAt and are filtered at read time so correctness does not depend on the cleaner. A background job then deletes rows and media, with media stored under date-prefixed keys or lifecycle rules so deletion is cheap.` },
      { title: `View tracking`, body: `View events are huge in volume, so write them to a log and aggregate into a per-author last-seen pointer for tray ordering. The detailed viewer list is stored only for the author's own stories and truncated for very popular accounts.` },
    ],
    tradeoffs: [`Read-time tray assembly vs. precomputed trays`, `Exact viewer lists vs. sampled counts at scale`, `Hard delete at expiry vs. archive for highlights and legal hold`],
    followUps: [`How do you support Highlights that outlive 24 hours?`, `How do you hide a story from specific people reliably?`, `How would you handle clock skew around the expiry boundary?`] }),

  hld({ category, slug: `comments-system`, title: `Design a Comments System`, difficulty: `Medium`, companies: [`Disqus`, `YouTube`, `Reddit`, `Meta`], tags: [`comments`, `threading`, `pagination`, `moderation`], summary: `Provide threaded comments for any content item, with fast paginated reads on viral content and safe handling of edits, deletes and spam.`,
    functional: [`Post top-level comments and replies`, `Edit and delete own comments`, `Sort by top and newest with pagination`, `Report abusive comments and moderate`],
    nonFunctional: [`Read p99 under 150 ms for the first page`, `Writes visible to the author immediately and to others within 2 seconds`, `Durability of accepted comments`, `Availability 99.95 percent`],
    estimation: [`1B comment reads/day ≈ 11.6k/s average, 40k/s peak`, `20M new comments/day ≈ 230/s; 300 B each = 6 GB/day ≈ 2.2 TB/year`, `Hot page cache: 1M active items x 20 comments x 300 B = 6 GB`],
    api: [`GET /v1/items/{id}/comments?sort=top&cursor=&limit=20`, `POST /v1/items/{id}/comments {parentId, body}`, `DELETE /v1/comments/{cid}`, `POST /v1/comments/{cid}/report`],
    dataModel: [`comments(itemId, commentId, parentId, authorId, body, state, score) partitioned by itemId`, `Index: (itemId, score desc, commentId) for top sort and (itemId, commentId) for newest`, `reply_counts(commentId, n) counters`],
    diagram: `flowchart LR
  C[Client] --> API[Comment API]
  API --> CA[(Page Cache)]
  API --> DB[(Comment Store)]
  API --> SP[Spam Filter]
  SP --> API
  API --> K[[Comment Events]]
  K --> CNT[Counter and Score Updater]
  CNT --> DB
  K --> NT[Notification Service]
  K --> MOD[Moderation Queue]`,
    deepDives: [
      { title: `Cursor pagination`, body: `Use keyset cursors on (score, commentId) rather than offsets so deep pages stay cheap and results do not shift while new comments arrive. Cache the first page per item and sort order and invalidate with a short TTL on writes.` },
      { title: `Tree shape`, body: `Cap visible nesting depth at a few levels and flatten deeper replies, which bounds query complexity. Load top-level comments first with a reply count and fetch replies lazily per parent.` },
      { title: `Soft delete and edits`, body: `Deleting a parent with replies keeps a tombstone so children remain attached. Edits write a new revision row and update the visible body, which preserves history for moderation and abuse review.` },
    ],
    tradeoffs: [`Unlimited nesting vs. bounded depth for simpler queries`, `Synchronous spam checks vs. post-hoc moderation`, `Cached first page staleness vs. DB load on viral items`],
    followUps: [`How would you show new comments live on a page?`, `How do you rank top comments to resist manipulation?`, `How do you shard when one item has 10M comments?`] }),

  hld({ category, slug: `likes-counter`, title: `Design a Likes Counter`, difficulty: `Medium`, companies: [`Meta`, `Twitter`, `YouTube`, `Instagram`], tags: [`counters`, `hot-keys`, `idempotency`, `sharding`], summary: `Count and dedupe likes on items that can go viral, where a single counter becomes a write hotspot and users expect to see their own like instantly.`,
    functional: [`Like and unlike an item idempotently`, `Show total like count on an item`, `Show whether the current user liked an item`, `List recent likers`],
    nonFunctional: [`Like write acknowledged under 100 ms`, `Count may lag up to a few seconds`, `No double counting on retries`, `Availability 99.99 percent`],
    estimation: [`2B likes/day ≈ 23k/s average, 100k/s peak`, `Like row 24 B x 2B/day = 48 GB/day ≈ 17.5 TB/year`, `A viral item at 50k likes/s would exceed ~1k writes/s a single row can sustain, so ≥ 50 sub-counters`],
    api: [`PUT /v1/items/{id}/like`, `DELETE /v1/items/{id}/like`, `GET /v1/items/{id}/likes/count`, `POST /v1/items/likes/batch-status {itemIds}`],
    dataModel: [`likes(itemId, userId, ts) primary key (itemId, userId) gives idempotency`, `counter_shards(itemId, shardNo, n) with K shards for hot items`, `user_likes(userId, itemId) for the liked-by-me check`],
    diagram: `flowchart LR
  C[Client] --> API[Like API]
  API --> LS[(Likes Table)]
  API --> LQ[[Like Events]]
  LQ --> AG[Batch Aggregator]
  AG --> CS[(Sharded Counters)]
  API --> RC[(Count Cache)]
  CS --> RC
  C --> RD[Read API]
  RD --> RC
  RD --> LS`,
    deepDives: [
      { title: `Idempotent writes`, body: `The primary key on item and user makes a repeated like a no-op, and the counter is only incremented when the insert actually changed state. This makes retries and double taps safe without distributed locks.` },
      { title: `Hot-key sharding`, body: `Split a hot item counter into K sub-counters and pick one by random or user hash on write, then sum them on read or by a background rollup. The number of shards can grow dynamically once an item crosses a rate threshold.` },
      { title: `Batching`, body: `The aggregator consumes events and applies one increment per item per short window rather than one per like. This turns 50k writes/s into a few updates per second at the price of a small display delay, masked by showing the user their own like optimistically.` },
    ],
    tradeoffs: [`Exact count vs. approximate count with lower write cost`, `Read-time sum vs. periodic rollup`, `Event-driven aggregation delay vs. immediate consistency`],
    followUps: [`How do you repair counters that drift from the likes table?`, `How would you count unique viewers instead of likes?`, `How do you display counts like 1.2M consistently across regions?`],
    twists: [{ text: `A single post gets 1M likes in a minute.`, hint: `Dynamic sub-counters plus batching, and serve counts from cache with a short TTL.` }] }),

  hld({ category, slug: `hashtag-trending`, title: `Design a Hashtag Trending System`, difficulty: `Hard`, companies: [`Twitter`, `TikTok`, `Instagram`, `Reddit`], tags: [`streaming`, `top-k`, `count-min-sketch`, `windowing`], summary: `Detect hashtags whose velocity is surging right now, per region and language, from a stream of millions of posts per minute while filtering spam and permanently popular tags.`,
    functional: [`Compute top trending hashtags per region and language`, `Update trends every minute`, `Surface why a tag is trending with sample posts`, `Suppress abusive or manipulated tags`],
    nonFunctional: [`Trend list p99 read under 50 ms`, `Detection lag under 2 minutes`, `Availability 99.9 percent`, `Approximate counts acceptable`],
    estimation: [`10k posts/s x 1.5 tags = 15k tag events/s ≈ 1.3B/day`, `100M distinct tags/day; exact counters at 24 B = 2.4 GB per window vs. a 50 MB sketch`, `Trend lists: 200 regions x 20 languages x 50 tags x 50 B = 10 MB, trivially cacheable`],
    api: [`GET /v1/trends?region=&lang=&limit=20`, `GET /v1/trends/{tag}/samples`, `Internal: TagEvent{tag, region, lang, userId, ts}`],
    dataModel: [`Sliding window counts keyed (tag, region, bucketMinute) in stream state`, `baseline(tag, region) -> rolling average of past days`, `trends(region, lang) -> ordered list in cache with updatedAt`],
    diagram: `flowchart LR
  P[Post Stream] --> EX[Tag Extractor]
  EX --> SP[Spam and Bot Filter]
  SP --> WC[Windowed Counters]
  WC --> SC[Velocity Scorer]
  BL[(Baseline Store)] --> SC
  SC --> TK[Top K Merger]
  TK --> TC[(Trend Cache)]
  API[Trends API] --> TC
  SC --> BL`,
    deepDives: [
      { title: `Velocity not volume`, body: `Ranking by raw count just surfaces permanently popular tags, so score each tag by how far its current window count exceeds its own historical baseline, for example a z-score or ratio with smoothing. A minimum volume floor avoids rare tags spiking on a handful of posts.` },
      { title: `Approximate streaming counts`, body: `Use a count-min sketch per time bucket with a heap of heavy hitters to find top candidates in bounded memory. Sketches merge by addition, so partial results from partitions combine into a global view cheaply.` },
      { title: `Integrity`, body: `Count distinct users per tag rather than raw posts, so one account spamming a tag does not make it trend. Coordinated activity detection and a blocklist review step handle abusive tags before they reach the public list.` },
    ],
    tradeoffs: [`Sketch error vs. exact counting cost`, `Short windows for freshness vs. noisy results`, `Automatic trending vs. human editorial review`],
    followUps: [`How do you compute trends per city efficiently?`, `How do you personalize trends for a user?`, `How do you handle a tag with multiple spellings or languages?`] }),

  hld({ category, slug: `user-presence`, title: `Design a User Presence System`, difficulty: `Medium`, companies: [`Slack`, `WhatsApp`, `Discord`, `Meta`], tags: [`presence`, `heartbeat`, `pub-sub`, `ttl`], summary: `Track which users are online and when they were last seen across millions of connections, and notify interested friends without a thundering herd of updates.`,
    functional: [`Show online, away or offline status`, `Last seen timestamp`, `Subscribe to presence of selected contacts`, `Respect privacy settings`],
    nonFunctional: [`Status propagation within 5 seconds`, `Presence read p99 under 50 ms`, `Tolerate lost heartbeats without false offline flaps`, `Availability 99.9 percent, eventual consistency`],
    estimation: [`50M concurrent users, heartbeat every 30 s = 1.7M heartbeats/s`, `Presence record 50 B x 50M = 2.5 GB, fits in an in-memory cluster`, `If each user has 200 friends and 10 percent change state per minute, fan-out is 50M x 0.1 x 200 / 60 ≈ 17M/s, so fan-out must be pull or throttled`],
    api: [`WS /presence/connect with periodic ping`, `POST /v1/presence/subscribe {userIds}`, `GET /v1/presence?userIds=`],
    dataModel: [`presence(userId) -> {state, lastSeen, deviceId} in Redis with TTL of 2 heartbeats`, `subscriptions(userId) -> watched user ids`, `subscribers(userId) -> viewers with open sessions`],
    diagram: `flowchart LR
  C[Client] --> GW[Connection Gateway]
  GW --> PS[Presence Service]
  PS --> RD[(Presence Store with TTL)]
  PS --> PB[[Presence Pub Sub]]
  PB --> FW[Fan-out Workers]
  FW --> GW
  GW --> C2[Subscribed Clients]
  PS --> LS[(Last Seen DB)]
  Q[Presence Query API] --> RD`,
    deepDives: [
      { title: `Heartbeat with TTL`, body: `Each heartbeat refreshes a key with a TTL slightly over two intervals, so a user disappears automatically when heartbeats stop without any cleanup job. Waiting two missed beats before marking offline prevents flapping from a single dropped packet.` },
      { title: `Limit fan-out`, body: `Only push updates to users who currently have the contact visible, such as an open chat or contact list page, and batch updates per recipient every few seconds. Everyone else pulls presence on demand, which cuts fan-out by orders of magnitude.` },
      { title: `Multi-device`, body: `Aggregate per-device presence into one status by taking the most active device and store last seen as the max timestamp. A gateway crash is detected by the TTL, and reconnects write a fresh record in the new gateway.` },
    ],
    tradeoffs: [`Shorter heartbeat for accuracy vs. battery and server load`, `Push vs. pull for presence updates`, `Exact last seen vs. coarse buckets for privacy and write cost`],
    followUps: [`How do you handle a gateway node dying with 100k connections?`, `How would you show presence in a 100k-member channel?`, `How do you implement invisible mode?`] }),

  hld({ category, slug: `spotify-music-streaming`, title: `Design a Music Streaming Service like Spotify`, difficulty: `Medium`, companies: [`Spotify`, `Apple`, `Amazon`, `YouTube`], tags: [`streaming`, `cdn`, `catalog`, `playlists`], summary: `Stream a large audio catalog with instant start and offline support while managing playlists, library state and licensing across devices.`,
    functional: [`Search and browse the catalog`, `Stream tracks with seek and gapless playback`, `Create and sync playlists and library`, `Offline downloads with DRM`, `Personalized home and radio`],
    nonFunctional: [`Playback start under 300 ms for the next track`, `Playlist writes durable and synced across devices within seconds`, `Availability 99.99 percent for playback`, `Catalog search p99 under 200 ms`],
    estimation: [`50M concurrent listeners x 160 kbps = 8 Tbps peak egress`, `100M tracks x 4 min x 3 bitrates ≈ 100M x 5 MB x 3 = 1.5 PB of audio`, `Playlist updates 50k/s at peak, 1 KB each ≈ 50 MB/s`],
    api: [`GET /v1/tracks/{id}/stream-url?quality=`, `GET /v1/search?q=&type=track,artist`, `PUT /v1/playlists/{id}/tracks {ops, baseVersion}`, `GET /v1/me/library`],
    dataModel: [`tracks(trackId, albumId, artistIds, durationMs, rights by region)`, `playlists(playlistId, ownerId, version) and playlist_items(playlistId, position, trackId)`, `play_events(userId, trackId, ts, msPlayed) in log for royalties and recommendations`],
    diagram: `flowchart LR
  C[Client] --> GW[API Gateway]
  GW --> CT[Catalog Service]
  GW --> PL[Playlist Service]
  GW --> ST[Stream Auth Service]
  CT --> SX[Search Index]
  PL --> DB[(Playlist DB)]
  ST --> CDN[CDN]
  CDN --> OS[(Audio Object Store)]
  C --> CDN
  C --> EV[[Play Events]]
  EV --> RC[Recommender and Royalties]`,
    deepDives: [
      { title: `Delivery`, body: `Audio is encoded in a few bitrates, chunked and served from CDN edge caches, with popular tracks pinned at the edge. The client prefetches the beginning of the next track and keeps a local cache, so the long tail only hits origin on the first listen in a region.` },
      { title: `Playlist sync`, body: `Playlists are versioned documents, and clients send operations with a base version so concurrent edits from phone and laptop are merged or rejected for retry. Fractional positions or a linked order avoid renumbering the whole list on each insert.` },
      { title: `Rights and royalties`, body: `Track availability is stored per region and checked when issuing a signed stream URL. A play only counts after a minimum play time, and counted events flow through a log to exactly-once aggregation jobs for payouts.` },
    ],
    tradeoffs: [`Precache next track vs. wasted bandwidth when skipped`, `Per-op playlist sync vs. whole-playlist last-write-wins`, `Signed short-lived URLs vs. cache hit rate`],
    followUps: [`How do you support offline mode with license expiry?`, `How would you build Discover Weekly style playlists at scale?`, `How do you survive a CDN provider outage?`] }),

  hld({ category, slug: `podcast-platform`, title: `Design a Podcast Platform`, difficulty: `Medium`, companies: [`Spotify`, `Apple`, `Google`, `Audible`], tags: [`rss`, `crawling`, `audio`, `subscriptions`], summary: `Aggregate episodes from creators' RSS feeds and hosted uploads, deliver audio efficiently and keep each listener's subscriptions and playback position in sync.`,
    functional: [`Subscribe to shows and get new-episode notifications`, `Stream and download episodes`, `Resume playback position across devices`, `Creators upload or register an RSS feed`, `Search shows and episodes`],
    nonFunctional: [`New episode appears within 15 minutes of publish`, `Resume position syncs within 5 seconds`, `Streaming availability 99.95 percent`, `Feed polling must be polite and bounded`],
    estimation: [`4M shows polled each 15 min = 4.4k feed fetches/s`, `Adaptive polling: 10 percent active shows every 5 min and the rest hourly cuts fetches to about 1.5k/s`, `Audio: 100k new episodes/day x 60 MB = 6 TB/day stored`],
    api: [`POST /v1/shows {rssUrl}`, `GET /v1/me/subscriptions/new-episodes`, `PUT /v1/me/progress/{episodeId} {positionMs, clientTs}`, `GET /v1/search?q=`],
    dataModel: [`shows(showId, rssUrl, etag, lastModified, nextPollAt)`, `episodes(showId, episodeId guid, title, audioUrl, publishedAt)`, `progress(userId, episodeId, positionMs, updatedAt) last-write-wins`],
    diagram: `flowchart LR
  SCH[Poll Scheduler] --> FW[Feed Fetchers]
  FW --> RSS[Creator Hosts]
  FW --> PA[Parser and Dedupe]
  PA --> DB[(Show and Episode DB)]
  PA --> NQ[[New Episode Events]]
  NQ --> PN[Push Notifier]
  PA --> SX[Search Index]
  L[Listener App] --> API[Playback API]
  API --> DB
  L --> CDN[CDN Audio Cache]`,
    deepDives: [
      { title: `Adaptive polling`, body: `Use conditional GET with ETag and Last-Modified so unchanged feeds cost almost nothing, and schedule the next poll from each show's observed publish cadence. Support WebSub or ping endpoints for creators who can push, which gives near-instant updates without polling.` },
      { title: `Audio delivery`, body: `Audio files live on third-party hosts, so proxy and cache them on the CDN with range request support for seeking. Hosted shows are stored in our object store and may be transcoded to a few bitrates, with dynamic ad insertion stitched at segment boundaries.` },
      { title: `Progress sync`, body: `Store the latest position with a client timestamp and resolve conflicts by last-write-wins, since positions are low-value data. Clients write on pause and at coarse intervals rather than every second, keeping writes manageable.` },
    ],
    tradeoffs: [`Polling cost vs. freshness`, `Caching third-party audio vs. creator analytics accuracy`, `Server-side ad insertion vs. client-side complexity`],
    followUps: [`How do you count downloads fairly for creators?`, `How do you handle a feed that changes episode GUIDs?`, `How would you add transcripts and search within episodes?`] }),

  hld({ category, slug: `news-aggregator`, title: `Design a News Aggregator`, difficulty: `Medium`, companies: [`Google`, `Apple`, `Flipboard`, `Microsoft`], tags: [`crawling`, `dedupe`, `clustering`, `ranking`], summary: `Continuously ingest articles from thousands of publishers, cluster duplicate coverage of the same story and present a personalized, fresh feed.`,
    functional: [`Ingest from RSS, sitemaps and crawlers`, `Cluster articles about the same story`, `Personalized and topic feeds`, `Search and breaking-news alerts`],
    nonFunctional: [`Article visible within 5 minutes of publish`, `Feed p99 under 250 ms`, `Respect robots rules and publisher rate limits`, `Availability 99.9 percent`],
    estimation: [`50k sources, 2M new articles/day ≈ 23/s average`, `Article record 10 KB text and metadata = 20 GB/day ≈ 7.3 TB/year`, `10M DAU x 5 feed loads = 50M/day ≈ 580/s average`],
    api: [`GET /v1/feed?topics=&cursor=`, `GET /v1/stories/{clusterId}`, `GET /v1/search?q=&since=`, `POST /v1/me/preferences`],
    dataModel: [`articles(articleId, sourceId, url hash, title, body, publishedAt, simhash)`, `clusters(clusterId, topic, leadArticleId, size, updatedAt)`, `user_profile(userId, topicWeights, sourceWeights)`],
    diagram: `flowchart LR
  SRC[Publishers] --> CR[Crawler and Feed Pollers]
  CR --> EX[Content Extractor]
  EX --> DD[Near Duplicate Detector]
  DD --> CL[Story Clusterer]
  CL --> DB[(Article and Cluster Store)]
  DB --> SI[Search Index]
  DB --> RK[Ranking Service]
  U[Reader] --> FS[Feed Service]
  FS --> RK
  CL --> BN[[Breaking News Alerts]]`,
    deepDives: [
      { title: `Near-duplicate detection`, body: `Compute a simhash or minhash of normalized text and use locality-sensitive hashing buckets to find candidates cheaply instead of comparing against every article. Exact URL canonicalization handles tracking parameters before that.` },
      { title: `Story clustering`, body: `Assign each new article to an open cluster by embedding or entity and keyword similarity within a time window, otherwise start a new cluster. A cluster growing quickly across many independent publishers is a strong breaking-news signal.` },
      { title: `Ranking`, body: `Score clusters by freshness decay, source authority and cluster size, then personalize with topic and source affinity. Diversity limits stop a single source or story from filling the page.` },
    ],
    tradeoffs: [`Aggressive clustering vs. merging distinct stories`, `Full-text storage vs. links and snippets for licensing`, `Freshness from frequent polling vs. publisher load`],
    followUps: [`How do you handle paywalled or syndicated content?`, `How would you detect and downrank misinformation sources?`, `How do you support multiple languages?`] }),

  hld({ category, slug: `content-moderation-pipeline`, title: `Design a Content Moderation Pipeline`, difficulty: `Hard`, companies: [`Meta`, `YouTube`, `TikTok`, `Reddit`], tags: [`moderation`, `ml`, `human-in-the-loop`, `queues`], summary: `Screen every post, image and video for policy violations by combining automated classifiers with prioritized human review, balancing speed, precision and appeal rights.`,
    functional: [`Automated scanning of text, image and video on upload`, `User reports feed a review queue`, `Human review with decisions and appeals`, `Enforcement actions such as remove, limit or strike`, `Hash matching of known bad content`],
    nonFunctional: [`Block clear violations before publish where possible, under 2 seconds for text and images`, `Video scanned within minutes`, `Decision audit trail retained`, `Availability 99.9 percent, fail-safe policy defined per surface`],
    estimation: [`100M items/day ≈ 1.2k/s average, 4k/s peak`, `1 percent flagged for review = 1M/day; at 200 reviews per moderator per day needs 5k moderators, so automation must handle most`, `Classifier at 20 ms per item needs 4k/s x 0.02 = 80 busy cores plus headroom`],
    api: [`POST /internal/moderate {contentId, type, ref}`, `POST /v1/reports {contentId, reason}`, `POST /internal/review/{taskId}/decision {verdict, policyId}`, `POST /v1/appeals {decisionId}`],
    dataModel: [`decisions(contentId, version, verdict, source, policyId, ts) append-only`, `review_tasks(taskId, contentId, priority, state, assignee)`, `hash_db(hashValue, label) for known violating media`],
    diagram: `flowchart LR
  UP[Upload or Post] --> IN[Ingest Gateway]
  IN --> HM[Hash Match]
  HM --> CL[ML Classifiers]
  CL --> RE[Risk Router]
  RE --> AU[Auto Action]
  RE --> RQ[[Priority Review Queue]]
  RQ --> HR[Human Reviewers]
  RP[User Reports] --> RQ
  HR --> DEC[(Decision Store)]
  AU --> DEC
  DEC --> EN[Enforcement Service]`,
    deepDives: [
      { title: `Layered detection`, body: `Cheap checks run first, such as perceptual hash match against known violating media and blocklists, then ML classifiers, with expensive models only for borderline items. Layering keeps cost and latency low while sending high-confidence cases straight to action.` },
      { title: `Routing by risk and reach`, body: `Items with scores in an uncertain band go to humans, prioritized by severity and expected exposure so a borderline post that is going viral is reviewed before an obscure one. Thresholds are tuned per policy and region, trading precision and recall explicitly.` },
      { title: `Feedback and auditability`, body: `Human decisions become labels to retrain models and to measure precision on auto actions via random audit samples. Every decision is versioned and appealable, which requires storing the policy version and evidence snapshot used.` },
    ],
    tradeoffs: [`Pre-publish blocking latency vs. post-publish review exposure`, `High recall with more false positives vs. high precision with misses`, `Reviewer wellbeing and throughput vs. exposure to harmful content`],
    followUps: [`How do you roll out a new policy retroactively across old content?`, `How do you stop adversarial users from probing the classifier?`, `How do you handle live video moderation?`],
    twists: [{ text: `A viral violating video is re-uploaded with small edits thousands of times.`, hint: `Perceptual hashing and embedding similarity, plus propagating a takedown to near-duplicates.` }] }),

  hld({ category, slug: `recommendation-system`, title: `Design a Recommendation System`, difficulty: `Hard`, companies: [`Netflix`, `Amazon`, `YouTube`, `Spotify`], tags: [`recommendation`, `embeddings`, `feature-store`, `ab-testing`], summary: `Deliver personalized item lists in tens of milliseconds by narrowing millions of items to hundreds of candidates and ranking them with a learned model fed by fresh features.`,
    functional: [`Personalized recommendations per surface`, `Handle new users and new items`, `Log impressions and feedback`, `Business rules and filters such as already seen`],
    nonFunctional: [`Serving p99 under 100 ms`, `Features reflect behavior within minutes`, `Safe model rollout with experiments`, `Availability 99.95 percent with fallback to popular items`],
    estimation: [`50M DAU x 20 requests = 1B/day ≈ 11.6k/s average, 35k/s peak`, `10M items x 128 float32 embeddings = 10M x 512 B = 5 GB, fits in memory per index replica`, `Impression logs 1B x 20 items x 50 B = 1 TB/day`],
    api: [`GET /v1/recs?surface=home&userId=&limit=20`, `POST /v1/events {userId, itemId, type, ts}`, `Internal: Ranker.Score(user, candidates)`],
    dataModel: [`feature_store online: (entity, featureName) -> value in low-latency KV, offline copy in warehouse`, `item_index: ANN index of item embeddings`, `impressions(requestId, userId, itemId, position, modelVersion, clicked) for training`],
    diagram: `flowchart LR
  C[Client] --> RS[Rec Service]
  RS --> CG[Candidate Generators]
  CG --> AN[(ANN Index)]
  RS --> FS[(Online Feature Store)]
  RS --> RK[Ranker Model]
  RK --> RR[Filters and Re-rank]
  RR --> C
  C --> EV[[Event Stream]]
  EV --> FP[Feature Pipeline]
  FP --> FS
  EV --> TR[Training Pipeline]
  TR --> RK`,
    deepDives: [
      { title: `Multi-stage funnel`, body: `Retrieve candidates from several cheap sources such as ANN over embeddings, co-engagement and popularity, then rank only a few hundred with a heavier model. This fits the latency budget because model cost scales with candidate count, not catalog size.` },
      { title: `Training and serving consistency`, body: `Compute features with the same definitions online and offline, and log the exact feature values served with each impression so training uses what the model actually saw. Mismatch here is a classic source of silent quality loss.` },
      { title: `Exploration and cold start`, body: `New items get exploration slots and content-based embeddings until behavioral signals accumulate, and new users start from context and popular items. A bandit or epsilon-style allocation gathers data without sacrificing too much short-term engagement.` },
    ],
    tradeoffs: [`Retrieval recall vs. ranking latency`, `Real-time features vs. pipeline cost and complexity`, `Engagement optimization vs. diversity and long-term satisfaction`],
    followUps: [`How do you evaluate offline and then online with A/B tests?`, `How do you avoid feedback loops that narrow what users see?`, `How would you serve when the feature store is down?`] }),

  hld({ category, slug: `video-upload-pipeline`, title: `Design a Video Upload and Processing Pipeline`, difficulty: `Medium`, companies: [`YouTube`, `Netflix`, `Vimeo`, `TikTok`], tags: [`upload`, `transcoding`, `workflow`, `object-storage`], summary: `Accept large, flaky uploads from many clients and turn each into multiple playable renditions with thumbnails and checks, reliably and cost-effectively.`,
    functional: [`Resumable chunked upload`, `Transcode to multiple resolutions and codecs`, `Generate thumbnails and captions`, `Run safety and copyright checks`, `Publish when ready and report status`],
    nonFunctional: [`Resume after network loss without restarting`, `Short videos playable within 2 minutes of upload completion`, `No lost uploads, 99.999999 percent durability`, `Job retries are idempotent`],
    estimation: [`500k uploads/day x 200 MB = 100 TB/day ingest ≈ 1.2 GB/s average`, `5 renditions at about 60 percent of original size in total ≈ 3x storage overall = 300 TB/day stored`, `If a 3 minute video needs 6 CPU-minutes, 500k x 6 = 3M CPU-min/day ≈ 2.1k cores continuously`],
    api: [`POST /v1/uploads {size, checksum} returns uploadId and chunk size`, `PUT /v1/uploads/{id}/parts/{n}`, `POST /v1/uploads/{id}/complete`, `GET /v1/videos/{id}/status`],
    dataModel: [`uploads(uploadId, userId, parts received bitmap, state)`, `videos(videoId, state, renditions[], durationMs, publishAt)`, `jobs(jobId, videoId, stage, attempt, outputKey) for workflow state`],
    diagram: `flowchart LR
  C[Client] --> US[Upload Service]
  US --> RAW[(Raw Object Store)]
  US --> WF[Workflow Orchestrator]
  WF --> SPL[Chunk Splitter]
  SPL --> TQ[[Transcode Queue]]
  TQ --> TW[Transcode Workers]
  TW --> OUT[(Rendition Store)]
  WF --> SAF[Safety and Copyright Checks]
  WF --> PUB[Publisher]
  OUT --> CDN[CDN]`,
    deepDives: [
      { title: `Resumable uploads`, body: `Clients upload fixed-size parts directly to object storage with signed URLs, and the service tracks which parts arrived. After a failure the client asks for the missing parts and continues, and the per-part checksum catches corruption without re-sending the whole file.` },
      { title: `Parallel transcoding`, body: `Split the source at keyframe boundaries into segments, transcode segments in parallel across workers and stitch the results, so latency depends on segment length rather than video length. Segment jobs are idempotent and write to deterministic keys, making retries and spot-instance preemption harmless.` },
      { title: `Workflow state`, body: `A durable orchestrator records each stage and retries with backoff, with a dead-letter path for poison inputs. Cheap checks such as format validation happen first to avoid wasting compute on bad files.` },
    ],
    tradeoffs: [`Smaller segments for parallelism vs. stitching overhead and quality at boundaries`, `Encode all renditions up front vs. lazily on first demand`, `Spot capacity savings vs. retry latency`],
    followUps: [`How do you prioritize a premium creator upload over bulk uploads?`, `How would you add HDR or a new codec to existing videos?`, `How do you clean up abandoned partial uploads?`] }),

  hld({ category, slug: `image-hosting-cdn`, title: `Design an Image Hosting Service with CDN`, difficulty: `Easy`, companies: [`Imgur`, `Flickr`, `Cloudflare`, `Instagram`], tags: [`object-storage`, `cdn`, `resizing`, `caching`], summary: `Store user images durably and serve them at many sizes worldwide with high cache hit rates and low origin cost.`,
    functional: [`Upload an image and get a stable URL`, `Serve resized or reformatted variants on request`, `Delete images and purge caches`, `Basic access control for private images`],
    nonFunctional: [`Image first byte under 100 ms from edge`, `Upload durability 99.999999999 percent`, `CDN hit ratio above 95 percent`, `Availability 99.99 percent for reads`],
    estimation: [`10M uploads/day x 3 MB = 30 TB/day originals ≈ 11 PB/year`, `Reads 5B/day ≈ 58k/s; at 95 percent hit ratio origin sees about 2.9k/s`, `Variants: 4 sizes x 150 KB average = 600 KB per image, adding about 6 TB/day`],
    api: [`POST /v1/images multipart returns imageId and url`, `GET /i/{imageId}/{width}x{height}.webp`, `DELETE /v1/images/{imageId}`],
    dataModel: [`images(imageId, ownerId, contentHash, mime, width, height, state, createdAt)`, `blobs keyed by contentHash in object storage`, `variants cached by (imageId, width, format) at the edge and optionally materialized`],
    diagram: `flowchart LR
  C[Client] --> UP[Upload API]
  UP --> OS[(Origin Object Store)]
  UP --> DB[(Metadata DB)]
  V[Viewer] --> CDN[CDN Edge]
  CDN --> SH[Origin Shield Cache]
  SH --> RZ[Resize Service]
  RZ --> OS
  DB --> RZ
  UP --> SC[Virus and Content Scan]`,
    deepDives: [
      { title: `On-demand resizing`, body: `The resize service generates a variant the first time it is requested and the CDN caches it under a URL that includes size and format. This avoids pre-generating every combination, and an origin shield collapses concurrent misses into one resize.` },
      { title: `Content-addressed storage`, body: `Key blobs by content hash so duplicate uploads share storage and objects can be cached as immutable with a very long TTL. Deletion removes the metadata and purges edges, and the blob is garbage collected when no image references it.` },
      { title: `Format negotiation`, body: `Choose WebP or AVIF based on the Accept header and vary the cache key accordingly, which cuts bytes substantially. The trade is more cache variants, so limit formats to a small set.` },
    ],
    tradeoffs: [`Lazy resizing latency on first hit vs. storage for pre-generated variants`, `Immutable long TTL vs. ability to update an image in place`, `More formats saving bandwidth vs. lower cache hit ratio`],
    followUps: [`How do you prevent hotlinking and bandwidth abuse?`, `How do you purge an image globally within seconds?`, `How would you defend the resize endpoint against crafted size requests?`] }),

  hld({ category, slug: `dating-app-matching`, title: `Design a Dating App Matching System`, difficulty: `Medium`, companies: [`Tinder`, `Bumble`, `Hinge`, `Match Group`], tags: [`geo`, `matching`, `recommendation`, `privacy`], summary: `Serve a stream of nearby, mutually relevant profiles and detect mutual likes instantly, while protecting location privacy and preventing already-seen profiles from reappearing.`,
    functional: [`Swipe stack of nearby profiles filtered by preferences`, `Like or pass, with a match created on mutual like`, `Chat unlocked after a match`, `Unmatch and block`],
    nonFunctional: [`Stack fetch p99 under 200 ms`, `Match detected and notified within 2 seconds`, `Never show a passed or blocked profile`, `Location precision not exposed, availability 99.95 percent`],
    estimation: [`30M DAU x 100 swipes = 3B swipes/day ≈ 35k/s average, 100k/s peak`, `Swipe record 24 B x 3B = 72 GB/day`, `Stack prefetch 30M x 10 fetches x 20 profiles x 2 KB = 12 TB/day of profile reads, mostly cache`],
    api: [`GET /v1/stack?limit=20`, `POST /v1/swipes {targetId, direction}`, `GET /v1/matches`, `POST /v1/matches/{id}/unmatch`],
    dataModel: [`swipes(userId, targetId, direction, ts) partitioned by userId`, `likes_inbox(targetId, userId) partitioned by targetId for mutual check`, `geo index: geohash cell -> active user ids with age and gender filters`],
    diagram: `flowchart LR
  C[Client] --> API[API Gateway]
  API --> SK[Stack Service]
  SK --> GI[(Geo Index)]
  SK --> RK[Relevance Ranker]
  SK --> SB[(Seen Filter)]
  API --> SW[Swipe Service]
  SW --> SD[(Swipe Store)]
  SW --> MM[Match Detector]
  MM --> MD[(Match Store)]
  MM --> N[[Notification Queue]]`,
    deepDives: [
      { title: `Geo candidate retrieval`, body: `Index active users by geohash or S2 cell and expand to neighbouring cells until enough candidates match the distance and preference filters. Coarsen reported distances and jitter positions so exact location cannot be triangulated by many queries.` },
      { title: `Mutual like detection`, body: `On a right swipe, check whether the target has already liked the swiper via a single keyed lookup in the target-partitioned inbox, and create a match in one transaction if so. Writing both the swipe and inbox entry from a queue keeps the swipe path fast and idempotent.` },
      { title: `Seen filtering`, body: `With billions of swipes, store a per-user Bloom filter or compact set of seen ids and filter candidates against it. False positives merely hide an occasional unseen profile, which is an acceptable cost for bounded memory.` },
    ],
    tradeoffs: [`Ranking by desirability vs. fairness and exposure for new users`, `Bloom filter memory savings vs. false positive hiding`, `Precise location for relevance vs. privacy`],
    followUps: [`How would you prevent fake profiles and bots?`, `How do you handle users traveling to another city?`, `How would you implement a limited free swipes quota per day?`] }),

  hld({ category, slug: `live-comments`, title: `Design Live Comments for Live Streams`, difficulty: `Hard`, companies: [`Twitch`, `YouTube`, `Facebook`, `TikTok`], tags: [`websocket`, `pub-sub`, `fan-out`, `sampling`], summary: `Deliver a flood of chat messages to millions of concurrent viewers of one stream with a human-readable pace, by sampling and batching rather than naive per-message fan-out.`,
    functional: [`Post a comment on a live stream`, `Viewers see new comments in near real time`, `Moderation: slow mode, bans, filters`, `Replay comments with the recording`],
    nonFunctional: [`Comment visible to viewers within 2 seconds`, `Post acknowledged under 200 ms`, `Support 5M concurrent viewers on one stream`, `Availability 99.9 percent, losing some comments under overload is acceptable`],
    estimation: [`5M viewers, 0.5 percent comment: 25k comments/s into a stream`, `Naive fan-out is 25k x 5M = 125B deliveries/s, impossible, so deliver a sampled 20 comments/s to each viewer = 100M deliveries/s`, `Sampled stream of 20 comments/s x 200 B = 4 KB/s per viewer; x 5M viewers = 20 GB/s egress, so delivery needs regional edge gateway tiers`],
    api: [`POST /v1/streams/{id}/comments {text}`, `WS /v1/streams/{id}/live`, `GET /v1/streams/{id}/comments?fromTs=&toTs=`],
    dataModel: [`comments(streamId, ts, commentId, userId, text) append-only, partitioned by streamId and time bucket`, `stream_viewers(streamId) -> gateway node set`, `slow_mode(streamId, userId) -> last post ts in cache`],
    diagram: `flowchart LR
  V[Commenter] --> API[Comment API]
  API --> MF[Moderation Filter]
  MF --> K[[Stream Comment Log]]
  K --> SM[Sampler and Batcher]
  SM --> PB[[Regional Pub Sub]]
  PB --> E1[Edge Gateway 1]
  PB --> E2[Edge Gateway 2]
  E1 --> W1[Viewers]
  E2 --> W2[Viewers]
  K --> AR[(Replay Archive)]`,
    deepDives: [
      { title: `Sampling and batching`, body: `A human cannot read thousands of lines per second, so the sampler selects a rate-limited subset prioritizing the streamer, moderators, subscribers and high-engagement comments. Batching deliveries every few hundred milliseconds cuts message count by an order of magnitude.` },
      { title: `Tiered fan-out`, body: `Publish each batch once per region to edge gateway nodes, each holding tens of thousands of WebSocket connections, which push to local viewers. The origin sends hundreds of messages instead of millions, and a viewer joining mid-stream is served the last few seconds from a small recent buffer.` },
      { title: `Backpressure`, body: `Slow clients get dropped frames instead of buffering unboundedly, since comments are ephemeral. Per-user rate limits and slow mode protect the write path before comments ever reach the log.` },
    ],
    tradeoffs: [`Delivering every comment vs. sampling for readability and cost`, `WebSocket push vs. long polling fallback`, `Pre-publish moderation latency vs. exposure of abusive messages`],
    followUps: [`How do you keep replay comments in sync with video seeking?`, `How do you handle a raid where one streamer sends 1M viewers to another?`, `How do you implement per-viewer blocking of other users?`],
    twists: [{ text: `A big event has 20M concurrent viewers on one stream.`, hint: `Add another fan-out tier and lower the sample rate per viewer; shard viewers into rooms that see different samples.` }] }),

  hld({ category, slug: `link-preview-service`, title: `Design a Link Preview Service`, difficulty: `Easy`, companies: [`Slack`, `Facebook`, `Twitter`, `Discord`], tags: [`crawling`, `caching`, `ssrf`, `metadata`], summary: `Unfurl pasted URLs into a title, description and image card quickly and safely, without letting user-supplied links attack the fetching infrastructure.`,
    functional: [`Given a URL, return title, description and thumbnail`, `Support OpenGraph, Twitter Card and oEmbed`, `Cache previews and refresh on demand`, `Handle images and videos`],
    nonFunctional: [`Cached preview under 50 ms, cold fetch under 2 seconds`, `Fetch timeouts and size caps`, `Safe against SSRF and malicious pages`, `Availability 99.9 percent`],
    estimation: [`50M link shares/day ≈ 580/s average, 2k/s peak`, `Unique URLs 20 percent of shares = 10M fetches/day ≈ 116/s`, `Preview record 2 KB plus 100 KB thumbnail: 10M x 102 KB ≈ 1 TB/day, with a 7 day TTL ≈ 7 TB`],
    api: [`GET /v1/preview?url=`, `POST /v1/preview/refresh {url}`, `Internal: Fetcher.Fetch(url, limits)`],
    dataModel: [`previews(urlHash, canonicalUrl, title, description, imageKey, fetchedAt, ttl)`, `negative cache(urlHash) -> error and retryAfter`, `thumbnails in object store keyed by image hash`],
    diagram: `flowchart LR
  C[Client] --> API[Preview API]
  API --> CA[(Preview Cache)]
  API --> FQ[[Fetch Queue]]
  FQ --> FW[Sandboxed Fetchers]
  FW --> NET[Public Web]
  FW --> PA[HTML Metadata Parser]
  PA --> IM[Image Processor]
  IM --> OS[(Object Store)]
  PA --> CA`,
    deepDives: [
      { title: `SSRF defense`, body: `Resolve the hostname, reject private, loopback and link-local addresses, then connect to that exact IP so DNS rebinding cannot swap it afterwards. Re-validate on every redirect hop, restrict ports and schemes, and run fetchers in a network-isolated sandbox with no access to internal services.` },
      { title: `Bounded fetching`, body: `Cap response size, read only the first few hundred KB to find head metadata, enforce a total timeout and limit redirect depth. These limits prevent slowloris pages and huge downloads from tying up workers.` },
      { title: `Caching and coalescing`, body: `Key by canonical URL after stripping tracking parameters and coalesce concurrent requests for the same URL into one fetch. Use short TTLs for errors and honor publisher cache headers for successes to balance freshness against load on their servers.` },
    ],
    tradeoffs: [`Long TTL saves fetches vs. stale previews`, `Pre-fetching on paste vs. on first view`, `Proxying images vs. hotlinking publisher URLs`],
    followUps: [`How do you handle pages rendered only with JavaScript?`, `How do you respect robots.txt and opt-outs?`, `How do you prevent the service being used to DDoS a third-party site?`] }),

  hld({ category, slug: `blog-platform`, title: `Design a Blogging Platform like Medium`, difficulty: `Easy`, companies: [`Medium`, `Substack`, `WordPress`, `Ghost`], tags: [`cms`, `caching`, `search`, `feeds`], summary: `Let authors publish rich articles that are read far more than written, with fast cached page loads, search, follows and basic engagement.`,
    functional: [`Write, edit and publish posts with drafts`, `Read posts by author, tag or publication`, `Follow authors and get a personalized feed`, `Claps or likes and comments`, `Search`],
    nonFunctional: [`Post page p99 under 150 ms via cache`, `Drafts autosave without loss`, `Read availability 99.95 percent`, `Search index lag under 1 minute`],
    estimation: [`20M DAU x 5 reads = 100M reads/day ≈ 1.2k/s average, 5k/s peak`, `50k new posts/day x 20 KB = 1 GB/day ≈ 365 GB/year`, `Images 50k x 3 x 500 KB = 75 GB/day on object store plus CDN`],
    api: [`POST /v1/posts {title, body, tags, status}`, `PUT /v1/posts/{id}`, `GET /v1/posts/{slug}`, `GET /v1/feed`],
    dataModel: [`posts(postId, authorId, slug, bodyHtml, status, publishedAt) partitioned by postId`, `post_revisions(postId, rev, body, ts) for drafts and history`, `follows(userId, authorId) and claps(postId, userId) counters`],
    diagram: `flowchart LR
  A[Author] --> ED[Editor API]
  ED --> DB[(Post DB)]
  ED --> OS[(Image Store)]
  DB --> K[[Change Events]]
  K --> SI[Search Indexer]
  K --> FD[Feed Builder]
  R[Reader] --> CDN[CDN and Page Cache]
  CDN --> RA[Read API]
  RA --> DB
  RA --> FD`,
    deepDives: [
      { title: `Read-heavy caching`, body: `Published posts are mostly immutable, so render HTML once at publish time and cache at the CDN with purge on edit. Dynamic pieces such as clap counts and personalization load via small separate API calls, keeping the main page fully cacheable.` },
      { title: `Drafts and autosave`, body: `The editor saves drafts as revisions with a debounce and a version number, so a stale tab cannot silently overwrite newer content. Publishing copies a revision to the live post atomically and triggers the render and index pipeline.` },
      { title: `Search and feeds`, body: `Change events feed a search indexer and a feed builder asynchronously, so publishing stays fast and index lag is bounded. The feed mixes recent posts from followed authors with tag-based recommendations ranked by recency and engagement.` },
    ],
    tradeoffs: [`Render at publish time vs. at request time`, `Monolith with a single DB vs. early service split`, `Custom domains and SEO needs vs. shared domain simplicity`],
    followUps: [`How would you add a paywall for members-only posts?`, `How do you migrate posts between storage formats without downtime?`, `How would you handle a post going viral from a link on a news site?`] }),

  hld({ category, slug: `review-and-rating-system`, title: `Design a Review and Rating System`, difficulty: `Medium`, companies: [`Amazon`, `Yelp`, `Airbnb`, `Google`], tags: [`ratings`, `aggregation`, `fraud`, `search`], summary: `Collect reviews and ratings for products or places, maintain accurate aggregates under heavy reads, and resist fake or manipulated reviews.`,
    functional: [`Submit one review and rating per user per item`, `Show average rating, distribution and sorted reviews`, `Helpful votes on reviews`, `Photos in reviews`, `Reporting and moderation`],
    nonFunctional: [`Item page rating summary p99 under 50 ms`, `New review visible to author instantly and to others within 10 seconds`, `Aggregates eventually consistent and exact after settling`, `Availability 99.95 percent`],
    estimation: [`500M items, 1M new reviews/day ≈ 12/s average`, `Review row 2 KB x 1M = 2 GB/day ≈ 730 GB/year`, `Page views 1B/day ≈ 11.6k/s, which need a cached aggregate not a scan over reviews`],
    api: [`POST /v1/items/{id}/reviews {rating, text, photos}`, `GET /v1/items/{id}/reviews?sort=helpful&cursor=`, `GET /v1/items/{id}/rating-summary`, `POST /v1/reviews/{rid}/helpful`],
    dataModel: [`reviews(itemId, userId, rating, text, state, ts) primary key (itemId, userId), partitioned by itemId`, `item_aggregates(itemId, count, sum, histogram[1..5])`, `helpful_votes(reviewId, userId) dedupe`],
    diagram: `flowchart LR
  U[User] --> API[Review API]
  API --> FR[Fraud and Spam Check]
  FR --> DB[(Review Store)]
  DB --> K[[Review Events]]
  K --> AG[Aggregate Updater]
  AG --> AC[(Aggregate Store and Cache)]
  K --> SI[Search Index]
  K --> MQ[Moderation Queue]
  V[Viewer] --> RD[Read API]
  RD --> AC
  RD --> DB`,
    deepDives: [
      { title: `Incremental aggregates`, body: `Maintain count, sum and a 5-bucket histogram per item and apply deltas on each review, including the old value when a user edits. The average is sum divided by count, and a periodic reconciliation job recomputes from raw reviews to correct drift.` },
      { title: `Ranking helpful reviews`, body: `Sorting by raw average or vote count favors old reviews, so rank by a smoothed score such as a Wilson lower bound on helpful ratio combined with recency. This stops a single early vote from topping the list.` },
      { title: `Fraud resistance`, body: `Verified-purchase flags, per-account velocity limits and clustering of accounts with similar text or IPs flag review rings. Suspicious reviews are held or excluded from aggregates, and the rating shown can use a Bayesian average so items with few reviews are not extremes.` },
    ],
    tradeoffs: [`Synchronous aggregates vs. event-driven eventual updates`, `Bayesian smoothing fairness vs. transparency of a plain average`, `Moderating before publish vs. after`],
    followUps: [`How do you handle a review bombing campaign after a news event?`, `How would you let sellers respond to reviews?`, `How do you merge reviews when two items become one product?`] }),

  hld({ category, slug: `friend-suggestions`, title: `Design a Friend Suggestion System`, difficulty: `Medium`, companies: [`Facebook`, `LinkedIn`, `Twitter`, `Snap`], tags: [`graph`, `recommendation`, `batch`, `ranking`], summary: `Suggest people a user may know by mining the social graph, contacts and shared context, balancing quality with privacy and compute cost across billions of users.`,
    functional: [`People you may know list`, `Reasons such as mutual friends`, `Dismiss a suggestion so it does not return`, `Use opt-in contact upload and shared groups`],
    nonFunctional: [`Serving p99 under 100 ms from precomputed lists`, `Suggestions refresh daily, reflecting new connections within minutes`, `Respect privacy and blocks`, `Availability 99.9 percent`],
    estimation: [`1B users x 100 suggestions x 12 B = 1.2 TB precomputed list`, `Friends of friends with 300 friends each is 90k candidates per user, so 1B users x 90k = 9 x 10^13 pair evaluations unfiltered, requiring candidate pruning`, `Serving 200M requests/day ≈ 2.3k/s from a KV store, easy`],
    api: [`GET /v1/suggestions?limit=20`, `POST /v1/suggestions/{userId}/dismiss`, `Internal: CandidateJob.Run(userShard)`],
    dataModel: [`suggestions(userId) -> ranked list of (candidateId, score, reasonCodes) in KV`, `dismissed(userId, candidateId) as a filter set`, `graph snapshot adjacency in the offline warehouse and graph store`],
    diagram: `flowchart LR
  G[(Social Graph)] --> SN[Daily Snapshot]
  SN --> CJ[Candidate Generation Job]
  CT[Contact Imports] --> CJ
  GR[Shared Groups and Schools] --> CJ
  CJ --> FR[Feature Join]
  FR --> RK[Ranking Model]
  RK --> KV[(Suggestion Store)]
  API[Suggestion API] --> KV
  EV[[Connection Events]] --> RT[Realtime Updater]
  RT --> KV`,
    deepDives: [
      { title: `Candidate pruning`, body: `Generate candidates from friends-of-friends but weight by the number of mutual connections and drop users whose mutual count is below a threshold, and skip very high-degree hubs that connect to everyone. This reduces the quadratic blow-up to a manageable set per user.` },
      { title: `Ranking`, body: `A model scores each candidate using mutual friend count, shared groups or workplaces, interaction signals and reciprocal probability, because a suggestion is only good if both people would accept. Scores are computed offline and stored with reason codes for display.` },
      { title: `Freshness and negative feedback`, body: `A streaming updater removes a candidate the moment a connection is made or dismissed, and boosts people in the new friend's network. Dismissals and blocks are applied as a final filter at read time so they are never missed by a stale batch.` },
    ],
    tradeoffs: [`Batch precompute cost vs. real-time freshness`, `Using contact uploads for quality vs. privacy concerns`, `Showing explanations vs. leaking who knows whom`],
    followUps: [`How do you avoid suggesting someone a user blocked or reported?`, `How would you design suggestions for a brand new user?`, `How do you measure whether the suggestions are good?`] }),

  hld({ category, slug: `social-notifications-feed`, title: `Design a Social Notifications Feed`, difficulty: `Medium`, companies: [`Facebook`, `Instagram`, `Twitter`, `LinkedIn`], tags: [`notifications`, `aggregation`, `fan-out`, `push`], summary: `Turn raw events like likes, comments and follows into a deduplicated, aggregated in-app notification list plus push alerts, without flooding users.`,
    functional: [`In-app notification list with unread badge count`, `Aggregate similar events such as 12 people liked your post`, `Push and email delivery by preference`, `Mark read and per-type settings`],
    nonFunctional: [`Notification visible within 5 seconds of the event`, `List load p99 under 150 ms`, `Badge count accurate within a few seconds`, `Availability 99.9 percent, at-least-once delivery with dedupe`],
    estimation: [`10B notification-worthy events/day ≈ 115k/s average`, `After aggregation and preference filtering keep 30 percent = 3B stored/day x 200 B = 600 GB/day`, `Retain 90 days of 600 GB ≈ 54 TB; list reads 300M DAU x 3 = 900M/day ≈ 10k/s`],
    api: [`GET /v1/notifications?cursor=&limit=30`, `GET /v1/notifications/unread-count`, `POST /v1/notifications/read {upToId}`, `PUT /v1/settings/notifications`],
    dataModel: [`notifications(userId, notifId, type, groupKey, actors[], objectId, ts, readAt) partitioned by userId, ordered by time`, `unread_counter(userId) in cache`, `prefs(userId, type, channels)`],
    diagram: `flowchart LR
  EV[[Event Stream]] --> FL[Preference and Block Filter]
  FL --> AG[Aggregator by Group Key]
  AG --> NS[(Notification Store)]
  AG --> UC[(Unread Counters)]
  AG --> PR[Push Router]
  PR --> PN[Push and Email Providers]
  C[Client] --> API[Notification API]
  API --> NS
  API --> UC`,
    deepDives: [
      { title: `Aggregation by group key`, body: `Build a key from recipient, type and target object, so new likes on the same post update one existing notification and its actor list instead of creating many rows. A short delay window before pushing lets bursts collapse into one alert such as and 11 others liked your post.` },
      { title: `Fan-out cost`, body: `Most events target one owner so writes are cheap, but follows by or posts to large audiences can amplify. Rate-limit per recipient, batch low-priority types into digests, and choose push only for high-signal events like direct replies.` },
      { title: `Delivery guarantees`, body: `Events are processed at least once, so notification ids are derived deterministically from the event and group, making repeated inserts idempotent. The unread counter is a cached value refreshed from a periodic recount to repair drift.` },
    ],
    tradeoffs: [`Aggregation delay vs. immediacy of alerts`, `Per-user write storage vs. computing the list at read time`, `Push volume and engagement vs. notification fatigue`],
    followUps: [`How do you stop duplicate pushes across a phone and tablet?`, `How would you let users mute a specific thread?`, `How do you handle a user with 10M followers receiving 100k likes a minute?`] }),
];
