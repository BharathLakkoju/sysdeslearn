import { hld } from '../helpers';
const category = `Gaming and Entertainment`;
export const batch9 = [
  hld({ category, slug: `multiplayer-game-server`, title: `Design a Multiplayer Game Server`, difficulty: `Hard`, companies: [`Epic Games`, `Riot Games`, `Blizzard`, `Valve`], tags: [`game-server`, `udp`, `tick-rate`, `authoritative`],
    summary: `Run thousands of concurrent real-time match instances where an authoritative server simulates the world at a fixed tick rate and keeps latency low and fair for every player.`,
    functional: [`Players connect to a match instance and send inputs`, `Server simulates the world and broadcasts state to clients`, `Allocate and recycle game server processes on demand`, `Support reconnect to an in-progress match`, `Persist match results and player progression`],
    nonFunctional: [`End-to-end input-to-render latency under 100 ms for 95 percent of players`, `Stable 30 to 60 Hz tick with no dropped ticks under full load`, `99.9 percent allocation success within 10 seconds of a match being formed`, `Match results durably stored with no loss on server crash after match end`],
    estimation: [`1M concurrent players / 10 players per match = 100k concurrent matches`, `One 8-core host runs about 40 match processes, so 100k / 40 = 2,500 hosts`, `Each client sends 30 inputs/s at 100 B and receives 30 snapshots/s at 1 KB: 10 players x 30 KB/s = 300 KB/s per match egress, 100k matches = 30 GB/s`],
    api: [`UDP input packet {matchId, seq, tick, inputs[]} from client`, `UDP snapshot packet {tick, ackSeq, entities[] delta-compressed} from server`, `POST /v1/allocations {region, mode, players[]} -> {host, port, token}`, `POST /v1/matches/{id}/result {scores, stats}`],
    dataModel: [`Fleet registry: host_id, region, capacity, running_matches (in-memory plus Redis, key by region)`, `match(match_id PK, mode, region, players[], status, started_at, ended_at)`, `player_progress(player_id PK, xp, inventory) updated from the result event`],
    diagram: `flowchart LR
  C[Game Client] -->|UDP inputs| GS[Game Server Process]
  GS -->|UDP snapshots| C
  MM[Matchmaker] --> AL[Allocator]
  AL --> FR[(Fleet Registry)]
  AL --> H[Game Host Pool]
  H --> GS
  C --> AUTH[Auth and Token Service]
  GS --> EV[[Match Result Events]]
  EV --> DB[(Player Progress DB)]`,
    deepDives: [
      { title: `Authoritative simulation and lag compensation`, body: `The server owns the truth to prevent cheating; clients only send inputs. Clients predict their own movement locally and reconcile when a snapshot arrives, so controls feel instant. For hit detection the server rewinds entity positions to the shooter's perceived tick, bounded to roughly 200 ms, so fast players are not punished by latency.` },
      { title: `Transport and bandwidth`, body: `Use UDP with a thin reliability layer because retransmitting stale positions only adds delay; send latest-state-wins data unreliably and important events like deaths reliably. Delta-compress snapshots against the last acknowledged one and cull entities outside a player's area of interest, which cuts bandwidth by an order of magnitude.` },
      { title: `Fleet allocation`, body: `Keep a warm pool of idle processes per region so allocation is a lookup and not a cold start. Bin-pack matches onto hosts by CPU headroom and drain hosts gracefully on deploy: stop allocating, let running matches finish, then terminate. Crash handling relies on a heartbeat from each process so the allocator can mark a match as failed and refund players.` },
    ],
    tradeoffs: [`Higher tick rate gives responsiveness but multiplies CPU and bandwidth cost per match`, `Dedicated authoritative servers cost more than peer-to-peer but prevent host cheating and NAT problems`, `Packing many matches per host is cheaper but one noisy match can hurt neighbours`],
    followUps: [`How do you handle a player with 300 ms ping without ruining the match for others?`, `How would you migrate a running match off a host that must be drained?`, `How do you detect speed hacks and aimbots server-side?`],
    twists: [{ text: `A new mode has 100 players in one match on a huge map. What breaks?`, hint: `Think spatial partitioning, interest management and per-entity update rates instead of broadcasting everything.` }] }),

  hld({ category, slug: `matchmaking-service`, title: `Design a Matchmaking Service`, difficulty: `Medium`, companies: [`Riot Games`, `Activision`, `Microsoft`, `Valve`], tags: [`matchmaking`, `skill-rating`, `queues`, `fairness`],
    summary: `Group queued players into balanced matches quickly, trading off skill similarity, latency and wait time as the queue grows or shrinks.`,
    functional: [`Players enter and leave a queue for a game mode, solo or as a party`, `Form teams with balanced skill and acceptable latency`, `Relax criteria as wait time increases`, `Hand formed matches to a server allocator`, `Update ratings after a match`],
    nonFunctional: [`Median wait under 30 seconds at peak, 95th percentile under 90 seconds`, `Match quality: team skill difference under 5 percent for 90 percent of matches`, `A player is never placed in two matches at once`, `Queue state recoverable after a node failure within 10 seconds`],
    estimation: [`2M players queue per hour at peak, about 560 enqueues/s`, `Each ticket is 300 B, 200k tickets in queue = 60 MB, easily in memory per shard`, `Matching loop every 1 s over 200k tickets split into 40 region-mode shards = 5k tickets per shard per pass`],
    api: [`POST /v1/tickets {playerIds, mode, regionLatencies, rating}`, `DELETE /v1/tickets/{id}`, `GET /v1/tickets/{id} -> {status, matchId, server}`, `POST /v1/ratings/update {matchId, results[]}`],
    dataModel: [`ticket(ticket_id, party[], mode, rating_mu, rating_sigma, region_pings, enqueued_at) in-memory per shard with Redis snapshot`, `ratings(player_id PK, mode, mu, sigma, games_played)`, `match(match_id, tickets[], status)`],
    diagram: `flowchart LR
  C[Clients] --> GW[Matchmaking API]
  GW --> R[Shard Router]
  R --> Q1[Queue Shard EU Ranked]
  R --> Q2[Queue Shard NA Casual]
  Q1 --> M[Match Builder Loop]
  Q2 --> M
  M --> A[Server Allocator]
  A --> GS[Game Servers]
  RS[(Rating Store)] --> M
  GS --> RU[[Result Events]] --> RS`,
    deepDives: [
      { title: `Sharding and the matching loop`, body: `Shard queues by region and mode so each shard fits in memory and runs a single-threaded tick loop, avoiding locks. Sorting tickets by rating and scanning a sliding window finds candidates in O(n log n) per pass. Because a ticket lives on exactly one shard, double-booking is impossible without distributed transactions.` },
      { title: `Quality versus wait time`, body: `Start with a tight rating window and widen it every few seconds per ticket, so players who have waited longest get the loosest constraints. Parties are matched by their combined or highest rating plus a penalty, and latency filters drop servers above a ping cap. Tuning is done offline by replaying queue logs against candidate policies.` },
      { title: `Ratings`, body: `Use a Bayesian rating such as Elo or TrueSkill style mean and uncertainty so new players converge quickly and uncertainty shrinks with games played. Update ratings asynchronously from the result event; idempotency on match id prevents double application when events are redelivered.` },
    ],
    tradeoffs: [`Tight skill matching improves fairness but lengthens waits and fragments low-population hours`, `In-memory shards are fast but need snapshotting and fast failover`, `Hidden rating versus visible rank: visible ranks motivate players but leak information to manipulate`],
    followUps: [`How do you handle a 5-player party versus five solo players?`, `What happens if the allocator cannot find a server after a match is formed?`, `How do you prevent smurf accounts from ruining low-rank matches?`],
    twists: [{ text: `Population drops 90 percent at 4 AM. What changes?`, hint: `Widen windows faster, merge regions, or bring in bots; consider a minimum quality floor.` }] }),

  hld({ category, slug: `seasonal-game-leaderboards`, title: `Design Seasonal Game Leaderboards`, difficulty: `Medium`, companies: [`Supercell`, `Zynga`, `King`, `Epic Games`], tags: [`leaderboard`, `sorted-set`, `ranking`, `seasons`],
    summary: `Maintain global, regional and friends rankings for tens of millions of players with fast rank lookups, while seasons reset and are archived without downtime.`,
    functional: [`Submit a score for a player in a season and board`, `Get top N and a player's rank with nearby neighbours`, `Friends-only leaderboard`, `Season rollover with reward distribution`, `Historical season archives`],
    nonFunctional: [`Rank query under 50 ms at p99`, `Score visible on the board within 2 seconds`, `No lost scores on node failure`, `Season rollover with zero downtime`],
    estimation: [`50M players, 20% active daily = 10M; each submits 5 scores/day = 50M writes/day, about 580/s average and 5k/s peak`, `A sorted set entry is about 64 B, 50M entries = 3.2 GB per board, fits one big Redis node`, `Reads 20x writes: 100k rank reads/s at peak, served from replicas`],
    api: [`POST /v1/boards/{boardId}/scores {playerId, score, season}`, `GET /v1/boards/{boardId}/top?n=100`, `GET /v1/boards/{boardId}/players/{id}/around?k=5`, `GET /v1/boards/{boardId}/friends/{playerId}`],
    dataModel: [`Redis sorted set key lb:{season}:{board} member=playerId score=best score`, `score_log(player_id, season, ts, score) in a durable store for rebuilds and audit`, `season(season_id, start, end, status, reward_tiers)`],
    diagram: `flowchart LR
  GAME[Game Servers] --> API[Score API]
  API --> V[Anti-cheat Validator]
  V --> K[[Score Stream]]
  K --> W[Leaderboard Writer]
  W --> RZ[(Redis Sorted Sets)]
  K --> DL[(Score Log Store)]
  RZ --> RD[Read Replicas]
  RD --> RAPI[Rank Query API]
  SE[Season Scheduler] --> RZ
  SE --> AR[(Archive Store)]`,
    deepDives: [
      { title: `Sorted sets and rank lookups`, body: `A skip-list backed sorted set gives O(log n) insert and rank and O(log n + k) range reads, which is exactly the leaderboard access pattern. Keep only the best score per player using a conditional max update. Ties are broken by encoding earlier timestamp into the low bits of the score so ordering is deterministic.` },
      { title: `Beyond one node`, body: `When a single set is too large or hot, shard by score range and keep a small index of boundaries, or shard by player and compute approximate global rank via bucket counts. Exact rank beyond the top few thousand rarely matters, so show percentile for lower tiers to cut cost.` },
      { title: `Season rollover`, body: `Write to keys that include the season id, so rollover is just switching the active id and no data moves. A scheduled job snapshots the closed season to cold storage, computes reward tiers by streaming the sorted set, and publishes idempotent reward grants. Rebuild is possible from the score log if Redis is lost.` },
    ],
    tradeoffs: [`Exact rank for everyone versus approximate percentile for the long tail`, `Redis speed and memory cost versus a durable database with slower ranking`, `Friends boards computed on read are fresh but fan out to many lookups versus precomputed lists`],
    followUps: [`How would you build a daily and weekly board from the same score stream?`, `How do you stop cheaters from polluting the board and remove them retroactively?`, `How do you show a player's rank among 50 million if the set is sharded?`] }),

  hld({ category, slug: `in-game-chat`, title: `Design an In-Game Chat System`, difficulty: `Medium`, companies: [`Discord`, `Roblox`, `Riot Games`, `Twitch`], tags: [`chat`, `websocket`, `pubsub`, `moderation`],
    summary: `Deliver low-latency text chat across lobbies, teams, guilds and whispers while filtering abuse and surviving huge channels and reconnect storms.`,
    functional: [`Send and receive messages in team, lobby, guild and private channels`, `Presence and typing indicators`, `Profanity and spam filtering with report and mute`, `Recent history on reconnect`, `Block lists per player`],
    nonFunctional: [`Message delivery under 200 ms at p99 within a region`, `At-least-once delivery with client dedupe by message id`, `Moderation decision before fan-out for blocking categories`, `Availability 99.95 percent; chat degradation must not affect gameplay`],
    estimation: [`5M concurrent players, 1 message per player per minute = 83k messages/s`, `Average channel has 8 members, but guild channels reach 5k: average fan-out about 20 gives 1.7M deliveries/s`, `Message 200 B, 83k/s x 86,400 = 7.2B messages/day = 1.4 TB/day, retain 30 days hot = 43 TB`],
    api: [`WS connect /chat?token= then frames {type: send, channelId, text, clientMsgId}`, `GET /v1/channels/{id}/messages?before=&limit=50`, `POST /v1/reports {messageId, reason}`, `PUT /v1/blocks/{playerId}`],
    dataModel: [`messages(channel_id PK, message_id timeuuid clustering, sender, text, flags) in a wide-column store`, `membership(channel_id, player_id) and channels_by_player(player_id, channel_id)`, `presence(player_id -> gateway_id, status) in Redis with TTL`],
    diagram: `flowchart LR
  C[Game Client] --> GW[WebSocket Gateway]
  GW --> MOD[Moderation Filter]
  MOD --> CH[Chat Service]
  CH --> PS[[Pub Sub Bus]]
  PS --> GW2[Other Gateways]
  GW2 --> C2[Recipients]
  CH --> MS[(Message Store)]
  GW --> PR[(Presence Store)]
  MOD --> ML[Async ML Review]`,
    deepDives: [
      { title: `Fan-out with sharded pub/sub`, body: `Each gateway subscribes only to channels its connected players are in, so the bus routes a message to just the gateways that need it. Huge channels shard their topic into partitions and rate-limit per sender, because delivering one message to 5,000 members at 10 messages/s would melt a single gateway.` },
      { title: `Moderation pipeline`, body: `A synchronous fast path applies a trie or regex wordlist, link checks and per-user rate limits in microseconds. Slower ML classification and report review run asynchronously and can retroactively delete messages or mute senders. Shadow muting hides a spammer's messages from others without alerting them.` },
      { title: `Reconnect and ordering`, body: `Order within a channel using a time-sortable id assigned by the chat service. On reconnect the client sends its last seen id and fetches the gap from the store, so the live stream can be lossy while history is exact. Use jittered backoff to avoid reconnect stampedes after a gateway restart.` },
    ],
    tradeoffs: [`Synchronous moderation adds latency but prevents harm; async is fast but needs retraction`, `Store all messages for history versus ephemeral channels that cut cost and privacy exposure`, `Per-gateway subscriptions save bandwidth but complicate failover`],
    followUps: [`How do you scale to a 100k-viewer tournament channel?`, `How do you handle cross-region teams?`, `How would you implement message search for reports and investigations?`] }),

  hld({ category, slug: `game-state-sync`, title: `Design a Game State Sync and Cloud Save Service`, difficulty: `Medium`, companies: [`Steam`, `Nintendo`, `Sony`, `Microsoft`], tags: [`sync`, `conflict-resolution`, `cloud-save`, `versioning`],
    summary: `Keep a player's saves and settings consistent across devices, including offline play, with safe conflict handling so progress is never silently lost.`,
    functional: [`Upload and download save files per game and slot`, `Detect and resolve conflicts between devices`, `Offline play with later sync`, `Version history and rollback`, `Per-game quota management`],
    nonFunctional: [`Sync of a 1 MB save completes under 2 seconds on a typical connection`, `Never overwrite newer progress without explicit resolution`, `Durability of saves at 11 nines`, `Bandwidth efficient via delta upload`],
    estimation: [`100M players, 10% sync daily = 10M users x 3 saves = 30M uploads/day, about 350/s`, `Average save 2 MB, but delta upload sends about 200 KB: 30M x 200 KB = 6 TB/day ingress`, `Keep 5 versions of 100M x 5 saves x 2 MB = 1 PB in object storage`],
    api: [`GET /v1/saves/{game}/{slot}/head -> {version, hash, deviceId}`, `PUT /v1/saves/{game}/{slot} If-Match: baseVersion with chunked body`, `GET /v1/saves/{game}/{slot}/versions`, `POST /v1/saves/{game}/{slot}/resolve {winnerVersion}`],
    dataModel: [`save_head(player_id, game_id, slot PK, version, content_hash, device_id, updated_at)`, `save_version(player_id, game_id, slot, version PK, blob_ref, parent_version)`, `blob chunks in object store keyed by content hash for dedupe`],
    diagram: `flowchart LR
  D1[Console Client] --> API[Sync API]
  D2[PC Client] --> API
  API --> HD[(Save Head Metadata Store)]
  API --> UP[Chunk Upload Service]
  UP --> OS[(Object Store)]
  API --> CF[Conflict Resolver]
  CF --> HD
  HD --> NT[[Change Notifications]]
  NT --> D2`,
    deepDives: [
      { title: `Version lineage and conflicts`, body: `Each upload names its base version, like a compare-and-set on the head. If the base is not the current head, two devices forked and the server marks a conflict instead of overwriting. The client shows both saves with playtime and timestamp, or a game-defined merge picks a winner, and the loser is kept in history so nothing is lost.` },
      { title: `Chunking and delta sync`, body: `Split saves into content-defined chunks hashed by SHA-256; the client sends the hash list first and the server asks only for missing chunks. This saves bandwidth for big saves with small edits and dedupes identical chunks across versions and users. Commit the head only after all chunks are durable, making the upload atomic.` },
      { title: `Offline and clocks`, body: `Do not trust device clocks to decide the winner; use the server-assigned version counter and the lineage graph. Offline edits queue locally with their base version and are reconciled on reconnect. Push notifications of head changes let other devices fetch before the player launches.` },
    ],
    tradeoffs: [`Last-writer-wins is simple but loses progress; prompting the user is safe but interrupts play`, `Whole-file upload is simple versus chunked delta that needs more client logic`, `Keeping many versions costs storage but enables rollback after corruption`],
    followUps: [`How do you support a game that wants to merge inventories automatically?`, `How do you stop save-editing cheaters in competitive games?`, `How do you migrate saves when a game changes its save format?`] }),

  hld({ category, slug: `cloud-gaming`, title: `Design a Cloud Gaming Platform`, difficulty: `Hard`, companies: [`NVIDIA`, `Microsoft`, `Google`, `Amazon`], tags: [`video-streaming`, `gpu`, `low-latency`, `webrtc`],
    summary: `Run games on remote GPUs and stream encoded video to thin clients while keeping input-to-photon latency low enough to feel local.`,
    functional: [`Launch a game session on a GPU host close to the player`, `Stream video and audio to the client and receive controller input`, `Adapt quality to network conditions`, `Save and resume sessions and cloud saves`, `Queue players when capacity is exhausted`],
    nonFunctional: [`Input-to-display latency under 80 ms including network`, `Frame rate of 60 fps with under 1 percent dropped frames`, `Session start under 30 seconds from click`, `GPU utilization above 70 percent across the fleet`],
    estimation: [`100k concurrent sessions at one GPU per session = 100k GPUs; with 4 sessions per virtualized server that is 25k servers`, `1080p60 at 15 Mbps x 100k = 1.5 Tbps egress at peak`, `At 60 fps one frame budget is 16.7 ms: capture 2 + encode 4 + network 20 + decode 5 + display 8 leaves slack for jitter`],
    api: [`POST /v1/sessions {gameId, region, device, bandwidth}`, `WebRTC signaling offer/answer exchange via /v1/sessions/{id}/signal`, `Data channel input frames {seq, buttons, axes, ts}`, `DELETE /v1/sessions/{id}`],
    dataModel: [`session(session_id, player_id, game_id, host_id, state, started_at)`, `host_inventory(host_id, region, gpu_type, free_slots, game_images_cached)`, `entitlement(player_id, game_id, license_type)`],
    diagram: `flowchart LR
  C[Thin Client] --> SIG[Signaling and Session API]
  SIG --> SCH[Placement Scheduler]
  SCH --> INV[(Host Inventory)]
  SCH --> H[GPU Host]
  H --> G[Game Process]
  G --> ENC[Hardware Encoder]
  ENC -->|RTP video| C
  C -->|Input channel| G
  H --> SV[(Cloud Save Store)]
  SIG --> ENT[(Entitlements)]`,
    deepDives: [
      { title: `Latency budget`, body: `Every stage is budgeted: capture, hardware encode with a low-latency preset, network, decode and display. Use UDP based transport such as WebRTC with a small jitter buffer, and send an intra refresh instead of large keyframes to avoid bitrate spikes. The biggest wins come from placing hosts within roughly 20 ms of players via edge regions and ISP peering.` },
      { title: `Adaptive bitrate and loss`, body: `Measure round-trip time and packet loss continuously and adjust bitrate and resolution within a few hundred milliseconds, preferring to drop resolution over frame rate for action games. Forward error correction hides isolated packet loss without the delay of retransmits, and congestion control keeps the stream from filling router buffers and raising latency.` },
      { title: `Placement and fleet efficiency`, body: `Scheduler picks a host in the lowest-latency region that has a free GPU slot and the game image cached; pre-warm popular titles to avoid a cold install. Multi-tenant GPU slicing raises utilization for lighter games, while demanding titles get a whole GPU. Predictive scaling from daily curves keeps a headroom pool and a waiting queue handles spikes.` },
    ],
    tradeoffs: [`Higher bitrate gives better image but raises latency risk and cost`, `Dedicated GPU per session gives consistent performance versus sliced GPUs with better utilization`, `More edge locations lower latency but fragment capacity and raise cost`],
    followUps: [`How do you handle a player whose network RTT is 80 ms?`, `How would you protect game binaries and prevent session hijacking?`, `How do you roll out a driver update to the GPU fleet without dropping sessions?`],
    twists: [{ text: `A hit game launches and demand is 5x capacity in one region. What now?`, hint: `Queue with estimated wait, spill to nearby regions with higher latency warning, and degrade resolution caps.` }] }),

  hld({ category, slug: `ar-world-anchors`, title: `Design an AR World Anchors Service`, difficulty: `Hard`, companies: [`Niantic`, `Google`, `Apple`, `Snap`], tags: [`augmented-reality`, `geospatial`, `localization`, `persistence`],
    summary: `Let users place persistent virtual objects at real-world positions and have other devices later localize against the same place and see them aligned.`,
    functional: [`Create an anchor at a pose in a mapped area`, `Resolve nearby anchors for a device given its location and camera features`, `Share anchors with friends or publicly`, `Update, expire and delete anchors`, `Contribute scan data to improve maps`],
    nonFunctional: [`Anchor resolve under 1.5 seconds p95`, `Localization accuracy under 10 cm within mapped areas`, `Anchor availability across devices and OS versions`, `Privacy: no raw imagery retained without consent`],
    estimation: [`10M daily users resolve 20 anchors sessions/day = 200M resolves/day, about 2.3k/s average and 10k/s peak`, `Each visual map tile holds about 2 MB of feature descriptors; a city of 100 km2 at 1 tile per 100 m2 = 1M tiles = 2 TB`, `Anchor record 500 B, 1B anchors = 500 GB metadata, spatially indexed`],
    api: [`POST /v1/anchors {poseInTile, tileId, payloadRef, visibility, ttl}`, `POST /v1/localize {gpsHint, featureBundle} -> {tileId, devicePose, confidence}`, `GET /v1/anchors?tileId=&radius=`, `DELETE /v1/anchors/{id}`],
    dataModel: [`anchor(anchor_id PK, tile_id, pose, owner, visibility, expires_at) indexed by geocell id`, `map_tile(tile_id PK, version, feature_blob_ref, coverage_quality)`, `scan_contribution(id, device, tile_id, status) behind consent flags`],
    diagram: `flowchart LR
  D[AR Device] --> API[Anchor API]
  D --> LOC[Localization Service]
  LOC --> TS[(Map Tile Store)]
  LOC --> GI[(Geo Index)]
  API --> AS[(Anchor Store)]
  API --> GI
  D -->|scan upload| IN[Scan Ingest]
  IN --> MB[Map Builder Pipeline]
  MB --> TS
  API --> PR[Privacy and Access Control]`,
    deepDives: [
      { title: `Localization pipeline`, body: `GPS and compass narrow the search to a few geocells, then the device uploads compact visual feature descriptors, not raw photos, and the service matches them against stored tile features to compute a precise pose. Returning the device pose in the map frame lets the client convert every anchor from tile coordinates to local space.` },
      { title: `Anchor storage and drift`, body: `Store each anchor relative to a map tile rather than absolute lat-long, so when maps are refined the anchor moves with the tile. Spatial index on geocell ids enables the nearby query, and tile versions allow the builder to merge new scans and rebase anchors with a transform without user action.` },
      { title: `Privacy and abuse`, body: `Scans can capture faces and interiors, so descriptors are stored instead of images, private spaces are excluded by opt-in, and visibility rules gate who can resolve an anchor. Rate limits and moderation on the payload prevent harassment via public anchors at sensitive places.` },
    ],
    tradeoffs: [`On-device versus cloud localization: privacy and latency versus accuracy and map size`, `Dense maps give accuracy but raise storage and update cost`, `Public anchors drive engagement but need heavy moderation`],
    followUps: [`How do you handle a location that changes, like a store remodel?`, `How would you localize indoors where GPS fails?`, `How do you expire anchors fairly and reclaim storage?`] }),

  hld({ category, slug: `virtual-events-platform`, title: `Design a Virtual Events Platform`, difficulty: `Hard`, companies: [`Zoom`, `Hopin`, `Microsoft`, `Meta`], tags: [`webrtc`, `live-streaming`, `ticketing`, `interactive`],
    summary: `Host conferences and concerts with a few thousand interactive speakers and attendees plus up to hundreds of thousands of view-only viewers, mixing real-time and broadcast delivery.`,
    functional: [`Register for events and enter with a ticket`, `Speakers present with video using real-time conferencing`, `Large audience watches a low-latency broadcast`, `Chat, polls, Q&A and breakout rooms`, `Recording and on-demand replay`],
    nonFunctional: [`Speaker-to-speaker latency under 300 ms`, `Audience latency under 5 seconds with 99.9 percent playback success`, `Support 200k concurrent viewers per event`, `Entry flow handles a 10x registration spike at event start`],
    estimation: [`200k viewers x 3 Mbps = 600 Gbps egress, must go through a CDN`, `50 speakers x 2 Mbps up = 100 Mbps ingest into SFU, SFU fans out 50 x 49 x 2 Mbps downstream only if everyone watches everyone, so limit to 9 visible tiles`, `Chat at 200k viewers, 1 percent active, 1 message per 10 s = 200 messages/s`],
    api: [`POST /v1/events/{id}/join {ticketToken} -> {role, mediaUrl, chatToken}`, `WebRTC signaling /v1/rooms/{id}/signal`, `POST /v1/events/{id}/polls {question, options}`, `GET /v1/events/{id}/replay`],
    dataModel: [`event(event_id PK, start, end, capacity, status)`, `ticket(ticket_id PK, event_id, user_id, role, checked_in_at)`, `chat_message(event_id, ts, user_id, text) partitioned by event`],
    diagram: `flowchart LR
  U[Attendee] --> JN[Join Service]
  JN --> TK[(Ticket Store)]
  S[Speakers] --> SFU[SFU Media Cluster]
  SFU --> MIX[Compositor and Transcoder]
  MIX --> PK[Packager HLS]
  PK --> CDN[CDN]
  CDN --> U
  U --> CHAT[Chat and Poll Service]
  MIX --> REC[(Recording Storage)]`,
    deepDives: [
      { title: `Two media tiers`, body: `Speakers use WebRTC through an SFU that forwards selected simulcast layers without decoding, giving sub-second latency for a small group. A compositor mixes the active speakers into one stream that is transcoded to several bitrates and packaged as low-latency HLS for the audience. Splitting tiers makes the expensive real-time path small while the CDN absorbs the massive viewer fan-out.` },
      { title: `Entry stampede`, body: `Everyone arrives in the last minutes. Pre-issue signed ticket tokens so join validation is stateless and cacheable, run a virtual waiting room that admits users at a controlled rate, and pre-warm CDN and transcode capacity from the registration count. Static assets and the player are cached long before the event.` },
      { title: `Interactivity at scale`, body: `Chat and polls for 200k users cannot show every message to every viewer; sample and aggregate, show moderated highlights, and tally poll votes with sharded counters. Promoting an attendee to speaker moves them from the HLS tier to the SFU tier, with a short handoff.` },
    ],
    tradeoffs: [`Low-latency HLS versus WebRTC for viewers: scale and cost versus a second or two of delay`, `Pre-recorded sessions are reliable but lose liveness`, `Waiting room protects systems but frustrates early users`],
    followUps: [`How do you run breakout rooms for 5,000 people?`, `How would you handle live captions and translation?`, `How do you recover if the SFU region fails mid-event?`] }),

  hld({ category, slug: `live-quiz-platform`, title: `Design a Live Quiz Platform`, difficulty: `Medium`, companies: [`Kahoot`, `HQ Trivia`, `Twitch`, `Quizlet`], tags: [`live-event`, `thundering-herd`, `websocket`, `leaderboard`],
    summary: `Synchronize a question reveal to hundreds of thousands of players at once, collect answers within a tight window and compute fair scores and rankings in seconds.`,
    functional: [`Players join a live game with a code or link`, `Server pushes each question simultaneously`, `Collect answers within the time limit`, `Compute per-question results and live leaderboard`, `Host controls and prize distribution`],
    nonFunctional: [`Question delivered to 95 percent of players within 1 second of each other`, `Answers accepted until deadline with server-time scoring`, `Support 500k concurrent players in one game`, `No double-submission and no score loss on node failure`],
    estimation: [`500k players answering in a 10 s window; most answer in the first 5 s = 100k answers/s peak`, `Answer record 50 B x 500k x 12 questions = 300 MB per game`, `Question push 1 KB x 500k = 500 MB burst, via 50 gateways at 10k connections each`],
    api: [`WS /play?gameId=&token= receives {type: question, qid, text, options, deadlineServerTs}`, `WS send {type: answer, qid, choice, clientTs}`, `GET /v1/games/{id}/leaderboard?top=50`, `POST /v1/games/{id}/start`],
    dataModel: [`game(game_id PK, host, questions[], state, current_q)`, `answer(game_id, qid, player_id, choice, server_ts) idempotent on player and qid`, `score aggregates per player in Redis hash, leaderboard in sorted set`],
    diagram: `flowchart LR
  P[Players] --> GW[Gateway Fleet WebSocket]
  H[Host Console] --> GC[Game Controller]
  GC --> PS[[Pub Sub Broadcast]]
  PS --> GW
  GW --> AI[Answer Ingest Queue]
  AI --> AG[Aggregator Workers]
  AG --> RS[(Redis Scores)]
  RS --> LB[Leaderboard Service]
  LB --> PS`,
    deepDives: [
      { title: `Synchronized broadcast`, body: `The controller publishes the question once to all gateways, which fan out to their sockets. Send an absolute deadline in server time and have clients sync their clock offset, so each device runs its own countdown instead of relying on simultaneous delivery. Pre-load question media earlier so the reveal is a tiny message.` },
      { title: `Answer ingest spike`, body: `Gateways validate and push answers into a partitioned queue keyed by game and player, and workers aggregate counts and points with idempotent upserts. Scoring uses server arrival time relative to question start, not client timestamps which can be forged. Aggregates are tallied per option with sharded counters to avoid a hot key.` },
      { title: `Leaderboard and fairness`, body: `Maintain a sorted set and push only the top 50 and each player's own rank rather than the whole board. Players with a bad network are allowed a small grace period measured from their own delivery time. If a gateway dies, its clients reconnect and resume at the current question with state read from the game record.` },
    ],
    tradeoffs: [`Waiting for all answers gives exact results but a single slow shard stalls the game; use a hard deadline`, `Server-time scoring is fair for cheating but penalizes high-latency players`, `One global game versus sharded rooms of 10k for simplicity`],
    followUps: [`How do you keep players from sharing answers in a group chat?`, `How would you run 10,000 simultaneous small private games on the same infrastructure?`, `How do you pay out prizes exactly once?`] }),

  hld({ category, slug: `fantasy-sports`, title: `Design a Fantasy Sports Platform`, difficulty: `Medium`, companies: [`DraftKings`, `ESPN`, `Yahoo`, `FanDuel`], tags: [`scoring`, `live-data`, `drafts`, `leaderboard`],
    summary: `Ingest real-world game events, convert them into fantasy points for millions of lineups and update contest standings within seconds, while handling bursty drafts and lineup lock deadlines.`,
    functional: [`Create leagues and contests and join with an entry fee`, `Draft or set lineups before lock time`, `Ingest live stats from data providers`, `Compute points and live standings`, `Settle contests and pay out winnings`],
    nonFunctional: [`Score update visible within 5 seconds of a real event`, `Lineup changes rejected after lock with exact server time`, `Financial settlement is exactly-once and auditable`, `Handle Sunday kickoff spike of 20x normal traffic`],
    estimation: [`5M lineups each with 9 players; a touchdown affects on average 50k lineups, 100 scoring events/s in a busy slate = 5M lineup updates/s worst case`, `Lineup record 200 B x 5M = 1 GB, fits in memory per slate`, `Standings reads: 2M users refreshing every 10 s = 200k reads/s, served from cache`],
    api: [`POST /v1/contests/{id}/entries {lineup[]}`, `PUT /v1/entries/{id}/lineup (before lock)`, `GET /v1/contests/{id}/standings?offset=&limit=`, `POST /v1/provider/events (internal) {gameId, playerId, stat}`],
    dataModel: [`entry(entry_id PK, contest_id, user_id, lineup[], fee, locked_at)`, `player_points(slate_id, player_id, points) hot in Redis`, `index player_id -> entries (inverted) per slate for incremental updates`, `wallet ledger entries for fees and payouts`],
    diagram: `flowchart LR
  PRV[Stats Provider] --> IN[Event Ingest]
  IN --> SC[Scoring Engine]
  SC --> PP[(Player Points Cache)]
  SC --> FO[[Lineup Update Stream]]
  FO --> LW[Lineup Score Workers]
  LW --> ST[(Standings Sorted Sets)]
  U[Users] --> API[Contest API]
  API --> ST
  API --> W[Wallet Ledger]
  SET[Settlement Job] --> W`,
    deepDives: [
      { title: `Incremental scoring`, body: `Do not rescore every lineup for every event. Keep an inverted index from player to lineups and apply only the point delta to those lineups' totals, then update their position in a per-contest sorted set. Corrections from providers are modelled as negative deltas, keeping the process idempotent via an event id.` },
      { title: `Lock and fairness`, body: `Lineup lock is evaluated against server time at write, using a conditional update on the entry, so no client clock matters. Each player locks at his own game start in late-swap contests, so the lineup validator checks per-slot lock time. Entry submission uses idempotency keys to avoid double charging on retry.` },
      { title: `Settlement`, body: `After the final stats are confirmed by the provider and stat corrections close, a settlement job ranks entries, splits prize pools including ties, and writes ledger entries in a single transaction per contest. Prizes are paid through the wallet with idempotent keys, and the audit log makes disputes resolvable.` },
    ],
    tradeoffs: [`Real-time updates are exciting but costly; batching every few seconds cuts load`, `Provider speed and accuracy conflict: fast feeds get corrected later`, `Per-contest sorted sets give fast reads but multiply memory for many contests`],
    followUps: [`How do you handle a stat correction after payouts?`, `How would you detect multi-accounting and collusion?`, `How do you scale a snake draft with 12 users and a 60 second timer across millions of drafts?`] }),

  hld({ category, slug: `live-sports-scores`, title: `Design a Live Sports Scores Service`, difficulty: `Medium`, companies: [`ESPN`, `Sportradar`, `Google`, `The Athletic`], tags: [`live-data`, `push`, `cdn`, `fan-out`],
    summary: `Distribute near-real-time scores and play-by-play from official data feeds to tens of millions of followers with strong consistency across screens and no thundering herd at big moments.`,
    functional: [`Ingest feed events for many sports and leagues`, `Show live score, clock and play-by-play per game`, `Follow teams and receive push alerts for goals and final scores`, `Browse schedules, standings and box scores`, `Handle corrections and match status changes`],
    nonFunctional: [`Score visible to users within 3 seconds of the feed event`, `Global availability of 99.99 percent during major finals`, `Support 20M concurrent viewers of a single game`, `Monotonic updates: clients never see the score go backwards`],
    estimation: [`20M viewers polling every 5 s = 4M requests/s, absorbed by CDN with 1 s cache TTL`, `Origin sees 1 request per edge location per second per game: about 300 edges = 300 req/s`, `Push alert for a goal to 5M followers at 4 KB payload to push gateways = 20 GB burst, at 50k messages/s per sender worker needs 100 workers for a 1 minute spread`],
    api: [`GET /v1/games/{id}/live -> {version, score, clock, status}`, `GET /v1/games/{id}/plays?since=version`, `WS /v1/stream?games=1,2,3`, `PUT /v1/follows/{teamId}`],
    dataModel: [`game_state(game_id PK, version, score, period, clock, status)`, `play(game_id, seq, type, players, ts) append-only`, `follows(user_id, team_id) with reverse index team_id -> users for alerts`],
    diagram: `flowchart LR
  F[Official Data Feeds] --> IN[Feed Normalizer]
  IN --> SE[State Engine]
  SE --> GS[(Game State Store)]
  SE --> BUS[[Event Bus]]
  BUS --> PUSH[Push Alert Service]
  BUS --> WS[WebSocket Fanout]
  GS --> OR[Origin API]
  OR --> CDN[CDN Edge Cache]
  CDN --> APP[Mobile and Web Apps]`,
    deepDives: [
      { title: `Version-ordered state`, body: `Normalize each provider's format into a canonical event with a monotonically increasing version per game. The state engine applies events in order and ignores older versions, so duplicates and out-of-order feeds never roll back the score. Clients ask for changes since a version, which makes polling and reconnect cheap and idempotent.` },
      { title: `Fan-out strategy`, body: `Short-lived CDN caching with request coalescing collapses millions of polls into a few origin requests, while WebSocket or SSE channels serve users who need sub-second updates. Cache-control is tuned per game status, with a long TTL for finished games and 1 s for live ones. Push notifications use partitioned workers and are spread over time to avoid overloading the provider.` },
      { title: `Reliability of the data`, body: `Use two independent feeds where possible and a rules engine that flags disagreements, holding publication of a score change until it is confirmed or an operator resolves it for high-profile events. Corrections are published as new versions with a visible note instead of silent rewriting.` },
    ],
    tradeoffs: [`Pure push is instant but connection-heavy; CDN polling is cheaper but a few seconds slower`, `Waiting for a second feed to confirm adds delay but reduces false goals`, `Rich play-by-play detail raises storage and bandwidth costs`],
    followUps: [`How do you prevent spoilers when users watch a delayed broadcast?`, `How would you personalize notifications without sending too many?`, `How do you handle a feed outage in the middle of a final?`] }),

  hld({ category, slug: `betting-odds-engine`, title: `Design a Betting Odds Engine`, difficulty: `Hard`, companies: [`Bet365`, `DraftKings`, `Flutter`, `Kambi`], tags: [`odds`, `low-latency`, `risk`, `event-streaming`],
    summary: `Compute and publish live odds that react within milliseconds to game events and market exposure, while bet acceptance stays consistent with the displayed price and risk limits.`,
    functional: [`Ingest live event data and trading inputs`, `Compute and update odds for thousands of markets`, `Publish prices to clients and partners`, `Accept bets validated against current price and limits`, `Suspend markets automatically on key events`],
    nonFunctional: [`Price update to client under 500 ms from the event`, `Bet acceptance decision under 200 ms at p99`, `No bet accepted at a stale price or beyond liability limits`, `Full audit log of every price and bet for regulators`],
    estimation: [`5,000 live events x 50 markets = 250k active markets, each repricing about 1/s = 250k updates/s`, `Price update 100 B x 250k = 25 MB/s into the fan-out layer`, `Bets: 20k/s at peak x 300 B = 6 MB/s, 500 GB/day audit log`],
    api: [`WS subscribe {marketIds} receives {marketId, version, selections[{id, price}], status}`, `POST /v1/bets {marketId, selectionId, price, stake, priceVersion, idempotencyKey}`, `POST /v1/markets/{id}/suspend (trader or automatic)`, `GET /v1/exposure/{marketId}`],
    dataModel: [`market(market_id PK, event_id, version, status, selections[])`, `exposure(market_id, selection_id, liability) updated atomically per bet`, `bet(bet_id PK, user_id, market_id, price, stake, status, accepted_at)`, `price_history append-only for audit`],
    diagram: `flowchart LR
  FD[Live Data Feeds] --> PM[Pricing Model Service]
  TR[Trader Console] --> PM
  PM --> MS[(Market State Store)]
  PM --> BUS[[Price Stream]]
  BUS --> FAN[Client Fan-out Gateway]
  FAN --> CL[Clients]
  CL --> BET[Bet Acceptance Service]
  BET --> RK[Risk and Exposure Engine]
  RK --> MS
  BET --> AU[(Audit Log)]`,
    deepDives: [
      { title: `Pricing pipeline`, body: `A model converts event state and probabilities into prices plus a margin, then applies exposure-based adjustments so heavily backed outcomes move to rebalance risk. Markets are partitioned by event so one single-threaded actor owns all state for it, giving ordered updates without locks and predictable latency.` },
      { title: `Safe bet acceptance`, body: `A bet carries the price version it saw. The acceptance service checks that version against the market's current one and its status, then atomically reserves liability in the exposure store. If the price changed, it rejects with the new price or accepts within a small tolerance, and a deliberate short acceptance delay on live events protects against latency arbitrage from faster feeds.` },
      { title: `Suspension and audit`, body: `Specific events such as a goal or a red card trigger automatic suspension within milliseconds, before the new price is ready. All price changes and decisions are written to an immutable log with timestamps, so regulators and dispute handlers can reconstruct exactly what the user saw and what the system knew.` },
    ],
    tradeoffs: [`Faster price updates reduce arbitrage but increase load and flicker for users`, `Strict per-event single writer is simple and ordered but limits per-event throughput`, `Accept-with-tolerance improves conversion versus exact price match for safety`],
    followUps: [`How would you handle a feed that sends a goal 3 seconds late?`, `How do you enforce per-user and per-market limits across shards?`, `How do you test a pricing change before releasing it to production?`] }),

  hld({ category, slug: `election-voting-system`, title: `Design an Election Voting System`, difficulty: `Hard`, companies: [`Estonia e-Residency`, `Microsoft ElectionGuard`, `Voatz`, `Democracy Live`], tags: [`security`, `integrity`, `auditability`, `privacy`],
    summary: `Collect one vote per eligible voter while keeping ballots secret, results verifiable and the system resilient to fraud, outages and attack during a short, high-stakes window.`,
    functional: [`Authenticate eligible voters and prevent double voting`, `Cast a ballot that is encrypted and recorded`, `Voter receives a receipt to verify inclusion`, `Tally results and publish them with proofs`, `Administrators manage ballots and audit trails`],
    nonFunctional: [`Ballot secrecy: no link between voter identity and choice`, `Each eligible voter counts once, verifiable end-to-end`, `Availability through the voting window with graceful degradation`, `Tamper-evident append-only record, retained for legal audit period`],
    estimation: [`10M voters over a 12 hour window, peaks of 3x average = about 700 votes/s`, `Encrypted ballot with proof about 5 KB x 10M = 50 GB total`, `Verification lookups: 10% of voters check receipts = 1M queries, trivial for a read replica`],
    api: [`POST /v1/auth/credential {identityProof} -> {anonymousToken}`, `POST /v1/ballots {anonymousToken, encryptedBallot, proof} -> {receiptHash}`, `GET /v1/bulletin?from= (public append-only list)`, `GET /v1/verify/{receiptHash}`],
    dataModel: [`eligibility(voter_id PK, status issued/unissued) separate from ballots`, `credential_issued(token_hash PK, used_at) with no voter id`, `bulletin_board(seq PK, ballot_hash, encrypted_ballot, prev_hash) hash chained`],
    diagram: `flowchart LR
  V[Voter Device] --> ID[Identity and Eligibility Service]
  ID --> EL[(Eligibility Registry)]
  ID --> TK[Anonymous Credential Issuer]
  TK --> V
  V --> BC[Ballot Submission Service]
  BC --> BB[(Hash Chained Bulletin Board)]
  BB --> AU[Independent Auditors]
  BB --> TL[Threshold Tally Trustees]
  TL --> RS[Published Results and Proofs]`,
    deepDives: [
      { title: `Separating identity from the ballot`, body: `Identity is checked once to issue a single-use anonymous credential, using blind signatures so the issuer cannot link the token to the later ballot. The ballot service sees only a valid token and an encrypted ballot, never who the voter is, and marks the token used atomically to stop double voting.` },
      { title: `End-to-end verifiability`, body: `Ballots are encrypted with a homomorphic scheme and carry zero-knowledge proofs that they are well formed. Each voter gets a receipt hash and can find it on a public hash-chained bulletin board, and trustees decrypt only the aggregated tally using threshold keys, so no single party can read individual votes. Anyone can verify the proofs.` },
      { title: `Resilience and threats`, body: `Defend against DDoS with scrubbing and rate limits that do not block eligible voters, queue ballots durably and extend the window if an outage occurs. Device compromise is mitigated by a verification step on a second channel, and paper-based risk-limiting audits remain the ultimate check where used. Honest caveat: online voting is controversial, and this design assumes a legal framework permitting it.` },
    ],
    tradeoffs: [`Strong anonymity versus coercion resistance: receipts may enable vote buying`, `Online convenience versus the weaker trust model of unmanaged voter devices`, `Public bulletin board improves transparency but must not leak metadata`],
    followUps: [`How would you let a voter recast a ballot to resist coercion?`, `How do you recover if one trustee loses their key share?`, `What would a risk-limiting audit add to this design?`] }),

  hld({ category, slug: `online-judge`, title: `Design an Online Judge`, difficulty: `Medium`, companies: [`LeetCode`, `Codeforces`, `HackerRank`, `Google`], tags: [`queue`, `sandbox`, `contests`, `scoring`],
    summary: `Accept code submissions in many languages, run them against hidden tests under strict limits and return verdicts fast, including during contest spikes when thousands submit in the same minute.`,
    functional: [`Browse problems and submit code in multiple languages`, `Run against test cases with time and memory limits`, `Return verdicts such as accepted, wrong answer, time limit`, `Contests with live scoreboard and penalty rules`, `Plagiarism detection and submission history`],
    nonFunctional: [`Verdict within 5 seconds for typical submissions at p95`, `Sandbox isolation: no escape or cross-submission interference`, `Deterministic verdicts, with same code giving same result`, `Handle a 20x spike at contest start without losing submissions`],
    estimation: [`Contest: 20k participants, each submits once per 3 min on average = 110 submissions/s, spike 500/s`, `Each submission runs 30 tests x 0.5 s = 15 s of CPU; 500/s x 15 s = 7,500 cores to clear in real time, or queueing delay of seconds on 2,000 cores`, `Submission storage 5 KB code x 100M/year = 500 GB per year`],
    api: [`POST /v1/problems/{id}/submissions {lang, code} -> {submissionId}`, `GET /v1/submissions/{id} -> {status, verdict, time, memory, failedTest}`, `GET /v1/contests/{id}/scoreboard`, `GET /v1/problems/{id}`],
    dataModel: [`submission(submission_id PK, user_id, problem_id, lang, code_ref, verdict, runtime_ms, memory_kb, ts)`, `problem(problem_id PK, statement, limits, checker, tests_blob_ref)`, `scoreboard(contest_id, user_id, solved, penalty) in Redis sorted set`],
    diagram: `flowchart LR
  U[User] --> API[Web and Submission API]
  API --> SDB[(Submission Store)]
  API --> Q[[Judge Queue by Priority]]
  Q --> W1[Judge Worker]
  Q --> W2[Judge Worker]
  W1 --> SB[Sandbox Runtime]
  W1 --> TC[(Test Case Cache and Blob Store)]
  W1 --> RES[[Verdict Events]]
  RES --> SDB
  RES --> SCB[Scoreboard Service]`,
    deepDives: [
      { title: `Queueing and workers`, body: `The API persists the submission before enqueueing it, so a worker crash only causes a retry. Workers pull jobs with a visibility timeout and run all test cases, stopping early on first failure to save CPU. Separate priority queues keep contest submissions ahead of practice ones, and autoscaling targets queue wait time rather than CPU.` },
      { title: `Deterministic grading`, body: `Verdicts depend on measured time, which varies across noisy machines. Pin each judge to dedicated cores, disable turbo and use CPU time not wall time, with a safety multiplier and a rerun for borderline time-limit results. Custom checkers handle problems with multiple valid answers, and test data is cached locally on workers keyed by hash.` },
      { title: `Scoreboard`, body: `Scoring rules like ICPC penalty are computed incrementally on each verdict event and stored in a sorted set keyed by solved count and penalty. During the final hour contests often freeze the public board and reveal at the end, so the service keeps both a frozen and a live view.` },
    ],
    tradeoffs: [`Dedicated cores give fair timing but cost more than shared containers`, `Stop-on-first-failure saves compute but hides which later tests fail`, `Fine-grained languages and toolchains broaden appeal but enlarge the sandbox attack surface`],
    followUps: [`How do you stop a submission that forks 10,000 processes?`, `How would you rejudge one problem after fixing a bad test?`, `How do you detect plagiarism across a contest?`],
    twists: [{ text: `Contest starts and the queue wait hits 2 minutes. What do you do?`, hint: `Pre-scale before the start, shed practice traffic, and show queued status so users do not resubmit.` }] }),

  hld({ category, slug: `code-execution-sandbox`, title: `Design a Code Execution Sandbox`, difficulty: `Hard`, companies: [`AWS Lambda`, `Replit`, `Google`, `Cloudflare`], tags: [`isolation`, `microvm`, `security`, `cold-start`],
    summary: `Run untrusted code from many tenants safely on shared hardware with strict CPU, memory, network and time limits, while keeping startup latency low and utilization high.`,
    functional: [`Submit code and inputs and receive output and exit status`, `Enforce CPU, memory, disk, process and time limits`, `Restrict or proxy network access`, `Support multiple language runtimes and packages`, `Stream logs and allow cancellation`],
    nonFunctional: [`Cold start under 500 ms, warm start under 50 ms`, `Strong isolation: no escape, no cross-tenant data access`, `Resource limits enforced with no noisy-neighbour impact`, `99.9 percent of executions return a result or clear limit error`],
    estimation: [`5,000 executions/s, average 2 s = 10,000 concurrent sandboxes`, `Each needs 256 MB, total 2.5 TB RAM; on 64 GB hosts with 80 percent usable that is about 50 hosts`, `Logs 10 KB per run x 5,000/s = 50 MB/s, about 4.3 TB/day before TTL`],
    api: [`POST /v1/executions {runtime, files[], stdin, limits{cpu, memMb, timeoutMs}} -> {executionId}`, `GET /v1/executions/{id} -> {status, stdout, stderr, exitCode, usage}`, `GET /v1/executions/{id}/logs stream`, `DELETE /v1/executions/{id}`],
    dataModel: [`execution(execution_id PK, tenant, runtime, state, started_at, ended_at, usage)`, `runtime_image(runtime_id, version, rootfs_ref, snapshot_ref)`, `host(host_id, free_slots, warm_pool[])`],
    diagram: `flowchart LR
  T[Tenant API Call] --> GW[Execution Gateway]
  GW --> SCH[Scheduler]
  SCH --> HP[(Host and Warm Pool Registry)]
  SCH --> AG[Host Agent]
  AG --> VM[MicroVM Sandbox]
  VM --> NP[Egress Proxy Policy]
  AG --> SN[(Runtime Snapshot Store)]
  AG --> LG[[Log Stream]]
  LG --> GW`,
    deepDives: [
      { title: `Isolation layers`, body: `Plain containers share a kernel, so a kernel exploit breaks isolation. Use lightweight microVMs with hardware virtualization for a separate kernel per execution, or a user-space kernel like gVisor as a cheaper middle ground. Add seccomp syscall filters, a read-only root filesystem, no privileged capabilities, and run the process as an unprivileged user inside the sandbox.` },
      { title: `Fast startup`, body: `Boot once, load the language runtime, then snapshot memory and restore copies on demand, copy-on-write, to cut cold start to milliseconds. Keep a warm pool per popular runtime sized by recent demand. Package installs are served from a read-only cache layered into the filesystem to avoid network fetches.` },
      { title: `Limits and abuse`, body: `Enforce CPU time through cgroups with hard quotas, memory with OOM kill and wall-clock timeouts from the agent, plus limits on processes and file descriptors to stop fork bombs. Egress goes through a policy proxy with allowlists and rate limits so sandboxes cannot be used for scanning or crypto mining, and anomalous usage triggers tenant throttling.` },
    ],
    tradeoffs: [`MicroVMs give strongest isolation but cost more memory and startup than containers`, `Reusing warm sandboxes is faster but risks state leaking across invocations, so reuse only within one tenant`, `Allowing network enables real programs but raises abuse risk`],
    followUps: [`How would you let sandboxes keep state between calls safely?`, `How do you patch the hypervisor across the fleet without killing long runs?`, `How do you meter usage accurately for billing?`] }),

  hld({ category, slug: `exam-proctoring`, title: `Design an Online Exam Proctoring System`, difficulty: `Medium`, companies: [`Proctorio`, `ProctorU`, `Pearson`, `Examity`], tags: [`video`, `ml-detection`, `privacy`, `reliability`],
    summary: `Monitor thousands of test takers at once through webcam, screen and browser signals, flag suspicious behaviour for human review and protect privacy and exam integrity under flaky home networks.`,
    functional: [`Verify identity before the exam`, `Record webcam, microphone and screen during the exam`, `Detect suspicious events such as multiple faces, tab switch or phone`, `Live proctor can view and intervene`, `Review flagged sessions and produce an integrity report`],
    nonFunctional: [`Exam never interrupted by upload hiccups: local buffering and resume`, `Flag latency under 10 seconds for live intervention`, `Recording encrypted at rest and in transit, retained per policy`, `Support 50k concurrent test takers on exam day`],
    estimation: [`50k concurrent x 500 kbps webcam + 300 kbps screen = 40 Gbps ingest`, `2-hour exam at 800 kbps = 720 MB per session; 50k sessions = 36 TB per exam day`, `ML inference on 1 frame/s per user = 50k frames/s; at 200 frames/s per GPU needs 250 GPUs, or sample adaptively`],
    api: [`POST /v1/sessions {examId, idDocumentRef}`, `PUT /v1/sessions/{id}/chunks/{n} (resumable video chunk)`, `POST /v1/sessions/{id}/events {type, ts, meta}`, `GET /v1/reviews?status=flagged`],
    dataModel: [`session(session_id PK, exam_id, user_id, status, risk_score)`, `chunk(session_id, n, blob_ref, hash, uploaded_at)`, `flag(session_id, ts, type, confidence, reviewer_decision)`],
    diagram: `flowchart LR
  C[Test Taker Browser] --> ING[Chunk Upload Gateway]
  C --> EV[Event Collector]
  ING --> OS[(Encrypted Object Store)]
  ING --> ML[Frame Sampling and ML Detectors]
  EV --> RS[Rules Engine]
  ML --> RS
  RS --> FL[(Flags and Risk Score)]
  FL --> LP[Live Proctor Console]
  FL --> RV[Review Queue]
  OS --> RV`,
    deepDives: [
      { title: `Resilient capture`, body: `The client records in small chunks to local storage and uploads them with resumable requests, so a dropped connection pauses upload but never the exam. Time-aligned event logs of focus loss, copy attempts and window changes are batched and replayed. If the network is dead for too long, the exam is marked for manual review instead of auto-failing the student.` },
      { title: `Detection and false positives`, body: `Cheap on-device checks such as face count and gaze run first and send only suspicious frames to server-side models. Because ML is biased and error-prone, e.g. across skin tones and for disabled test takers, flags only raise a risk score; a human reviewer always makes the decision, and reviewers see short clips around the flagged time.` },
      { title: `Privacy and compliance`, body: `Recordings include homes and sometimes children, so collect the minimum, encrypt per session with envelope keys, restrict reviewer access with audit logs, and delete on a schedule. Make the monitoring scope clear before consent and provide accommodations for those who cannot use camera-based monitoring.` },
    ],
    tradeoffs: [`More invasive monitoring deters cheating but harms privacy and trust`, `Real-time ML is responsive but costly versus post-exam batch analysis`, `Lockdown browsers improve control but break on user machines`],
    followUps: [`How do you handle a student whose camera fails mid-exam?`, `How would you reduce false flags for students with disabilities?`, `How do you scale review when 5 percent of 50k sessions are flagged?`] }),

  hld({ category, slug: `ebook-reading-sync`, title: `Design an E-book Reading Sync Service`, difficulty: `Easy`, companies: [`Amazon Kindle`, `Apple Books`, `Kobo`, `Google Play Books`], tags: [`sync`, `offline`, `drm`, `cdn`],
    summary: `Sync reading position, highlights and library across phones, tablets and e-readers with offline reading, DRM-protected downloads and sensible conflict resolution.`,
    functional: [`Library with purchased and sideloaded books`, `Download books for offline reading with DRM`, `Sync last read position across devices`, `Sync highlights, notes and bookmarks`, `Prompt when another device is further ahead`],
    nonFunctional: [`Position sync visible on other devices within 5 seconds when online`, `Offline edits merge without data loss on reconnect`, `Book download resumable and served from CDN`, `Availability of 99.9 percent; reading itself works fully offline`],
    estimation: [`50M users, 20% read daily = 10M; position update every 30 s of reading for 30 min = 60 updates, batching to 1 per minute = 30 per user = 300M/day, about 3.5k/s`, `Position record 100 B, 100M users x 50 books = 500 GB`, `Book files 3 MB average, 5M downloads/day = 15 TB/day via CDN`],
    api: [`PUT /v1/books/{id}/position {locator, deviceId, ts, version}`, `GET /v1/sync?since=cursor -> {changes[]}`, `POST /v1/books/{id}/annotations`, `GET /v1/books/{id}/download-url (signed, DRM license)`],
    dataModel: [`position(user_id, book_id PK, locator, percent, device_id, version, updated_at)`, `annotation(user_id, book_id, annotation_id, locator, text, deleted, updated_at)`, `library(user_id, book_id, source, acquired_at)`],
    diagram: `flowchart LR
  D1[Phone Reader] --> API[Sync API]
  D2[E-reader] --> API
  API --> PS[(Position and Annotation Store)]
  API --> LB[(Library Store)]
  API --> LIC[DRM License Service]
  D1 --> CDN[CDN Book Files]
  CDN --> OS[(Encrypted Book Storage)]
  PS --> PN[[Sync Notifications]]
  PN --> D2`,
    deepDives: [
      { title: `Device-independent positions`, body: `Page numbers differ per font and screen, so store a locator such as a content chapter id plus character offset or a CFI, and convert back to a page locally. Show a prompt like continue from page 212 on your other device if the remote position is meaningfully ahead, instead of silently jumping.` },
      { title: `Change-based sync`, body: `Annotations are syncd via a per-user change log with a cursor: devices pull everything after their last cursor. Each item has a version and a tombstone for deletion, and merges are per item with last-writer-wins on position and union on highlights, so offline edits on two devices both survive.` },
      { title: `DRM and downloads`, body: `Books are encrypted per title; the license service issues a device-bound key after checking entitlement and device count. Files are chunked and served from CDN with signed URLs, with range requests so a failed download resumes. Sideloaded books skip DRM and are scoped to the user's private storage.` },
    ],
    tradeoffs: [`Last-writer-wins on position is simple but may jump users backwards`, `Strong DRM reduces piracy but harms legitimate offline use and portability`, `Syncing position very frequently improves handoff but wastes battery`],
    followUps: [`How would you handle a book updated by the publisher after purchase?`, `How do you let a family share a library with separate reading positions?`, `How would you add full-text search across a user's library?`] }),

  hld({ category, slug: `music-recognition`, title: `Design a Music Recognition Service`, difficulty: `Hard`, companies: [`Shazam`, `SoundHound`, `Google`, `Apple`], tags: [`audio-fingerprint`, `hashing`, `indexing`, `signal-processing`],
    summary: `Identify a song from a few seconds of noisy microphone audio by matching compact fingerprints against an index of tens of millions of tracks within a second or two.`,
    functional: [`Client records a short audio snippet and sends a fingerprint`, `Service returns the best matching track with confidence`, `Ingest new tracks into the index`, `Return metadata and streaming links`, `Handle no-match gracefully`],
    nonFunctional: [`End-to-end result under 2 seconds at p95`, `Recognition accuracy above 95 percent for 5 s clips with moderate noise`, `Index updated with new releases within hours`, `Handle 20k queries/s at peak`],
    estimation: [`50M tracks x 240 s each; at 10 landmarks/s with 5 hashes each = 12k hashes per track, 50M x 12k = 600B hashes`, `Each hash entry 8 B (track id 4 B + time offset 4 B) = 4.8 TB index, shardable by hash`, `Query clip 5 s = 250 hashes; 20k queries/s x 250 = 5M hash lookups/s across shards`],
    api: [`POST /v1/identify {fingerprintHashes[{hash, timeOffset}], sampleRate}`, `GET /v1/tracks/{id}`, `POST /v1/admin/tracks (ingest audio and metadata)`, `POST /v1/feedback {queryId, correctTrackId}`],
    dataModel: [`fingerprint_index: hash (32 bit) -> list of (track_id, time_offset) sharded by hash range`, `track(track_id PK, title, artist, album, duration, isrc)`, `query_log(query_id, hashes_count, result, confidence, ts)`],
    diagram: `flowchart LR
  M[Mobile Client] -->|spectrogram peaks hashed on device| API[Identify API]
  API --> LK[Index Lookup Router]
  LK --> S1[Index Shard 1]
  LK --> S2[Index Shard 2]
  LK --> S3[Index Shard N]
  S1 --> SC[Alignment Scorer]
  S2 --> SC
  S3 --> SC
  SC --> MD[(Track Metadata)]
  ING[Track Ingest Pipeline] --> S1`,
    deepDives: [
      { title: `Fingerprinting`, body: `Convert audio to a spectrogram, pick time-frequency peaks that are robust to noise and compression, and hash pairs of nearby peaks as frequency 1, frequency 2 and the time delta. Pair hashes are far more distinctive than single peaks while staying small. Computing them on the phone sends a few KB instead of audio, which saves bandwidth and avoids shipping raw recordings.` },
      { title: `Matching by time alignment`, body: `For each query hash, fetch matching (track, offset) entries, then count votes for each track by the difference between the track offset and the query offset. A true match produces a sharp spike at one consistent offset difference, while random collisions spread out. Thresholding the spike height gives the confidence and rejects non-matches.` },
      { title: `Index scaling`, body: `Shard the inverted index by hash so a query fans out to all shards and merges the top candidates. Keep hot shards in memory and compress posting lists. Very common hashes are dropped or capped, since they cost the most reads and discriminate the least. New tracks are ingested into a small delta index that is merged into the main one periodically.` },
    ],
    tradeoffs: [`More hashes per clip improve accuracy in noise but increase lookup cost`, `On-device fingerprinting saves bandwidth and privacy but needs consistent code across platforms`, `Small delta index gives fresh results but costs an extra query path`],
    followUps: [`How would you recognize a song someone is humming?`, `How do you handle remixes and live versions of the same song?`, `How do you identify multiple songs in a long DJ mix?`] }),

  hld({ category, slug: `translation-service`, title: `Design a Machine Translation Service`, difficulty: `Medium`, companies: [`Google`, `DeepL`, `Microsoft`, `Meta`], tags: [`nlp`, `model-serving`, `caching`, `batching`],
    summary: `Serve neural translation across many language pairs at high volume with low latency, cost-efficient GPU use and quality controls such as glossaries and language detection.`,
    functional: [`Translate text between supported language pairs`, `Auto-detect the source language`, `Document translation preserving formatting`, `Custom glossaries and domain adaptation`, `Batch API for large jobs`],
    nonFunctional: [`Short text latency under 300 ms at p95`, `Throughput of 100k requests/s peak`, `Quality: preserve placeholders, numbers and markup`, `Data privacy: customer text not used for training unless opted in`],
    estimation: [`100k req/s x 200 chars = 20 MB/s input, about 50 tokens per request = 5M tokens/s`, `A GPU serving a mid-size model at 5k tokens/s batched needs 1,000 GPUs; a translation cache hit rate of 30 percent cuts that to about 700`, `Cache: 1B distinct short segments x 300 B = 300 GB in a distributed cache`],
    api: [`POST /v1/translate {texts[], source?, target, glossaryId?, format}`, `POST /v1/detect {text}`, `POST /v1/documents {fileRef, target} -> {jobId}`, `PUT /v1/glossaries/{id}`],
    dataModel: [`translation_cache(hash(source_text, src, tgt, glossary_version) PK) -> translated_text, model_version`, `glossary(glossary_id PK, owner, src, tgt, entries[])`, `job(job_id PK, status, input_ref, output_ref)`],
    diagram: `flowchart LR
  C[Client] --> GW[API Gateway]
  GW --> LD[Language Detector]
  GW --> CA[(Translation Cache)]
  GW --> RT[Model Router]
  RT --> BQ[[Per Model Batch Queue]]
  BQ --> GP[GPU Inference Pool]
  GP --> PP[Post Processing and Glossary]
  PP --> CA
  PP --> C
  DOC[Document Worker] --> GW`,
    deepDives: [
      { title: `Model topology and routing`, body: `Serving a model per pair means thousands of models, so most traffic goes to a few multilingual or pivot models and rare pairs are loaded on demand or routed through English. The router maps (source, target) to a model and version, and tracks per-model queue depth for autoscaling and canarying new models.` },
      { title: `Dynamic batching`, body: `GPUs are efficient only with batches, so requests are gathered for a few milliseconds and grouped by similar length to reduce padding. A batch deadline of about 20 ms bounds added latency. Beam search settings and quantization, such as int8 weights, trade a bit of quality for throughput and are tuned per tier.` },
      { title: `Formatting and glossaries`, body: `For HTML or documents, extract text segments, replace tags and variables with placeholders, translate, then restore them, validating that the counts match. Glossaries are applied by constrained decoding or placeholder substitution, and the cache key includes the glossary version so edits do not return stale terms.` },
    ],
    tradeoffs: [`Bigger models give quality but cost and latency; distill for popular pairs`, `Aggressive caching saves money but needs careful keys and privacy scoping per tenant`, `Pivoting through English loses nuance for rare pairs but avoids N-squared models`],
    followUps: [`How do you roll out a new model version safely and measure quality?`, `How would you support real-time translation of live captions?`, `How do you handle very long documents that exceed the model context?`] }),

  hld({ category, slug: `speech-to-text-pipeline`, title: `Design a Speech-to-Text Pipeline`, difficulty: `Hard`, companies: [`Google`, `Amazon`, `Otter.ai`, `Microsoft`], tags: [`asr`, `streaming`, `gpu`, `diarization`],
    summary: `Transcribe both live audio streams and uploaded recordings with low latency partial results, accurate final transcripts, speaker labels and efficient GPU utilization.`,
    functional: [`Streaming transcription with partial and final results`, `Batch transcription of uploaded audio files`, `Speaker diarization and timestamps`, `Custom vocabulary and punctuation`, `Multiple languages with auto detection`],
    nonFunctional: [`Streaming partial results under 300 ms after speech`, `Word error rate target below 8 percent on clean speech`, `Batch job completes in under 0.25x audio duration`, `Support 50k concurrent audio streams`],
    estimation: [`50k streams x 16 kHz 16-bit mono = 256 kbps each = 12.8 Gbps ingress, or 1.6 GB/s`, `Streaming GPU handles about 200 concurrent streams, so 50k / 200 = 250 GPUs`, `Batch: 1M hours/day of audio at 50x realtime per GPU = 20k GPU-hours/24 = about 830 GPUs`],
    api: [`WS /v1/stream {config{lang, sampleRate, vocab}} sends audio frames, receives {partial|final, text, words[], tStart, tEnd}`, `POST /v1/jobs {audioUrl, diarize, lang} -> {jobId}`, `GET /v1/jobs/{id}`, `PUT /v1/vocabularies/{id}`],
    dataModel: [`job(job_id PK, tenant, audio_ref, status, duration, lang)`, `transcript(job_id PK, segments[{speaker, start, end, text, confidence}])`, `vocabulary(vocab_id PK, tenant, phrases[], boosts[])`],
    diagram: `flowchart LR
  C[Audio Client] -->|stream| GW[Streaming Gateway]
  GW --> VAD[Voice Activity Detection]
  VAD --> AS[Streaming ASR GPU Pool]
  AS --> PP[Punctuation and Formatting]
  PP --> C
  UP[Upload API] --> OS[(Audio Object Store)]
  OS --> Q[[Batch Job Queue]]
  Q --> BA[Batch ASR and Diarization Workers]
  BA --> TS[(Transcript Store)]`,
    deepDives: [
      { title: `Streaming inference`, body: `The audio is split into small chunks, about 100 to 200 ms, and fed to a streaming model that keeps hidden state between chunks; the stream is pinned to one GPU worker to hold that state. Partial hypotheses are emitted quickly and revised, and an endpointing detector decides when an utterance ends so a final result with punctuation is produced.` },
      { title: `Batch efficiency`, body: `Voice activity detection removes silence and splits long audio into segments that can be transcribed in parallel, then stitched back with overlap and timestamp correction. Batching segments of similar length on a GPU yields much higher throughput than real-time streaming, so batch jobs use cheaper, preemptible capacity and are retried per segment on failure.` },
      { title: `Diarization and customization`, body: `Speaker diarization computes speaker embeddings per segment and clusters them, then aligns speaker turns with word timestamps. Custom vocabulary is applied by boosting phrases in the decoder or biasing a language model, which fixes names and product terms without retraining.` },
    ],
    tradeoffs: [`Lower latency uses smaller chunks and a less accurate context; final pass rescoring fixes accuracy`, `Pinning streams to GPUs holds state but complicates failover (client must resend audio)`, `Large models improve accuracy but raise cost per audio hour`],
    followUps: [`How do you recover a stream when a GPU worker dies mid-call?`, `How would you handle overlapping speakers and noisy call centre audio?`, `How do you evaluate model quality in production without ground truth?`] }),

  hld({ category, slug: `document-ocr-pipeline`, title: `Design a Document OCR Pipeline`, difficulty: `Medium`, companies: [`Google`, `Amazon`, `Adobe`, `ABBYY`], tags: [`ocr`, `pipeline`, `batch`, `ml-inference`],
    summary: `Convert millions of scanned documents and images into searchable text and structured fields, with robust handling of messy inputs, retries and human review for low-confidence results.`,
    functional: [`Upload PDFs and images, single or in bulk`, `Preprocess pages and detect layout`, `Recognize text with positions and confidence`, `Extract key fields and tables for known document types`, `Route low-confidence results for human review`],
    nonFunctional: [`Single-page result under 5 seconds p95; large batches finish in hours`, `Character accuracy above 98 percent on clean scans`, `Idempotent, resumable processing of multi-hundred-page files`, `Document privacy: encrypted storage, tenant isolation, retention controls`],
    estimation: [`10M pages/day = 115 pages/s average, 500/s at peak`, `At 2 pages/s per GPU worker plus CPU preprocessing, 500 / 2 = 250 workers at peak`, `Storage: page image 300 KB + text and layout JSON 20 KB = 3.2 TB/day, 1.2 PB/year before lifecycle tiering`],
    api: [`POST /v1/documents {fileRef, docType?, callbackUrl} -> {docId}`, `GET /v1/documents/{id} -> {status, pages[], fields{}}`, `POST /v1/documents/{id}/corrections {fieldId, value}`, `GET /v1/review-tasks?queue=`],
    dataModel: [`document(doc_id PK, tenant, status, page_count, doc_type, created_at)`, `page(doc_id, page_no PK, image_ref, text_ref, confidence, status)`, `field(doc_id, field_id, name, value, confidence, bbox, reviewed)`],
    diagram: `flowchart LR
  U[Upload Client] --> API[Ingest API]
  API --> OS[(Document Object Store)]
  API --> Q[[Page Job Queue]]
  Q --> PRE[Preprocess Deskew and Denoise]
  PRE --> LAY[Layout Detection]
  LAY --> OCR[OCR Inference GPU]
  OCR --> EX[Field and Table Extraction]
  EX --> DB[(Results Store)]
  EX --> HR[Human Review Queue]
  DB --> IDX[Search Index]`,
    deepDives: [
      { title: `Page-level pipeline`, body: `Split documents into pages and process each as an independent job, so a 500-page PDF parallelizes across workers and a single bad page does not fail the whole file. A coordinator tracks page states and marks the document complete when all pages finish. Retries are per page and each stage writes outputs keyed by doc and page, making reprocessing idempotent.` },
      { title: `Quality via preprocessing and confidence`, body: `Deskewing, denoising, binarization and resolution normalization often improve accuracy more than a better model. Each word has a confidence; fields below a threshold, or failing validation such as a checksum, date or total mismatch, go to human review. Reviewer corrections feed a labelled set for retraining.` },
      { title: `Layout and structure`, body: `A layout model segments pages into regions like headers, paragraphs and tables, giving reading order and letting tables be reconstructed into rows and cells. For known forms, template or key-value models extract named fields. Output keeps bounding boxes so UIs can highlight the source of each value.` },
    ],
    tradeoffs: [`GPU OCR is accurate but costly; route clean typed text to cheaper CPU engines`, `Human review improves quality but adds latency and cost, so tune thresholds by risk`, `Generic extraction is flexible but less accurate than per-document-type models`],
    followUps: [`How do you handle handwriting and multi-language pages?`, `How would you redact sensitive fields before storing text?`, `How do you measure and regress accuracy when you upgrade the OCR model?`] }),

  hld({ category, slug: `image-search`, title: `Design an Image Search Engine`, difficulty: `Hard`, companies: [`Google`, `Pinterest`, `Bing`, `Shutterstock`], tags: [`embeddings`, `ann-index`, `crawling`, `ranking`],
    summary: `Index billions of images and return relevant results for text or image queries in under 200 ms, combining crawling, visual embeddings, approximate nearest neighbour search and quality ranking.`,
    functional: [`Search images by text query`, `Search by uploading an image (visual similarity)`, `Filters for size, color, license and safe search`, `Crawl and index new images continuously`, `Show source page and attribution`],
    nonFunctional: [`Query latency under 200 ms at p95`, `Recall at 10 of candidate retrieval above 90 percent against exact search`, `Index freshness: new images searchable within hours`, `Safe search filter blocks explicit content by default`],
    estimation: [`10B images x 512-dim float16 embedding = 1 KB each = 10 TB of vectors; with product quantization to 64 B = 640 GB`, `Query load 20k QPS; each ANN shard handles about 500 QPS, so 40 replicas of each shard group, with 640 GB over 20 shards`, `Crawl 100M new images/day = 1,150/s x 200 KB download = 230 MB/s`],
    api: [`GET /v1/search?q=&filters=&page=`, `POST /v1/search/by-image {imageBytes}`, `GET /v1/images/{id} -> {url, sourcePage, license, dims}`, `POST /v1/admin/reindex {sourceUrl}`],
    dataModel: [`image(image_id PK, url, source_page, hash, width, height, license, nsfw_score, quality_score)`, `embedding(image_id PK, vector, model_version)`, `text_index: term -> posting list of (image_id, field weights) from alt text and page context`],
    diagram: `flowchart LR
  CR[Crawler] --> IP[Image Processing Pipeline]
  IP --> EM[Embedding Model]
  IP --> CL[Dedup and Safety Classifier]
  EM --> VI[(Vector ANN Index Shards)]
  CL --> MD[(Image Metadata Store)]
  IP --> TI[(Text Inverted Index)]
  Q[User Query] --> QS[Query Service]
  QS --> VI
  QS --> TI
  QS --> RK[Ranker]
  RK --> MD`,
    deepDives: [
      { title: `Two retrieval paths`, body: `Text queries use an inverted index over alt text, surrounding page text and anchor text, and also encode the query with a text tower of a joint image-text embedding model to search the vector index. Results from both paths are merged, and a learned ranker rescoring the top few hundred uses relevance, image quality, page authority and click feedback.` },
      { title: `ANN index at scale`, body: `Exact search over billions of vectors is too slow, so use an approximate index like IVF with product quantization or a graph index such as HNSW. Shard by vector cluster or random hash; query all shards and merge top-k. Compression to 64 B per vector keeps data in memory, and a final rerank with full-precision vectors restores accuracy for the top candidates.` },
      { title: `Dedup, freshness and safety`, body: `Perceptual hashes cluster near-duplicates so results are not ten copies of one picture, keeping the highest quality version and pointing to all source pages. New images land in a small real-time index merged into the large static index periodically. A classifier scores explicit content and the query service filters it by default.` },
    ],
    tradeoffs: [`Higher ANN recall costs more latency and memory`, `Joint embeddings give semantic search but can miss exact keywords, so hybrid retrieval wins`, `Aggressive dedup improves diversity but may hide legitimate originals`],
    followUps: [`How do you re-embed 10 billion images when the model changes?`, `How do you handle copyright and takedown requests?`, `How would you personalize results without hurting privacy?`] }),

  hld({ category, slug: `ai-image-generation-service`, title: `Design an AI Image Generation Service`, difficulty: `Hard`, companies: [`OpenAI`, `Midjourney`, `Stability AI`, `Adobe`], tags: [`diffusion`, `gpu-scheduling`, `queues`, `content-safety`],
    summary: `Turn text prompts into images using GPU-heavy diffusion models, with fair queueing, quota and billing controls, safety filtering and good utilization under bursty demand.`,
    functional: [`Submit a prompt with parameters such as size, style and seed`, `Generate one or more images asynchronously with progress`, `Image-to-image, upscaling and variations`, `Gallery with history and sharing`, `Prompt and output safety moderation`],
    nonFunctional: [`Median generation time under 10 seconds, p95 under 30 seconds`, `GPU utilization above 75 percent`, `Safety checks before and after generation with under 1 percent unsafe content leakage target`, `Fair usage: per-user quotas and priority by plan`],
    estimation: [`2M images/day = 23/s average, 100/s peak`, `One image takes about 4 GPU-seconds, so 100/s x 4 s = 400 GPUs at peak`, `Image 1.5 MB PNG, 2M/day = 3 TB/day to object storage; thumbnails add about 5 percent`],
    api: [`POST /v1/generations {prompt, negativePrompt, size, count, seed, style} -> {generationId}`, `GET /v1/generations/{id} -> {status, progress, images[]}`, `POST /v1/images/{id}/upscale`, `GET /v1/gallery?cursor=`],
    dataModel: [`generation(generation_id PK, user_id, prompt_hash, params, status, gpu_seconds, created_at)`, `image(image_id PK, generation_id, object_ref, nsfw_score, watermark_id)`, `quota(user_id PK, plan, credits_remaining, reset_at)`],
    diagram: `flowchart LR
  U[User] --> API[Generation API]
  API --> PF[Prompt Safety Filter]
  PF --> QT[Quota and Billing Check]
  QT --> Q[[Priority Job Queue]]
  Q --> SC[GPU Scheduler]
  SC --> G[GPU Worker Pool]
  G --> OF[Output Safety Classifier]
  OF --> OS[(Object Storage and CDN)]
  OF --> DB[(Generation Metadata)]
  DB --> U`,
    deepDives: [
      { title: `GPU scheduling`, body: `Jobs are queued by plan priority with aging so free users still finish. Loading a large model takes seconds, so workers stay loaded with a model and the scheduler routes jobs to workers that already hold it. Batch jobs of the same resolution together to raise throughput, and scale on queue wait time with a floor of warm GPUs to absorb bursts.` },
      { title: `Safety and provenance`, body: `Check prompts with a text classifier and blocklist, then classify the output image since benign prompts can yield unsafe images. Block known-person likenesses and protected content as policy requires, and embed an invisible watermark and signed metadata for provenance. Rejections return a clear reason, and borderline cases go to human review.` },
      { title: `Reliability and cost`, body: `GPU workers are preemptible, so jobs are idempotent with retries and progress checkpoints; long upscales are chunked. Cache nothing across users by prompt because seeds and personalization differ, but cache model weights on local NVMe. Credits are reserved at submission and settled on completion or refunded on failure.` },
    ],
    tradeoffs: [`More diffusion steps give quality but linear GPU cost; use fewer steps with distilled models for preview`, `Pre- and post-generation moderation adds latency and cost but is needed for safety`, `Sharing GPUs across models raises utilization but causes model-swap delays`],
    followUps: [`How would you offer a fast low-quality preview and a slow high-quality final?`, `How do you roll out a new model version and compare it with the old one?`, `How do you prevent abuse such as bulk generation for spam?`],
    twists: [{ text: `A viral trend sends 10x traffic overnight and GPU budget is fixed. What are your options?`, hint: `Admission control, lower default step counts, smaller resolution, queue with honest ETAs and priority tiers.` }] }),

  hld({ category, slug: `llm-serving-platform`, title: `Design an LLM Serving Platform`, difficulty: `Hard`, companies: [`OpenAI`, `Anthropic`, `Google`, `Databricks`], tags: [`llm`, `gpu`, `batching`, `kv-cache`],
    summary: `Serve large language model inference with streaming tokens, high GPU throughput and predictable latency across many tenants, models and request sizes.`,
    functional: [`Chat and completion APIs with token streaming`, `Multiple models and versions with routing`, `Per-tenant rate limits, quotas and metering`, `Request cancellation and timeouts`, `Optional features such as tool calls and structured output`],
    nonFunctional: [`Time to first token under 500 ms at p95 for typical prompts`, `Inter-token latency under 50 ms`, `GPU utilization above 60 percent under mixed load`, `Availability 99.9 percent with graceful degradation under overload`],
    estimation: [`10k concurrent requests, 1,000 input and 300 output tokens each; at 40 tokens/s per request that is 400k output tokens/s`, `A GPU node batches about 64 sequences at roughly 2,500 total tokens/s, so 400k / 2.5k = 160 nodes`, `KV cache per token about 0.5 MB for a large model: 1,300 tokens x 0.5 MB = 650 MB per sequence, 64 sequences = 42 GB per node, which fits beside weights only with enough GPU memory`],
    api: [`POST /v1/chat/completions {model, messages[], max_tokens, stream, temperature}`, `SSE stream of {delta, finishReason, usage}`, `DELETE /v1/requests/{id} (cancel)`, `GET /v1/usage?tenant=&from=`],
    dataModel: [`tenant(tenant_id PK, plan, rate_limits, quota_remaining)`, `model_deployment(model, version, replicas, gpu_type, max_batch, max_context)`, `usage(tenant_id, ts_bucket, input_tokens, output_tokens) aggregated for billing`],
    diagram: `flowchart LR
  C[Clients] --> GW[API Gateway and Auth]
  GW --> RL[Rate Limiter and Quota]
  RL --> RT[Model Router and Load Balancer]
  RT --> SCH[Replica Scheduler]
  SCH --> R1[GPU Replica Continuous Batching]
  SCH --> R2[GPU Replica Continuous Batching]
  R1 --> KV[(KV Cache in GPU Memory)]
  R1 -->|token stream| GW
  GW --> MT[[Usage Metering Events]]
  AS[Autoscaler] --> SCH`,
    deepDives: [
      { title: `Continuous batching`, body: `Static batching wastes GPU time because short sequences wait for the longest. Continuous batching schedules at each decoding step: finished sequences leave and new ones join immediately, keeping the GPU full. Prefill, which is compute-bound, and decode, which is memory-bandwidth-bound, interfere, so chunked prefill or separate prefill and decode pools protect inter-token latency.` },
      { title: `KV cache management`, body: `The KV cache grows with every token and dominates memory, so use paged allocation in fixed blocks to avoid fragmentation, and share prefix blocks across requests with the same system prompt. Route requests with matching prefixes to the same replica to raise cache hits. When memory is tight, preempt low-priority sequences by swapping or recomputing their cache.` },
      { title: `Routing, scaling and overload`, body: `Route by least outstanding tokens, not requests, since cost depends on length. Autoscale on queue depth and time to first token, remembering that loading weights takes minutes, so keep a warm buffer. Under overload shed lowest-priority tenants first with clear 429 and retry-after, and enforce max context and max output limits per plan to bound worst-case cost.` },
    ],
    tradeoffs: [`Larger batches raise throughput but increase per-token latency`, `Quantized models cut memory and cost but may lose some quality`, `Tensor parallelism across GPUs fits larger models but adds communication overhead and failure coupling`],
    followUps: [`How would you serve both a small fast model and a very large one from the same fleet?`, `How would you implement speculative decoding and what are its risks?`, `How do you meter usage accurately when requests are cancelled mid-stream?`],
    twists: [{ text: `One tenant sends very long prompts of 100k tokens and starves others. What do you do?`, hint: `Limit by token budget, use chunked prefill, separate pool for long contexts and fair queueing across tenants.` }] }),
];
