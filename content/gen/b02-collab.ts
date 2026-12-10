import { hld } from '../helpers';
const category = `Messaging and Collaboration`;

export const batch2 = [
  hld({ category, slug: `slack-workspace`, title: `Design a Team Chat Workspace (Slack-like)`, difficulty: `Hard`, companies: [`Slack`, `Microsoft`, `Discord`, `Atlassian`], tags: [`chat`, `websocket`, `fan-out`, `multi-tenant`, `search`],
    summary: `Deliver channel and direct messages in real time to millions of connected clients across many isolated workspaces, with durable history, unread state and search.`,
    functional: [`Post and read messages in public channels, private channels and DMs`, `Threads, reactions and edits`, `Per-user unread counts and read markers`, `Full-text search scoped to what the user may see`, `Presence and typing indicators`],
    nonFunctional: [`Message delivery to online members under 200 ms p99`, `No lost messages: durable write before ack, 99.99% availability`, `Per-channel ordering with at-least-once delivery and client dedup`, `Strict tenant isolation for data and search`],
    estimation: [`10M DAU x 40 messages/day = 400M messages/day = about 4.6k writes/s average, 15k/s at 3x peak`, `400M x 500 B = 200 GB/day = about 73 TB/year before replication`, `30% of 10M DAU online at once = 3M WebSocket connections; at 100k per gateway that is 30 gateways`],
    api: [`POST /v1/channels/{id}/messages {clientMsgId, text, threadTs}`, `GET /v1/channels/{id}/messages?before=&limit=`, `WS /rtm subscribe events: message, reaction, typing, presence`, `POST /v1/read-marker {channelId, ts}`],
    dataModel: [`messages(channel_id, ts, user_id, text, thread_ts) partitioned by channel_id, clustered by ts`, `channel_members(channel_id, user_id, last_read_ts) keyed by user_id for unread queries`, `workspace_id on every row and as the shard key prefix for tenant isolation`],
    diagram: `flowchart LR
  C[Clients] --> GW[WebSocket Gateway]
  GW --> MS[Message Service]
  MS --> DB[Sharded Message Store]
  MS --> BUS[Pub-Sub Bus]
  BUS --> GW
  MS --> IDX[Search Indexer]
  IDX --> ES[Search Cluster]
  MS --> PUSH[Push Service]
  GW --> PRES[Presence Cache]`,
    deepDives: [
      { title: `Fan-out by channel subscription`, body: `Each gateway subscribes on the bus only to channels that have at least one local connected member, so a message is routed to the few gateways that need it rather than all of them. Giant channels with 100k members skip per-user work: the gateway fans out locally from one channel event.` },
      { title: `Ordering and idempotency`, body: `The message service assigns a monotonically increasing timestamp per channel after a durable write, and clients send a clientMsgId so retries dedup. On reconnect the client sends the last seen ts and the server replays the gap from the store, so the WebSocket can be lossy without losing messages.` },
      { title: `Tenant-aware search`, body: `Index documents carry workspace and channel ACL fields, and queries always filter by the user visible channel set. Indexing is asynchronous from a change stream, so search is eventually consistent by seconds while the message path stays fast.` },
    ],
    tradeoffs: [`Shard by channel (cheap channel reads) vs. by workspace (simple isolation, hot big tenants)`, `Push on every message vs. coalescing notifications for active users`, `Per-user inbox fan-out on write vs. fan-out on read for large channels`],
    followUps: [`How would you handle a company-wide channel with 500k members?`, `How do you compute unread counts cheaply?`, `How would you add end-to-end data residency per workspace region?`],
    twists: [{ text: `A customer demands that deleted messages disappear from search and backups within 24 hours.`, hint: `Think tombstones through the change stream, plus crypto-shredding with per-workspace keys for backups.` }] }),

  hld({ category, slug: `whatsapp-status`, title: `Design Ephemeral Stories (WhatsApp Status)`, difficulty: `Medium`, companies: [`Meta`, `Snap`, `Instagram`, `ByteDance`], tags: [`ephemeral`, `media`, `cdn`, `ttl`, `privacy`],
    summary: `Let users post photos and short videos that vanish after 24 hours and are visible only to an allowed audience, while serving a very read-heavy viewer path with view receipts.`,
    functional: [`Post a status image, video or text`, `View statuses from contacts in a tray ordered by recency`, `Per-post audience controls`, `Automatic expiry after 24 hours`, `View receipts for the author`],
    nonFunctional: [`Tray load under 300 ms p95`, `Media start under 1 s on mobile networks`, `Expired content is not reachable after 24h plus a small grace`, `99.95% availability`],
    estimation: [`200M posts/day = about 2.3k posts/s average`, `1 MB average media x 200M = 200 TB/day; with 24h retention about 200 TB live before replication`, `1B viewers x 30 views/day = 30B views/day = about 347k views/s, almost all served by CDN`],
    api: [`POST /v1/status {mediaId, caption, audience}`, `GET /v1/status/tray?cursor=`, `POST /v1/status/{id}/view`, `GET /v1/status/{id}/viewers`],
    dataModel: [`status(owner_id, status_id, media_key, audience_ref, expires_at) partitioned by owner_id with TTL`, `tray(viewer_id) -> list of owner_ids with latest status time, cached`, `views(status_id, viewer_id, ts) with TTL equal to the status`],
    diagram: `flowchart LR
  U[Poster App] --> UP[Upload Service]
  UP --> OBJ[Object Store]
  UP --> SS[Status Service]
  SS --> DB[Status Store with TTL]
  SS --> TRAY[Tray Cache]
  V[Viewer App] --> TRAY
  V --> CDN[CDN]
  CDN --> OBJ
  V --> VW[View Event Service]
  VW --> DB`,
    deepDives: [
      { title: `Tray construction`, body: `Fan-out on read: a viewer tray is built from the list of contacts that have an active status, using a small per-owner latest-status index. Fan-out on write would copy each post to every contact, which wastes work for the many posts that are never seen.` },
      { title: `Expiry and deletion`, body: `Metadata rows use a TTL and reads also check expires_at so a lagging TTL sweeper never leaks content. Media objects get a lifecycle rule, and CDN URLs are signed with a short expiry so cached links die even if the file lingers.` },
      { title: `Privacy checks`, body: `Audience is checked on every tray and signed-URL request against the current contact graph and block lists, so removing a contact takes effect immediately. View receipts are batched on the client to reduce write load.` },
    ],
    tradeoffs: [`Fan-out on read vs. write for the tray`, `Exact 24h expiry vs. cheap batched cleanup with read-time checks`, `Real-time view receipts vs. batched receipts`],
    followUps: [`How do you pre-warm the CDN for a celebrity status?`, `How would you let users mute or hide a status from specific contacts?`, `How do you transcode video for slow networks?`] }),

  hld({ category, slug: `discord-voice-channels`, title: `Design Persistent Voice Channels (Discord-like)`, difficulty: `Hard`, companies: [`Discord`, `Microsoft`, `Slack`, `Google`], tags: [`voice`, `webrtc`, `sfu`, `real-time`, `udp`],
    summary: `Always-on voice rooms where users hop in and out, hearing everyone in the channel with low latency, with servers placed near participants and failover that does not drop audio.`,
    functional: [`Join and leave a voice channel at any time`, `Mix-free multi-party audio with mute and deafen`, `Speaking indicators`, `Server-side channel permissions`, `Move users between channels`],
    nonFunctional: [`Mouth-to-ear latency under 150 ms regionally`, `Packet loss tolerance to 10% with concealment`, `Channel join under 1 s`, `Voice node failure recovered in under 5 s`],
    estimation: [`1M concurrent speakers-capable users x 64 kbps Opus = 64 Gbps if all transmit`, `With voice activity detection only about 20% transmit: 12.8 Gbps ingress`, `Each active stream forwarded to about 4 listeners: 12.8 x 4 = 51.2 Gbps egress`],
    api: [`POST /v1/voice/join {channelId} -> {voiceNodeAddr, token, ssrc}`, `UDP RTP/SRTP stream to the assigned node`, `WS gateway events: voice_state_update, speaking`, `POST /v1/voice/move {userId, channelId}`],
    dataModel: [`voice_state(user_id, channel_id, node_id, muted, deafened) in a fast in-memory store`, `channel_assignment(channel_id) -> node_id with region and epoch`, `permissions(guild_id, role_id, channel_id, bits)`],
    diagram: `flowchart LR
  C[Client] --> GW[Gateway]
  GW --> VS[Voice State Service]
  VS --> ASG[Node Assignment]
  ASG --> N1[Voice SFU Node A]
  ASG --> N2[Voice SFU Node B]
  C -->|SRTP over UDP| N1
  N1 --> N2
  VS --> CACHE[State Cache]
  N1 --> MON[Health Monitor]
  MON --> ASG`,
    deepDives: [
      { title: `SFU instead of mixing`, body: `A selective forwarding unit relays encrypted Opus packets without decoding, so CPU cost is mostly packet I/O and it scales linearly. Mixing would force decode and re-encode per listener and add latency. Clients apply their own volume and use speaking detection from audio-level headers.` },
      { title: `Region and node assignment`, body: `A channel is pinned to one node in the region closest to the first joiners, and node choice considers load and recent health. A voice channel is long lived, so assignment is stored with an epoch to avoid two nodes owning it after a partition.` },
      { title: `Failover`, body: `On node failure the gateway tells clients to reconnect to a new node chosen by the assignment service. Clients keep their SSRC and crypto keys by re-handshaking quickly, which makes the audio gap a few seconds rather than a full rejoin flow.` },
    ],
    tradeoffs: [`SFU vs. MCU vs. peer-to-peer mesh`, `Pin channel to one node (simple) vs. cascade across nodes (huge channels, more complexity)`, `Aggressive voice activity detection saves bandwidth but can clip speech starts`],
    followUps: [`How do you handle a stage channel with 10k listeners and 5 speakers?`, `How do you secure media keys?`, `How would you do echo and noise suppression?`] }),

  hld({ category, slug: `zoom-video-conferencing`, title: `Design a Video Conferencing Service (Zoom-like)`, difficulty: `Hard`, companies: [`Zoom`, `Microsoft`, `Google`, `Cisco`], tags: [`video`, `webrtc`, `sfu`, `bandwidth`, `recording`],
    summary: `Run millions of simultaneous meetings with audio, video and screen share at low latency, adapting to each participant network, with optional cloud recording.`,
    functional: [`Schedule, start and join meetings via link`, `Multi-party audio and video with screen share`, `Chat, hand raise and host controls`, `Cloud recording and playback`, `Waiting room and passcodes`],
    nonFunctional: [`Media latency under 200 ms within a region`, `Meeting join under 3 s`, `Graceful degradation under packet loss and bandwidth drops`, `99.99% availability of the signaling plane`],
    estimation: [`10M concurrent participants x 2 Mbps average downlink = 20 Tbps egress`, `At 10 Gbps usable per media server that is 20,000 Gbps / 10 = 2,000 servers`, `Recording 1% of meetings at 3 Mbps = 22.5 MB per minute per recording`],
    api: [`POST /v1/meetings {topic, start, settings}`, `POST /v1/meetings/{id}/join -> {mediaServer, token, iceServers}`, `WS signaling: offer, answer, ice, mute, layout`, `GET /v1/recordings/{id}`],
    dataModel: [`meetings(meeting_id, host_id, start, settings, region)`, `participants(meeting_id, user_id, joined_at, media_node)`, `recordings(recording_id, meeting_id, segments, state) with objects in blob storage`],
    diagram: `flowchart LR
  C[Participant] --> SIG[Signaling Service]
  SIG --> MM[Meeting Manager]
  MM --> META[Meeting Store]
  MM --> SFU[Regional SFU Cluster]
  C -->|WebRTC media| SFU
  SFU --> REC[Recording Worker]
  REC --> OBJ[Object Store]
  C --> TURN[TURN Relay]
  TURN --> SFU`,
    deepDives: [
      { title: `Simulcast and layout`, body: `Each sender uploads two or three resolutions and the SFU forwards the layer that fits each receiver bandwidth and tile size, so a slow receiver never drags everyone down. Active-speaker detection promotes the speaker to a larger tile and drops thumbnails to the lowest layer.` },
      { title: `Region placement and cascading`, body: `The meeting manager picks the SFU region nearest the host and most participants. For globally distributed meetings, SFUs in different regions are cascaded over a private backbone so each participant has a short last mile hop.` },
      { title: `Recording`, body: `A recorder joins as a hidden participant, writes raw streams to segments in object storage and a post-processing job composes layout and transcodes. Doing this off the live path keeps meeting quality independent of recording load.` },
    ],
    tradeoffs: [`SFU (cheap server, heavier clients) vs. MCU (heavy server, light clients)`, `Cascaded SFUs improve latency but add state sync and failure modes`, `Client-side vs. server-side composed recording`],
    followUps: [`How do you scale one meeting to 1,000 participants?`, `How would you add end-to-end encryption and what does it break?`, `How do you migrate a live meeting off a failing SFU?`],
    twists: [{ text: `Product wants live captions and translation in the meeting with under 2 s delay.`, hint: `Tap audio at the SFU into a streaming ASR service, and fan results out as data messages, not video.` }] }),

  hld({ category, slug: `group-video-sfu`, title: `Design an SFU for Large Group Video Calls`, difficulty: `Hard`, companies: [`Google`, `Zoom`, `Twilio`, `Agora`], tags: [`sfu`, `simulcast`, `webrtc`, `congestion-control`],
    summary: `Build the media forwarding core for 50-person video rooms: choose which video layers go to which receiver, adapt to congestion and keep CPU per room small.`,
    functional: [`Accept simulcast uploads from each publisher`, `Forward selected layers to each subscriber`, `Detect active speakers`, `Subscriber-driven tile and quality requests`, `Reconnect and resync keyframes`],
    nonFunctional: [`Added forwarding latency under 20 ms`, `Adapt to bandwidth change within 2 s`, `At least 30 rooms of 50 per 10 Gbps node`, `Loss recovery without freezing the whole room`],
    estimation: [`Each publisher sends 1.5 + 0.5 + 0.15 = 2.15 Mbps across three simulcast layers`, `Each subscriber receives 9 tiles x 500 kbps = 4.5 Mbps`, `Room of 50: ingress 50 x 2.15 = 107.5 Mbps, egress 50 x 4.5 = 225 Mbps, total 332.5 Mbps so a 10 Gbps node fits about 30 rooms`],
    api: [`WS signaling: publish {tracks, layers}`, `WS signaling: subscribe {trackId, maxLayer}`, `RTCP feedback: NACK, PLI, REMB or transport-cc`, `POST /v1/rooms/{id}/token`],
    dataModel: [`room_state(room_id) in memory: publishers, subscribers, track map`, `subscription(subscriber_id, track_id, current_layer, target_layer, bwe_estimate)`, `room_assignment(room_id) -> node_id in a coordination store`],
    diagram: `flowchart LR
  P1[Publisher 1] -->|3 layers| IN[Ingest and Demux]
  P2[Publisher 2] -->|3 layers| IN
  IN --> RT[Room Router]
  RT --> BWE[Bandwidth Estimator]
  BWE --> SEL[Layer Selector]
  SEL --> OUT1[Subscriber 1]
  SEL --> OUT2[Subscriber 2]
  RT --> AS[Active Speaker Detector]
  AS --> SEL`,
    deepDives: [
      { title: `Layer selection`, body: `Per subscriber, a bandwidth estimator based on transport-wide feedback gives a budget, and the selector allocates it across tiles by priority: the speaker first, then visible tiles, then the rest paused. Switching layers happens only at keyframes, so the SFU requests a PLI and rewrites sequence numbers and timestamps to keep the stream continuous.` },
      { title: `Loss recovery`, body: `NACK retransmission is served from a small ring buffer at the SFU, which is cheaper than asking the publisher, and only a missing keyframe goes upstream. Forward error correction helps on high-loss links but costs bandwidth, so it is enabled adaptively.` },
      { title: `Scaling one room`, body: `Pin a room to one process while it fits, then cascade by adding relay SFUs where each relay subscribes once per track and fans out locally. This avoids N-squared server-to-server traffic.` },
    ],
    tradeoffs: [`More simulcast layers give finer adaptation but cost uplink and publisher CPU`, `SVC reduces uplink overhead but has less universal client support`, `Single-node rooms are simple but cap at node capacity`],
    followUps: [`What do you do when a publisher uplink drops below the lowest layer?`, `How do you pick the speaker without flapping?`, `How would you debug a freeze that only one subscriber sees?`] }),

  hld({ category, slug: `collaborative-whiteboard`, title: `Design a Collaborative Whiteboard`, difficulty: `Medium`, companies: [`Miro`, `Figma`, `Microsoft`, `Google`], tags: [`crdt`, `real-time`, `canvas`, `websocket`],
    summary: `Many users draw and move shapes on an infinite canvas simultaneously and see each other live with consistent results and cursors.`,
    functional: [`Draw strokes, shapes, sticky notes and text`, `Move, resize and delete objects`, `Live cursors and selections`, `Infinite pan and zoom with viewport loading`, `Board sharing and permissions`],
    nonFunctional: [`Remote edits visible in under 150 ms`, `Convergence to the same state for all clients`, `Board load under 2 s for 50k objects`, `No lost edits on disconnect`],
    estimation: [`20 active drawers x 10 ops/s = 200 ops/s per board at about 100 B = 20 KB/s ingress`, `Fan-out to 100 viewers = 2 MB/s per board`, `A board of 50k objects x 200 B = 10 MB snapshot`],
    api: [`WS /boards/{id} send {opId, type, objectId, patch}`, `GET /v1/boards/{id}/snapshot?viewport=`, `POST /v1/boards/{id}/share {role}`, `WS presence {cursor, selection}`],
    dataModel: [`objects(board_id, object_id, type, props, z_index, version) partitioned by board_id`, `oplog(board_id, seq, op) append-only for replay and undo`, `snapshots(board_id, seq, blob) taken every N ops`],
    diagram: `flowchart LR
  C1[Client A] --> WS[Board Gateway]
  C2[Client B] --> WS
  WS --> BR[Board Room Server]
  BR --> LOG[Op Log]
  BR --> CACHE[In-memory Board State]
  LOG --> SNAP[Snapshot Worker]
  SNAP --> OBJ[Object Store]
  BR --> PRES[Presence Channel]
  PRES --> WS`,
    deepDives: [
      { title: `Conflict handling`, body: `Treat each object as a map of properties with last-writer-wins per property using a logical clock, so two users moving and recoloring the same note both succeed. Z-order uses fractional indexing so inserts never renumber siblings. This is simpler than full text CRDTs because canvas objects are mostly independent.` },
      { title: `Single room server`, body: `All clients of a board connect to the same room server, chosen by consistent hashing on board id, which serializes ops and assigns sequence numbers. That gives a total order cheaply and makes catch-up on reconnect a simple replay from the last seen seq.` },
      { title: `Large boards`, body: `Objects are bucketed by spatial tiles so clients load only the viewport and subscribe to tiles in view. Strokes are simplified and batched at the client, because sending every pointer move would multiply traffic needlessly.` },
    ],
    tradeoffs: [`CRDT (offline friendly) vs. central sequencer with OT-style rebase (simpler)`, `Per-property LWW loses intent in rare conflicts`, `Ephemeral cursor data should skip durable storage`],
    followUps: [`How do you implement undo in a multi-user board?`, `How do you support offline editing?`, `How do you scale a board with 5,000 simultaneous viewers?`],
    twists: [{ text: `A webinar host wants 20,000 read-only viewers on one board.`, hint: `Split writers from viewers: a relay tier of read replicas fed from the room server stream.` }] }),

  hld({ category, slug: `notion-block-editor`, title: `Design a Block-Based Document Editor (Notion-like)`, difficulty: `Hard`, companies: [`Notion`, `Coda`, `Atlassian`, `Google`], tags: [`blocks`, `collaboration`, `permissions`, `tree`],
    summary: `Model documents as a tree of typed blocks with nested pages, databases and real-time multi-user editing, while enforcing inherited permissions and keeping reads fast.`,
    functional: [`Create, nest and move blocks of many types`, `Real-time collaboration on a page`, `Inline databases with views and filters`, `Sharing with inherited permissions`, `Offline edits that sync later`],
    nonFunctional: [`Page open under 500 ms p95`, `Edits propagate in under 300 ms`, `Transactional multi-block updates`, `Durability of every acknowledged edit`],
    estimation: [`30M DAU x 100 block operations/day = 3B ops/day = about 35k ops/s average`, `200B blocks x 300 B = 60 TB of block data before replication`, `Opening a page loads about 50 blocks: 35k edits/s plus roughly 10x as many reads = 350k reads/s with cache`],
    api: [`POST /v1/transactions {ops: [set, update, listAfter, remove]}`, `GET /v1/pages/{id}/chunk?cursor=`, `WS /sync subscribe pageIds`, `PUT /v1/pages/{id}/permissions`],
    dataModel: [`blocks(block_id, parent_id, type, props, content_ids[], space_id, version) sharded by space_id`, `permissions(space_id, resource_id, principal, role)`, `page_cache(page_id) denormalized subtree and ancestors for fast reads and checks`],
    diagram: `flowchart LR
  C[Client] --> API[Transaction API]
  API --> PERM[Permission Service]
  API --> BS[Sharded Block Store]
  BS --> CDC[Change Stream]
  CDC --> NOTIFY[Realtime Notifier]
  NOTIFY --> C
  CDC --> IDX[Search Indexer]
  CDC --> CACHE[Page Cache]
  C --> CACHE`,
    deepDives: [
      { title: `Transactions on a tree`, body: `A user action becomes one transaction touching several blocks, such as moving a block between parents. Keeping all blocks of a workspace on one shard lets the database apply it atomically with optimistic version checks, avoiding cross-shard two-phase commit.` },
      { title: `Permission inheritance`, body: `Access is resolved by walking ancestors, which is slow at scale, so effective permissions are cached per page and invalidated by a change event when any ancestor permission or parent link changes. Moves are the tricky case and must trigger recomputation for the whole subtree.` },
      { title: `Sharding choice`, body: `Sharding by workspace keeps transactions local but makes one huge workspace a hot shard; it can be split later by moving top-level subtrees with a routing map. Search and analytics are served from the change stream instead of the primary.` },
    ],
    tradeoffs: [`Workspace-level sharding favors transactions over even load`, `Denormalized page cache speeds reads but needs careful invalidation`, `Operation-based sync vs. whole-block replace`],
    followUps: [`How do you handle two users moving the same block into different parents?`, `How do you restore a deleted subtree?`, `How would you implement a database view with a filter over 1M rows?`] }),

  hld({ category, slug: `calendar-scheduling`, title: `Design a Calendar and Scheduling Service`, difficulty: `Medium`, companies: [`Google`, `Microsoft`, `Apple`, `Calendly`], tags: [`calendar`, `recurrence`, `free-busy`, `timezones`],
    summary: `Store events with recurrence, time zones and invitations, answer free/busy and availability queries across many users, and sync to devices reliably.`,
    functional: [`Create, edit and delete events including recurring series`, `Invite attendees with RSVP`, `Free/busy lookup across people and rooms`, `Reminders and notifications`, `Sync with external clients via standard protocols`],
    nonFunctional: [`Calendar view loads under 300 ms`, `Free/busy over 20 attendees under 500 ms`, `Reminders delivered within 30 s of schedule`, `Correct handling of DST and time zone rule changes`],
    estimation: [`500M users x 200 events = 100B events x 500 B = 50 TB`, `100M users open the calendar 3 times a day = 300M reads/day = about 3.5k reads/s`, `Reminder volume: 2 reminders x 300M events/day touched = 600M/day = about 6.9k/s`],
    api: [`POST /v1/calendars/{id}/events {title, start, tz, rrule, attendees}`, `GET /v1/calendars/{id}/events?from=&to=`, `POST /v1/freebusy {users[], from, to}`, `POST /v1/events/{id}/rsvp {status}`],
    dataModel: [`events(calendar_id, event_id, start_utc, end_utc, tz, rrule, exceptions) partitioned by calendar_id`, `busy_index(user_id, day, intervals) materialized for fast free/busy`, `reminders(fire_at, event_id, user_id) in a time-bucketed queue`],
    diagram: `flowchart LR
  C[Client] --> API[Calendar API]
  API --> EV[Event Store]
  API --> FB[Free-Busy Service]
  FB --> BI[Busy Interval Index]
  EV --> CDC[Change Stream]
  CDC --> BI
  CDC --> INV[Invitation Service]
  INV --> MAIL[Email and Push]
  CDC --> REM[Reminder Scheduler]
  REM --> MAIL`,
    deepDives: [
      { title: `Recurrence`, body: `Store the series as a single row with an RRULE, plus an exceptions table for edited or cancelled instances, and expand only within the requested time window at read time. Expanding forever would be infinite, and expanding eagerly makes series edits touch thousands of rows.` },
      { title: `Time zones`, body: `Persist the local time and IANA zone name for recurring events, and compute UTC at expansion, so a 9am meeting stays 9am after a DST change. A UTC-only store would shift meetings; zone rule updates then require re-evaluating upcoming instances.` },
      { title: `Free/busy`, body: `A per-user busy interval index is updated from the change stream, so queries merge a few sorted interval lists rather than expanding every event. Private events contribute only busy blocks, which also fits permission rules.` },
    ],
    tradeoffs: [`Expand-on-read vs. materializing instances`, `Eventually consistent free/busy index vs. querying events directly`, `Store local time plus zone vs. UTC`],
    followUps: [`How do you edit this and following events in a series?`, `How do you find a time that works for 8 people in 4 time zones?`, `How do you sync to a phone efficiently?`] }),

  hld({ category, slug: `meeting-room-booking`, title: `Design a Meeting Room Booking System`, difficulty: `Easy`, companies: [`Google`, `Microsoft`, `WeWork`, `Cisco`], tags: [`booking`, `concurrency`, `intervals`, `iot`],
    summary: `Let employees find and reserve rooms by time and capacity without double booking, with check-in to release no-shows.`,
    functional: [`Search available rooms by time, capacity and equipment`, `Book, modify and cancel`, `Recurring bookings`, `Check-in at the room display, auto-release no-shows`, `Calendar integration`],
    nonFunctional: [`No double booking under concurrent requests`, `Availability search under 300 ms`, `Booking confirmation under 1 s`, `99.9% availability`],
    estimation: [`200k rooms x 8 bookings/day = 1.6M bookings/day = about 19/s average`, `Peak at 9am is 20x = about 380 bookings/s`, `1.6M x 200 B = 320 MB/day = about 117 GB/year`],
    api: [`GET /v1/rooms/available?start=&end=&capacity=&building=`, `POST /v1/bookings {roomId, start, end, organizer}`, `DELETE /v1/bookings/{id}`, `POST /v1/rooms/{id}/checkin`],
    dataModel: [`rooms(room_id, building_id, capacity, features)`, `bookings(room_id, start_ts, end_ts, booking_id, organizer) unique on room_id plus start_ts, with an exclusion constraint on overlapping ranges`, `room_day_cache(room_id, date) -> busy intervals`],
    diagram: `flowchart LR
  U[User App] --> API[Booking API]
  API --> SRCH[Availability Search]
  SRCH --> CACHE[Room Day Cache]
  API --> DB[Relational Store]
  DB --> CDC[Change Events]
  CDC --> CACHE
  CDC --> CAL[Calendar Sync]
  DISP[Room Display] --> API
  API --> REL[No-show Release Job]`,
    deepDives: [
      { title: `Preventing double booking`, body: `Rely on the database, not application checks: an exclusion constraint or a transaction that locks the room-day row and tests for overlap guarantees correctness under races. Partitioning by room means contention exists only for the same room, so a single relational primary per region is plenty.` },
      { title: `Search`, body: `Filter rooms by static attributes first, then subtract busy intervals from the cached room-day view. Cache entries are invalidated by booking change events, and booking always re-checks in the transaction so stale cache can only cause a rejected attempt, never a conflict.` },
      { title: `No-shows`, body: `A scheduler marks bookings unclaimed if nobody checks in within 10 minutes and frees the slot, publishing an event so displays and search update. Check-in comes from room display or badge reader through the same API.` },
    ],
    tradeoffs: [`Pessimistic lock vs. optimistic retry`, `Fine-grained time slots vs. arbitrary intervals`, `Cache for search speed vs. staleness`],
    followUps: [`How do you book multiple rooms atomically for one event?`, `How would you support priority bookings that preempt others?`, `How do you handle a room out of service with existing bookings?`] }),

  hld({ category, slug: `task-management-jira`, title: `Design an Issue Tracker (Jira-like)`, difficulty: `Medium`, companies: [`Atlassian`, `GitHub`, `Linear`, `Asana`], tags: [`workflow`, `search`, `multi-tenant`, `audit`],
    summary: `Model projects, issues, custom fields and configurable workflows for many tenants, with fast structured search, boards and a full audit history.`,
    functional: [`Create and edit issues with custom fields`, `Configurable workflow states and transitions`, `Boards, backlogs and sprints`, `Query language search (JQL-like)`, `Comments, watchers and notifications`],
    nonFunctional: [`Issue read under 150 ms p95`, `Search results under 1 s for typical queries`, `Audit trail is complete and immutable`, `Tenant isolation with per-tenant noisy-neighbor limits`],
    estimation: [`100M issues x 5 KB = 500 GB of issue data`, `5M DAU x 10 updates = 50M writes/day = about 580 writes/s`, `Reads are about 50x writes = about 29k reads/s, mostly served from cache`],
    api: [`POST /v1/projects/{k}/issues {type, fields}`, `PUT /v1/issues/{id}/transition {to}`, `GET /v1/search?q=&startAt=`, `GET /v1/boards/{id}`],
    dataModel: [`issues(tenant_id, issue_id, project, status, assignee, fields JSON, version) sharded by tenant_id`, `issue_history(issue_id, seq, actor, field, old, new, ts) append-only`, `workflow(project, from_state, to_state, conditions)`],
    diagram: `flowchart LR
  C[Client] --> API[Issue API]
  API --> WF[Workflow Engine]
  API --> DB[Tenant Sharded Store]
  DB --> CDC[Change Stream]
  CDC --> IDX[Search Index]
  CDC --> HIST[Audit Log]
  CDC --> NOTIF[Notification Service]
  C --> SRCH[Search Service]
  SRCH --> IDX
  API --> CACHE[Issue Cache]`,
    deepDives: [
      { title: `Custom fields`, body: `Storing each custom field as a column does not scale across tenants, so store a typed JSON document per issue and index selected fields in the search engine, with a per-tenant field registry for types and validation. Projects with hot fields can get extra index mappings.` },
      { title: `Workflow engine`, body: `A transition is validated against the project state machine, including conditions and validators, then applied with an optimistic version check so two concurrent transitions cannot both succeed. Post-functions such as notifications run asynchronously from the change stream.` },
      { title: `Search`, body: `A parser turns the query language into a structured filter plus text query, always ANDed with the tenant and permission filter. Because the index is fed asynchronously, boards read from the primary for the user own just-changed issues to avoid confusing lag.` },
    ],
    tradeoffs: [`JSON fields give flexibility but weaker constraints and slower aggregation`, `Per-tenant search index isolates noisy neighbors but costs more`, `Strongly consistent boards vs. cheaper index-backed boards`],
    followUps: [`How do you handle a bulk edit of 100k issues?`, `How would you compute sprint burndown efficiently?`, `How do you migrate a tenant to another shard online?`] }),

  hld({ category, slug: `github-pull-requests`, title: `Design a Pull Request Review System (GitHub-like)`, difficulty: `Hard`, companies: [`GitHub`, `GitLab`, `Meta`, `Google`], tags: [`git`, `code-review`, `ci`, `webhooks`],
    summary: `Compare branches stored in git, present diffs and threaded review comments that survive new commits, run required checks and enforce merge rules safely.`,
    functional: [`Open a PR between branches or forks`, `View diffs and inline comments`, `Request and submit reviews`, `Run status checks and enforce branch protection`, `Merge by merge commit, squash or rebase`],
    nonFunctional: [`Diff page loads under 1 s for typical PRs`, `Merge is atomic with respect to the target branch`, `Webhook and check events delivered at least once`, `Git data durable on replicated storage`],
    estimation: [`3M PRs/day = about 35 PRs/s average`, `10 events per PR (push, review, check) = 30M events/day = about 350 events/s`, `Diffs are computed from git on demand and cached; a 50 KB average diff x 3M = 150 GB/day of cache churn`],
    api: [`POST /v1/repos/{r}/pulls {head, base, title}`, `GET /v1/repos/{r}/pulls/{n}/files`, `POST /v1/repos/{r}/pulls/{n}/reviews {event, comments[]}`, `PUT /v1/repos/{r}/pulls/{n}/merge {method, sha}`],
    dataModel: [`pulls(repo_id, number, head_sha, base_sha, state, mergeable) sharded by repo_id`, `review_comments(pr_id, comment_id, path, commit_sha, line, side, thread_id, body)`, `check_runs(pr_id, head_sha, name, conclusion)`],
    diagram: `flowchart LR
  U[User] --> API[PR API]
  API --> PRDB[PR Metadata Store]
  API --> GIT[Git Storage Cluster]
  GIT --> DIFF[Diff and Merge Worker]
  DIFF --> CACHE[Diff Cache]
  API --> HOOK[Webhook Dispatcher]
  HOOK --> CI[CI Systems]
  CI --> CHK[Checks API]
  CHK --> PRDB
  API --> MERGE[Merge Service]
  MERGE --> GIT`,
    deepDives: [
      { title: `Comment anchoring`, body: `Comments store the commit sha, file path and line they were made on. When new commits arrive, the system maps old lines to new positions using the diff between commits, and marks threads outdated if the lines changed. This keeps threads attached to meaningful code instead of drifting.` },
      { title: `Mergeability`, body: `Computing whether a PR merges cleanly is expensive, so a background worker computes a test merge in a scratch area when the head or base changes and caches the result. The final merge step re-validates against the current base sha with compare-and-swap on the ref, so races fail safely.` },
      { title: `Branch protection and checks`, body: `Required checks are tied to the head sha, not the branch name, so a new push invalidates old approvals if configured. Webhook delivery uses a durable queue with retries so CI never silently misses a push.` },
    ],
    tradeoffs: [`Compute diffs on demand vs. precompute at push`, `Eager vs. lazy mergeability computation`, `Merge queue adds latency but keeps the main branch green`],
    followUps: [`How would you build a merge queue?`, `How do you show a diff for a 5,000 file PR?`, `How do you store git repos for fork networks efficiently?`] }),

  hld({ category, slug: `code-search`, title: `Design a Code Search Engine`, difficulty: `Hard`, companies: [`GitHub`, `Google`, `Sourcegraph`, `Meta`], tags: [`trigram`, `inverted-index`, `sharding`, `regex`],
    summary: `Search across billions of lines of code with regex and symbol support, where tokenization differs from natural text and the index must follow constant commits.`,
    functional: [`Exact, regex and symbol search across repos`, `Filter by language, repo and path`, `Jump to definition and find references`, `Results with line context and highlighting`, `Index updates after each push`],
    nonFunctional: [`Query p95 under 500 ms`, `New commits searchable within 1 minute`, `Handle 5k QPS at peak`, `Results respect repository permissions`],
    estimation: [`20 TB of deduplicated source; trigram index roughly 1x = 20 TB`, `Shards of 20 GB give 20 TB / 20 GB = 1,000 shards`, `5k QPS fanned out to relevant shards; with 3 replicas that is 3,000 shard servers worth of data copies`],
    api: [`GET /v1/search?q=&type=code&lang=&repo=`, `GET /v1/symbols/{name}/definitions`, `POST /internal/index {repo, commitSha}`, `GET /v1/blob/{repo}/{sha}/{path}`],
    dataModel: [`posting lists: trigram -> sorted doc ids with positions per shard`, `docs(doc_id, repo, path, blob_sha, lang) deduplicated by blob_sha`, `symbols(name, kind, doc_id, line) for definitions and references`],
    diagram: `flowchart LR
  PUSH[Git Push Events] --> IQ[Index Queue]
  IQ --> IDXR[Indexer Workers]
  IDXR --> SH[Index Shards]
  Q[Query Frontend] --> RT[Query Planner]
  RT --> SH
  SH --> RANK[Ranker]
  RANK --> Q
  RT --> PERM[Permission Filter]
  IDXR --> SYM[Symbol Extractor]
  SYM --> SH`,
    deepDives: [
      { title: `Why trigrams`, body: `Regex search cannot use word-based inverted indexes, so index every 3-character sequence and use the regex to derive required trigrams, intersect their posting lists to a small candidate set, then run the real regex only on those candidates. This turns a scan of terabytes into verifying a handful of files.` },
      { title: `Deduplication and freshness`, body: `Index by blob sha so identical files across forks and branches are stored once, with a small mapping from repo path to blob. Indexing only the default branch and recent changes keeps volume down, and small delta shards merge into larger ones in the background.` },
      { title: `Ranking and permissions`, body: `Rank by exact match, symbol definitions over mentions, path match and repo popularity. Permission filtering happens at the query planner using the user accessible repo set, with public-only fast paths to avoid huge allow lists.` },
    ],
    tradeoffs: [`Trigram index is large but supports any regex`, `Delta shards give freshness at the cost of read amplification`, `Index only default branches vs. all branches`],
    followUps: [`How do you handle a query like a single common character?`, `How would you add semantic or embedding search?`, `How do you keep index size bounded with minified or generated files?`] }),

  hld({ category, slug: `online-ide`, title: `Design a Cloud IDE (Browser-Based Dev Environments)`, difficulty: `Hard`, companies: [`GitHub`, `Replit`, `Google`, `Gitpod`], tags: [`containers`, `scheduling`, `sandboxing`, `websocket`],
    summary: `Provision isolated, persistent developer workspaces on demand, stream terminal and editor traffic, and pack many mostly-idle workspaces onto shared hardware safely.`,
    functional: [`Create a workspace from a repo and config`, `Edit, run and debug through the browser`, `Persistent files across sessions`, `Port forwarding to preview apps`, `Auto-suspend idle workspaces and resume quickly`],
    nonFunctional: [`Workspace start under 15 s from a prebuild`, `Strong isolation between tenants`, `Terminal keystroke latency under 100 ms`, `No loss of saved files`],
    estimation: [`50k concurrent workspaces x 2 vCPU = 100k vCPU and x 4 GB = 200 TB RAM`, `On 64-core 256 GB hosts memory needs 200 TB / 256 GB = about 780 hosts`, `CPU at 2:1 overcommit needs 100k / 2 / 64 = about 780 hosts, matching the memory bound`],
    api: [`POST /v1/workspaces {repo, branch, machineType}`, `POST /v1/workspaces/{id}/stop and /resume`, `WS /v1/workspaces/{id}/terminal`, `GET /v1/workspaces/{id}/ports/{p}`],
    dataModel: [`workspaces(ws_id, owner, state, host_id, image, volume_id, last_active)`, `volumes(volume_id, snapshot_ref) as network disks or snapshots`, `prebuilds(repo, commit, snapshot_ref)`],
    diagram: `flowchart LR
  B[Browser] --> GW[Edge Gateway]
  GW --> CP[Control Plane]
  CP --> SCHED[Scheduler]
  SCHED --> H1[Host with Sandboxed Workspaces]
  CP --> META[Workspace Store]
  B -->|WebSocket| H1
  H1 --> VOL[Persistent Volume Service]
  PB[Prebuild Pipeline] --> SNAP[Snapshot Store]
  SCHED --> SNAP`,
    deepDives: [
      { title: `Isolation`, body: `Untrusted code needs a stronger boundary than plain containers: use microVMs or a user-space kernel sandbox, with no access to host metadata endpoints and egress rules per workspace. Resource limits and abuse detection stop crypto miners and port scanners.` },
      { title: `Fast start`, body: `Prebuilds clone and install dependencies on each commit into a snapshot, and new workspaces restore from the nearest snapshot with lazily loaded disk blocks. This turns multi-minute setup into seconds, at the cost of snapshot storage.` },
      { title: `Idle suspend`, body: `Most workspaces are idle, so after inactivity the VM memory or at least the disk is snapshotted and the host freed. The scheduler packs on memory with CPU overcommit and prefers hosts that already cache the image.` },
    ],
    tradeoffs: [`MicroVM isolation vs. container density`, `Persistent disks vs. ephemeral plus git sync`, `Memory snapshots resume fast but are large`],
    followUps: [`How do you route a preview URL to a workspace port?`, `How do you stop abuse like mining or outbound attacks?`, `How do you do multi-user live collaboration in one workspace?`] }),

  hld({ category, slug: `email-newsletter-sender`, title: `Design a Bulk Email Newsletter Platform`, difficulty: `Medium`, companies: [`Mailchimp`, `SendGrid`, `Substack`, `Amazon`], tags: [`email`, `queues`, `deliverability`, `rate-limiting`],
    summary: `Send a campaign to millions of subscribers quickly while protecting sender reputation, honoring unsubscribes and tracking opens, clicks and bounces.`,
    functional: [`Manage lists and segments`, `Compose templates with personalization`, `Schedule and send campaigns`, `Track opens, clicks, bounces and complaints`, `One-click unsubscribe and suppression lists`],
    nonFunctional: [`A 10M recipient campaign completes within about 1 hour`, `Never send to suppressed addresses`, `Per-domain throttling to keep reputation`, `Event ingestion tolerates bursts after send`],
    estimation: [`10M emails in 3,600 s = about 2.8k emails/s`, `At 50 KB each that is about 139 MB/s outbound`, `Events: 33% opens and clicks = 3.3M events per campaign, mostly in the first few hours`],
    api: [`POST /v1/campaigns {listId, templateId, sendAt}`, `POST /v1/campaigns/{id}/send`, `GET /v1/campaigns/{id}/stats`, `POST /v1/unsubscribe {token}`],
    dataModel: [`subscribers(list_id, email, status, attrs) partitioned by list_id`, `send_jobs(campaign_id, shard, cursor, state)`, `events(campaign_id, email_hash, type, ts) append-only for analytics`, `suppression(email_hash, reason)`],
    diagram: `flowchart LR
  A[Campaign API] --> SEG[Segment Resolver]
  SEG --> SH[Send Job Sharder]
  SH --> Q[Per-Domain Queues]
  Q --> W[Render and Send Workers]
  W --> MTA[Outbound MTA Pool]
  MTA --> ISP[Mailbox Providers]
  ISP --> BNC[Bounce and Complaint Intake]
  BNC --> SUP[Suppression Store]
  TRK[Open and Click Tracker] --> EV[Event Pipeline]`,
    deepDives: [
      { title: `Throttling and reputation`, body: `Queues are keyed by recipient domain so each provider gets a rate matched to its tolerance and our history, and new IP addresses are warmed up gradually. Hard bounces and spam complaints are processed quickly into suppression, because continuing to send to bad addresses damages deliverability for all customers.` },
      { title: `Sharded sends`, body: `The campaign is split into recipient ranges with durable cursors so workers can crash and resume without double sending, and a per-recipient idempotency record prevents duplicates. Rendering personalization at send time keeps templates small.` },
      { title: `Tracking`, body: `Opens use a tracking pixel and clicks use redirect links with signed ids, both writing to a log stream and rolled up asynchronously. Pixel opens are unreliable due to privacy proxies, so reports should treat them as approximate.` },
    ],
    tradeoffs: [`Shared IP pools are cheap but customers affect each other reputation`, `Per-recipient rendering vs. batch templates`, `Real-time stats vs. batched rollups`],
    followUps: [`How do you warm up a new sending IP?`, `How do you handle a campaign canceled mid-send?`, `How do you comply with unsubscribe within regulation windows?`] }),

  hld({ category, slug: `sms-gateway`, title: `Design an SMS Gateway`, difficulty: `Medium`, companies: [`Twilio`, `Vonage`, `Amazon`, `MessageBird`], tags: [`telecom`, `routing`, `retries`, `delivery-receipts`],
    summary: `Accept messages by API, route each to the best carrier connection by cost and quality, and track delivery status through asynchronous carrier receipts.`,
    functional: [`Send SMS via API with templates`, `Route by destination country and carrier`, `Delivery receipts and status callbacks`, `Inbound messages and opt-out keywords`, `Per-customer rate limits and billing`],
    nonFunctional: [`API accept under 100 ms`, `Typical delivery under 10 s end to end`, `At-least-once submission with dedup`, `No message loss on gateway failure`],
    estimation: [`100M SMS/day = about 1.2k/s average and about 12k/s at 10x peak`, `1 KB per message record x 100M = 100 GB/day`, `90-day retention = 9 TB`],
    api: [`POST /v1/messages {to, from, body, idempotencyKey, callbackUrl}`, `GET /v1/messages/{id}`, `POST /carrier/dlr (receipt callback)`, `POST /v1/inbound webhook to customer`],
    dataModel: [`messages(account_id, message_id, to, status, route_id, segments, ts) partitioned by account_id and time`, `routes(country, prefix, carrier, priority, cost, health)`, `idempotency(account_id, key) -> message_id with TTL`],
    diagram: `flowchart LR
  C[Customer] --> API[Gateway API]
  API --> RL[Rate Limit and Billing]
  RL --> Q[Durable Queue]
  Q --> RTE[Routing Engine]
  RTE --> SMPP1[Carrier Connection A]
  RTE --> SMPP2[Carrier Connection B]
  SMPP1 --> DLR[Receipt Processor]
  SMPP2 --> DLR
  DLR --> DB[Message Store]
  DLR --> CB[Callback Sender]`,
    deepDives: [
      { title: `Routing`, body: `Routes are chosen per destination prefix using live carrier health, delivery rate, latency and cost, with automatic failover when the receipt success rate falls. Content filtering and sender id rules vary by country, so the routing table also encodes compliance requirements.` },
      { title: `Carrier protocols`, body: `Carriers use long-lived SMPP sessions with a bounded send window, so each connection has throughput limits and needs backpressure from the queue. Submits and receipts arrive on different paths, so messages are correlated by the carrier message id stored at submit time.` },
      { title: `Reliability`, body: `Write the message durably before returning 202, then submit with retries. If a submit response is lost, a retry could duplicate the SMS, so use carrier-side idempotency if available, otherwise accept rare duplicates over losses and reconcile with receipts.` },
    ],
    tradeoffs: [`Cheapest route vs. highest delivery quality`, `At-least-once vs. at-most-once submission`, `Direct carrier links vs. aggregators`],
    followUps: [`How do you handle a carrier outage at 12k messages/s?`, `How do you do scheduled sends for 10M numbers?`, `How do you detect traffic pumping fraud?`] }),

  hld({ category, slug: `push-notification-platform`, title: `Design a Push Notification Platform`, difficulty: `Medium`, companies: [`Google`, `Apple`, `OneSignal`, `Airship`], tags: [`push`, `fan-out`, `device-tokens`, `throttling`],
    summary: `Deliver targeted notifications to hundreds of millions of devices through APNs and FCM, handling token churn, user preferences, throttling and large campaign bursts.`,
    functional: [`Register and refresh device tokens`, `Send to a user, segment or topic`, `Templates and localization`, `Preferences, quiet hours and frequency caps`, `Delivery and open analytics`],
    nonFunctional: [`Transactional pushes under 2 s to the provider`, `Broadcast of 100M devices within 10 minutes`, `Respect provider rate limits and connection rules`, `Invalid tokens pruned promptly`],
    estimation: [`500M devices x 200 B token record = 100 GB`, `100M recipients in 600 s = about 167k sends/s`, `At 1 KB payload that is about 167 MB/s to providers`],
    api: [`PUT /v1/devices/{id} {token, platform, userId, locale}`, `POST /v1/notifications {audience, template, data, ttl}`, `POST /v1/topics/{t}/subscribe`, `GET /v1/notifications/{id}/stats`],
    dataModel: [`devices(user_id, device_id, platform, token, last_seen) partitioned by user_id`, `preferences(user_id, channel, quiet_hours, caps)`, `send_log(notification_id, device_id, status, ts) append-only with TTL`],
    diagram: `flowchart LR
  APP[Producer Service] --> API[Notification API]
  API --> AUD[Audience Resolver]
  AUD --> FILT[Preference and Cap Filter]
  FILT --> Q[Partitioned Queue]
  Q --> APNS[APNs Sender Pool]
  Q --> FCM[FCM Sender Pool]
  APNS --> RES[Result Processor]
  FCM --> RES
  RES --> DEV[Device Store]
  RES --> AN[Analytics]`,
    deepDives: [
      { title: `Audience expansion`, body: `Large audiences are resolved by workers that page through segment results and enqueue sends in chunks, rather than the API building one giant list. Chunks have ids so a crashed worker resumes without resending, and campaign pacing can spread load over time to protect downstream systems.` },
      { title: `Provider connections`, body: `APNs and FCM prefer a few persistent multiplexed HTTP/2 connections with many in-flight requests, so sender pools are sized to provider limits and use backoff on throttling responses. Feedback about unregistered tokens updates the device store so we stop sending to dead tokens.` },
      { title: `User experience controls`, body: `Collapse keys and TTLs avoid delivering stale notifications after long offline periods. Frequency caps and quiet hours are checked before enqueueing, using fast per-user counters.` },
    ],
    tradeoffs: [`Priority lanes for transactional vs. bulk traffic add complexity but protect latency`, `Strict frequency caps vs. marketing goals`, `Per-device vs. per-user fan-out for multi-device users`],
    followUps: [`How do you prevent a bug from sending the same push twice to everyone?`, `How do you support in-app inbox as well as push?`, `How do you handle token rotation after reinstall?`] }),

  hld({ category, slug: `webhook-delivery`, title: `Design a Webhook Delivery System`, difficulty: `Medium`, companies: [`Stripe`, `GitHub`, `Shopify`, `Twilio`], tags: [`retries`, `idempotency`, `signing`, `backpressure`],
    summary: `Reliably push events to customer endpoints that may be slow or down, with retries, ordering expectations, signatures and isolation so one bad endpoint does not hurt others.`,
    functional: [`Customers register endpoints and event types`, `Deliver events with signed payloads`, `Automatic retries with backoff`, `Delivery logs and manual replay`, `Disable failing endpoints with notice`],
    nonFunctional: [`First attempt within 5 s of the event`, `At-least-once delivery over a multi-day retry window`, `One slow endpoint cannot starve others`, `Payload authenticity verifiable by receivers`],
    estimation: [`100M events/day = about 1.2k/s average, 5.8k/s at 5x peak`, `5% fail x 3 retries average = 15M retries/day`, `2 KB payload x 100M x 30 days = 6 TB retained`],
    api: [`POST /v1/endpoints {url, events[], secret}`, `GET /v1/events/{id}/deliveries`, `POST /v1/events/{id}/replay`, `Receiver: POST customer-url with X-Signature and X-Event-Id headers`],
    dataModel: [`endpoints(account_id, endpoint_id, url, secret, status, failure_count)`, `events(account_id, event_id, type, payload, ts)`, `deliveries(event_id, endpoint_id, attempt, status_code, next_at) indexed by next_at`],
    diagram: `flowchart LR
  SRC[Event Producers] --> ING[Event Ingest]
  ING --> EV[Event Store]
  ING --> FAN[Endpoint Fan-out]
  FAN --> Q[Per-Endpoint Queues]
  Q --> W[Delivery Workers]
  W --> CUST[Customer Endpoint]
  W --> LOG[Delivery Log]
  W --> RET[Retry Scheduler]
  RET --> Q
  LOG --> UI[Dashboard and Replay]`,
    deepDives: [
      { title: `Isolation and backpressure`, body: `Use per-endpoint concurrency limits and circuit breakers so a customer that takes 30 s to respond occupies only its own slots. Queues are partitioned by endpoint with fair scheduling across tenants, because a shared FIFO would let one failing endpoint head-of-line block everyone.` },
      { title: `Retries`, body: `Exponential backoff with jitter over about three days, with a delay queue keyed by next attempt time so no polling scan of all deliveries is needed. After repeated failures the endpoint is auto-disabled and the owner alerted, which also protects us from useless work.` },
      { title: `Security and semantics`, body: `Sign body plus timestamp with an HMAC secret and include a stable event id so receivers can dedupe and reject replays. Block delivery to private IP ranges and re-resolve DNS at connect time to prevent SSRF against our own network.` },
    ],
    tradeoffs: [`Ordering per object is rarely guaranteed; strict ordering reduces throughput`, `Long retention aids debugging but costs storage`, `Short timeouts protect workers but cause false failures`],
    followUps: [`How do you let customers replay missed events after an outage?`, `How would you rotate signing secrets without downtime?`, `How do you rate-limit delivery to a small customer endpoint?`] }),

  hld({ category, slug: `comment-threading`, title: `Design a Nested Comment System (Reddit-like)`, difficulty: `Medium`, companies: [`Reddit`, `Hacker News`, `Disqus`, `YouTube`], tags: [`tree`, `ranking`, `pagination`, `denormalization`],
    summary: `Store and serve deeply nested comment trees on very popular posts, ranked by votes or recency, with cheap pagination and collapsed branches.`,
    functional: [`Post comments and replies`, `Upvote and downvote`, `Sort by best, new or controversial`, `Load more and collapse threads`, `Edit, delete and moderate`],
    nonFunctional: [`Thread page under 300 ms p95`, `Write acknowledged under 200 ms`, `Vote counts can lag a few seconds`, `Handle posts with 100k comments`],
    estimation: [`30M comments/day = about 350 writes/s`, `Reads 100x writes = 30M x 100 / 86,400 = about 35k reads/s`, `30M x 500 B = 15 GB/day = about 5.5 TB/year`],
    api: [`POST /v1/posts/{p}/comments {parentId, body}`, `GET /v1/posts/{p}/comments?sort=best&limit=200`, `GET /v1/comments/{id}/children?cursor=`, `POST /v1/comments/{id}/vote {dir}`],
    dataModel: [`comments(post_id, comment_id, parent_id, path, depth, score, body) partitioned by post_id`, `path as a materialized path like 0001.0007.0003 for subtree range scans`, `votes(comment_id, user_id, dir) with counter aggregates`],
    diagram: `flowchart LR
  U[Reader] --> API[Comment API]
  API --> CACHE[Ranked Thread Cache]
  API --> DB[Comment Store by Post]
  API --> VQ[Vote Queue]
  VQ --> AGG[Score Aggregator]
  AGG --> DB
  AGG --> RANK[Ranking Job]
  RANK --> CACHE
  DB --> MOD[Moderation Pipeline]`,
    deepDives: [
      { title: `Tree storage`, body: `A materialized path or closure table lets us fetch a whole subtree with one range scan, unlike adjacency lists that need a query per level. Partitioning by post keeps a thread on one shard, and the path also gives a stable order for pagination.` },
      { title: `Ranking and caching`, body: `Rank siblings using a confidence-interval score such as the Wilson lower bound so a comment with 3 of 3 upvotes does not outrank one with 900 of 1,000. The top of each thread is precomputed into a cache and refreshed periodically, since vote scores do not need to be instant.` },
      { title: `Vote write load`, body: `Votes on a hot comment are appended to a queue and aggregated in small batches before updating the counter. This turns thousands of row updates per second on one row into a few batched updates.` },
    ],
    tradeoffs: [`Materialized path is simple but moving a subtree is costly`, `Precomputed rank is fast but slightly stale`, `Truncate deep nesting in UI vs. unlimited depth`],
    followUps: [`How do you load more replies for a collapsed branch?`, `How do you handle a deleted comment that has replies?`, `How do you detect vote brigading?`] }),

  hld({ category, slug: `document-version-history`, title: `Design Document Version History`, difficulty: `Medium`, companies: [`Google`, `Dropbox`, `Notion`, `Microsoft`], tags: [`versioning`, `snapshots`, `delta`, `storage`],
    summary: `Record every edit to a document so users can browse, name and restore past versions, while keeping storage and read cost bounded for long-lived documents.`,
    functional: [`Automatic version timeline grouped by session and author`, `View a document as of any point`, `Restore a previous version`, `Named versions`, `Show diffs and who changed what`],
    nonFunctional: [`Open a past version under 1 s`, `No acknowledged edit is missing from history`, `Storage grows sublinearly with edits`, `Restore never destroys later history`],
    estimation: [`1B ops/day x 100 B = 100 GB/day of operation log`, `A snapshot every 1,000 ops = 1M snapshots/day x 50 KB = 50 GB/day`, `Total about 150 GB/day = about 55 TB/year before compression`],
    api: [`GET /v1/docs/{id}/versions?cursor=`, `GET /v1/docs/{id}/versions/{vid}`, `POST /v1/docs/{id}/restore {versionId}`, `PUT /v1/docs/{id}/versions/{vid}/name`],
    dataModel: [`oplog(doc_id, seq, author, ts, op) append-only partitioned by doc_id`, `snapshots(doc_id, seq, blob_ref) every N ops or T minutes`, `versions(doc_id, version_id, start_seq, end_seq, author_set, name) grouped sessions`],
    diagram: `flowchart LR
  ED[Editor Session] --> OPS[Edit Service]
  OPS --> LOG[Op Log Store]
  LOG --> SNAP[Snapshot Worker]
  SNAP --> OBJ[Snapshot Storage]
  LOG --> GRP[Version Grouper]
  GRP --> VIDX[Version Index]
  U[History Viewer] --> RD[Reconstruction Service]
  RD --> OBJ
  RD --> LOG
  RD --> VIDX`,
    deepDives: [
      { title: `Snapshot plus log`, body: `To open version at seq N, load the nearest earlier snapshot and replay the ops after it. Snapshot spacing trades storage against reconstruction time: every 1,000 ops keeps replay under a few milliseconds of CPU yet avoids storing a full copy per edit.` },
      { title: `Grouping and compaction`, body: `Raw ops are grouped into human-sized versions by idle gaps and author changes, so the timeline shows dozens of entries rather than millions. Old logs can be compacted into snapshots after retention windows, keeping only named versions and sparse checkpoints.` },
      { title: `Restore semantics`, body: `Restore creates a new head by applying the old state as a new change, instead of rewinding the log. This preserves the full history, plays well with collaborators connected live, and makes restore itself undoable.` },
    ],
    tradeoffs: [`Op-log replay is precise but needs snapshots`, `Full snapshots are simple but expensive`, `Compaction saves space but loses fine-grained history`],
    followUps: [`How do you show a diff between two versions of a rich-text doc?`, `How do you satisfy a legal request to purge a specific past edit?`, `How would you support branching drafts?`] }),

  hld({ category, slug: `wiki-search`, title: `Design Enterprise Wiki Search`, difficulty: `Medium`, companies: [`Atlassian`, `Notion`, `Microsoft`, `Google`], tags: [`search`, `inverted-index`, `acl`, `relevance`],
    summary: `Provide fast, relevant full-text search across millions of wiki pages where every result must honor page-level permissions and new edits appear quickly.`,
    functional: [`Full-text query with filters (space, author, date)`, `Typeahead and spelling suggestions`, `Highlighted snippets`, `Permission-aware results`, `Attachment text search`],
    nonFunctional: [`Query p95 under 300 ms`, `Edits searchable within 10 s`, `Never show titles or snippets of pages the user cannot read`, `Handle 2k QPS`],
    estimation: [`50M pages x 10 KB = 500 GB of text`, `Index at roughly 30% = 150 GB, in 10 GB shards = 15 shards`, `2k QPS with 3 replicas per shard means each of 45 shard servers sees about 133 queries/s of its portion`],
    api: [`GET /v1/search?q=&space=&from=&limit=`, `GET /v1/suggest?prefix=`, `POST /internal/index {pageId, version}`, `DELETE /internal/index/{pageId}`],
    dataModel: [`index doc: page_id, space_id, title, body, tags, updated_at, acl_principals[]`, `acl(page_id) -> users and groups with inheritance from space`, `popularity(page_id, views_30d) as a ranking signal`],
    diagram: `flowchart LR
  WIKI[Wiki Service] --> CDC[Change Stream]
  CDC --> IDX[Indexer]
  IDX --> ANA[Text Analysis]
  ANA --> SH[Search Shards]
  U[User] --> QS[Query Service]
  QS --> AUTH[Permission Resolver]
  QS --> SH
  SH --> RR[Re-ranker]
  RR --> QS
  QS --> SUG[Suggest Index]`,
    deepDives: [
      { title: `Permissions`, body: `Index each page with the principals allowed to read it and add a filter on the user and their groups at query time, so unauthorized pages never enter the candidate set. If permissions change, a targeted reindex of affected pages runs from the change stream. A post-filter on a fetched list would leak counts and break pagination.` },
      { title: `Relevance`, body: `Use BM25 with field boosts for title and headings, plus signals like recency, popularity and whether the searcher space matches. Synonyms and stemming are handled at analysis time, and click feedback can be logged for offline tuning.` },
      { title: `Freshness`, body: `Edits are debounced and indexed from the change stream with near-real-time refresh, and deletes are applied as tombstones first so removed pages disappear quickly. Bulk reindexes build a new index and swap an alias to avoid downtime.` },
    ],
    tradeoffs: [`ACL filter in query is correct but costs latency for users in many groups`, `Near-real-time refresh costs segment merges`, `One index per tenant vs. shared index with tenant filter`],
    followUps: [`How do you search inside PDFs and images?`, `How would you add semantic search and keep ACLs correct?`, `How do you reindex after changing analyzers?`] }),

  hld({ category, slug: `forms-survey-builder`, title: `Design a Form and Survey Builder`, difficulty: `Easy`, companies: [`Google`, `Typeform`, `SurveyMonkey`, `Microsoft`], tags: [`forms`, `schema`, `spikes`, `analytics`],
    summary: `Let owners define forms with branching logic, collect responses at spiky volumes and show live result summaries.`,
    functional: [`Build forms with question types and validation`, `Conditional branching`, `Publish a public link`, `Collect and export responses`, `Summary charts of results`],
    nonFunctional: [`Form load under 300 ms globally`, `Submissions never lost once acknowledged`, `Survive a viral form at 5k submissions/s`, `Exports for 1M responses without timeouts`],
    estimation: [`10M responses/day = about 116/s average`, `Viral form peak 5,000/s, 43x the average`, `2 KB per response x 10M = 20 GB/day = about 7.3 TB/year`],
    api: [`POST /v1/forms {title, questions[], logic[]}`, `GET /f/{formId} (public render)`, `POST /f/{formId}/responses {answers}`, `GET /v1/forms/{id}/summary`],
    dataModel: [`forms(form_id, owner_id, version, schema JSON, state)`, `responses(form_id, response_id, form_version, answers JSON, submitted_at) partitioned by form_id`, `aggregates(form_id, question_id, option, count)`],
    diagram: `flowchart LR
  OWN[Owner] --> API[Form API]
  API --> FDB[Form Store]
  FDB --> CDN[CDN Cached Form Definition]
  RESP[Respondent] --> CDN
  RESP --> SUB[Submission Endpoint]
  SUB --> Q[Durable Queue]
  Q --> W[Response Writer]
  W --> RDB[Response Store]
  W --> AGG[Aggregate Counters]`,
    deepDives: [
      { title: `Schema versioning`, body: `Each edit publishes an immutable form version and responses record the version they answered. Editing a live form therefore never breaks old data, and exports map answers to the question definitions of the right version.` },
      { title: `Absorbing spikes`, body: `Published forms are static and served from CDN, so only submissions hit the backend. Submissions go to a durable queue and are written in batches, which flattens a 5k/s burst against a database sized for the average, and validation is repeated server-side.` },
      { title: `Aggregates and export`, body: `Choice-question counts are incremented by the writer in batches, giving live charts without scanning responses. Large exports run as async jobs that stream from a snapshot to object storage and email a link.` },
    ],
    tradeoffs: [`Queue-first writes absorb spikes but acknowledge before the DB commit unless the queue is durable`, `JSON answers are flexible but harder to query than columns`, `Live counters vs. periodic recompute`],
    followUps: [`How do you prevent spam or bot submissions?`, `How would you handle file uploads in responses?`, `How would you support collecting responses offline?`] }),

  hld({ category, slug: `polling-voting-system`, title: `Design a Live Polling and Voting System`, difficulty: `Medium`, companies: [`Twitter`, `Slido`, `Twitch`, `Google`], tags: [`counters`, `hot-keys`, `idempotency`, `real-time`],
    summary: `Count a very large burst of votes on one poll exactly once per voter and show a live tally to millions of watchers without a hot-row bottleneck.`,
    functional: [`Create polls with options and a time window`, `Cast one vote per eligible user`, `Live results updates`, `Final results and audit`, `Optional change of vote before close`],
    nonFunctional: [`Handle 33k votes/s on one poll`, `Exactly one counted vote per user`, `Live tally lag under 2 s`, `Final count exact and auditable`],
    estimation: [`10M voters in 5 minutes = 33,333 votes/s`, `Split each counter over 100 shards = about 333 increments/s per shard`, `Vote dedup record 50 B x 10M = 500 MB, fitting in a memory-backed store`],
    api: [`POST /v1/polls/{id}/votes {optionId} with auth`, `GET /v1/polls/{id}/results`, `GET /v1/polls/{id}/stream (SSE)`, `POST /v1/polls {options[], closesAt}`],
    dataModel: [`votes(poll_id, user_id) unique, value option_id, as the source of truth`, `counters(poll_id, option_id, shard) incremented by aggregator`, `results_cache(poll_id) snapshot refreshed every second`],
    diagram: `flowchart LR
  U[Voter] --> EDGE[Edge and Rate Limit]
  EDGE --> VAPI[Vote API]
  VAPI --> DEDUP[Dedup Store]
  DEDUP --> LOG[Vote Log Stream]
  LOG --> AGG[Sharded Aggregators]
  AGG --> CNT[Counter Shards]
  CNT --> SNAP[Results Snapshot]
  SNAP --> SSE[Live Broadcaster]
  SSE --> U`,
    deepDives: [
      { title: `Once per user`, body: `A conditional write on the key poll plus user, such as set-if-not-exists, decides atomically whether a vote counts, and only first writes append to the vote log. Retries therefore return the same result and cannot double count even with client reconnects.` },
      { title: `Avoiding the hot counter`, body: `All votes target one poll, so one counter row would serialize everything. Spread each option counter across N shards chosen randomly, aggregate in batches from the log, and sum the shards when building the snapshot.` },
      { title: `Live display`, body: `Compute one results snapshot per second and broadcast it, instead of pushing every vote to every watcher, so fan-out cost is independent of voting rate. The authoritative final tally is recomputed from the vote log after close and reconciled.` },
    ],
    tradeoffs: [`Approximate live counts vs. exact live counts`, `Anonymous votes simplify privacy but weaken fraud audit`, `Sharded counters add read cost`],
    followUps: [`How would you stop bots and ballot stuffing?`, `How do you support anonymous voting that is still verifiable?`, `How do you handle a region outage mid-vote?`],
    twists: [{ text: `Voting is open to non-logged-in users from a TV show audience.`, hint: `Think rate limiting by device and network, signed one-time tokens, and accepting some fraud risk with after-the-fact filtering.` }] }),

  hld({ category, slug: `chatbot-platform`, title: `Design an LLM Chatbot Platform`, difficulty: `Hard`, companies: [`OpenAI`, `Anthropic`, `Google`, `Microsoft`], tags: [`llm`, `streaming`, `gpu`, `rag`, `rate-limiting`],
    summary: `Serve conversational assistants backed by large language models: stream tokens, manage conversation context and tools, and keep expensive GPU capacity well utilized and fairly shared.`,
    functional: [`Multi-turn conversations with history`, `Streaming responses`, `Tool and retrieval integration`, `Per-bot configuration and system prompts`, `Feedback and safety filtering`],
    nonFunctional: [`Time to first token under 1 s p95`, `Stream tokens smoothly at 30 to 60 tokens/s`, `Per-tenant quotas and fair scheduling`, `Conversation history durable and private`],
    estimation: [`50M messages/day = about 580 messages/s average`, `Each message generates about 200 tokens at 50 tokens/s = 4 s, so about 580 x 4 = 2,300 concurrent streams`, `Tokens: 50M x (500 input + 200 output) = 35B tokens/day`],
    api: [`POST /v1/chat {conversationId, message} streaming SSE`, `GET /v1/conversations/{id}`, `POST /v1/bots {systemPrompt, tools[], knowledgeBase}`, `POST /v1/feedback {messageId, rating}`],
    dataModel: [`conversations(tenant_id, conv_id, bot_id, created_at)`, `messages(conv_id, seq, role, content, tokens) append-only`, `kb_chunks(kb_id, chunk_id, embedding, text) in a vector index`],
    diagram: `flowchart LR
  C[Client] --> GW[API Gateway]
  GW --> RLQ[Quota and Rate Limiter]
  RLQ --> ORCH[Conversation Orchestrator]
  ORCH --> HIST[Message Store]
  ORCH --> RAG[Retrieval Service]
  RAG --> VEC[Vector Index]
  ORCH --> SAFE[Safety Filters]
  ORCH --> INF[Inference Scheduler]
  INF --> GPU[GPU Model Servers]
  GPU --> ORCH`,
    deepDives: [
      { title: `Inference efficiency`, body: `Continuous batching merges requests at token granularity so GPUs stay busy while some sequences finish, and a KV cache avoids recomputing the prompt per token. Prefix caching reuses the KV state of a shared system prompt across conversations, cutting time to first token and cost.` },
      { title: `Context management`, body: `The model has a fixed context window, so the orchestrator keeps recent turns verbatim and summarizes or retrieves older ones, within a token budget. Counting tokens is done before sending to enforce limits and reserve room for the answer.` },
      { title: `Fair scheduling`, body: `Admission control uses token-based rate limits per tenant and priority queues, with load shedding or a smaller model when queues grow. Streaming through SSE needs sticky routing only for the life of one response, so the orchestrator itself stays stateless.` },
    ],
    tradeoffs: [`Larger models give quality but cost latency and GPUs`, `Large batches improve throughput but hurt per-request latency`, `Retaining full history raises quality and cost`],
    followUps: [`How do you recover a stream when the client disconnects mid-answer?`, `How do you protect against prompt injection through retrieved documents?`, `How would you route simple questions to a cheaper model?`] }),

  hld({ category, slug: `customer-support-ticketing`, title: `Design a Customer Support Ticketing System`, difficulty: `Medium`, companies: [`Zendesk`, `Salesforce`, `Freshworks`, `Intercom`], tags: [`ticketing`, `sla`, `routing`, `email-ingest`],
    summary: `Turn emails, chats and calls into tickets, route them to the right agents, enforce SLA timers and keep a coherent conversation history per customer.`,
    functional: [`Ingest tickets from email, chat, web and API`, `Assignment by skills and load`, `SLA policies with escalation`, `Agent workspace with macros and internal notes`, `Customer satisfaction surveys`],
    nonFunctional: [`Email to visible ticket under 30 s`, `SLA breach alerts accurate within 1 minute`, `Tenant isolation`, `No duplicate tickets from retries`],
    estimation: [`1M tickets/day = about 12 tickets/s average`, `Attachments 20 KB average x 1M = 20 GB/day`, `10M open tickets with SLA timers: indexed by due time, each minute only the few due are fetched instead of scanning 10M`],
    api: [`POST /v1/tickets {channel, requester, subject, body}`, `POST /v1/tickets/{id}/comments {public, body}`, `PUT /v1/tickets/{id} {assignee, status, priority}`, `GET /v1/views/{id}/tickets`],
    dataModel: [`tickets(tenant_id, ticket_id, requester_id, status, priority, assignee, sla_due_at)`, `comments(ticket_id, seq, author, public, body, ts)`, `sla_timers(due_at, ticket_id, policy) sorted by due_at`],
    diagram: `flowchart LR
  EM[Email and Chat Channels] --> ING[Ingest Service]
  ING --> DED[Dedup and Threading]
  DED --> TK[Ticket Store]
  TK --> RT[Routing Engine]
  RT --> AG[Agent Queues]
  TK --> SLA[SLA Timer Service]
  SLA --> ESC[Escalation Notifier]
  TK --> IDX[Search Index]
  AG --> UI[Agent Workspace]`,
    deepDives: [
      { title: `Threading and dedup`, body: `Match inbound email to an existing ticket using the Message-ID, In-Reply-To headers and a ticket token in the reply address, falling back to subject and sender heuristics. Dedup keys on provider message id make ingest retries safe.` },
      { title: `Routing`, body: `Rules and skills map a ticket to a group, then the queue picks an agent by availability and current load, with capacity limits per channel since chats are concurrent and calls are not. Unassigned tickets stay visible in group queues so a stuck assignment never hides work.` },
      { title: `SLA timers`, body: `Store the next due time per ticket in a sorted index, accounting for business hours and pauses when waiting on the customer, and have a scheduler poll only the due range. Status changes recompute the due time idempotently.` },
    ],
    tradeoffs: [`Push assignment vs. agents pulling from a queue`, `Strict SLA recalculation on every edit vs. lazy updates`, `One shared DB vs. per-tenant isolation`],
    followUps: [`How do you merge two tickets from the same customer?`, `How would you auto-suggest answers with an LLM safely?`, `How do you handle a flood of tickets during an outage?`] }),

  hld({ category, slug: `call-center-ivr`, title: `Design a Cloud Call Center and IVR`, difficulty: `Hard`, companies: [`Twilio`, `Amazon`, `Genesys`, `Five9`], tags: [`voip`, `sip`, `ivr`, `queueing`, `asr`],
    summary: `Handle thousands of concurrent phone calls with an interactive voice menu, speech recognition, skills-based queueing and handoff to live agents with call recording.`,
    functional: [`Inbound and outbound calls over the phone network`, `Configurable IVR flows with DTMF and speech`, `Queueing with priority and skills routing`, `Transfer, conference and hold`, `Recording and transcripts`],
    nonFunctional: [`Call setup under 2 s`, `Voice latency under 150 ms and jitter-buffered`, `No dropped calls during a node failure`, `Recordings retained and encrypted for compliance`],
    estimation: [`1M calls/day x 4 min = 4M call-minutes, average concurrency 4M / 1,440 = about 2,800`, `Peak is about 3.6x = 10,000 concurrent calls`, `G.711 at 64 kbps each way = 128 kbps per call x 10,000 = 1.28 Gbps`],
    api: [`SIP INVITE from carrier trunks to the SBC`, `POST /v1/flows {nodes[], transitions[]}`, `POST /v1/calls/{id}/transfer {agentId}`, `GET /v1/recordings/{callId}`],
    dataModel: [`calls(call_id, from, to, state, flow_id, agent_id, start_ts, end_ts)`, `queues(queue_id, skills[], priority) with entries in an in-memory ordered structure`, `agents(agent_id, skills[], state, current_calls)`],
    diagram: `flowchart LR
  PSTN[Phone Network] --> SBC[Session Border Controller]
  SBC --> SIP[SIP Signaling Cluster]
  SIP --> IVR[IVR Flow Engine]
  IVR --> ASR[Speech Recognition]
  IVR --> TTS[Text to Speech]
  IVR --> Q[Skills Queue Router]
  Q --> AGT[Agent Softphone]
  SIP --> MEDIA[Media Server]
  MEDIA --> REC[Recording Storage]`,
    deepDives: [
      { title: `Signaling vs media`, body: `SIP signaling is stateful and light, while RTP media is bandwidth heavy and latency sensitive, so they run on separate tiers that scale independently. Media servers are placed near carriers and agents, and a call keeps its media path even if a signaling node fails, with the call state replicated to a standby.` },
      { title: `IVR engine`, body: `Flows are state machines interpreted by a stateless engine with call state held in a fast store, so any worker can continue a call after failure. Speech input streams audio to ASR with timeouts and confidence thresholds, falling back to DTMF or a retry prompt when recognition is poor.` },
      { title: `Queueing and routing`, body: `Waiting calls sit in priority queues with longest-wait-first within a priority, matched to agents by skill and availability. Callbacks can replace waiting when queues are long, and the router publishes estimated wait times from recent handle times.` },
    ],
    tradeoffs: [`Cloud SBC placement near carriers vs. central for simplicity`, `Streaming ASR cost vs. DTMF only menus`, `Recording everything vs. selective for cost and privacy`],
    followUps: [`How do you survive a carrier trunk outage?`, `How would you detect and redact sensitive spoken data in recordings?`, `How do you do predictive outbound dialing safely?`],
    twists: [{ text: `Regulation requires pausing recording while the caller reads payment details.`, hint: `Think a pause API tied to the agent UI or a DTMF masking path that never touches the recorder.` }] }),

  hld({ category, slug: `online-classroom`, title: `Design an Online Classroom Platform`, difficulty: `Medium`, companies: [`Zoom`, `Google`, `Coursera`, `Microsoft`], tags: [`video`, `live-streaming`, `engagement`, `recording`],
    summary: `Run live classes of 30 to 500 students with teacher video, screen share, chat, polls and breakout rooms, scaling smoothly from interactive small groups to broadcast-style lectures.`,
    functional: [`Scheduled classes with join links and roster`, `Teacher video, screen share and whiteboard`, `Student hand raise, chat and polls`, `Breakout rooms`, `Recording and attendance reports`],
    nonFunctional: [`Interactive latency under 300 ms for speakers`, `Class start with 1M concurrent students platform-wide`, `Attendance accurate within a minute`, `Graceful behavior on weak home networks`],
    estimation: [`1M concurrent students x 1 Mbps = 1 Tbps egress`, `30 students per class = about 33,000 classes running at once`, `Recording: 1 hour of 2 Mbps = 900 MB per class-hour`],
    api: [`POST /v1/classes {courseId, start, mode}`, `POST /v1/classes/{id}/join -> {mediaToken, mode}`, `POST /v1/classes/{id}/breakouts {groups}`, `GET /v1/classes/{id}/attendance`],
    dataModel: [`classes(class_id, course_id, teacher_id, start, mode, state)`, `attendance(class_id, student_id, joined_at, left_at, active_seconds)`, `chat(class_id, seq, user_id, text) append-only`],
    diagram: `flowchart LR
  T[Teacher] --> SFU[Interactive SFU]
  S[Students] --> SFU
  SFU --> CTRL[Class Controller]
  CTRL --> META[Class Store]
  SFU --> REC[Recorder]
  REC --> OBJ[Object Store]
  SFU --> HLS[Low-Latency Stream Packager]
  HLS --> CDN[CDN]
  CDN --> S
  S --> CHAT[Chat and Poll Service]`,
    deepDives: [
      { title: `Two modes`, body: `Small classes use an SFU where every student can speak, while large lectures switch to broadcast: the teacher goes to an SFU, which feeds a low-latency HLS or WebRTC fan-out tier through a CDN. A student who raises a hand is promoted into the interactive path, so costs stay low for the silent majority.` },
      { title: `Breakout rooms`, body: `The controller creates temporary sub-rooms on the same or nearby SFUs and moves participants by issuing new tokens, while the teacher keeps a view of all rooms. A countdown and a recall command bring everyone back, and state is kept in the controller so a reconnect lands in the right room.` },
      { title: `Attendance and engagement`, body: `Client heartbeats record active time and the server combines this with media presence to avoid counting an idle tab. Heartbeats are aggregated in memory then flushed in batches, so 1M students do not cause 1M writes per minute.` },
    ],
    tradeoffs: [`Interactive for everyone vs. broadcast plus promotion`, `Low-latency HLS adds seconds but scales cheaply`, `Client-side vs. server-side recording`],
    followUps: [`How do you support students on 2G or low-power devices?`, `How do you prevent uninvited participants from joining?`, `How would you run an exam with proctoring?`] }),
];
