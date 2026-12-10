import { hld } from '../helpers';
const category = `Geo, Mobility and IoT`;
export const batch7 = [
  hld({ category, slug: `nearby-friends`, title: `Design Nearby Friends`, difficulty: `Medium`, companies: [`Facebook`, `Snap`, `Life360`], tags: [`geo`, `pub-sub`, `websocket`, `fan-out`],
    summary: `Show opted-in users which of their friends are within a given radius, updated continuously as everyone moves. The challenge is the fan-out of location updates to friends without scanning the whole friend graph per update.`,
    functional: [`Opt in and out of location sharing`, `See a list of friends within a configurable radius with approximate distance`, `Receive live updates as friends move`, `Hide location from selected friends`],
    nonFunctional: [`Updates visible to friends within 5 s p99`, `99.95 percent availability for the stream`, `Location history is ephemeral with a retention of minutes, not days`, `Eventual consistency is fine; privacy settings must apply within 1 s`],
    estimation: [`10M concurrent sharing users, one update every 30 s = 10M / 30 = 333k updates/s`, `Avg 40 online friends who share = 333k x 40 = 13.3M fan-out checks/s, so fan-out must be filtered server-side`, `Last-known location 10M x 100 B = 1 GB, fits in an in-memory cache cluster`],
    api: [`WS /v1/stream  client sends {lat, lng, ts} and receives {friendId, lat, lng, distance}`, `POST /v1/sharing {enabled, audience}`, `GET /v1/nearby?radius=  initial snapshot of nearby friends`],
    dataModel: [`location_cache: key=userId, value={lat, lng, ts} with TTL 120 s, sharded by userId`, `friends(userId, friendId, shareLevel) partitioned by userId`, `pub-sub channel per user: friends subscribe to the channels of friends who share`],
    diagram: `flowchart LR
  C[Mobile Client] --> WS[WebSocket Gateway]
  WS --> LS[Location Service]
  LS --> LC[(Location Cache)]
  LS --> PS[[Pub Sub per User Channel]]
  PS --> WS
  LS --> FG[(Friend Graph Store)]
  LS --> HIST[(Short Retention History)]
  WS --> PRIV[Privacy Service]`,
    deepDives: [
      { title: `Fan-out strategy`, body: `Each user has a pub-sub channel; on connect a client subscribes to the channels of its sharing friends. A publisher only pays one write and subscribers do the distance check, which avoids a graph lookup per update. For very popular accounts, cap subscriptions or require mutual follow to bound fan-out.` },
      { title: `Reducing update volume`, body: `Clients suppress updates when moved less than a threshold, and the server only forwards to a friend when the pair crossed a distance bucket or moved more than the display precision. This cuts traffic by an order of magnitude because most people are stationary.` },
      { title: `Privacy and precision`, body: `Round coordinates server-side to a coarse grid before publishing so exact positions never leave the service for friends who only get area-level access. Revoking sharing must delete cache entries and unsubscribe live sessions immediately.` },
    ],
    tradeoffs: [`Push per-friend channels vs. geospatial index query on poll`, `Exact coordinates vs. coarse buckets for privacy and bandwidth`, `In-memory only history vs. durable trail for safety features`],
    followUps: [`How do you handle a user with 5,000 friends?`, `How do you scale the pub-sub layer across regions?`, `How would you add a find friends at a mall feature using indoor positioning?`],
    twists: [{ text: `Product wants to show friends of friends who are nearby, with consent.`, hint: `Think two-hop graph expansion cost, and use a geohash cell index so you query by cell then filter by graph.` }] }),

  hld({ category, slug: `proximity-service`, title: `Design a Proximity Service`, difficulty: `Medium`, companies: [`Yelp`, `Google`, `Uber`, `Foursquare`], tags: [`geohash`, `quadtree`, `search`, `read-heavy`],
    summary: `Given a location and radius, return nearby businesses quickly. The challenge is choosing a spatial index that handles uneven density, such as a dense city center versus empty countryside, while serving heavy read traffic.`,
    functional: [`Search businesses by location, radius and optional category`, `Business owners add, update and delete listings`, `View business details and photos`, `Results ranked by distance and rating`],
    nonFunctional: [`Search p99 under 100 ms`, `99.99 percent availability for reads`, `Listing updates visible within minutes (eventual consistency)`, `Read to write ratio above 1000 to 1`],
    estimation: [`200M DAU x 5 searches = 1B searches/day, about 11.6k QPS average and about 35k QPS at 3x peak`, `100M businesses x 1 KB = 100 GB of core data, fits on a few replicas`, `Geohash index entries 100M x 24 B = 2.4 GB, can live fully in memory`],
    api: [`GET /v1/search?lat=&lng=&radius=&category=&cursor=`, `GET /v1/businesses/{id}`, `POST /v1/businesses and PUT /v1/businesses/{id}`],
    dataModel: [`businesses(id, name, lat, lng, category, geohash, rating) sharded by id`, `geo_index(geohash_prefix, business_id) secondary index or in-memory quadtree rebuilt nightly plus deltas`, `Read replicas per region; cache of popular cells`],
    diagram: `flowchart LR
  U[Client] --> LB[Load Balancer]
  LB --> SS[Search Service]
  SS --> GC[(Geo Index Cache)]
  SS --> BD[(Business DB Replicas)]
  LB --> BS[Business Service]
  BS --> PDB[(Primary DB)]
  PDB --> IDX[Index Builder]
  IDX --> GC`,
    deepDives: [
      { title: `Choosing the index`, body: `Geohash maps a cell to a string prefix so a prefix scan returns a cell and its 8 neighbours cover the radius edge cases. Quadtrees adapt cell size to density and split when a cell holds too many points, which handles Manhattan versus Montana better but is harder to shard. Pick geohash for simplicity and a database-friendly index, quadtree when density skew hurts.` },
      { title: `Expanding the search`, body: `Start at the geohash precision matching the radius, query the cell and neighbours, and if fewer than N results come back, drop one precision level and retry. Then compute true distance and re-rank, because cell membership over-approximates the circle.` },
      { title: `Update path`, body: `Writes go to the primary DB and a change stream updates the index asynchronously. Because searches are tolerant to minutes of staleness, we avoid synchronous index writes and keep reads fast.` },
    ],
    tradeoffs: [`Geohash vs. quadtree vs. S2 cells`, `In-memory index (fast, rebuild cost) vs. database index (simpler)`, `Shard by region vs. by business id`],
    followUps: [`How do you handle a search that straddles the antimeridian or a cell boundary?`, `How would you add real-time open now filtering?`, `How do you rank beyond distance?`] }),

  hld({ category, slug: `eta-service`, title: `Design an ETA Service`, difficulty: `Hard`, companies: [`Google`, `Uber`, `Lyft`, `Grab`], tags: [`routing`, `graph`, `ml`, `latency`],
    summary: `Predict travel time between two points using road graphs and live traffic. The challenge is combining a fast shortest-path engine with continuously changing edge weights and an ML correction, at tens of thousands of queries per second.`,
    functional: [`Return ETA and distance for origin and destination`, `Batch ETA from one driver to many candidate pickups`, `Reflect live traffic and incidents`, `Support multiple modes such as car, bike and walking`],
    nonFunctional: [`p99 under 50 ms for single ETA`, `99.99 percent availability`, `Accuracy: median error under 10 percent`, `Traffic data freshness under 2 minutes`],
    estimation: [`Road graph 500M edges x 16 B = 8 GB, fits in memory per routing node`, `200k ETA queries/s; one node handles about 2k/s with preprocessed graph, so about 100 nodes plus headroom`, `Traffic updates 1M segments every 60 s = about 17k edge updates/s`],
    api: [`POST /v1/eta {origin, destination, mode, departAt}`, `POST /v1/eta/matrix {origins[], destinations[]}`, `Internal: PUT /v1/traffic/segments {segmentId, speed, ts}`],
    dataModel: [`graph partitions: nodes, edges(id, from, to, length, base_speed) loaded into memory, partitioned by region`, `live_speed: key=segmentId, value=speed with TTL, in a replicated cache`, `historical_speed(segmentId, hour_of_week, speed) used as a fallback prior`],
    diagram: `flowchart LR
  C[Client] --> API[ETA API]
  API --> RT[Routing Engine Partitioned]
  RT --> G[(In-memory Road Graph)]
  RT --> TS[(Live Traffic Cache)]
  API --> ML[ETA Correction Model]
  ML --> HS[(Historical Speeds)]
  PR[Probe Data Stream] --> TA[Traffic Aggregator]
  TA --> TS`,
    deepDives: [
      { title: `Fast shortest path`, body: `Plain Dijkstra on a continent graph is too slow. Contraction hierarchies or multi-level partitioning precompute shortcuts so queries touch thousands of nodes instead of millions. The weights change with traffic, so use customizable variants that recompute only the weight layer in seconds without rebuilding topology.` },
      { title: `Live traffic`, body: `Aggregate GPS probes per segment in short windows, map-match them to edges, and blend with the historical speed for that hour of week when samples are sparse. Smoothing avoids flapping on a single slow vehicle.` },
      { title: `ML correction`, body: `Graph-based ETA is systematically biased at traffic lights and turns. A gradient-boosted or neural model takes route features and the base ETA, then predicts a residual, trained on completed trips. The residual keeps the model small and falls back to the base ETA if the model is down.` },
    ],
    tradeoffs: [`Precomputed hierarchy (fast queries, slow weight updates) vs. plain search (flexible)`, `Accuracy vs. latency for matrix queries`, `Per-region partitions vs. one global graph`],
    followUps: [`How do you answer the matrix of 100 drivers by 1 rider efficiently?`, `How do you handle a road closure reported 30 seconds ago?`, `How do you detect that the ETA model is degrading?`],
    twists: [{ text: `Support departure time in the future, such as leave at 8am Monday.`, hint: `Use time-dependent edge weights from historical profiles instead of live speed.` }] }),

  hld({ category, slug: `delivery-route-optimization`, title: `Design a Delivery Route Optimization System`, difficulty: `Hard`, companies: [`Amazon`, `UPS`, `DoorDash`, `Instacart`], tags: [`vrp`, `optimization`, `batch`, `routing`],
    summary: `Assign thousands of delivery stops to vehicles and order each route to minimize time and cost under time windows and capacities. The challenge is that this is NP-hard, so the system must deliver good-enough solutions on a deadline and re-plan when reality changes.`,
    functional: [`Ingest orders with address, time window and load`, `Plan routes per vehicle at the start of day`, `Re-optimize mid-day after delays, cancellations or new orders`, `Send ordered stops to driver apps`],
    nonFunctional: [`Initial plan for 100k stops within 10 minutes`, `Re-plan for a single depot in under 30 s`, `Plans must respect hard constraints such as capacity and time windows`, `99.9 percent availability for driver route reads`],
    estimation: [`100k stops/day across 4k vehicles = 25 stops per vehicle`, `Distance matrix per depot cluster of 500 stops = 500 x 500 = 250k pairs; across 200 clusters = 50M pairs, cached by geohash pair`, `Route payload 25 stops x 200 B = 5 KB per driver, negligible bandwidth`],
    api: [`POST /v1/plans {depotId, orders[], vehicles[], constraints}`, `POST /v1/plans/{id}/reoptimize {events[]}`, `GET /v1/drivers/{id}/route`],
    dataModel: [`orders(id, geo, window_start, window_end, demand, status)`, `routes(id, vehicle_id, stops[], planned_eta[], version)`, `distance_cache(origin_cell, dest_cell, mode, seconds) in a key-value store`],
    diagram: `flowchart LR
  OM[Order Management] --> PL[Planner API]
  PL --> CL[Clustering Service]
  CL --> SOL[Solver Workers]
  SOL --> DM[(Distance Matrix Cache)]
  SOL --> RS[(Route Store)]
  RS --> DA[Driver App Gateway]
  DA --> EV[[Event Stream]]
  EV --> PL`,
    deepDives: [
      { title: `Decomposition`, body: `First cluster stops geographically by depot and then by sweep or k-means so each solver gets a few hundred stops. Heuristics such as savings or insertion build a starting solution and local search such as 2-opt or large neighbourhood search improves it until the time budget expires. This anytime behaviour guarantees an answer on deadline.` },
      { title: `Distance matrices`, body: `Computing a road-network matrix dominates cost. Snap stops to grid cells and cache cell-to-cell travel times, falling back to straight-line times with a detour factor for first-pass clustering and exact routing only in the final refinement.` },
      { title: `Re-optimization`, body: `Freeze the already-driven prefix of each route and only reorder the remaining stops, with a penalty for changing what the driver already sees. This keeps drivers from feeling the route jumps around.` },
    ],
    tradeoffs: [`Solution quality vs. solve time`, `Global optimization vs. per-cluster independence`, `Stable routes for drivers vs. optimal re-plans`],
    followUps: [`How do you add pickup and delivery pairs?`, `How do you test that a new solver version is better?`, `How do you handle a vehicle breakdown at noon?`] }),

  hld({ category, slug: `parking-finder`, title: `Design a Parking Finder`, difficulty: `Easy`, companies: [`Google`, `ParkMobile`, `SpotHero`, `Bosch`], tags: [`geo`, `iot`, `availability`, `reservation`],
    summary: `Help drivers find nearby parking with live availability and optionally reserve a spot. The challenge is turning noisy sensor and crowd data into a trustworthy availability estimate and preventing double booking of reserved spots.`,
    functional: [`Search lots and street segments near a destination`, `Show live availability and price`, `Reserve and pay for a spot for a time window`, `Operators ingest sensor or gate counter data`],
    nonFunctional: [`Search p99 under 200 ms`, `Availability data staleness under 60 s for sensor-backed lots`, `Reservations strongly consistent, no double booking`, `99.9 percent availability`],
    estimation: [`1M sensors reporting once a minute = 1M / 60 = about 16.7k events/s`, `5M spots x 200 B state = 1 GB, fits in a cache`, `2M searches/day = about 23 QPS average, so reads are cheap; the cost is ingest`],
    api: [`GET /v1/parking?lat=&lng=&radius=&at=`, `POST /v1/reservations {lotId, spotType, start, end}`, `POST /v1/lots/{id}/occupancy {count, ts}`],
    dataModel: [`lots(id, geohash, capacity, price_rules, operator)`, `occupancy: key=lotId, value={free, confidence, ts} in cache`, `reservations(lot_id, spot_type, slot_start, slot_end, user_id) with a unique constraint on counted capacity per slot`],
    diagram: `flowchart LR
  S[Sensors and Gates] --> IN[Ingest Gateway]
  IN --> K[[Event Stream]]
  K --> AV[Availability Aggregator]
  AV --> C[(Availability Cache)]
  U[Driver App] --> API[Search API]
  API --> C
  API --> GI[(Lot Geo Index)]
  U --> RV[Reservation Service]
  RV --> DB[(Reservation DB)]`,
    deepDives: [
      { title: `Availability estimation`, body: `For lots without sensors, combine historical occupancy by time of day with recent reservation counts and crowd reports. Return a confidence value and show likely full instead of a fake exact number, because wrong certainty makes users distrust the app.` },
      { title: `No double booking`, body: `Treat reservations as counted capacity per lot and time slot. Increment a per-slot counter in a conditional update that fails when the count would exceed capacity, which is atomic in a single partition and does not need distributed locks.` },
      { title: `Arrival drift`, body: `Hold the spot for a grace period past the start, then release it. Release reservation capacity early if the user cancels, and charge based on actual gate in and out times when integrated.` },
    ],
    tradeoffs: [`Spot-level tracking vs. lot-level counts`, `Trusting sensors vs. blending crowd data`, `Hard reservation vs. soft guarantee with overbooking`],
    followUps: [`How do you show street parking with no sensors?`, `How would you add dynamic pricing?`, `How do you handle a lot operator whose feed goes silent?`] }),

  hld({ category, slug: `bike-sharing`, title: `Design a Bike Sharing System`, difficulty: `Medium`, companies: [`Lyft`, `Citi Bike`, `Mobike`, `Lime`], tags: [`rental`, `iot`, `rebalancing`, `payments`],
    summary: `Let users unlock a bike at one dock or location and return it elsewhere, billing by time. The challenge is correct rental state across flaky connectivity and rebalancing bikes toward stations where demand will be.`,
    functional: [`Find stations or bikes with availability`, `Unlock a bike and start a rental`, `End the rental on docking and charge the user`, `Operators view fleet health and rebalance tasks`],
    nonFunctional: [`Unlock within 3 s of a scan`, `Rental state is exactly once: one active rental per user and per bike`, `99.9 percent availability`, `Billing must be correct even if the bike was offline at return`],
    estimation: [`1M rides/day = about 11.6 rides/s average, about 60/s at peak`, `100k bikes sending status every 10 s = 10k events/s`, `Ride record 500 B x 1M = 500 MB/day`],
    api: [`GET /v1/stations?lat=&lng=`, `POST /v1/rentals {bikeId, userId}`, `POST /v1/rentals/{id}/end {stationId, ts}`],
    dataModel: [`bikes(id, state, station_id, battery, lock_state, version)`, `rentals(id, user_id, bike_id, start_ts, end_ts, status) with unique active rental per bike and user`, `station_status: key=stationId, value={bikes, docks} cached`],
    diagram: `flowchart LR
  A[Rider App] --> API[Rental API]
  API --> RS[(Rental DB)]
  API --> LK[Lock Command Service]
  LK --> BK[Bike or Dock]
  BK --> TL[Telemetry Ingest]
  TL --> K[[Event Stream]]
  K --> ST[Station Status Updater]
  ST --> SC[(Status Cache)]
  K --> RB[Rebalancing Planner]
  API --> PAY[Payment Service]`,
    deepDives: [
      { title: `Unlock protocol`, body: `The server creates a pending rental with a version check on the bike row and sends a signed, short-lived unlock token via the app over Bluetooth or via the cloud to the lock. The rental becomes active only when the lock acks, and a timeout reverts pending to cancelled so a bike is never stuck reserved.` },
      { title: `Offline returns`, body: `Locks buffer the dock event with a local timestamp and report on reconnect. Billing uses the lock timestamp bounded by sanity checks, and an idempotent end-rental call prevents double charges when the app and lock both report.` },
      { title: `Rebalancing`, body: `Forecast per-station demand by hour using history and weather, compute the target stock, and generate tasks for trucks that minimize travel while covering the largest gaps. Incentives like ride credits for returning to low stations offload some of the work.` },
    ],
    tradeoffs: [`Dockless freedom vs. station predictability`, `Pre-authorized card hold vs. post-paid billing`, `Central lock command vs. offline unlock tokens`],
    followUps: [`How do you prevent a bike from being used by two riders if the app retries?`, `How do you detect stolen or broken bikes?`, `How do you compute the price for a subscription plus overage?`] }),

  hld({ category, slug: `scooter-fleet-management`, title: `Design a Scooter Fleet Management Platform`, difficulty: `Medium`, companies: [`Bird`, `Lime`, `Tier`, `Voi`], tags: [`iot`, `fleet`, `geofence`, `operations`],
    summary: `Track and control hundreds of thousands of dockless scooters, enforce city rules such as no-ride and slow zones, and coordinate chargers and mechanics. The challenge is intermittent cellular connectivity with strict safety-critical geofence enforcement.`,
    functional: [`Ingest scooter telemetry such as location, battery and faults`, `Remote lock, unlock and speed-limit commands`, `Enforce city geofences including no-ride and slow zones`, `Generate tasks for charging, repair and relocation`],
    nonFunctional: [`Command delivery under 2 s when the scooter is online`, `Telemetry loss tolerated, command idempotency required`, `Geofence enforcement works offline on the device`, `99.9 percent control plane availability`],
    estimation: [`200k scooters; 20k riding pinging every 5 s = 4k/s, 180k idle pinging every 60 s = 3k/s, total about 7k events/s`, `Event 200 B x 7k/s = 1.4 MB/s = about 120 GB/day`, `City geofence file 50k polygons x 500 B = 25 MB, pushed as a versioned diff`],
    api: [`POST /v1/scooters/{id}/commands {type, params, idempotencyKey}`, `GET /v1/fleet?bbox=&state=`, `PUT /v1/cities/{id}/geofences  versioned rules`],
    dataModel: [`scooter_state: key=scooterId, value={lat, lng, battery, lock, fw, last_seen} in a key-value store`, `telemetry(scooter_id, ts, payload) time-series partitioned by day`, `tasks(id, type, scooter_id, assignee, status, priority)`],
    diagram: `flowchart LR
  SC[Scooter] --> MQ[MQTT Gateway]
  MQ --> K[[Telemetry Stream]]
  K --> SS[(State Store)]
  K --> TS[(Time Series Store)]
  OPS[Ops Console] --> CMD[Command Service]
  CMD --> MQ
  K --> TG[Task Generator]
  TG --> TQ[(Task Queue)]
  GF[Geofence Service] --> MQ`,
    deepDives: [
      { title: `Offline geofence enforcement`, body: `Cellular drops in tunnels and garages, so the scooter stores a compact geofence set with a version number and enforces slow or stop locally with its own GPS. The cloud only distributes updates and audits compliance, because a safety rule cannot depend on a round trip.` },
      { title: `Commands over unreliable links`, body: `Commands carry an id and expiry, are persisted, and delivered over MQTT with QoS 1. The device acks after applying and the service retries until ack or expiry. Idempotency keys make a duplicated unlock harmless.` },
      { title: `Task generation`, body: `Rules turn state into tasks: battery below 20 percent creates a charge task, no movement for 7 days creates a lost-or-stuck check. Deduplicate by scooter and type and batch-assign to nearby chargers to cut travel.` },
    ],
    tradeoffs: [`Device-side logic vs. cloud control`, `High-frequency pings (accuracy, cost) vs. low-frequency (battery, bill)`, `Gig chargers vs. employed ops`],
    followUps: [`How do you roll out firmware to 200k scooters safely?`, `How do you detect GPS spoofing or tampering?`, `How do you let a city dynamically change a slow zone for an event?`],
    twists: [{ text: `A city requires parking only in designated corrals and verification by photo.`, hint: `Add a post-ride validation pipeline with image check and a pending-fee state in the rental flow.` }] }),

  hld({ category, slug: `flight-booking`, title: `Design a Flight Booking System`, difficulty: `Hard`, companies: [`Expedia`, `Kayak`, `Amadeus`, `Booking.com`], tags: [`search`, `inventory`, `saga`, `caching`],
    summary: `Search across many airlines for itineraries and book one with payment. The challenge is a search-heavy workload over volatile third-party inventory and a booking flow spanning airlines and payment where prices and seats can change mid-flow.`,
    functional: [`Search itineraries by route and dates with filters`, `Show price, fare rules and seats`, `Book and pay for an itinerary`, `Manage, change and cancel bookings`],
    nonFunctional: [`Search p95 under 3 s despite slow suppliers`, `Booking is atomic across seat hold and payment, no charge without ticket`, `99.95 percent availability`, `Search results may be minutes stale, booking revalidates price`],
    estimation: [`50k search QPS peak with a 100:1 search-to-book ratio = 500 bookings/s`, `Cache hit rate 80 percent cuts supplier calls to 10k/s`, `Cached result 20 KB x 5M hot route-date keys = 100 GB`],
    api: [`GET /v1/search?from=&to=&date=&pax=`, `POST /v1/bookings {offerId, passengers, paymentToken, idempotencyKey}`, `DELETE /v1/bookings/{id}`],
    dataModel: [`offers cache: key=route+date+pax, value=ranked itineraries with TTL 5-15 min`, `bookings(id, status, pnr, total, created_at) partitioned by id`, `booking_steps(booking_id, step, status) for saga state`],
    diagram: `flowchart LR
  U[User] --> API[Search API]
  API --> OC[(Offer Cache)]
  API --> AG[Supplier Aggregator]
  AG --> AL1[Airline A]
  AG --> AL2[Airline B]
  AG --> GDS[GDS]
  U --> BK[Booking Service]
  BK --> SG[Saga Orchestrator]
  SG --> PAY[Payment]
  SG --> AG
  SG --> BDB[(Booking DB)]`,
    deepDives: [
      { title: `Search fan-out`, body: `Query suppliers in parallel with a per-supplier timeout and return partial results progressively, since the slowest airline should not set page latency. Cache popular route-date combinations with a short TTL, and populate offline from fare-change feeds.` },
      { title: `Booking saga`, body: `Revalidate the price, hold the seat, authorize payment, ticket, then capture. Each step is persisted with compensation: void the authorization if ticketing fails, release the hold if payment fails. An idempotency key makes retries safe.` },
      { title: `Price changes`, body: `If the repriced fare differs, stop and ask the user to confirm instead of silently charging more. Hold fares from the supplier are best-effort, so the UI must communicate that the final price is confirmed at booking.` },
    ],
    tradeoffs: [`Freshness of search vs. supplier cost and latency`, `Authorize then capture vs. immediate charge`, `One saga orchestrator vs. choreography`],
    followUps: [`How do you build multi-airline itineraries?`, `How do you handle a ticketing timeout where state is unknown?`, `How do you dedupe near-identical results?`] }),

  hld({ category, slug: `airline-seat-inventory`, title: `Design an Airline Seat Inventory System`, difficulty: `Hard`, companies: [`Sabre`, `Amadeus`, `Delta`, `Lufthansa`], tags: [`inventory`, `consistency`, `overbooking`, `revenue`],
    summary: `Authoritative source of how many seats of each fare class remain on every flight. The challenge is high-contention counters across channels, controlled overbooking and strict consistency so a seat is never sold twice beyond policy.`,
    functional: [`Maintain seats per flight, cabin and booking class`, `Hold, sell and release inventory`, `Seat map selection per passenger`, `Revenue management adjusts class availability and overbooking limits`],
    nonFunctional: [`Strong consistency per flight inventory`, `Hold and sell latency under 100 ms p99`, `99.99 percent availability, since booking is revenue`, `Full audit trail of every inventory change`],
    estimation: [`5k flights/day x 300 seats = 1.5M seats/day; with a 330 day booking horizon about 500M seat slots in the open window`, `Inventory counters 5k flights x 330 days x 10 classes x 16 B = about 264 MB, fits in memory`, `Peak 2k holds and sells/s concentrated on popular flights`],
    api: [`POST /v1/flights/{id}/holds {class, count, ttl}`, `POST /v1/holds/{id}/confirm`, `GET /v1/flights/{id}/availability`],
    dataModel: [`inventory(flight_id, date, class, authorized, sold, held, version) partitioned by flight_id`, `holds(id, flight_id, class, count, expires_at, status)`, `seat_assignments(flight_id, seat, pax_id) unique on seat`],
    diagram: `flowchart LR
  CH[Channels Web GDS Agents] --> GW[Inventory Gateway]
  GW --> INV[Inventory Service Partitioned]
  INV --> DB[(Inventory Store)]
  INV --> HX[Hold Expiry Worker]
  HX --> DB
  INV --> LOG[[Change Log]]
  LOG --> RM[Revenue Management]
  RM --> INV
  LOG --> AUD[(Audit Store)]
  GW --> SM[Seat Map Service]`,
    deepDives: [
      { title: `Single-writer per flight`, body: `Route all operations for a flight to one partition leader which serializes updates, so counter correctness does not need cross-node locks. A conditional update on sold plus held less than authorized prevents oversell, and a version column detects lost updates.` },
      { title: `Overbooking`, body: `Authorized capacity is set above physical seats using no-show forecasts. It is a business policy value changed by revenue management, not an inventory bug, and denied boarding costs are weighed against empty seats.` },
      { title: `Holds`, body: `Holds decrement availability and expire via a TTL sweeper so abandoned checkouts return inventory. Expiry runs in the partition so it serializes with confirms and avoids a confirm racing an expiry.` },
    ],
    tradeoffs: [`Strict counters vs. eventual caches for availability display`, `Short hold TTL (inventory efficiency) vs. long TTL (user experience)`, `Per-class counters vs. nested booking-class buckets`],
    followUps: [`How do you move a flight when the aircraft is swapped to a smaller one?`, `How do you reconcile with a partner airline codeshare inventory?`, `How do you recover a partition leader after a crash without losing holds?`] }),

  hld({ category, slug: `train-reservation`, title: `Design a Train Reservation System`, difficulty: `Hard`, companies: [`IRCTC`, `Deutsche Bahn`, `Amtrak`, `Trainline`], tags: [`inventory`, `flash-sale`, `segments`, `queueing`],
    summary: `Book seats on multi-stop trains where a seat can be sold for different segments of the route. The challenge is segment-aware inventory plus a flash-sale spike when booking opens for popular trains.`,
    functional: [`Search trains between stations on a date`, `Check availability by class and quota`, `Book seats with waitlist and confirm on cancellation`, `Cancel and refund`],
    nonFunctional: [`Survive a 10x spike at booking-open time`, `No seat sold twice for overlapping segments`, `Booking confirmation under 5 s at peak`, `99.9 percent availability`],
    estimation: [`1.2M booking attempts within 2 minutes at open = 10k requests/s`, `Train with 20 coaches x 72 seats = 1,440 seats, so fewer than 1,500 can succeed per train; the rest should fail fast`, `Inventory 5k trains x 120 days x 1,440 seats x 8 B bitmap-ish = about 6.9 GB`],
    api: [`GET /v1/availability?train=&date=&from=&to=&class=`, `POST /v1/bookings {train, date, from, to, passengers, idempotencyKey}`, `POST /v1/bookings/{id}/cancel`],
    dataModel: [`seat_segments(train, date, seat, segment_index) as bitmap per seat marking sold segments`, `bookings(pnr, status, passengers, from, to, fare)`, `waitlist(train, date, class, position, booking_id)`],
    diagram: `flowchart LR
  U[Users] --> Q[Virtual Waiting Room]
  Q --> API[Booking API]
  API --> INV[Inventory Service per Train Partition]
  INV --> DB[(Inventory Store)]
  API --> PAY[Payment Gateway]
  API --> BDB[(Booking DB)]
  BDB --> NT[[Notification Queue]]
  INV --> WL[Waitlist Promoter]
  WL --> INV`,
    deepDives: [
      { title: `Segment inventory`, body: `A seat from A to D is also free for B to C only if the bits for those segments are clear. Model each seat as a bitmask over route segments; a booking of segments i to j succeeds when the mask AND is zero, then sets those bits in one atomic update on the train partition.` },
      { title: `Handling the open-time spike`, body: `Use a virtual waiting room that admits only as many users as the booking path can handle, plus per-user rate limits and CAPTCHAs for bots. Because only about 1,500 seats exist per train, reject quickly once availability reaches zero by consulting a cheap cached counter before touching the database.` },
      { title: `Waitlist`, body: `Waitlisted bookings are ordered by timestamp and promoted when a cancellation frees a compatible segment range. Promotion is a transactional job per train so two cancellations cannot promote the same waitlisted passenger twice.` },
    ],
    tradeoffs: [`Queue fairness vs. throughput`, `Payment before vs. after seat allocation`, `Pessimistic seat lock vs. optimistic bitmask update`],
    followUps: [`How do you stop ticket-reselling bots?`, `How do you handle partial payment failure after seats are allocated?`, `How do you do multi-train journeys with a connection?`],
    twists: [{ text: `The payment gateway starts timing out at peak.`, hint: `Hold seats briefly with a TTL, return a pending state, and reconcile asynchronously rather than failing the whole flow.` }] }),

  hld({ category, slug: `hotel-channel-manager`, title: `Design a Hotel Channel Manager`, difficulty: `Medium`, companies: [`Booking.com`, `Expedia`, `SiteMinder`, `Airbnb`], tags: [`inventory-sync`, `integration`, `rate-limits`, `idempotency`],
    summary: `Keep room availability, rates and restrictions in sync across many online travel agencies so a room is not double sold. The challenge is pushing updates to heterogeneous, rate-limited partner APIs while handling reservations flowing back in.`,
    functional: [`Hotels set rates, availability and restrictions per room type and date`, `Push updates to connected channels`, `Pull or receive reservations from channels and decrement inventory`, `Reconcile differences and report sync status`],
    nonFunctional: [`Inventory change propagated to all channels within 60 s`, `No double bookings beyond a configured tolerance`, `Respect partner rate limits and quotas`, `Durable, replayable update log`],
    estimation: [`50k properties x 20 channels = 1M property-channel pairs`, `100 updates/day per pair = 100M pushes/day, about 1,157/s average and about 11.6k/s at 10x peak`, `Coalescing updates per pair per minute can cut volume by about 5x`],
    api: [`PUT /v1/properties/{id}/inventory {roomType, date, available, rate}`, `POST /v1/webhooks/{channel}/reservations`, `GET /v1/properties/{id}/sync-status`],
    dataModel: [`inventory(property_id, room_type, date, available, rate, version) partitioned by property_id`, `outbox(id, property_id, channel, payload, status, attempts)`, `reservations(channel, external_id, property_id, room_type, dates, status) unique on channel plus external_id`],
    diagram: `flowchart LR
  H[Hotel PMS] --> API[Inventory API]
  API --> DB[(Inventory Store)]
  DB --> OB[Outbox Relay]
  OB --> Q[[Per Channel Queues]]
  Q --> AD1[Adapter Channel A]
  Q --> AD2[Adapter Channel B]
  AD1 --> CH1[Channel A API]
  AD2 --> CH2[Channel B API]
  CH1 --> WH[Reservation Webhook]
  CH2 --> WH
  WH --> API`,
    deepDives: [
      { title: `Outbox and per-channel queues`, body: `Inventory write and an outbox row commit in one transaction, and a relay publishes to a queue per channel. Isolated queues stop a slow or down partner from blocking others, and each adapter applies its own rate limiter and backoff.` },
      { title: `Coalescing`, body: `If three updates for the same room and date are queued, only the latest value matters. Collapse by key before pushing, which saves partner quota and lowers lag during bulk rate loads.` },
      { title: `Reconciliation`, body: `Periodically pull each channel's view and diff it against the source of truth, then repair drift. Reservation ingestion dedupes by channel and external id because webhooks arrive more than once.` },
    ],
    tradeoffs: [`Push on change vs. periodic full sync`, `Allow small overbooking buffer vs. strict allotment per channel`, `Adapter per channel vs. generic mapping layer`],
    followUps: [`How do you onboard a channel with only a nightly CSV?`, `How do you handle a modification arriving before its booking?`, `How do you prioritize stay dates close to today during backlog?`] }),

  hld({ category, slug: `ride-pooling`, title: `Design a Ride Pooling System`, difficulty: `Hard`, companies: [`Uber`, `Lyft`, `Didi`, `Via`], tags: [`matching`, `routing`, `batching`, `optimization`],
    summary: `Match multiple riders heading in similar directions into one vehicle in real time. The challenge is evaluating many rider-vehicle combinations under detour and ETA limits without delaying riders too long.`,
    functional: [`Rider requests a pooled ride with pickup and dropoff`, `System matches riders to a vehicle with an existing or new route`, `Dynamically insert new riders into en-route vehicles`, `Show each rider ETA, price and fellow-rider constraints`],
    nonFunctional: [`Match decision in under 5 s from request`, `Max detour per rider such as 40 percent over solo ETA`, `Pickup ETA estimates accurate within a minute or two`, `99.95 percent availability of the matching loop`],
    estimation: [`100k requests/min = about 1,667/s in a large metro at peak`, `Batch window 2 s = about 3.3k requests per batch, each checked against about 20 nearby vehicles = 66k insertion evaluations per batch`, `Vehicle route state 200k vehicles x 2 KB = 400 MB in memory`],
    api: [`POST /v1/pool/requests {pickup, dropoff, maxWait, seats}`, `GET /v1/pool/requests/{id}`, `Internal: PUT /v1/vehicles/{id}/location`],
    dataModel: [`vehicle_route(vehicle_id, stops[], onboard[], version) sharded by city cell`, `requests(id, rider, pickup, dropoff, status, deadline)`, `match_log(request_id, vehicle_id, detour, ts) for evaluation`],
    diagram: `flowchart LR
  R[Rider App] --> API[Request API]
  API --> MQ[[Request Queue by Region]]
  MQ --> BM[Batch Matcher]
  BM --> VI[(Vehicle Route State)]
  BM --> ETA[ETA Service]
  BM --> PR[Pricing]
  BM --> DS[Dispatch Service]
  DS --> D[Driver App]
  D --> LOC[Location Ingest]
  LOC --> VI`,
    deepDives: [
      { title: `Batch matching`, body: `Collect requests for a short window and solve an assignment between requests and vehicles together, instead of first-come greedy. Batching gives the optimizer choices and typically improves overall pooling rate, at the cost of a couple of seconds of waiting.` },
      { title: `Insertion heuristic`, body: `For each candidate vehicle try every position of the new pickup and dropoff in its stop sequence, checking capacity, detour limits for all onboard riders and promised pickup deadlines. Prune candidates by geohash and by straight-line lower bound before calling the ETA service.` },
      { title: `Guarantees`, body: `Once a rider is matched their max-detour and pickup deadline become hard constraints for later insertions, so a new rider can never break a promise already made. Reject or re-queue the new rider rather than violate it.` },
    ],
    tradeoffs: [`Longer batch window (better matches) vs. rider wait`, `Greedy insertion vs. global assignment solver`, `Fixed pool price vs. dynamic by detour`],
    followUps: [`How do you scale matching across a city?`, `How do you handle a rider canceling after the route was updated?`, `How do you evaluate pooling efficiency offline?`] }),

  hld({ category, slug: `driver-dispatch`, title: `Design a Driver Dispatch System`, difficulty: `Hard`, companies: [`Uber`, `Lyft`, `Grab`, `Ola`], tags: [`dispatch`, `geo`, `real-time`, `consistency`],
    summary: `Track online drivers and assign each ride request to a good nearby driver exactly once. The challenge is a high-write location stream, a spatial lookup per request, and ensuring one driver never gets two offers they both accept.`,
    functional: [`Drivers go online and stream location`, `Riders request a ride`, `Find and rank nearby available drivers`, `Offer to a driver with accept, decline and timeout, then reassign`],
    nonFunctional: [`Dispatch decision under 1 s`, `A driver is assigned to at most one trip at a time`, `Location freshness under 5 s`, `99.99 percent availability for the request path`],
    estimation: [`500k online drivers pinging every 4 s = 125k writes/s`, `Ride requests 5k/s at peak, each querying about 50 candidates`, `Driver location 500k x 64 B = 32 MB, tiny, so the problem is write rate, not size`],
    api: [`PUT /v1/drivers/{id}/location {lat, lng, heading, ts}`, `POST /v1/rides {pickup, dropoff, product}`, `POST /v1/offers/{id}/response {accept}`],
    dataModel: [`driver_state: key=driverId, value={cell, lat, lng, status, version} in memory sharded by geo cell`, `cell_index: cellId -> set of driverIds available`, `trips(id, rider, driver, status, ts) in a transactional store`],
    diagram: `flowchart LR
  D[Driver App] --> LG[Location Gateway]
  LG --> GI[(Geo Index Sharded by Cell)]
  R[Rider App] --> RS[Ride Service]
  RS --> DP[Dispatcher]
  DP --> GI
  DP --> ETA[ETA Service]
  DP --> LK[(Driver Lock Store)]
  DP --> PN[Push Notification]
  PN --> D
  RS --> TDB[(Trip DB)]`,
    deepDives: [
      { title: `Sharding by geography`, body: `Partition the index by S2 or geohash cell so a request touches the shard of its cell and neighbours. Use consistent hashing with small cells so a busy downtown can be split, and keep location updates in memory with periodic snapshots since they are overwritten every few seconds.` },
      { title: `Exactly one offer`, body: `Before offering, atomically flip driver status from available to offered with a short TTL using a compare-and-set in the lock store. Decline or timeout flips it back; accept moves to assigned. This prevents two dispatchers from offering the same driver simultaneously.` },
      { title: `Ranking`, body: `Rank by ETA to pickup rather than straight distance, then adjust for driver acceptance rate and trip direction. Offer sequentially to the best candidate, or to a small group when latency matters more than fairness.` },
    ],
    tradeoffs: [`Sequential offers (fair, slow) vs. broadcast (fast, wasteful)`, `In-memory location store vs. persistent with high write cost`, `Greedy nearest vs. batch global assignment`],
    followUps: [`How do you handle a hotspot such as a stadium emptying?`, `What happens when the dispatcher shard crashes mid-offer?`, `How do you test dispatch changes safely?`],
    twists: [{ text: `A region loses its location shard for 30 seconds.`, hint: `Fall back to last-known snapshots and widen radius, and reconcile driver status when the shard returns.` }] }),

  hld({ category, slug: `live-location-sharing`, title: `Design a Live Location Sharing Service`, difficulty: `Medium`, companies: [`Google`, `WhatsApp`, `Apple`, `Telegram`], tags: [`websocket`, `streaming`, `privacy`, `battery`],
    summary: `Let a user share a live position with chosen people for a limited time, such as share my trip. The challenge is efficient fan-out to viewers over mobile networks, battery-friendly updates and strict privacy and expiry.`,
    functional: [`Start a share session with selected contacts or a public link and a duration`, `Viewers see live movement on a map`, `Stop sharing at any time or on expiry`, `Show last known position if the sharer goes offline`],
    nonFunctional: [`End-to-end update latency under 3 s p95`, `Sessions expire exactly on time and revoke immediately on stop`, `99.9 percent availability`, `Minimize battery and data use on devices`],
    estimation: [`10M concurrent sessions, an update every 5 s = 2M updates/s`, `Avg 2 viewers per session = 4M viewer pushes/s`, `Update 80 B x 2M/s = 160 MB/s inbound`],
    api: [`POST /v1/shares {audience, durationSec}`, `WS /v1/shares/{id}/watch`, `POST /v1/shares/{id}/stop`],
    dataModel: [`shares(id, owner, audience, expires_at, status) with TTL`, `last_position: key=shareId, value={lat, lng, ts, accuracy} in cache`, `viewer_connections: shareId -> set of gateway nodes`],
    diagram: `flowchart LR
  S[Sharer Device] --> IG[Ingest Gateway]
  IG --> PS[Position Service]
  PS --> LP[(Last Position Cache)]
  PS --> PB[[Pub Sub by Share]]
  PB --> WG[Watcher Gateway]
  WG --> V[Viewer Client]
  SH[Share Service] --> SDB[(Share DB)]
  SH --> EXP[Expiry Worker]
  EXP --> PB`,
    deepDives: [
      { title: `Adaptive update rate`, body: `The device sends more often when moving fast or when viewers are connected and backs off when stationary. The server tells the sharer whether anyone is watching, saving battery for the many sessions that nobody views.` },
      { title: `Fan-out`, body: `Viewers connect to gateway nodes that subscribe to the share channel only while a viewer is connected. On connect, send the cached last position first so the map renders instantly, and then stream deltas.` },
      { title: `Expiry and revocation`, body: `Expiry is enforced server-side by a timer wheel or TTL plus a check on every publish, never trusted to the client. Stop publishes a tombstone that closes viewer sockets and deletes the cached position.` },
    ],
    tradeoffs: [`Public link convenience vs. authenticated viewers`, `Server-side fan-out vs. client polling`, `Keep last position after expiry for safety vs. delete for privacy`],
    followUps: [`How do you handle the sharer losing signal for ten minutes?`, `How do you prevent link guessing?`, `How do you extend a share without a gap?`] }),

  hld({ category, slug: `geofencing-alerts`, title: `Design a Geofencing Alert System`, difficulty: `Medium`, companies: [`Life360`, `Samsara`, `Google`, `Tile`], tags: [`geofence`, `stream-processing`, `spatial-index`, `notifications`],
    summary: `Notify when a device enters or exits a defined region, such as a school zone or a depot. The challenge is checking each location update against millions of polygons and emitting each transition once, not repeatedly.`,
    functional: [`Create circular and polygon geofences and attach them to devices or groups`, `Detect enter and exit transitions from the location stream`, `Deliver alerts by push, SMS or webhook`, `Query transition history`],
    nonFunctional: [`Detection to alert under 10 s p95`, `Each transition produces one alert, deduplicated`, `Handle out-of-order and bursty location batches`, `99.9 percent availability`],
    estimation: [`10M devices reporting every 30 s = about 333k updates/s`, `1M geofences x 1 KB = 1 GB, replicated into every worker's memory`, `Transitions are rare: about 1 percent of updates = 3.3k alerts/s`],
    api: [`POST /v1/geofences {shape, name, devices}`, `POST /v1/locations/batch {deviceId, points[]}`, `GET /v1/devices/{id}/events?from=`],
    dataModel: [`geofences(id, owner, shape, version) with cell-covering index`, `device_state: key=deviceId, value=set of geofence ids currently inside`, `events(device_id, ts, geofence_id, type) time-series`],
    diagram: `flowchart LR
  D[Devices] --> IN[Ingest API]
  IN --> K[[Location Stream by Device]]
  K --> SP[Stream Processor]
  SP --> SI[(In-memory Spatial Index)]
  SP --> DS[(Device State Store)]
  SP --> ALQ[[Alert Queue]]
  ALQ --> NS[Notification Service]
  GM[Geofence Manager] --> SI
  SP --> EV[(Event History)]`,
    deepDives: [
      { title: `Spatial matching`, body: `Cover each geofence with S2 or geohash cells at a fixed level and map cell to candidate geofences. A point lookup then gets a short candidate list, and only those get an exact point-in-polygon test. This turns an O(n) scan into roughly O(1) plus a few geometry checks.` },
      { title: `Transition detection`, body: `Keep each device's current inside-set as state and compare it with the newly computed set to emit enter and exit. Partitioning the stream by device id ensures ordered processing and avoids duplicate alerts.` },
      { title: `Jitter and ordering`, body: `GPS noise near a boundary causes flapping. Use hysteresis such as a small buffer distance or a dwell time before an exit counts, and drop late events by event time beyond a lateness bound.` },
    ],
    tradeoffs: [`Server-side detection vs. on-device detection (battery vs. control)`, `Fine cell coverage (precise) vs. coarse (small index)`, `Dwell-time hysteresis vs. instant alerts`],
    followUps: [`How do you update geofences without restarting workers?`, `How do you support moving geofences such as a vehicle radius?`, `How do you do geofencing for a device that reports hourly?`] }),

  hld({ category, slug: `iot-device-management`, title: `Design an IoT Device Management Platform`, difficulty: `Hard`, companies: [`AWS`, `Microsoft`, `Google`, `Particle`], tags: [`mqtt`, `device-shadow`, `ota`, `provisioning`],
    summary: `Connect, authenticate, configure and update tens of millions of constrained devices. The challenge is a massive count of long-lived, often-offline connections and safe fleet-wide firmware rollouts.`,
    functional: [`Provision devices with unique identities`, `Maintain connectivity and a device shadow of desired and reported state`, `Send commands and configuration`, `Roll out OTA firmware updates in stages`],
    nonFunctional: [`Support 50M concurrently connected devices`, `Command latency under 1 s for online devices`, `Mutual TLS identity; a stolen device can be revoked quickly`, `Updates never brick the fleet; automatic rollback`],
    estimation: [`50M devices, one message each per 60 s = 833k messages/s`, `Connection state 50M x 1 KB = 50 GB across brokers`, `Firmware 2 MB x 50M = 100 TB of egress per full rollout, so staged rollout through a CDN is needed`],
    api: [`POST /v1/devices {csr, model}  provisioning`, `PATCH /v1/devices/{id}/shadow {desired}`, `POST /v1/rollouts {firmware, cohort, stages}`],
    dataModel: [`registry(device_id, cert_fingerprint, model, fw_version, status) partitioned by device_id`, `shadow(device_id, desired, reported, version)`, `rollouts(id, firmware, stage, success_rate, state)`],
    diagram: `flowchart LR
  DEV[Devices] --> BR[MQTT Broker Cluster]
  BR --> RE[Rules Engine]
  RE --> K[[Telemetry Stream]]
  BR --> SH[Shadow Service]
  SH --> SDB[(Shadow Store)]
  API[Management API] --> REG[(Device Registry)]
  API --> RO[Rollout Controller]
  RO --> CDN[Firmware CDN]
  DEV --> CDN
  BR --> AUTH[Auth and Cert Service]`,
    deepDives: [
      { title: `Connection scale`, body: `Brokers hold sockets in event-loop servers with sharded session state, and a consistent-hash layer maps a device id to a broker so commands find the connection. Keepalive intervals are tuned long for battery devices, and reconnect storms are damped by jittered backoff on the device.` },
      { title: `Device shadow`, body: `The shadow stores desired and reported state with a version, so an offline device receives the delta when it reconnects and cloud apps can read last known state without contacting it. Optimistic versioning rejects conflicting concurrent updates.` },
      { title: `Safe OTA`, body: `Roll out to 1 percent, then 10 percent, then all, gating each stage on health metrics such as boot success and crash rate. Devices use dual partitions with signature verification and revert if the new image fails its health check.` },
    ],
    tradeoffs: [`MQTT persistent sessions vs. stateless HTTP polling`, `Shadow-based desired state vs. direct commands`, `Slow staged rollout vs. fast patch for a security fix`],
    followUps: [`How do you revoke a compromised device certificate fleet-wide?`, `How do you handle devices that were offline for a year?`, `How do you route messages across multiple regions?`],
    twists: [{ text: `A bad firmware passes canary but fails on 5 percent of the fleet a day later.`, hint: `Keep rollout paused and add a longer soak with delayed health signals plus a server-side kill switch.` }] }),

  hld({ category, slug: `smart-home-hub`, title: `Design a Smart Home Hub Platform`, difficulty: `Medium`, companies: [`Google`, `Amazon`, `Apple`, `Samsung`], tags: [`iot`, `local-first`, `automation`, `zigbee`],
    summary: `Control lights, locks and sensors from a phone and voice assistant, with automations that keep working when the internet is down. The challenge is bridging many device protocols and running rules both locally and in the cloud.`,
    functional: [`Pair devices over Zigbee, Z-Wave, Matter or Wi-Fi`, `Control and monitor devices from app and voice`, `Create automations such as when motion then light on`, `Share home access among members with roles`],
    nonFunctional: [`Local control latency under 200 ms`, `Core automations work offline`, `Cloud command latency under 1 s`, `Strong authorization for locks and cameras`],
    estimation: [`20M homes x 15 devices = 300M devices`, `Cloud events 5 per device/hour = 1.5B/hour = about 417k events/s`, `Event 150 B x 417k/s = about 62 MB/s into the cloud`],
    api: [`POST /v1/homes/{id}/devices/{d}/commands {capability, value}`, `PUT /v1/homes/{id}/automations`, `GET /v1/homes/{id}/state`],
    dataModel: [`homes(id, members, hub_id)`, `devices(id, home_id, protocol, capabilities, state) partitioned by home_id`, `automations(id, home_id, trigger, conditions, actions, runs_on)`],
    diagram: `flowchart LR
  APP[Phone App] --> CL[Cloud API]
  VA[Voice Assistant] --> CL
  CL --> TUN[Hub Connection Gateway]
  TUN --> HUB[Home Hub]
  HUB --> LR[Local Rule Engine]
  HUB --> ZB[Zigbee and Matter Radios]
  ZB --> DEV[Devices]
  HUB --> EV[[Event Uplink]]
  EV --> CS[(Cloud State Store)]
  CS --> CR[Cloud Rule Engine]`,
    deepDives: [
      { title: `Local first`, body: `The hub holds the device graph and executes automations locally, syncing state and rules to the cloud when connected. This keeps a light switch response fast and independent of outages, and means the cloud is a mirror and remote-control path rather than the critical path.` },
      { title: `Protocol abstraction`, body: `Each protocol adapter maps device specifics into a common capability model such as on-off, level or lock state. Rules and apps talk capabilities, so adding a new protocol or device brand does not change automation logic.` },
      { title: `Security`, body: `Hub identity is a per-device certificate, the cloud-to-hub tunnel is mutually authenticated, and sensitive commands like unlock require role checks and optional step-up auth. Audit every lock operation with the actor.` },
    ],
    tradeoffs: [`Local rules (resilient) vs. cloud rules (easy to update, richer)`, `One common capability model vs. vendor-specific features`, `Cloud-to-cloud integrations vs. direct local pairing`],
    followUps: [`How do you resolve conflicting automations?`, `How do you update hub firmware without losing paired devices?`, `How do you migrate a home to a new hub?`] }),

  hld({ category, slug: `sensor-data-platform`, title: `Design a Sensor Data Platform`, difficulty: `Medium`, companies: [`Siemens`, `GE`, `Honeywell`, `InfluxData`], tags: [`time-series`, `ingestion`, `downsampling`, `retention`],
    summary: `Ingest, store and query high-frequency readings from millions of industrial or environmental sensors. The challenge is write-heavy time-series storage with cheap long retention and fast dashboards over arbitrary time ranges.`,
    functional: [`Ingest readings by sensor id and timestamp`, `Query raw and aggregated series by range`, `Define threshold and anomaly alerts`, `Manage retention and downsampling policies`],
    nonFunctional: [`Ingest 10M points/s sustained`, `Dashboard query p95 under 1 s for 24 h range`, `Late data up to 1 hour accepted`, `Durability: no loss once acknowledged`],
    estimation: [`10M sensors at 1 Hz x 16 B = 160 MB/s`, `160 MB/s x 86,400 s = about 13.8 TB/day raw`, `With 10x compression about 1.4 TB/day; keeping 1-minute rollups reduces long-term data by 60x`],
    api: [`POST /v1/write {series, points[{ts, value}]}`, `GET /v1/query?series=&from=&to=&agg=&step=`, `PUT /v1/alerts {series, condition}`],
    dataModel: [`Raw: partition by (sensor_id hash, day), clustering by ts, columnar blocks with delta-of-delta timestamps`, `Rollups(sensor_id, window, min, max, avg, count) for 1m, 1h, 1d`, `Series metadata(sensor_id, tags, unit, site) in a relational store`],
    diagram: `flowchart LR
  SN[Sensors and Gateways] --> IN[Ingest Gateway]
  IN --> K[[Partitioned Log]]
  K --> W[Writer Workers]
  W --> HOT[(Hot Time Series Store)]
  K --> RU[Rollup Jobs]
  RU --> WARM[(Rollup Store)]
  HOT --> COLD[(Object Storage Parquet)]
  Q[Query API] --> HOT
  Q --> WARM
  K --> AL[Alert Evaluator]`,
    deepDives: [
      { title: `Write path`, body: `Buffer into a partitioned log first so spikes and store hiccups do not drop data, then batch writes by series to turn many tiny writes into large sequential block appends. Gorilla-style delta encoding makes slowly changing values compress to a couple of bits per point.` },
      { title: `Tiering and rollups`, body: `Keep raw data for days on fast storage, move older blocks to object storage as Parquet, and keep pre-aggregated rollups for long ranges. The query planner picks the coarsest tier that satisfies the requested step to bound scan size.` },
      { title: `Cardinality`, body: `Tags with unbounded values, like a request id as a tag, explode the series index. Enforce tag schemas and limits per tenant, and keep high-cardinality identifiers in the value or a side table.` },
    ],
    tradeoffs: [`Purpose-built TSDB vs. columnar warehouse`, `Raw retention length vs. cost`, `Pre-aggregation (fast, inflexible) vs. query-time aggregation`],
    followUps: [`How do you handle a sensor with a skewed clock?`, `How do you do anomaly detection cheaply on millions of series?`, `How do you backfill after a gateway outage?`] }),

  hld({ category, slug: `fleet-telematics`, title: `Design a Fleet Telematics Platform`, difficulty: `Medium`, companies: [`Samsara`, `Geotab`, `Verizon Connect`, `Trimble`], tags: [`telemetry`, `trips`, `stream-processing`, `compliance`],
    summary: `Collect GPS, engine and driver-behavior data from a million commercial vehicles and turn it into trips, alerts and reports. The challenge is a steady ingest stream with store-and-forward devices and derived analytics such as trip detection and hours-of-service.`,
    functional: [`Ingest vehicle location and diagnostic data`, `Detect trips, stops and idling`, `Alert on harsh braking, speeding and faults`, `Reports such as mileage, fuel and driver hours`],
    nonFunctional: [`Live map freshness under 15 s`, `No data loss when a vehicle is offline: store and forward`, `Compliance records retained 6 months or more and tamper-evident`, `99.9 percent availability`],
    estimation: [`1M vehicles, one message every 10 s = 100k msgs/s`, `300 B x 100k/s = 30 MB/s = about 2.6 TB/day`, `Live map state 1M x 200 B = 200 MB`],
    api: [`POST /v1/ingest (device protocol over MQTT or HTTPS batch)`, `GET /v1/vehicles/{id}/trips?from=&to=`, `GET /v1/fleets/{id}/live`],
    dataModel: [`raw_events(vehicle_id, ts, payload) time-series partitioned by vehicle and day`, `trips(vehicle_id, start, end, distance, driver_id, route_sketch)`, `vehicle_state: key=vehicleId, value=latest position and status`],
    diagram: `flowchart LR
  V[Vehicle Gateway] --> ING[Ingest Service]
  ING --> K[[Event Stream by Vehicle]]
  K --> TD[Trip Detector]
  K --> AL[Alert Engine]
  K --> LV[(Live State Cache)]
  K --> RAW[(Raw Event Store)]
  TD --> TR[(Trips Store)]
  AL --> NT[Notification Service]
  TR --> RP[Reporting API]
  LV --> MAP[Live Map API]`,
    deepDives: [
      { title: `Out-of-order and offline data`, body: `Devices buffer while out of coverage and flush later, so every event carries a device timestamp and sequence number. Stream processors use event time with allowed lateness, and trip detection can be recomputed for a window when late data arrives.` },
      { title: `Trip detection`, body: `A state machine per vehicle uses ignition state and speed to open a trip, with a minimum stop duration before closing it so traffic lights do not split trips. Because state is per vehicle, partition the stream by vehicle id to keep ordering and local state.` },
      { title: `Compliance`, body: `Hours-of-service and inspection records must be immutable. Write them append-only with hash chaining and retain per regulation, with exports for audits.` },
    ],
    tradeoffs: [`Edge processing on the device vs. raw upload`, `Store every point vs. simplified route`, `Per-fleet tenant isolation vs. shared pipeline`],
    followUps: [`How do you map-match noisy GPS to roads?`, `How do you compute a fuel-efficiency score per driver fairly?`, `How do you onboard a fleet with a different telematics box format?`] }),

  hld({ category, slug: `drone-delivery-control`, title: `Design a Drone Delivery Control System`, difficulty: `Hard`, companies: [`Wing`, `Amazon`, `Zipline`, `Flytrex`], tags: [`safety-critical`, `airspace`, `telemetry`, `autonomy`],
    summary: `Plan, dispatch and monitor autonomous delivery drones across shared airspace. The challenge is safety: deconflicting flight paths, handling lost links and weather, all while a drone remains safe even if the cloud is unreachable.`,
    functional: [`Accept delivery orders and assign a drone and a hub`, `Plan and reserve 4D flight corridors`, `Stream telemetry and send mission updates`, `Handle contingencies such as return to base, land and reroute`],
    nonFunctional: [`Drone must fly safely with no cloud link: autonomy on board`, `Telemetry to ops view under 1 s`, `Airspace reservations strongly consistent`, `Full flight logs retained for regulators`],
    estimation: [`10k drones at 10 Hz x 200 B = 2 KB/s each = 20 MB/s`, `Only about 20 percent airborne at once, so about 4 MB/s average streamed and the rest idle at hubs`, `Flight logs 20 MB/s x 86,400 s = about 1.7 TB/day if all recorded at peak rate`],
    api: [`POST /v1/missions {orderId, droneId, route}`, `POST /v1/airspace/reservations {corridor, start, end}`, `WS /v1/drones/{id}/telemetry`],
    dataModel: [`missions(id, drone_id, state, route, eta, version)`, `airspace_reservations(cell, time_slot, mission_id) unique on cell plus slot`, `telemetry(drone_id, ts, position, battery, status) time-series`],
    diagram: `flowchart LR
  ORD[Order Service] --> MP[Mission Planner]
  MP --> AS[Airspace Manager]
  AS --> ADB[(Reservation Store)]
  MP --> WX[Weather Service]
  MP --> CMD[Command Link Gateway]
  CMD --> DR[Drone Autopilot]
  DR --> TEL[Telemetry Ingest]
  TEL --> K[[Stream]]
  K --> MON[Safety Monitor]
  MON --> CMD
  K --> LOG[(Flight Log Store)]`,
    deepDives: [
      { title: `Autonomy and failsafe`, body: `The autopilot holds the mission and runs geofence, battery and obstacle checks locally, with a deterministic failsafe such as return to home or land when the link is lost. The cloud supervises and re-plans but is never in the control loop for safety, because cellular links drop.` },
      { title: `Airspace reservation`, body: `Discretize airspace into 3D cells and time slots. A mission reserves all cells along its corridor atomically with unique constraints, so two missions cannot hold the same cell and slot, and reservations carry buffers for uncertainty of position and wind.` },
      { title: `Safety monitoring`, body: `A stream processor checks telemetry against the plan, such as deviation, battery burn rate or wind, and triggers contingency commands. Alerts for human supervisors page by severity with the drone's last known state and failsafe status.` },
    ],
    tradeoffs: [`Pre-reserved corridors (safe) vs. dynamic deconfliction (capacity)`, `Operator in the loop vs. full autonomy`, `High telemetry rate vs. link cost`],
    followUps: [`How do you handle a no-fly zone appearing mid-flight?`, `How do you prove to a regulator what happened on a flight?`, `How do you scale to 10x drones in one city?`],
    twists: [{ text: `A drone loses its link over a residential area with low battery.`, hint: `Pre-compute emergency landing sites along every corridor and have the autopilot pick the best reachable one.` }] }),

  hld({ category, slug: `weather-data-service`, title: `Design a Weather Data Service`, difficulty: `Medium`, companies: [`The Weather Company`, `AccuWeather`, `Google`, `Apple`], tags: [`gridded-data`, `caching`, `api`, `batch-ingest`],
    summary: `Serve current conditions, forecasts and alerts for any coordinate worldwide from large gridded model outputs. The challenge is turning very large periodic model runs into low-latency point lookups for tens of thousands of API calls per second.`,
    functional: [`Current conditions and hourly or daily forecast for a lat and lng`, `Severe weather alerts by area`, `Historical observations`, `Map tiles for radar and temperature layers`],
    nonFunctional: [`Point query p99 under 100 ms`, `New model run available within 15 minutes of publication`, `99.99 percent availability`, `Alerts delivered within 1 minute of issuance`],
    estimation: [`0.25 degree grid is 1,440 x 721 = about 1.04M cells; 50 variables x 4 B = about 208 MB per forecast hour`, `240 forecast hours = about 50 GB per run; 4 runs/day = about 200 GB/day of raw model data`, `20k QPS point queries; with 1 km snapping and caching, hit rate above 90 percent leaves about 2k QPS to the store`],
    api: [`GET /v1/forecast?lat=&lng=&hours=`, `GET /v1/alerts?lat=&lng=`, `GET /v1/tiles/{layer}/{z}/{x}/{y}?t=`],
    dataModel: [`grid store: chunked arrays keyed by (variable, run_id, forecast_hour, tile) in object storage with a hot subset in memory`, `point cache: key=geohash cell + run_id, value=forecast series`, `alerts(id, polygon, severity, issued, expires) with spatial index`],
    diagram: `flowchart LR
  MOD[Model Providers] --> ING[Ingest and Decode]
  ING --> PROC[Chunking and Downscaling]
  PROC --> OBJ[(Object Store Chunks)]
  PROC --> HOT[(Hot Grid Cache)]
  API[Forecast API] --> PC[(Point Cache)]
  API --> HOT
  API --> OBJ
  AL[Alert Feed] --> ADB[(Alert Index)]
  API --> ADB
  OBJ --> TILE[Tile Renderer]`,
    deepDives: [
      { title: `Chunked grid layout`, body: `Store arrays in chunks such as Zarr so a point lookup across time reads a small time-contiguous chunk for one location instead of the whole planet. Chunk along the dimension you query most, which for a point forecast is time at a fixed location.` },
      { title: `Run switching`, body: `A new run is written under its own id and only becomes current via an atomic pointer flip once complete. This avoids serving a half-ingested run and lets you roll back instantly to the previous run if quality checks fail.` },
      { title: `Caching`, body: `Snap coordinates to a cell so nearby requests share a key, and key by run id so a new run naturally invalidates. Pre-warm the cache for the top cities when a run lands.` },
    ],
    tradeoffs: [`Pre-computed point forecasts for popular cities vs. on-demand extraction`, `Resolution (accuracy) vs. storage and ingest time`, `Blending several models vs. one trusted model`],
    followUps: [`How do you serve hyperlocal nowcasts every 5 minutes?`, `How do you downscale a 25 km grid to a street?`, `How do you handle a model provider that publishes late?`] }),

  hld({ category, slug: `traffic-prediction`, title: `Design a Traffic Prediction System`, difficulty: `Hard`, companies: [`Google`, `Waze`, `TomTom`, `HERE`], tags: [`ml-pipeline`, `stream-processing`, `map-matching`, `forecasting`],
    summary: `Estimate current and near-future road speeds from anonymous vehicle probes and history. The challenge is cleaning noisy probe data at scale and serving model predictions per road segment with low staleness.`,
    functional: [`Ingest anonymized GPS probes`, `Map-match probes to road segments`, `Estimate current speed per segment`, `Predict speed for the next 15 to 60 minutes and publish to routing`],
    nonFunctional: [`Current speed updated every 1-2 minutes`, `Predictions refreshed every 5 minutes`, `Probe data privacy: anonymized and not retained per user`, `Degrade to historical profile if live data is sparse`],
    estimation: [`1M road segments x 288 five-minute windows/day x 8 features x 4 B = about 9.2 GB/day of feature data`, `5M active probes at 1 point per 10 s = 500k points/s, about 43B points/day, so sample or aggregate at the edge before long-term storage`, `Model inference 1M segments per 5 minutes = about 3.3k inferences/s, easy when batched`],
    api: [`GET /v1/segments/{id}/speed?horizon=`, `POST /v1/speeds/batch {segmentIds[], horizon}`, `Internal: stream of probe points {deviceHash, lat, lng, ts, speed}`],
    dataModel: [`live_speed: key=segmentId, value={speed, confidence, ts} in a replicated cache`, `features(segment_id, window_start, mean_speed, count, ...) in a feature store`, `historical_profile(segment_id, day_of_week, minute_of_day, speed_p50)`],
    diagram: `flowchart LR
  P[Probe Sources] --> IN[Ingest and Anonymize]
  IN --> K[[Probe Stream]]
  K --> MM[Map Matcher]
  MM --> AG[Segment Aggregator]
  AG --> LS[(Live Speed Cache)]
  AG --> FS[(Feature Store)]
  FS --> TR[Training Pipeline]
  TR --> MS[Model Serving]
  MS --> PS[(Predicted Speed Store)]
  LS --> API[Traffic API]
  PS --> API`,
    deepDives: [
      { title: `Map matching`, body: `Snap noisy GPS points to the road graph using a hidden Markov model that scores candidate segments by distance and transition plausibility along the road network. Matching in a stream with a short window keeps latency low and avoids teleporting across parallel roads.` },
      { title: `Prediction model`, body: `Use a spatiotemporal model such as a graph neural network or gradient-boosted trees on features from the segment, its neighbours, time of day and events. Neighbour features matter because congestion propagates upstream along connected roads.` },
      { title: `Sparse data`, body: `Segments with few probes use a shrinkage estimate that blends the live mean with the historical profile weighted by sample count, and expose a confidence value so routing can discount unreliable segments.` },
    ],
    tradeoffs: [`Graph-level model (accurate, heavy) vs. per-segment model (simple)`, `Aggressive smoothing vs. responsiveness to incidents`, `Privacy aggregation thresholds vs. coverage on quiet roads`],
    followUps: [`How do you detect an accident from probes alone?`, `How do you evaluate predictions without ground truth?`, `How do you retrain when a road opens or closes?`] }),

  hld({ category, slug: `emergency-dispatch`, title: `Design an Emergency Dispatch System`, difficulty: `Hard`, companies: [`Motorola Solutions`, `RapidSOS`, `Hexagon`, `Tyler Technologies`], tags: [`high-availability`, `geo`, `real-time`, `safety-critical`],
    summary: `Receive emergency calls, locate the caller, and assign the nearest suitable responders. The challenge is extreme availability with life-or-death latency, accurate location, and operation through partial outages and surges during disasters.`,
    functional: [`Accept calls and texts and get the caller location`, `Create an incident and classify its priority`, `Recommend and assign nearest available units`, `Track unit status and incident updates across agencies`],
    nonFunctional: [`99.999 percent availability for call intake`, `Unit recommendation under 2 s`, `Zero data loss for incident records`, `Graceful degradation to manual operation if systems fail`],
    estimation: [`1M calls/day = about 12 calls/s average; disaster peak 10x to 20x = about 120 to 240/s`, `Unit status updates 20k units every 10 s = 2k/s`, `Incident record 20 KB x 1M = 20 GB/day`],
    api: [`POST /v1/incidents {location, type, callerInfo, narrative}`, `GET /v1/incidents/{id}/recommendations`, `POST /v1/incidents/{id}/assignments {unitId}`],
    dataModel: [`incidents(id, location, type, priority, status, version) replicated synchronously across sites`, `units(id, agency, type, status, lat, lng, crew) with geo index`, `incident_log(incident_id, ts, actor, event) append-only`],
    diagram: `flowchart LR
  CALL[Call Intake and Telephony] --> LOC[Location Service]
  CALL --> INC[Incident Service]
  LOC --> INC
  INC --> DB[(Replicated Incident Store)]
  INC --> REC[Unit Recommender]
  REC --> UG[(Unit Geo Index)]
  INC --> DSP[Dispatcher Console]
  DSP --> RADIO[Radio and Mobile Terminals]
  RADIO --> UT[Unit Tracker]
  UT --> UG
  INC --> LOG[[Audit Log]]`,
    deepDives: [
      { title: `Availability design`, body: `Run active-active sites with synchronous replication of incident state and independent power and network paths. Each site can run on its own if the link between them fails, and call-taker consoles have a local cache plus a paper or radio fallback because the service cannot be allowed to be down.` },
      { title: `Location accuracy`, body: `Combine network-provided location, device GPS and handset-based hybrid positioning, and show a confidence radius to the call-taker. Use the best available fix and refine as better data arrives rather than waiting for a perfect one.` },
      { title: `Unit recommendation`, body: `Rank available units by drive time from their current position rather than station location, filter by capability such as ALS ambulance, and weigh coverage so one assignment does not leave an area uncovered. Dispatchers can override anything, since the human is the final authority.` },
    ],
    tradeoffs: [`Synchronous multi-site replication (no loss) vs. latency`, `Automated recommendation vs. human-only assignment`, `Interoperability with legacy radio systems vs. clean modern APIs`],
    followUps: [`How do you handle a surge from a regional disaster?`, `How do you route a call to a neighboring jurisdiction?`, `How do you test failover without risking live calls?`] }),

  hld({ category, slug: `ev-charging-network`, title: `Design an EV Charging Network Platform`, difficulty: `Medium`, companies: [`Tesla`, `ChargePoint`, `Electrify America`, `Shell Recharge`], tags: [`ocpp`, `iot`, `load-balancing`, `billing`],
    summary: `Manage thousands of chargers: find, start and stop sessions, bill accurately and balance load on the grid. The challenge is a command-and-telemetry protocol with unreliable chargers and correct metering for billing.`,
    functional: [`Find chargers with live availability and price`, `Start and stop a charging session by app or card`, `Bill per kWh and time, including roaming partners`, `Smart charging: limit power per site or per grid signal`],
    nonFunctional: [`Session start within 5 s of authorization`, `Billing based on signed meter values, reconciled with no lost sessions`, `Chargers reconnect and resync after outages`, `99.95 percent availability`],
    estimation: [`100k chargers with heartbeat each 60 s = about 1.7k/s`, `20 percent active; meter values every 10 s = 20k x 0.1 = 2k/s`, `Sessions 3M/day x 2 KB = 6 GB/day`],
    api: [`POST /v1/sessions {chargerId, connectorId, authToken}`, `POST /v1/sessions/{id}/stop`, `GET /v1/chargers?lat=&lng=&connector=&available=true`],
    dataModel: [`chargers(id, site_id, connectors, status, firmware, last_seen)`, `sessions(id, charger, user, start, end, kwh, cost, status)`, `meter_values(session_id, ts, kwh, power, signature) time-series`],
    diagram: `flowchart LR
  CH[Chargers] --> GW[OCPP WebSocket Gateway]
  GW --> CS[Charger State Service]
  CS --> DB[(Charger and Session DB)]
  GW --> K[[Event Stream]]
  K --> MET[Metering Processor]
  MET --> BILL[Billing Service]
  APP[Driver App] --> API[Session API]
  API --> GW
  API --> DB
  SC[Smart Charging Controller] --> GW
  GRID[Grid Signals] --> SC`,
    deepDives: [
      { title: `Protocol and connections`, body: `Chargers hold a persistent OCPP WebSocket to a gateway. A directory maps charger id to gateway node so the API can route a start command, and any command is persisted and retried because the charger may be offline or in a dead zone.` },
      { title: `Metering and billing`, body: `Bill from cumulative meter registers at session start and stop, not from summed telemetry, so lost intermediate readings do not change the total. Signed meter values support disputes, and a reconciliation job closes sessions where the stop message never arrived.` },
      { title: `Smart charging`, body: `A site controller allocates the available amperage across connected vehicles by priority or fairness and sends charging profiles to chargers. Grid events, such as a demand response signal, lower the site limit and profiles are updated within seconds.` },
    ],
    tradeoffs: [`Charger-side local load management vs. cloud control`, `Pay per kWh vs. per minute pricing`, `Reservation of a charger vs. first-come`],
    followUps: [`How do you handle a charger that goes offline mid-session?`, `How do you support roaming across networks?`, `How would you schedule charging for cheaper off-peak rates?`] }),

  hld({ category, slug: `package-tracking`, title: `Design a Package Tracking System`, difficulty: `Easy`, companies: [`FedEx`, `UPS`, `DHL`, `Amazon`], tags: [`event-sourcing`, `read-heavy`, `notifications`, `cache`],
    summary: `Record scan events as parcels move through hubs and show customers an accurate status and ETA. The challenge is ingesting events from many heterogeneous scanners and serving a read-heavy tracking page with a consistent view of out-of-order events.`,
    functional: [`Ingest scan events from handhelds, hubs and carriers`, `Look up a tracking number to see the timeline and status`, `Subscribe to notifications on status changes`, `Estimate delivery date and detect exceptions`],
    nonFunctional: [`Tracking page p99 under 200 ms`, `Event visible within 30 s of scan`, `99.95 percent availability`, `Events are never lost and are idempotent`],
    estimation: [`50M packages/day x 10 scans = 500M events/day, about 5.8k events/s average`, `Lookups 10x events = about 58k QPS; most are repeat checks, so cache hit rate above 90 percent`, `Event 300 B x 500M = 150 GB/day`],
    api: [`POST /v1/events {trackingNo, type, location, ts, source, eventId}`, `GET /v1/track/{trackingNo}`, `POST /v1/subscriptions {trackingNo, channel}`],
    dataModel: [`events(tracking_no, ts, event_id, type, location) partitioned by tracking_no, unique on event_id`, `shipment_status: key=trackingNo, value={status, eta, last_event} cache and table`, `subscriptions(tracking_no, channel, address)`],
    diagram: `flowchart LR
  SC[Scanners and Carrier Feeds] --> ING[Ingest API]
  ING --> K[[Event Stream by Tracking Number]]
  K --> ES[(Event Store)]
  K --> SU[Status Updater]
  SU --> ST[(Status Cache and Table)]
  SU --> NQ[[Notification Queue]]
  NQ --> NS[Notification Service]
  U[Customer] --> API[Tracking API]
  API --> ST
  API --> ES
  K --> ETA[ETA Model]`,
    deepDives: [
      { title: `Event ordering`, body: `Scans arrive late or out of order, so status is derived from events sorted by event time with a precedence rule, not by arrival order. An out-for-delivery scan that arrives after delivered must not regress the status, so use a state machine that only permits forward transitions unless an explicit exception event exists.` },
      { title: `Read path`, body: `Materialize a current status per tracking number so a lookup is a single key read and the timeline is fetched only on page open. Cache with short TTL and invalidate on status change to keep the view fresh at high QPS.` },
      { title: `Notifications`, body: `Fan out from status changes through a queue with per-channel workers and deduplicate by tracking number and status so duplicate scans do not send duplicate texts.` },
    ],
    tradeoffs: [`Derive status on read vs. precomputed status`, `Per-carrier adapters vs. standard event format`, `Aggressive caching vs. freshness`],
    followUps: [`How do you merge events from a third-party carrier handoff?`, `How do you predict a delay before it happens?`, `How do you support millions of subscriptions for one e-commerce merchant?`] }),

  hld({ category, slug: `warehouse-robot-orchestration`, title: `Design a Warehouse Robot Orchestration System`, difficulty: `Hard`, companies: [`Amazon Robotics`, `Ocado`, `Locus Robotics`, `Symbotic`], tags: [`multi-agent`, `path-planning`, `task-allocation`, `real-time`],
    summary: `Coordinate thousands of mobile robots moving inventory pods to pick stations without collisions or deadlocks. The challenge is real-time multi-agent path planning and task allocation that stay safe when robots, networks or the planner fail.`,
    functional: [`Receive pick, replenish and move tasks from the warehouse management system`, `Allocate tasks to robots and plan collision-free paths`, `Track robot state, battery and charging`, `Handle faults and blocked aisles with re-planning`],
    nonFunctional: [`Control loop under 100 ms for traffic decisions`, `No collisions or deadlocks, safety enforced on robot as well`, `Throughput target of 1 task per robot per minute`, `Planner failure does not stop robots mid-aisle unsafely`],
    estimation: [`2,000 robots reporting position at 10 Hz = 20k msgs/s`, `Message 100 B x 20k/s = 2 MB/s, trivial bandwidth`, `Grid 200 x 200 = 40k cells; planning horizon 50 steps = 2M space-time states to search per planning round`],
    api: [`POST /v1/tasks {type, from, to, priority, deadline}`, `GET /v1/robots/{id}`, `Robot channel: path segment grant and release messages`],
    dataModel: [`robots(id, pos, heading, battery, state, current_task)`, `tasks(id, type, from, to, priority, status, assigned_robot)`, `reservations(cell, time_step, robot_id) space-time grid for planned paths`],
    diagram: `flowchart LR
  WMS[Warehouse Management System] --> TA[Task Allocator]
  TA --> TQ[(Task Queue)]
  TA --> PP[Path Planner]
  PP --> RG[(Space Time Reservation Grid)]
  PP --> GW[Robot Gateway]
  GW --> R[Robots]
  R --> ST[State Ingest]
  ST --> RS[(Robot State Store)]
  ST --> MON[Safety and Fault Monitor]
  MON --> PP
  RS --> TA`,
    deepDives: [
      { title: `Task allocation`, body: `Model assignment as a cost matrix of robot to task by travel time plus battery penalty and solve with the Hungarian algorithm or an auction for large fleets, re-run on a rolling horizon. Auctions scale better and tolerate robots dropping out because a task simply returns to the pool.` },
      { title: `Collision-free planning`, body: `Plan with space-time A star, reserving cells per time step so later robots avoid earlier ones, or use conflict-based search for optimality in congested zones. Partition the floor into zones with their own planner so planning scales and a failure is contained.` },
      { title: `Safety layering`, body: `Robots run local obstacle sensing and stop on contact risk regardless of the planner. Traffic grants are leases that expire, so if a robot or the network dies its reserved cells are released and others can reroute, while the dead robot is fenced by a retrieval procedure.` },
    ],
    tradeoffs: [`Centralized planning (optimal) vs. decentralized (resilient)`, `Reserved paths (safe, lower throughput) vs. reactive avoidance`, `Fine grid resolution vs. planning cost`],
    followUps: [`How do you recover from a robot stuck in an aisle?`, `How do you add a new zone without halting operations?`, `How do you simulate changes before deploying to a live warehouse?`],
    twists: [{ text: `Wi-Fi drops across one quarter of the floor for 20 seconds.`, hint: `Short leases let robots finish the granted segment and stop, and the planner replans from the last confirmed state.` }] }),
];
