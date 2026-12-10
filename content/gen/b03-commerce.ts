import { hld } from '../helpers';
const category = `Commerce and Fintech`;
export const batch3 = [
  hld({ category, slug: `product-catalog`, title: `Design a Product Catalog`, difficulty: `Medium`, companies: [`Amazon`, `Walmart`, `Shopify`, `eBay`], tags: [`catalog`, `search`, `caching`, `schema-flexibility`],
    summary: `Serve hundreds of millions of heterogeneous products with flexible attributes to read-heavy traffic, while sellers update data constantly and search stays fresh.`,
    functional: [`Sellers create and update products with category-specific attributes`, `Shoppers fetch a product detail page by ID`, `Browse and filter by category and facets`, `Bulk import and export via feeds`, `Product change history`],
    nonFunctional: [`Product page read p99 under 100 ms`, `99.99% read availability`, `Update visible in search within 60 seconds (eventual)`, `Writes durable and versioned`],
    estimation: [`200M products x 5 KB = 1 TB of core data; with images metadata and variants about 3 TB`, `Reads: 50M daily active shoppers x 20 page views = 1B/day, about 11.6k QPS average and 35k QPS peak at 3x`, `Cache hit rate 95% leaves about 1.7k QPS to the database`],
    api: [`GET /v1/products/{id}`, `PUT /v1/products/{id} {attributes, version}`, `GET /v1/categories/{id}/products?filters=&cursor=`, `POST /v1/feeds {fileUrl, format}`],
    dataModel: [`products(product_id PK, seller_id, category_id, attrs JSON, version, updated_at) partitioned by product_id hash`, `category_schema(category_id, attribute_name, type, required) validates attrs`, `product_history(product_id, version, diff, ts) append-only`, `Search index document per product denormalized with price and stock summary`],
    diagram: `flowchart LR
  S[Seller Tools] --> W[Catalog Write API]
  W --> DB[Document Store]
  DB --> CDC[Change Stream]
  CDC --> IDX[Search Index]
  CDC --> CA[Cache Invalidator]
  U[Shopper] --> CDN[CDN]
  CDN --> R[Catalog Read API]
  R --> CA2[Cache]
  CA2 --> DB`,
    deepDives: [
      { title: `Flexible schema`, body: `Different categories need different attributes, so store a core relational shape plus a JSON attribute bag validated against a per-category schema. This avoids an EAV table explosion while keeping validation. Schema versions let old products keep working when a category adds a required field.` },
      { title: `Read path and caching`, body: `Product pages are highly skewed, so serve them from CDN and an in-memory cache keyed by product_id and version. Invalidate through the change stream rather than TTL alone so price and title edits propagate quickly. Add request coalescing so a hot product expiring does not stampede the database.` },
      { title: `Keeping search in sync`, body: `Writes go to the source of truth first, and a change data capture stream feeds the search indexer. This avoids dual-write inconsistency where one store succeeds and the other fails. Indexing is idempotent keyed by product_id and version so replays are safe.` },
    ],
    tradeoffs: [`Document store flexibility vs relational constraints`, `Denormalized search documents vs joining at read time`, `TTL caching simplicity vs event-driven invalidation freshness`],
    followUps: [`How do you handle a bulk feed of 10 million products from one seller?`, `How would you support localized titles and descriptions per region?`, `How do you detect and remove duplicate listings of the same product?`] }),

  hld({ category, slug: `shopping-cart`, title: `Design a Shopping Cart`, difficulty: `Easy`, companies: [`Amazon`, `Shopify`, `Walmart`, `Etsy`], tags: [`cart`, `session`, `availability`, `merge`],
    summary: `Keep a highly available, low-latency cart for both anonymous and logged-in users, and merge carts correctly when a guest signs in.`,
    functional: [`Add, update quantity and remove items`, `View cart with current prices`, `Guest cart that persists across sessions`, `Merge guest cart into account cart at login`],
    nonFunctional: [`Cart operations p99 under 50 ms`, `99.99% availability since a broken cart loses revenue`, `Carts survive for 30 days`, `Eventual consistency of prices is fine until checkout`],
    estimation: [`20M active carts x 10 items x 100 B = 20 GB, fits in a small key-value cluster`, `Peak load: 2M concurrent users x 1 cart action per 100 s = 20k ops/s`, `Read-modify-write per op 2 KB = 40 MB/s, trivial for a sharded store`],
    api: [`POST /v1/cart/items {sku, qty}`, `PATCH /v1/cart/items/{sku} {qty}`, `GET /v1/cart`, `POST /v1/cart/merge {guestCartId}`],
    dataModel: [`cart(cart_id or user_id PK, items map sku to qty and added_at, updated_at, ttl) in a key-value store`, `Guest cart id stored in a signed cookie`, `Prices NOT stored; looked up from pricing service at view time, with a snapshot only at checkout`],
    diagram: `flowchart LR
  U[Client] --> GW[API Gateway]
  GW --> CS[Cart Service]
  CS --> KV[Key-Value Store]
  CS --> PR[Pricing Service]
  CS --> INV[Inventory Service]
  CS --> EV[Event Stream]
  EV --> AN[Abandoned Cart Emails]`,
    deepDives: [
      { title: `Storage choice`, body: `A cart is a small document accessed by one key, so a replicated key-value store with TTL fits well and scales by hashing the cart id. Favor availability over strict consistency so adds never fail during partitions. Concurrent edits from two devices are reconciled by merging item maps.` },
      { title: `Merge semantics`, body: `On login, combine guest and account carts per SKU. Sum quantities or take the max, a product decision, then delete the guest cart idempotently using the merge request id. Keeping per-item add timestamps lets a removal win over an older add instead of items resurrecting.` },
      { title: `Prices and stock`, body: `Do not store prices in the cart; fetch them at view time so promotions and price changes appear instantly. Soft-check stock for UX but reserve it only at checkout, because reserving for every cart would lock inventory for abandoned carts.` },
    ],
    tradeoffs: [`Server-side cart vs client-side cookie cart`, `Last-write-wins vs per-item merge on concurrent edits`, `Reserve stock at add-to-cart vs at checkout`],
    followUps: [`How do you show a price change notice if an item became more expensive?`, `How would you implement abandoned cart reminders at scale?`, `What happens when a user edits the cart on two devices offline?`] }),

  hld({ category, slug: `order-management`, title: `Design an Order Management System`, difficulty: `Hard`, companies: [`Amazon`, `Walmart`, `Shopify`, `Flipkart`], tags: [`saga`, `state-machine`, `idempotency`, `workflow`],
    summary: `Coordinate payment, inventory, fulfillment and notifications across services for every order, tolerating partial failures without double charging or losing orders.`,
    functional: [`Place an order from a cart with payment authorization`, `Track order status through the lifecycle`, `Cancel or modify before shipment`, `Partial shipments and returns`, `Order history queries`],
    nonFunctional: [`Order placement p99 under 800 ms`, `No lost or duplicated orders: exactly-once effect via idempotency`, `99.99% availability for placement`, `Order history durable and auditable`],
    estimation: [`5M orders/day = about 58 orders/s average, peak 10x on sale days = 580/s`, `Each order 3 KB plus 5 state events x 300 B = 4.5 KB; 5M x 4.5 KB = 22.5 GB/day, about 8 TB/year`, `Status reads 20x writes: about 12k reads/s peak, served from cache`],
    api: [`POST /v1/orders {cartId, paymentToken, addressId} with Idempotency-Key`, `GET /v1/orders/{id}`, `POST /v1/orders/{id}/cancel`, `GET /v1/users/{id}/orders?cursor=`],
    dataModel: [`orders(order_id PK, user_id, status, total, created_at) sharded by user_id`, `order_items(order_id, line_no, sku, qty, price_snapshot)`, `order_events(order_id, seq, type, payload, ts) append-only log`, `idempotency(key PK, order_id, response_hash)`],
    diagram: `flowchart LR
  C[Client] --> OS[Order Service]
  OS --> ODB[Order Database]
  OS --> ORCH[Saga Orchestrator]
  ORCH --> PAY[Payment Service]
  ORCH --> INV[Inventory Service]
  ORCH --> FUL[Fulfillment Service]
  ODB --> OB[Outbox Relay]
  OB --> BUS[Event Bus]
  BUS --> NOT[Notifications]`,
    deepDives: [
      { title: `Saga with compensation`, body: `Placing an order spans services with no shared transaction, so run a saga: reserve stock, authorize payment, confirm. If a step fails, run compensations such as releasing stock and voiding the authorization. Persist the saga state so a crashed orchestrator resumes where it left off.` },
      { title: `Order state machine`, body: `Model status as an explicit state machine with allowed transitions, for example Created, Paid, Packed, Shipped, Delivered, Cancelled. Enforce transitions with optimistic concurrency on a version column so two racing events, such as cancel and ship, cannot both win.` },
      { title: `Exactly-once effect`, body: `Clients may retry on timeout, so the idempotency key maps to one order. Internally use the transactional outbox so the DB update and event publication commit together, and make consumers idempotent by event id. This yields at-least-once delivery with exactly-once effect.` },
    ],
    tradeoffs: [`Orchestrated saga vs choreography via events`, `Authorize at order time vs capture at shipment`, `Sharding by user_id (fast history) vs by order_id (even load)`],
    followUps: [`How do you handle a payment timeout where the outcome is unknown?`, `How would you support split shipments from multiple warehouses?`, `How do you let support replay a stuck order safely?`] }),

  hld({ category, slug: `inventory-management`, title: `Design an Inventory Management System`, difficulty: `Hard`, companies: [`Amazon`, `Walmart`, `Target`, `Flipkart`], tags: [`inventory`, `reservation`, `consistency`, `oversell`],
    summary: `Track stock across warehouses and stores accurately enough to avoid overselling during flash sales, while serving fast availability reads on every product page.`,
    functional: [`Maintain on-hand and available quantity per SKU per location`, `Reserve stock at checkout and release on timeout or cancel`, `Receive stock and record adjustments, returns and transfers`, `Query availability per SKU and region`],
    nonFunctional: [`Zero oversell for reserved purchases (strong consistency per SKU)`, `Reservation p99 under 100 ms`, `Availability reads p99 under 30 ms (may be slightly stale)`, `Full audit trail of every movement`],
    estimation: [`50M SKUs x 100 locations worst case sparse; assume 500M stock rows x 100 B = 50 GB`, `Flash sale hot SKU: 50k reservation attempts/s on a single key`, `Stock movement events 20k/s x 200 B = 4 MB/s = about 345 GB/day in the ledger`],
    api: [`POST /v1/reservations {orderId, items[{sku, loc, qty}], ttlSec}`, `POST /v1/reservations/{id}/commit`, `DELETE /v1/reservations/{id}`, `GET /v1/availability?sku=&region=`],
    dataModel: [`stock(sku, location, on_hand, reserved, version) partitioned by sku`, `reservations(res_id PK, order_id, items, expires_at, state)`, `movements(sku, location, delta, reason, ts) append-only ledger`, `availability_cache(sku, region, sellable) denormalized`],
    diagram: `flowchart LR
  CO[Checkout] --> RS[Reservation Service]
  RS --> ST[Stock Store Sharded by SKU]
  RS --> EX[Expiry Worker]
  WH[Warehouse Systems] --> MV[Movement Ingest]
  MV --> LG[Movement Ledger]
  LG --> AV[Availability Projector]
  AV --> AC[Availability Cache]
  PG[Product Page] --> AC`,
    deepDives: [
      { title: `Conditional reservation`, body: `Reserve with an atomic conditional update such as decrementing available only if available is at least qty, in a single partition. This avoids distributed locks and guarantees no oversell. Reservations carry a TTL and a sweeper returns expired holds to available.` },
      { title: `Hot SKUs`, body: `One SKU in a flash sale serializes on one row. Split the count into N sub-buckets, route each request to a random bucket and fall back to others on empty, accepting that the last few units may need a sweep. Alternatively queue requests per SKU and admit exactly the stock count.` },
      { title: `Ledger and projections`, body: `Treat movements as the source of truth and stock rows as projections, so any discrepancy can be replayed and reconciled against physical cycle counts. Availability for product pages is a separate eventually consistent cache with a safety buffer.` },
    ],
    tradeoffs: [`Strong consistency on reserve vs stale availability for browsing`, `Safety stock buffer lowers oversell but reduces sellable units`, `Reserve at cart vs at payment`],
    followUps: [`How do you reconcile system counts with a physical warehouse count?`, `How would you route an order to the best fulfillment location?`, `How do you handle backorders and pre-orders?`] }),

  hld({ category, slug: `price-comparison`, title: `Design a Price Comparison Service`, difficulty: `Medium`, companies: [`Google`, `PriceGrabber`, `Idealo`, `Kayak`], tags: [`crawling`, `deduplication`, `time-series`, `search`],
    summary: `Aggregate offers from thousands of merchants via feeds and crawls, match them to canonical products, and show the best current price plus price history.`,
    functional: [`Ingest merchant feeds and crawled pages`, `Match offers to canonical products`, `Search and compare offers sorted by total price`, `Price history charts and drop alerts`],
    nonFunctional: [`Offer freshness within 1 hour for top merchants, 24 hours for the tail`, `Search p99 under 300 ms`, `Matching precision above 98% to avoid wrong comparisons`, `Availability 99.9%`],
    estimation: [`100M offers refreshed on average every 6 hours = 16.7M updates/hour, about 4.6k/s`, `Price history point 24 B; only changes stored, assume 10% change per refresh: 100M x 4 refreshes/day x 10% = 40M points/day about 1 GB/day`, `Search 2k QPS at peak over a 100M-document index`],
    api: [`GET /v1/products/{id}/offers?country=&sort=total_price`, `GET /v1/search?q=&filters=`, `GET /v1/products/{id}/price-history?range=90d`, `POST /v1/alerts {productId, targetPrice, email}`],
    dataModel: [`canonical_product(product_id PK, gtin, brand, model, attrs)`, `offer(offer_id PK, merchant_id, product_id, price, shipping, currency, url, fetched_at) partitioned by product_id`, `price_history(product_id, merchant_id, ts, price) in a time-series store`, `alerts(user_id, product_id, target_price)`],
    diagram: `flowchart LR
  F[Merchant Feeds] --> ING[Ingest Pipeline]
  CR[Crawler Fleet] --> ING
  ING --> NRM[Normalizer]
  NRM --> MT[Product Matcher]
  MT --> OD[Offer Store]
  OD --> IDX[Search Index]
  OD --> TS[Price History Store]
  TS --> AL[Alert Evaluator]
  U[User] --> API[Search API]
  API --> IDX`,
    deepDives: [
      { title: `Product matching`, body: `Match first on strong identifiers such as GTIN or MPN, then fall back to blocking by brand and category with similarity on normalized titles and attributes. Low-confidence matches go to a review queue instead of publishing, because wrong matches destroy user trust.` },
      { title: `Freshness scheduling`, body: `Prioritize refresh by traffic and price volatility so popular products are re-fetched often and long-tail items rarely. Respect robots.txt and per-domain rate limits, and prefer official feeds over scraping since they are cheaper and more reliable.` },
      { title: `Price history storage`, body: `Store only price changes with a timestamp and downsample old data to daily min and max. Alerts evaluate on write: when a new price arrives, compare it only against alerts for that product rather than scanning all alerts.` },
    ],
    tradeoffs: [`Feeds vs crawling coverage and reliability`, `Precision vs recall in product matching`, `Total landed price including shipping vs headline price sort`],
    followUps: [`How do you detect fake or bait pricing from a merchant?`, `How would you compute total price including taxes per user location?`, `How would you handle a merchant that blocks your crawler?`] }),

  hld({ category, slug: `coupon-discount-engine`, title: `Design a Coupon and Discount Engine`, difficulty: `Medium`, companies: [`Amazon`, `Uber`, `Shopify`, `Instacart`], tags: [`rules-engine`, `idempotency`, `rate-limiting`, `fraud`],
    summary: `Evaluate stacking promotion rules at checkout in milliseconds and enforce redemption limits exactly, even under viral code leaks and concurrent redemptions.`,
    functional: [`Create campaigns with rules such as percent off, buy X get Y, minimum spend`, `Validate and apply coupon codes to a cart`, `Per-user and global redemption limits`, `Stacking and priority rules`, `Redeem on order confirmation and refund on cancel`],
    nonFunctional: [`Price evaluation p99 under 50 ms`, `No over-redemption beyond global caps`, `99.99% availability since it is on the checkout path`, `Deterministic results for the same cart and rules version`],
    estimation: [`Checkout 1,000 orders/s peak with 3 evaluations per order (cart edits) = 3k evaluations/s`, `Active campaigns 50k x 2 KB rules = 100 MB, fits in memory on every node`, `Redemption records 1M/day x 150 B = 150 MB/day`],
    api: [`POST /v1/discounts/evaluate {cart, userId, codes[]}`, `POST /v1/redemptions {orderId, couponId, userId} with idempotency key`, `DELETE /v1/redemptions/{id}`, `POST /v1/campaigns {rules, limits, validity}`],
    dataModel: [`campaign(campaign_id PK, rules JSON, version, starts_at, ends_at, global_cap, per_user_cap)`, `coupon_code(code PK, campaign_id, status)`, `redemption(campaign_id, user_id, order_id, ts) unique on order_id and coupon`, `counter(campaign_id, used) atomic counter`],
    diagram: `flowchart LR
  CK[Checkout] --> EV[Evaluate API]
  EV --> RC[Rules Cache]
  EV --> UL[User Eligibility Lookup]
  CK --> RD[Redemption Service]
  RD --> CN[Atomic Counters]
  RD --> RDB[Redemption Store]
  AD[Campaign Admin] --> CDB[Campaign Store]
  CDB --> RC`,
    deepDives: [
      { title: `Evaluate vs redeem`, body: `Split read-only evaluation from redemption. Evaluation is stateless against cached versioned rules and can scale freely; redemption consumes limits and happens only when the order is confirmed. This avoids burning a limited coupon on abandoned carts.` },
      { title: `Exact limits`, body: `Use an atomic conditional increment on the campaign counter, only succeeding while used is below the cap, plus a unique constraint on user and campaign for per-user caps. For hot campaigns, pre-allocate chunks of the cap to nodes and reconcile, trading a small unused remainder for throughput.` },
      { title: `Stacking determinism`, body: `Define each rule with a priority and an exclusivity group, apply in a fixed order, and round only at the end of each line item. Record the rules version used so an order can be recalculated identically for refunds.` },
    ],
    tradeoffs: [`Hold limit at apply time vs at order confirm`, `Chunked counters throughput vs exact global cap`, `Expressive rules DSL vs safe simple templates`],
    followUps: [`How do you stop a leaked single-use code from being used by thousands?`, `How would you apply a partial refund when a discounted order has one item returned?`, `How do you test a new campaign against historic carts before launch?`] }),

  hld({ category, slug: `ecommerce-recommendations`, title: `Design E-commerce Product Recommendations`, difficulty: `Hard`, companies: [`Amazon`, `Alibaba`, `Walmart`, `Etsy`], tags: [`recommendations`, `feature-store`, `ranking`, `ml`],
    summary: `Serve personalized products in tens of milliseconds by combining offline candidate generation, a feature store and an online ranker, with fresh behavior signals.`,
    functional: [`Homepage and product-page recommendations`, `Similar items and frequently bought together`, `Personalization from recent clicks and purchases`, `Business rules such as in-stock only and diversity`],
    nonFunctional: [`End-to-end p99 under 100 ms`, `Degrade gracefully to popular items if models fail`, `Behavior signals reflected within minutes`, `Availability 99.95%`],
    estimation: [`100M users x 10 sessions/month x 5 recommendation calls = 5B calls/month, about 1.9k/s average and 6k/s peak`, `Precomputed candidates: 100M users x 200 item ids x 8 B = 160 GB, fits in a sharded key-value store`, `Click events 20k/s x 200 B = 4 MB/s = 345 GB/day`],
    api: [`GET /v1/recs?userId=&surface=home&limit=20`, `GET /v1/items/{id}/similar?limit=12`, `POST /v1/events {userId, itemId, type}`, `POST /v1/feedback {recId, action}`],
    dataModel: [`user_candidates(user_id PK, items[{id, score}], generated_at) in key-value store`, `item_embeddings(item_id, vector) in a vector index`, `feature_store online: user_recent_clicks, item_ctr_1h keyed by id`, `events(user_id, item_id, type, ts) in a log and warehouse`],
    diagram: `flowchart LR
  EV[Click and Purchase Events] --> K[Event Stream]
  K --> WH[Data Warehouse]
  K --> FS[Online Feature Store]
  WH --> TR[Offline Training and Candidate Jobs]
  TR --> CAND[Candidate Store]
  TR --> VEC[Vector Index]
  API[Rec API] --> CAND
  API --> VEC
  API --> FS
  API --> RK[Ranker Model]`,
    deepDives: [
      { title: `Two-stage funnel`, body: `Generate a few hundred candidates cheaply from collaborative filtering, embedding nearest neighbors and popularity, then rank them with a heavier model using fresh features. A funnel is used because scoring millions of items per request is too slow, while candidate retrieval alone is too coarse.` },
      { title: `Fresh features and consistency`, body: `A feature store serves the same feature definitions offline for training and online for inference, preventing training-serving skew. Streaming jobs update recent-click features in seconds so recommendations react to the current session.` },
      { title: `Cold start and fallbacks`, body: `New users get popularity and category-level recs until enough events accumulate; new items get exploration traffic via a bandit so they can gather signal. If the ranker times out, return precomputed candidates sorted by stored score.` },
    ],
    tradeoffs: [`Precomputed lists (cheap) vs real-time ranking (fresh)`, `Exploration of new items vs short-term revenue`, `Embedding similarity vs co-purchase counts for explainability`],
    followUps: [`How do you measure whether recommendations are actually working?`, `How would you avoid recommending items already purchased or out of stock?`, `How do you keep a popular-item feedback loop from dominating?`] }),

  hld({ category, slug: `online-auction`, title: `Design an Online Auction Platform`, difficulty: `Medium`, companies: [`eBay`, `Sotheby's`, `Catawiki`, `Copart`], tags: [`auction`, `concurrency`, `websocket`, `timers`],
    summary: `Accept concurrent bids on timed auctions with a single correct winner, push live price updates, and close auctions exactly on time including last-second extensions.`,
    functional: [`Create listings with start price, reserve and end time`, `Place bids that must exceed the current highest by an increment`, `Live updates of the current price to watchers`, `Automatic close, winner notification and payment initiation`, `Proxy bidding with a maximum amount`],
    nonFunctional: [`Bid acknowledgement p99 under 200 ms`, `Strict ordering and consistency of bids per auction`, `Auction closes within 1 second of its end time`, `Bid history durable and auditable`],
    estimation: [`10M active auctions, most with few bids; hot auctions 500 bids/s in the final minute`, `Total 5M bids/day = 58/s average, peak 5k/s across hot auctions`, `Watchers: 2M concurrent websocket connections x 5 KB memory = 10 GB across the fleet`],
    api: [`POST /v1/auctions/{id}/bids {amount, maxAmount} with idempotency key`, `GET /v1/auctions/{id}`, `WS /v1/auctions/{id}/stream`, `POST /v1/auctions {item, startPrice, reserve, endsAt}`],
    dataModel: [`auction(auction_id PK, seller_id, current_price, high_bidder, version, ends_at, state) partitioned by auction_id`, `bids(auction_id, seq, bidder_id, amount, ts) append-only`, `scheduled_close(ends_at, auction_id) index for the timer service`, `watchers(auction_id, connection ids) in memory`],
    diagram: `flowchart LR
  B[Bidder] --> BA[Bid Service]
  BA --> AS[Auction Store]
  AS --> BL[Bid Log]
  BA --> PUB[Pub-Sub]
  PUB --> WS[Websocket Gateway]
  WS --> W[Watchers]
  TM[Close Timer Service] --> AS
  TM --> NF[Notification and Payment]`,
    deepDives: [
      { title: `Serialized bids`, body: `All bids for one auction route to the same partition and are applied with a compare-and-set on the version, so there is a single total order. Ordering is by server receipt, not client time, and every accepted bid gets a sequence number so disputes are resolvable.` },
      { title: `Reliable closing`, body: `Keep a durable schedule of end times and have workers poll for due auctions, taking a lease so only one closes each. Closing is idempotent and checks the stored end time, so a late extension from a last-second bid, also called soft close, is honored.` },
      { title: `Live fan-out`, body: `Publish price changes to a topic per auction and let websocket gateways subscribe only for auctions their clients watch. For huge audiences coalesce updates to a few per second, since showing every intermediate price adds load without value.` },
    ],
    tradeoffs: [`Strict per-auction serialization vs higher bid throughput`, `Soft close fairness vs predictable end times`, `Push every update vs coalesced updates`],
    followUps: [`How do you prevent shill bidding and sniping bots?`, `How would you handle a bidder whose payment fails after winning?`, `How do you make a hot auction with 50k watchers cheap to broadcast?`] }),

  hld({ category, slug: `ad-auction-rtb`, title: `Design a Real-Time Bidding Ad Exchange`, difficulty: `Hard`, companies: [`Google`, `The Trade Desk`, `Meta`, `Amazon`], tags: [`rtb`, `low-latency`, `auction`, `budget-pacing`],
    summary: `Run a sealed-bid auction among many bidders within about 100 ms per ad impression, at millions of requests per second, while pacing advertiser budgets precisely.`,
    functional: [`Receive an ad request from a publisher page or app`, `Fan out bid requests to demand-side bidders`, `Run a second-price or first-price auction and return the winning ad`, `Log impressions, clicks and billing events`, `Floor prices and publisher blocklists`],
    nonFunctional: [`Total auction deadline 100 ms, internal overhead under 20 ms`, `Handle 1M+ ad requests/s peak`, `Billing accuracy within 0.1%; no double charging`, `Availability 99.99% with timeouts treated as no-bid`],
    estimation: [`1M ad requests/s x 20 bidders = 20M bid requests/s outbound`, `Bid request 2 KB: 1M x 2 KB = 2 GB/s inbound; outbound fan-out 40 GB/s so filter by targeting first`, `Impression logs 1M/s x 300 B = 300 MB/s = about 26 TB/day`],
    api: [`POST /openrtb/bid-request {imp, site, device, user}`, `bidder responds {bid price, creative url, adomain}`, `GET /win?auctionId=&price=`, `GET /click?auctionId=`],
    dataModel: [`bidder_config(bidder_id, endpoint, qps_limit, targeting filters)`, `auction_log(auction_id, imp_id, bids, winner, clearing_price, ts) append-only stream`, `budget(advertiser_id, daily_budget, spent) in memory with periodic sync`, `floor_rules(publisher_id, geo, format, floor)`],
    diagram: `flowchart LR
  P[Publisher Page] --> SSP[Exchange Front-end]
  SSP --> FL[Targeting Filter]
  FL --> B1[Bidder A]
  FL --> B2[Bidder B]
  FL --> B3[Bidder C]
  B1 --> AU[Auction Engine]
  B2 --> AU
  B3 --> AU
  AU --> P
  AU --> LG[Event Log Stream]
  LG --> BL[Billing and Reporting]`,
    deepDives: [
      { title: `Latency budget`, body: `Hold a hard deadline, for example 80 ms, and run the auction with whichever bids have arrived; late bids are dropped. Keep connections to bidders persistent and use regional deployments so network hops stay short. Pre-filter bidders by targeting and quality-of-service so slow or low-win-rate bidders get fewer requests.` },
      { title: `Budget pacing`, body: `Bidders must not exhaust a daily budget in the first minutes. Use a pacing controller that adjusts a bid-probability or throttle each interval based on spend versus the ideal curve. Local counters give speed and a periodic global sync accepts small overspend rather than adding synchronous locks.` },
      { title: `Billing correctness`, body: `Charge on the win notice or rendered impression event with the auction id as a dedupe key, since beacons are retried. A stream reconciliation job compares exchange logs against bidder reports and flags discrepancy beyond a tolerance.` },
    ],
    tradeoffs: [`First-price vs second-price auction incentives`, `Wider fan-out increases revenue but costs bandwidth and latency`, `Local approximate pacing vs globally exact budget`],
    followUps: [`How do you detect invalid traffic and bots?`, `How would you handle privacy limits on user identifiers?`, `How do you roll out a new auction rule safely using shadow traffic?`] }),

  hld({ category, slug: `payment-gateway`, title: `Design a Payment Gateway`, difficulty: `Hard`, companies: [`Stripe`, `Adyen`, `PayPal`, `Razorpay`], tags: [`payments`, `idempotency`, `routing`, `reconciliation`],
    summary: `Accept payments for merchants over many methods and acquirers with exactly-once charge semantics, resilient routing, and clean reconciliation against bank settlements.`,
    functional: [`Create a payment, authorize, capture and refund`, `Tokenize cards and store them securely`, `Route to acquirers or processors by cost and success rate`, `Webhooks to merchants for status changes`, `Daily settlement and reconciliation reports`],
    nonFunctional: [`Authorization p99 under 1.5 s end-to-end including acquirer`, `99.99% availability`, `Never double charge: idempotent on merchant key`, `PCI scope minimized by tokenization; strong audit log`],
    estimation: [`50M payments/day = 580/s average, peak 5x = 2.9k/s`, `Each payment produces about 8 events x 400 B = 3.2 KB; 50M x 3.2 KB = 160 GB/day`, `Webhook deliveries 3 per payment = 150M/day, about 1.7k/s average`],
    api: [`POST /v1/payments {amount, currency, token, merchantRef} with Idempotency-Key`, `POST /v1/payments/{id}/capture`, `POST /v1/payments/{id}/refunds {amount}`, `POST /v1/tokens {card} to a PCI-isolated vault`],
    dataModel: [`payment(payment_id PK, merchant_id, amount, currency, state, acquirer, version) sharded by merchant_id`, `payment_events(payment_id, seq, type, payload, ts) append-only`, `idempotency(merchant_id, key, payment_id, request_hash)`, `vault(token PK, encrypted_pan, expiry) in isolated HSM-backed store`],
    diagram: `flowchart LR
  M[Merchant] --> GW[API Gateway]
  GW --> PS[Payment Service]
  PS --> ID[Idempotency Store]
  PS --> PDB[Payment Database]
  PS --> RT[Routing Engine]
  RT --> A1[Acquirer One]
  RT --> A2[Acquirer Two]
  PS --> VT[Token Vault]
  PDB --> OB[Outbox]
  OB --> WH[Webhook Dispatcher]
  WH --> M`,
    deepDives: [
      { title: `Unknown outcomes`, body: `If an acquirer call times out you do not know whether the card was charged. Mark the payment as pending, never retry blindly with a new reference, and resolve it by querying the acquirer by your reference or waiting for its callback and the settlement file. A reconciler closes remaining unknowns.` },
      { title: `Smart routing`, body: `Route per transaction using a rolling success rate by acquirer, card type and region plus cost. Fail over to a second acquirer only when the first definitively declined for a technical reason, never for a hard issuer decline. Circuit breakers stop sending to an acquirer in outage.` },
      { title: `Security boundary`, body: `Card numbers live only in the vault service and its small network segment, and everything else sees tokens. Encrypt with keys in an HSM, rotate keys and log every vault access, which keeps most of the system out of PCI scope.` },
    ],
    tradeoffs: [`Synchronous authorization vs async with webhooks`, `Cost-optimized routing vs authorization-rate-optimized routing`, `Build own vault vs use network tokens`],
    followUps: [`How do you handle 3-D Secure and strong customer authentication flows?`, `How would you detect a stuck payment due to a lost webhook?`, `How would you support a new payment method such as bank debit?`] }),

  hld({ category, slug: `digital-wallet`, title: `Design a Digital Wallet`, difficulty: `Medium`, companies: [`PayPal`, `Paytm`, `Apple`, `Grab`], tags: [`wallet`, `ledger`, `transfers`, `idempotency`],
    summary: `Hold user balances and move money between wallets and bank accounts with no lost or double-spent funds, and a correct, auditable balance history.`,
    functional: [`Top up from a bank or card`, `Peer-to-peer transfers and merchant payments`, `Withdraw to a bank account`, `Transaction history and balance`, `Limits and spending controls`],
    nonFunctional: [`Strong consistency on balances: never negative, never double spent`, `Transfer p99 under 300 ms`, `99.99% availability`, `Immutable audit trail retained 7 years`],
    estimation: [`50M users, 10M daily active x 3 transactions = 30M/day = 350 TPS average, 3.5k TPS peak`, `Ledger entry 200 B x 2 entries per txn: 30M x 400 B = 12 GB/day, about 4.4 TB/year`, `Balance reads 10x writes: 35k/s peak, cached with version checks`],
    api: [`POST /v1/transfers {from, to, amount, currency} with Idempotency-Key`, `GET /v1/wallets/{id}/balance`, `GET /v1/wallets/{id}/transactions?cursor=`, `POST /v1/topups {walletId, source, amount}`],
    dataModel: [`wallet(wallet_id PK, user_id, currency, balance, version) sharded by wallet_id`, `ledger_entry(entry_id, txn_id, wallet_id, amount, balance_after, ts) append-only`, `transfer(txn_id PK, state, idempotency_key unique)`, `limits(wallet_id, daily_cap, spent_today)`],
    diagram: `flowchart LR
  APP[Mobile App] --> API[Wallet API]
  API --> RISK[Risk and Limits Check]
  API --> TS[Transfer Service]
  TS --> WS1[Wallet Shard One]
  TS --> WS2[Wallet Shard Two]
  TS --> LG[Ledger]
  TS --> OB[Outbox]
  OB --> EV[Event Bus]
  EV --> NT[Notifications]
  EV --> BK[Bank Connector]`,
    deepDives: [
      { title: `Atomic transfers`, body: `When both wallets are on one shard, debit and credit in a single database transaction with a conditional balance check. Across shards use a two-step saga with a pending hold: debit with a hold, credit, then finalize, with compensations that return the hold. Idempotency on txn_id makes each step safe to retry.` },
      { title: `Ledger as truth`, body: `The balance column is a cache of the sum of ledger entries, updated in the same transaction. Periodic jobs recompute sums and compare to catch bugs. Never update or delete entries; reversals are new entries.` },
      { title: `Top-ups and withdrawals`, body: `External bank rails are asynchronous and can fail days later. Record a pending entry, credit only upon confirmation or with a risk-limited instant credit, and reconcile bank files daily to settle or reverse.` },
    ],
    tradeoffs: [`Balance column for speed vs pure ledger sum`, `Instant credit risk vs waiting for settlement`, `Single-shard-per-user simplicity vs cross-shard sagas`],
    followUps: [`How do you prevent fraud via rapid small transfers?`, `How would you support multiple currencies in one wallet?`, `How do you handle a user closing an account with a pending transfer?`] }),

  hld({ category, slug: `instant-bank-transfer-upi`, title: `Design an Instant Bank Transfer System like UPI`, difficulty: `Hard`, companies: [`NPCI`, `PhonePe`, `Google`, `Paytm`], tags: [`payments`, `interoperability`, `switch`, `reconciliation`],
    summary: `Build a central switch that routes real-time account-to-account payments between many banks, giving a final answer in seconds with strict timeouts, reversals and daily settlement.`,
    functional: [`Resolve a virtual payment address to a bank account`, `Collect and pay requests between payer and payee banks`, `Authenticate with a device-bound PIN handled by the issuing bank`, `Status check and automatic reversal on failure`, `Daily net settlement between banks`],
    nonFunctional: [`End-to-end p99 under 5 seconds`, `99.95% availability with graceful bank-level degradation`, `Exactly-once money movement, no lost debit without credit`, `Complete audit and dispute trail`],
    estimation: [`500M transactions/day = 5.8k TPS average, peak 4x = 23k TPS`, `Each txn 6 messages x 1 KB = 6 KB; 500M x 6 KB = 3 TB/day of message logs`, `Lookups of addresses 2x transactions: 46k reads/s peak from a cache of 500M mappings x 100 B = 50 GB`],
    api: [`POST /pay {payerVpa, payeeVpa, amount, txnId, deviceAuth}`, `GET /status/{txnId}`, `POST /collect {payeeVpa, payerVpa, amount, expiry}`, `GET /resolve?vpa=`],
    dataModel: [`vpa_mapping(vpa PK, bank_id, account_ref, active)`, `txn(txn_id PK, payer_bank, payee_bank, amount, state, ts, ref_no) partitioned by txn_id`, `txn_events(txn_id, step, request, response, ts) append-only`, `settlement(bank_id, cycle, net_amount, state)`],
    diagram: `flowchart LR
  PA[Payer App] --> SW[Central Switch]
  SW --> VR[Address Resolver]
  SW --> PB[Payer Bank]
  PB --> SW
  SW --> YB[Payee Bank]
  YB --> SW
  SW --> TL[Transaction Log]
  TL --> RC[Reconciliation]
  RC --> ST[Net Settlement]
  SW --> PA`,
    deepDives: [
      { title: `Two-leg flow with timeouts`, body: `The switch asks the payer bank to debit, then asks the payee bank to credit, persisting state before each step. If the credit times out, the switch holds the transaction pending and issues status checks and an automatic reversal after a deadline. A txn_id on every message makes banks idempotent on retries.` },
      { title: `Bank health and routing`, body: `Track success rate and latency per bank and show decline-fast behavior or apply a circuit breaker when a bank degrades, so a slow bank does not consume all switch threads. Queue and rate-limit per bank to protect them from bursts.` },
      { title: `Reconciliation and settlement`, body: `Banks and the switch compare transaction files each cycle by reference number. Mismatches such as debit success without credit are put in an exceptions queue for automated reversal or manual dispute. Net positions between banks are settled through the central bank accounts.` },
    ],
    tradeoffs: [`Central switch simplicity vs single point of failure`, `Fast failure vs risk of ambiguous in-flight states`, `Real-time gross vs deferred net settlement`],
    followUps: [`How do you handle a bank that is down for an hour?`, `How would you detect mule account networks?`, `How would you support offline payments with low connectivity?`] }),

  hld({ category, slug: `atm-network-switch`, title: `Design an ATM Network Switch`, difficulty: `Medium`, companies: [`Visa`, `Mastercard`, `NCR`, `Diebold Nixdorf`], tags: [`atm`, `iso8583`, `stand-in`, `reversal`],
    summary: `Route ATM withdrawal and balance requests from machines to the issuing bank over unreliable links, guaranteeing that cash dispensed always matches funds debited.`,
    functional: [`Authenticate card and PIN via the issuer`, `Withdrawals, balance inquiry and deposits`, `Route to the correct issuer by card BIN`, `Reversal when a dispense fails`, `Terminal monitoring and cash replenishment alerts`],
    nonFunctional: [`Authorization p99 under 2 seconds`, `99.99% availability with stand-in processing when an issuer is down`, `Never dispense without a recorded debit authorization`, `PIN data encrypted end-to-end in HSMs`],
    estimation: [`300k ATMs x 15 transactions/day = 4.5M/day = 52 TPS average, peak 5x = 260 TPS`, `Message 500 B x 4 messages per txn = 2 KB; 4.5M x 2 KB = 9 GB/day`, `Persistent TCP connections: 300k x 2 KB buffers = 600 MB, trivially fits a few nodes`],
    api: [`ISO 8583 0200 financial request {pan token, processingCode, amount, terminalId, stan}`, `0210 response {responseCode, authCode}`, `0400 reversal {originalStan}`, `0800 network management echo test`],
    dataModel: [`txn(terminal_id, stan, rrn, card_token, amount, state, response_code, ts) key terminal_id plus stan`, `bin_routing(bin_range, issuer_id, endpoint)`, `terminal(terminal_id, status, cash_levels, last_seen)`, `reversal_queue(txn key, attempts, next_try)`],
    diagram: `flowchart LR
  ATM[ATM Terminal] --> TG[Terminal Gateway]
  TG --> HSM[HSM PIN Translation]
  TG --> SW[Switch Core]
  SW --> BR[BIN Router]
  BR --> IS1[Issuer Bank One]
  BR --> IS2[Issuer Bank Two]
  SW --> TX[Transaction Store]
  SW --> RV[Reversal Processor]
  SW --> MON[Terminal Monitoring]`,
    deepDives: [
      { title: `Dispense and reversal safety`, body: `Authorization happens before cash is released, and the ATM confirms the dispense result afterwards. If the response is lost or the dispense fails, the switch sends an advice or reversal using the original STAN and keeps retrying with backoff until acknowledged. This guarantees customers are not debited for cash they did not get.` },
      { title: `Stand-in processing`, body: `When an issuer is unreachable the switch can approve small transactions under stored limits using cached risk data, and posts them later. This improves availability but accepts bounded fraud risk, so limits are low and tracked per card.` },
      { title: `PIN security`, body: `The PIN is encrypted at the keypad and only decrypted inside HSMs which translate it between zone keys for each hop. Application servers never see clear PINs, and key rotation is automated per terminal.` },
    ],
    tradeoffs: [`Stand-in approval availability vs fraud exposure`, `Persistent connections vs polling for terminals`, `Strict sequential message ordering per terminal vs throughput`],
    followUps: [`How do you detect an ATM that is skimmed or compromised?`, `How would you reconcile cash dispensed against ledger entries nightly?`, `How would you roll out a firmware update to 300k machines?`] }),

  hld({ category, slug: `credit-card-processing`, title: `Design a Credit Card Processing Network`, difficulty: `Hard`, companies: [`Visa`, `Mastercard`, `American Express`, `Fiserv`], tags: [`card-network`, `authorization`, `clearing`, `fraud`],
    summary: `Move card transactions through authorization, clearing and settlement across merchants, acquirers, the network and issuers, with real-time fraud scoring inside a tight latency budget.`,
    functional: [`Authorization request routing from acquirer to issuer`, `Real-time fraud scoring and decisioning`, `Batch clearing of captured transactions`, `Chargebacks and disputes`, `Interchange fee computation and settlement`],
    nonFunctional: [`Authorization p99 under 300 ms in the network leg`, `99.999% availability via active-active data centers`, `No duplicate authorization on retries`, `Fraud scoring under 50 ms`],
    estimation: [`Peak 60k authorizations/s; average 20k/s = 1.7B/day`, `Auth record 1 KB: 1.7B x 1 KB = 1.7 TB/day logged`, `Fraud features per card 2 KB x 1B cards = 2 TB in a low-latency feature store`],
    api: [`ISO 8583 authorization request from acquirer`, `Forward to issuer and return response code`, `POST /v1/disputes {txnRef, reason}`, `Clearing file submission {batchId, records[]}`],
    dataModel: [`auth(auth_id PK, card_token, merchant_id, amount, response, ts) partitioned by card_token hash`, `clearing_record(txn_ref, auth_id, captured_amount, interchange, state)`, `fraud_features(card_token, velocity counters, last_geo, device history)`, `dispute(dispute_id, txn_ref, stage, deadline)`],
    diagram: `flowchart LR
  M[Merchant] --> AQ[Acquirer]
  AQ --> NW[Network Authorization Gateway]
  NW --> FR[Fraud Scoring]
  FR --> FS[Feature Store]
  NW --> IS[Issuer Processor]
  IS --> NW
  NW --> AQ
  NW --> LG[Auth Log Stream]
  LG --> CL[Clearing and Settlement Batch]
  CL --> DS[Dispute Management]`,
    deepDives: [
      { title: `Active-active authorization`, body: `Route each card to a home data center by token hash, with a second site able to take over on failure using replicated state. Keep the authorization path stateless apart from small counters so failover is quick. A STAN plus acquirer id deduplicates retried messages.` },
      { title: `Fraud scoring in the path`, body: `Compute velocity features such as transactions per card in the last minute with in-memory counters updated on each auth. Score using a lightweight model and rules, and fail open or closed per issuer policy if scoring times out. Heavier models run asynchronously to feed later blocks.` },
      { title: `Auth versus clearing`, body: `Authorization only places a hold; the final amount arrives later in clearing, possibly different, as in tips or split shipments. Match clearing records to auths by transaction reference, release unmatched holds after an expiry, and compute net settlement positions per institution from the cleared set.` },
    ],
    tradeoffs: [`Fail open vs fail closed when fraud scoring times out`, `Strong consistency of counters across sites vs local approximation`, `Real-time clearing vs daily batch efficiency`],
    followUps: [`How do you handle a data center outage mid-transaction?`, `How would you reduce false declines without raising fraud?`, `How do you process a chargeback end to end?`] }),

  hld({ category, slug: `subscription-billing`, title: `Design a Subscription Billing System`, difficulty: `Medium`, companies: [`Stripe`, `Netflix`, `Spotify`, `Zuora`], tags: [`billing`, `scheduling`, `proration`, `dunning`],
    summary: `Charge millions of customers on recurring schedules with plan changes, proration, usage and retries for failed payments, producing correct invoices exactly once per period.`,
    functional: [`Plans, prices and trials`, `Create, upgrade, downgrade and cancel subscriptions with proration`, `Generate invoices each billing period`, `Charge the payment method and retry failures (dunning)`, `Usage-based metering add-ons`],
    nonFunctional: [`Exactly one invoice and one successful charge per period`, `Billing run finishes within a few hours for all customers`, `Invoices immutable once finalized, fully auditable`, `99.9% availability on APIs; background jobs recoverable`],
    estimation: [`30M subscriptions renewing monthly = 1M per day average, 33 per second spread, but 5M on the 1st if aligned`, `Spread over 4 hours: 5M / 14,400 s = about 350 charges/s`, `Invoice 5 KB x 30M/month = 150 GB/month`],
    api: [`POST /v1/subscriptions {customerId, planId, trialDays}`, `POST /v1/subscriptions/{id}/change {newPlanId, effective}`, `GET /v1/invoices/{id}`, `POST /v1/usage {subscriptionId, metric, quantity, ts}`],
    dataModel: [`subscription(sub_id PK, customer_id, plan_id, state, current_period_end, anchor_day) indexed by next_bill_at`, `invoice(invoice_id PK, sub_id, period, lines, total, state) unique on sub_id and period`, `payment_attempt(invoice_id, attempt, result, next_retry_at)`, `usage_event(sub_id, metric, qty, ts) aggregated per period`],
    diagram: `flowchart LR
  SCH[Billing Scheduler] --> DUE[Due Subscription Query]
  DUE --> IG[Invoice Generator]
  UM[Usage Metering] --> IG
  IG --> IDB[Invoice Store]
  IG --> PAY[Payment Service]
  PAY --> RT[Retry Scheduler]
  RT --> PAY
  IDB --> EV[Event Bus]
  EV --> EM[Email and Webhooks]`,
    deepDives: [
      { title: `Idempotent billing runs`, body: `Query subscriptions with next_bill_at in the past in small batches, and create the invoice with a unique key of subscription and period so a rerun cannot double bill. Advance next_bill_at in the same transaction as invoice creation. Partition work by subscription id so workers scale horizontally.` },
      { title: `Proration`, body: `On a mid-cycle upgrade, credit the unused part of the old plan and charge the remaining part of the new plan, computed in the smallest currency unit by seconds or days remaining. Store these as separate invoice lines so customers and finance can audit them.` },
      { title: `Dunning`, body: `On payment failure retry on a schedule such as day 1, 3 and 7, distinguishing soft declines like insufficient funds from hard ones like closed cards. Notify the customer to update their card, and move the subscription through past-due to canceled with grace access policy.` },
    ],
    tradeoffs: [`Aligned billing date (simple) vs anniversary billing (smooth load)`, `Immediate proration vs charging the difference next cycle`, `Aggressive retries recover revenue but annoy customers`],
    followUps: [`How do you handle a customer in a different time zone and tax region?`, `How do you backfill late-arriving usage events after an invoice is finalized?`, `How would you run a price increase for existing subscribers?`] }),

  hld({ category, slug: `invoicing-system`, title: `Design an Invoicing System`, difficulty: `Easy`, companies: [`Stripe`, `QuickBooks`, `Xero`, `FreshBooks`], tags: [`invoicing`, `pdf`, `numbering`, `immutability`],
    summary: `Create, send and track invoices for businesses with gap-free numbering, tax lines, PDF rendering and payment status reconciliation.`,
    functional: [`Create draft invoices with line items, taxes and discounts`, `Finalize and send by email with a PDF and payment link`, `Track payment status and partial payments`, `Credit notes and voids`, `Overdue reminders`],
    nonFunctional: [`Finalized invoices are immutable`, `Sequential gap-free numbers per business`, `PDF generation within 5 seconds, asynchronous`, `Durable retention for 7+ years`],
    estimation: [`10M invoices/month = about 3.9 per second average, peak maybe 40/s at month end`, `Invoice record 5 KB: 10M x 5 KB = 50 GB/month`, `PDF 100 KB: 10M x 100 KB = 1 TB/month in object storage`],
    api: [`POST /v1/invoices {customerId, lines[], dueDate}`, `POST /v1/invoices/{id}/finalize`, `POST /v1/invoices/{id}/credit-notes {amount}`, `GET /v1/invoices?status=overdue&cursor=`],
    dataModel: [`invoice(invoice_id PK, business_id, number, state, total, currency, due_date) unique on business_id and number`, `invoice_line(invoice_id, line_no, description, qty, unit_price, tax_rate)`, `payment_allocation(invoice_id, payment_id, amount)`, `number_sequence(business_id, next_number)`],
    diagram: `flowchart LR
  U[Business User] --> API[Invoice API]
  API --> DB[Invoice Database]
  API --> SEQ[Number Sequence]
  API --> Q[Render Queue]
  Q --> PDF[PDF Renderer]
  PDF --> OS[Object Storage]
  Q --> EM[Email Sender]
  PAY[Payment Events] --> API
  RM[Reminder Scheduler] --> EM`,
    deepDives: [
      { title: `Gap-free numbering`, body: `Assign the number only at finalization inside the same transaction that reads and increments the per-business sequence row. Drafts have no number, so abandoned drafts do not leave gaps. Voiding keeps the number and records a credit note, since legal rules often forbid reuse.` },
      { title: `Immutability and corrections`, body: `Once finalized, store a snapshot of customer name, address and tax rates on the invoice so later master-data edits do not change history. Corrections are made by credit notes and new invoices, never by editing.` },
      { title: `Async rendering and delivery`, body: `Render PDFs in worker queues from the snapshot, store them in object storage with a content hash, and send email with retries. Email and PDF failures must not roll back the invoice; they are retried separately and shown as delivery status.` },
    ],
    tradeoffs: [`Sequence row lock contention vs allowing gaps with a different scheme`, `Rendering on demand vs pre-rendering`, `Single currency simplicity vs multi-currency with FX snapshot`],
    followUps: [`How would you support e-invoicing standards required by tax authorities?`, `How do you apply a payment that covers several invoices?`, `How would you generate recurring invoices?`] }),

  hld({ category, slug: `crypto-exchange`, title: `Design a Cryptocurrency Exchange`, difficulty: `Hard`, companies: [`Coinbase`, `Binance`, `Kraken`, `Gemini`], tags: [`order-book`, `matching-engine`, `custody`, `low-latency`],
    summary: `Match buy and sell orders deterministically at very low latency while keeping customer balances, hot and cold wallets, and blockchain deposits and withdrawals consistent and secure.`,
    functional: [`Place, cancel and amend limit and market orders`, `Real-time order book and trade feeds`, `Deposit and withdraw crypto via blockchain nodes`, `Balances and fee accounting`, `Risk checks and account holds`],
    nonFunctional: [`Matching latency p99 under 5 ms per order`, `Deterministic, strictly ordered matching per market`, `Funds never lost: segregated cold storage, multi-sig and audit`, `99.99% availability with fast failover`],
    estimation: [`Peak 100k orders/s across 500 markets; hot market 20k orders/s`, `Order message 200 B: 100k x 200 B = 20 MB/s`, `Market data fan-out: 1M subscribers x 10 updates/s x 100 B = 1 GB/s, so use snapshots plus deltas and batching`],
    api: [`POST /v1/orders {market, side, type, price, qty, clientOrderId}`, `DELETE /v1/orders/{id}`, `WS /v1/stream/book/{market}`, `POST /v1/withdrawals {asset, address, amount}`],
    dataModel: [`order(order_id PK, user_id, market, side, price, qty, filled, state) per-market partition`, `trade(trade_id, market, price, qty, buy_order, sell_order, ts) append-only`, `balance(user_id, asset, available, held) with holds on open orders`, `chain_tx(txid, asset, address, confirmations, state)`],
    diagram: `flowchart LR
  C[Trader] --> GW[Order Gateway]
  GW --> RK[Pre-trade Risk and Balance Hold]
  RK --> SEQ[Sequencer Log]
  SEQ --> ME[Matching Engine per Market]
  ME --> TR[Trade Log]
  TR --> LG[Ledger and Balances]
  ME --> MD[Market Data Publisher]
  MD --> C
  LG --> WD[Wallet Service]
  WD --> BC[Blockchain Nodes]`,
    deepDives: [
      { title: `Deterministic matching`, body: `Each market runs a single-threaded matching engine over an in-memory order book, fed by a sequenced, replicated input log. Price-time priority is applied by sequence number. Because the engine is deterministic, replicas replay the same log and a standby can take over with identical state.` },
      { title: `Balance holds`, body: `Reserve funds in the pre-trade stage before the order reaches the engine so matching never needs a distributed transaction. Trades are then settled to the ledger asynchronously but from the ordered trade log, and a reconciliation job compares engine state with ledger totals.` },
      { title: `Custody`, body: `Keep most assets in cold storage with multi-signature approval and hold only a small percentage in a hot wallet to serve withdrawals. Withdrawals pass risk checks, are queued with limits and delays, and deposits are credited after a chain-specific number of confirmations to survive reorganizations.` },
    ],
    tradeoffs: [`Single-threaded engine per market latency vs horizontal scaling by sharding markets`, `Hot wallet convenience vs theft exposure`, `More deposit confirmations is safer but slower`],
    followUps: [`How do you recover the order book after a crash?`, `How would you prevent wash trading and spoofing?`, `How do you handle a blockchain reorg after crediting a deposit?`] }),

  hld({ category, slug: `brokerage-trading-app`, title: `Design a Brokerage Trading App`, difficulty: `Hard`, companies: [`Robinhood`, `Charles Schwab`, `Interactive Brokers`, `Zerodha`], tags: [`trading`, `market-data`, `order-routing`, `positions`],
    summary: `Let retail users view live quotes, place stock orders and see accurate positions and buying power, while routing to exchanges and reconciling with clearing firms.`,
    functional: [`Live quotes and charts for watchlists`, `Place market, limit and stop orders`, `Positions, cash and buying power`, `Order status and fills in real time`, `Statements and trade confirmations`],
    nonFunctional: [`Quote delivery to clients under 500 ms`, `Order submission to exchange gateway under 50 ms internally`, `Buying power must never be violated`, `99.99% availability during market hours`],
    estimation: [`10M users, 2M concurrently online at open; each watches 10 symbols`, `Quotes: 8k symbols x 5 updates/s = 40k updates/s; conflated to 1/s per client = 2M clients x 10 symbols x 1/s = 20M msgs/s fan-out across the edge fleet`, `Orders 5M/day, open spike 3k/s; each with 5 fills/events x 300 B = 7.5 GB/day`],
    api: [`GET /v1/quotes?symbols=`, `POST /v1/orders {symbol, side, type, qty, limit} with client order id`, `GET /v1/positions`, `WS /v1/stream/quotes and order updates`],
    dataModel: [`order(order_id PK, account_id, symbol, side, qty, type, state, exchange_ref)`, `fill(fill_id, order_id, qty, price, ts) append-only`, `position(account_id, symbol, qty, avg_cost) derived from fills`, `cash_ledger(account_id, delta, reason, ts)`],
    diagram: `flowchart LR
  APP[Mobile App] --> GW[Trading API]
  GW --> RK[Risk and Buying Power]
  RK --> OM[Order Manager]
  OM --> SOR[Smart Order Router]
  SOR --> EX[Exchange and Market Maker Gateways]
  EX --> OM
  OM --> PS[Positions and Ledger]
  MD[Market Data Feed] --> CF[Conflation Layer]
  CF --> WS[Websocket Edge]
  WS --> APP`,
    deepDives: [
      { title: `Quote fan-out`, body: `Ingest a raw exchange feed once, normalize it and publish through a pub-sub tree to edge websocket nodes. Conflate to the latest price per symbol per client interval so slow clients cannot build unbounded queues, since displaying each tick adds nothing for retail users.` },
      { title: `Buying power and order lifecycle`, body: `Check and hold buying power atomically before routing, and release or adjust the hold as fills and cancels arrive. Orders follow a state machine from New to Partially Filled, Filled, Canceled or Rejected, driven by exchange execution reports processed idempotently by execution id.` },
      { title: `Reconciliation`, body: `At end of day compare internal positions and cash against the clearing firm and custodian files. Breaks open tickets and block settlement-dependent actions such as withdrawals for affected accounts.` },
    ],
    tradeoffs: [`Conflated quotes reduce load but hide ticks`, `Pre-trade checks add latency but prevent bad orders`, `Instant deposits (credit given) vs settlement risk`],
    followUps: [`How do you handle market open when all users hit at once?`, `How would you implement fractional shares?`, `What happens if the exchange connection drops with orders in flight?`] }),

  hld({ category, slug: `forex-trading-platform`, title: `Design a Forex Trading Platform`, difficulty: `Medium`, companies: [`OANDA`, `IG`, `Saxo Bank`, `Interactive Brokers`], tags: [`forex`, `pricing`, `margin`, `streaming`],
    summary: `Stream aggregated currency quotes from liquidity providers, execute trades at the quoted price with leverage, and liquidate positions automatically when margin runs out.`,
    functional: [`Aggregate quotes from multiple liquidity providers`, `Execute market and limit orders at streamed prices`, `Leverage, margin and unrealized profit and loss`, `Automatic stop-loss, take-profit and margin call liquidation`, `Account statements`],
    nonFunctional: [`Quote streaming latency under 100 ms`, `Execution p99 under 50 ms with price validity check`, `Margin evaluation updates within 1 second of price moves`, `99.99% availability on weekdays 24x5`],
    estimation: [`50 pairs x 20 ticks/s from 5 providers = 5,000 raw ticks/s ingest`, `Clients 200k connected x 10 pairs x 2 updates/s = 4M messages/s fan-out after throttling`, `Margin check: 200k accounts x 3 open positions; each tick re-values affected positions: 20 ticks/s per pair x about 12k positions per pair = 240k evaluations/s`],
    api: [`WS /v1/prices?pairs=EURUSD,GBPUSD`, `POST /v1/orders {pair, side, units, type, slippage}`, `GET /v1/accounts/{id}/positions`, `PATCH /v1/positions/{id} {stopLoss, takeProfit}`],
    dataModel: [`quote(pair, provider, bid, ask, ts) hot in memory, ticks archived to time-series`, `position(position_id PK, account_id, pair, units, entry, stop, target)`, `account(account_id, balance, margin_used, leverage)`, `trade(trade_id, order_id, price, ts) append-only`],
    diagram: `flowchart LR
  LP[Liquidity Providers] --> AGG[Price Aggregator]
  AGG --> MK[Markup and Spread Engine]
  MK --> ST[Streaming Gateway]
  ST --> CL[Trader Clients]
  CL --> EX[Execution Service]
  EX --> AGG
  EX --> PS[Position and Account Store]
  AGG --> RE[Margin and Risk Engine]
  RE --> PS
  RE --> LQ[Liquidation Service]`,
    deepDives: [
      { title: `Price aggregation`, body: `Merge provider quotes into best bid and offer plus depth, drop stale providers via per-feed heartbeats, and apply a configurable spread markup per client tier. Each published price carries an id and short validity window so execution can verify the client traded on a price that was actually offered.` },
      { title: `Execution and slippage`, body: `On order arrival compare requested price to the current one and accept within the slippage tolerance, otherwise requote. Hedging the net client exposure to liquidity providers is done asynchronously by a risk book that tracks open exposure per pair against limits.` },
      { title: `Margin engine`, body: `Index open positions by pair so each tick only revalues the affected accounts and compares equity to maintenance margin. Triggers push liquidation commands through a queue to close positions in a deterministic order, with protection against double-close via position version checks.` },
    ],
    tradeoffs: [`Last-look rejection vs firm quotes`, `Internalizing flow vs hedging every trade`, `Per-tick margin evaluation vs periodic sampling`],
    followUps: [`How do you handle weekend gaps in price that blow through stop-loss levels?`, `How would you detect latency arbitrage by clients?`, `How do you handle a liquidity provider sending a bad price?`] }),

  hld({ category, slug: `loan-origination`, title: `Design a Loan Origination System`, difficulty: `Medium`, companies: [`Upstart`, `SoFi`, `Goldman Sachs`, `Affirm`], tags: [`workflow`, `underwriting`, `decisioning`, `compliance`],
    summary: `Take a loan application through data collection, credit and fraud checks, automated underwriting and manual review to an auditable approval and funding decision.`,
    functional: [`Submit and save applications with documents`, `Pull credit bureau data and verify income and identity`, `Automated decision engine with rules and score models`, `Manual underwriter queue for edge cases`, `Offer, e-sign and disbursement`],
    nonFunctional: [`Instant decisions in under 10 seconds for 70% of applications`, `Every decision reproducible with inputs and model version`, `Sensitive data encrypted and access-controlled`, `99.9% availability; workflows survive restarts`],
    estimation: [`200k applications/day = 2.3/s average, peak 10/s`, `Each application triggers 5 external calls (bureau, identity, bank data, fraud, income) = 1M calls/day`, `Documents 2 MB x 3 per application x 200k = 1.2 TB/day object storage`],
    api: [`POST /v1/applications {applicant, amount, term}`, `POST /v1/applications/{id}/documents`, `GET /v1/applications/{id}/decision`, `POST /v1/applications/{id}/accept {offerId}`],
    dataModel: [`application(app_id PK, applicant_id, state, requested_amount, created_at)`, `decision(app_id, version, outcome, reasons, model_version, inputs_ref)`, `external_report(app_id, source, payload_ref, fetched_at, ttl)`, `loan(loan_id, app_id, principal, rate, schedule)`],
    diagram: `flowchart LR
  A[Applicant] --> API[Application API]
  API --> WF[Workflow Engine]
  WF --> KYC[Identity and Fraud Checks]
  WF --> CB[Credit Bureau Connector]
  WF --> DE[Decision Engine]
  DE --> AUTO[Auto Approve or Decline]
  DE --> MQ[Manual Review Queue]
  AUTO --> OF[Offer and E-sign]
  MQ --> OF
  OF --> DIS[Disbursement]`,
    deepDives: [
      { title: `Durable workflow`, body: `Model the process as a persisted state machine or workflow engine with steps that wait on external callbacks and human tasks. State is saved at each step so a crash resumes mid-flow, and each external call is idempotent and cached so retries do not repeatedly pull costly credit reports.` },
      { title: `Decision engine`, body: `Combine hard policy rules, such as minimum age and maximum debt ratio, with a risk score model. Persist inputs, rule hits, score and model version for each decision to satisfy audits and adverse-action notices explaining why an applicant was declined.` },
      { title: `Data protection and fairness`, body: `Encrypt sensitive fields, tokenize identifiers, and restrict access by role with full access logging. Monitor the model for disparate impact across protected groups and keep prohibited attributes out of features.` },
    ],
    tradeoffs: [`Auto-decline strictness vs manual review cost`, `Pull credit early (cost) vs after soft checks`, `Rules transparency vs ML accuracy`],
    followUps: [`How do you stop duplicate applications from being submitted for multiple lenders?`, `How would you A/B test a new scoring model safely?`, `How do you handle a bureau API outage mid-application?`] }),

  hld({ category, slug: `kyc-onboarding`, title: `Design a KYC Onboarding System`, difficulty: `Medium`, companies: [`Revolut`, `Stripe`, `Coinbase`, `Plaid`], tags: [`kyc`, `workflow`, `document-verification`, `privacy`],
    summary: `Verify new customers by collecting identity documents and selfies, screening against sanctions lists, and routing uncertain cases to human review while protecting sensitive personal data.`,
    functional: [`Collect personal details and ID document images`, `Automated document and liveness verification`, `Sanctions and PEP screening`, `Risk tiering and manual review queue`, `Re-verification and periodic refresh`],
    nonFunctional: [`80% of applicants verified automatically within 60 seconds`, `PII encrypted at rest and in transit with strict access control`, `Complete audit trail of every decision`, `Retention and deletion according to regulation`],
    estimation: [`500k signups/day = 5.8/s average, peak 50/s during campaigns`, `Images 3 MB x 3 per user x 500k = 4.5 TB/day object storage`, `Screening 500k per day against a list of 2M names, using an indexed fuzzy match well under 100 ms each`],
    api: [`POST /v1/kyc/cases {userId, country}`, `POST /v1/kyc/cases/{id}/documents {type, imageRef}`, `GET /v1/kyc/cases/{id}`, `POST /v1/kyc/cases/{id}/review {decision, notes}`],
    dataModel: [`kyc_case(case_id PK, user_id, state, risk_tier, created_at)`, `document(doc_id, case_id, type, storage_ref, hash, extracted_fields encrypted)`, `screening_result(case_id, list, match_score, status)`, `decision_log(case_id, actor, decision, reason, ts) append-only`],
    diagram: `flowchart LR
  U[Applicant App] --> API[KYC API]
  API --> OBJ[Encrypted Object Storage]
  API --> WF[Case Workflow]
  WF --> DV[Document and Liveness Verification]
  WF --> SC[Sanctions Screening]
  WF --> RS[Risk Scoring]
  RS --> AP[Auto Approve]
  RS --> MR[Manual Review Queue]
  AP --> AC[Account Activation]
  MR --> AC`,
    deepDives: [
      { title: `Pipeline and vendors`, body: `Run document OCR, tamper detection, face match and liveness as independent steps behind adapters so vendors can be swapped or run in parallel for resilience. Results become signals into a case risk score rather than hard pass or fail alone.` },
      { title: `Sanctions screening`, body: `Names are fuzzy: transliteration, ordering and aliases. Normalize and index the list with phonetic and n-gram matching, produce a score, and send mid-range scores to review. Lists change daily, so also rescreen existing customers when the list updates, not only at onboarding.` },
      { title: `PII handling`, body: `Store images in a segregated bucket with per-customer encryption keys and short-lived signed access. Reviewers see masked data by default with every view logged. Deletion jobs honor retention schedules while preserving the minimal decision record the regulator requires.` },
    ],
    tradeoffs: [`Friction (more checks) vs conversion`, `In-house models vs third-party verification vendors`, `Long retention for audits vs privacy minimization`],
    followUps: [`How would you detect synthetic identities or reused documents?`, `How do you localize the flow for countries with different ID types?`, `How do you handle a user who fails liveness repeatedly?`] }),

  hld({ category, slug: `aml-transaction-monitoring`, title: `Design an AML Transaction Monitoring System`, difficulty: `Hard`, companies: [`HSBC`, `Mastercard`, `PayPal`, `Napier`], tags: [`aml`, `stream-processing`, `graph`, `case-management`],
    summary: `Analyze billions of transactions for suspicious patterns with rules, behavioral models and network analysis, producing alerts that analysts can investigate and report on.`,
    functional: [`Ingest transactions and customer profiles`, `Rule scenarios such as structuring, rapid movement and high-risk geographies`, `Behavioral anomaly scoring versus peer groups`, `Alert generation, case management and suspicious activity reporting`, `Tuning and back-testing of rules`],
    nonFunctional: [`Near real-time alerts within 1 minute for high-risk scenarios`, `Batch scenarios complete overnight`, `Every alert reproducible with data and rule version`, `Low false positives; analyst queue capacity bounded`],
    estimation: [`300M transactions/day = 3.5k/s average, 15k/s peak`, `Transaction record 500 B: 300M x 500 B = 150 GB/day, 55 TB/year`, `Rolling aggregates per customer for 20M customers x 2 KB = 40 GB in a keyed state store`],
    api: [`POST /v1/transactions/batch {records[]}`, `GET /v1/alerts?status=open&priority=`, `POST /v1/cases {alertIds[]}`, `POST /v1/cases/{id}/sar {narrative}`],
    dataModel: [`transaction(txn_id, account_id, counterparty, amount, country, ts) in lake partitioned by date`, `customer_profile(customer_id, risk_rating, segment, expected_activity)`, `alert(alert_id, rule_id, customer_id, score, evidence_ref, state)`, `entity_graph edges(account_a, account_b, amount, count, window)`],
    diagram: `flowchart LR
  TX[Transaction Feeds] --> K[Event Stream]
  K --> RT[Streaming Rules and Aggregates]
  K --> LK[Data Lake]
  LK --> BT[Batch Scenarios and Models]
  LK --> GR[Entity Graph Analytics]
  RT --> AL[Alert Store]
  BT --> AL
  GR --> AL
  AL --> PR[Alert Prioritization]
  PR --> CM[Case Management]`,
    deepDives: [
      { title: `Windowed state`, body: `Scenarios like structuring need counts and sums over sliding windows per customer. Keep these as keyed state in a stream processor with checkpoints so a restart does not lose or double count, and emit an alert when a threshold is crossed with the contributing transactions as evidence.` },
      { title: `Graph analytics`, body: `Money-laundering rings hide in networks, so build an entity graph of accounts, devices and counterparties and run batch algorithms for connected components and circular flows. Do this offline, since traversals over billions of edges do not fit in the real-time path.` },
      { title: `Reducing false positives`, body: `Prioritize alerts with a model trained on past analyst dispositions, and group alerts for the same customer into one case. Tune thresholds with back-testing on historical data and keep a champion-challenger setup so changes are measured before going live.` },
    ],
    tradeoffs: [`Real-time detection vs deeper batch analysis`, `Lower thresholds catch more but flood analysts`, `Explainable rules vs more accurate opaque models`],
    followUps: [`How do you prove to a regulator that your system covered all required scenarios?`, `How do you retroactively rerun a new rule over two years of data?`, `How do you handle transactions arriving late or out of order?`] }),

  hld({ category, slug: `marketplace-escrow`, title: `Design a Marketplace Escrow Payment System`, difficulty: `Medium`, companies: [`Upwork`, `Airbnb`, `Etsy`, `Escrow.com`], tags: [`escrow`, `payments`, `state-machine`, `disputes`],
    summary: `Hold buyer funds safely until the seller delivers, then release, refund or split them according to a dispute-aware state machine and with platform fees deducted correctly.`,
    functional: [`Buyer funds an escrow for an order`, `Seller delivers and buyer confirms or the timer auto-releases`, `Dispute opening and resolution with partial refunds`, `Platform fee calculation and seller payout`, `Payout scheduling and statements`],
    nonFunctional: [`Funds held in segregated accounts, never lost or double released`, `Strong consistency on escrow state transitions`, `Payout within 1 business day of release`, `Full audit trail`],
    estimation: [`1M escrows/day = 11.6/s average, peak 100/s`, `Each escrow has about 10 state events x 300 B = 3 KB: 1M x 3 KB = 3 GB/day`, `Timers: 1M x average 7 day hold = 7M active timers, indexed by due time`],
    api: [`POST /v1/escrows {orderId, buyerId, sellerId, amount}`, `POST /v1/escrows/{id}/release`, `POST /v1/escrows/{id}/disputes {reason, evidence}`, `POST /v1/escrows/{id}/resolve {buyerAmount, sellerAmount}`],
    dataModel: [`escrow(escrow_id PK, order_id, amount, fee, state, release_at, version)`, `escrow_ledger(escrow_id, entry, account, amount, ts) double-entry`, `dispute(dispute_id, escrow_id, state, evidence refs, deadline)`, `payout(payout_id, seller_id, amount, state, batch)`],
    diagram: `flowchart LR
  B[Buyer] --> ES[Escrow Service]
  ES --> PG[Payment Gateway]
  ES --> DB[Escrow Database]
  DB --> LG[Ledger]
  TM[Release Timer Worker] --> ES
  S[Seller] --> ES
  ES --> DS[Dispute Service]
  DS --> AG[Support Agents]
  ES --> PO[Payout Service]
  PO --> BK[Seller Bank]`,
    deepDives: [
      { title: `State machine`, body: `States such as Created, Funded, Delivered, Released, Disputed, Refunded and Paid Out allow only defined transitions, enforced with a version check. A dispute freezes the auto-release timer, and timer workers recheck state before acting so a race between confirm and timeout is resolved once.` },
      { title: `Ledger design`, body: `Move money between platform-controlled accounts, such as buyer funds, escrow holding, fee revenue and seller payable, using double-entry postings per transition. The ledger makes splits and partial refunds simple and lets finance reconcile held balances to the bank account.` },
      { title: `Compliance`, body: `Holding customer funds may require licensing or using a regulated partner, so design to keep funds with a licensed provider and hold only references. Run seller KYC before first payout and screen payouts for sanctions.` },
    ],
    tradeoffs: [`Auto-release timer length protects sellers vs buyers`, `Fund hold at authorization vs capture`, `Manual dispute reviews quality vs cost`],
    followUps: [`How do you handle a chargeback that arrives after the seller has been paid?`, `How would you support milestones that release funds in parts?`, `What if the buyer funds in one currency and the seller is paid in another?`] }),

  hld({ category, slug: `gift-card-system`, title: `Design a Gift Card System`, difficulty: `Easy`, companies: [`Amazon`, `Starbucks`, `Apple`, `Blackhawk Network`], tags: [`gift-card`, `balance`, `fraud`, `idempotency`],
    summary: `Issue, sell and redeem prepaid gift cards with atomic balance deductions, unguessable codes and protection against brute force and fraud.`,
    functional: [`Issue cards in bulk or digitally on purchase`, `Activate on sale`, `Check balance`, `Redeem partially or fully at checkout`, `Refunds to the card and expiry rules`],
    nonFunctional: [`Redemption never exceeds the balance even under concurrency`, `Redeem p99 under 100 ms`, `Codes cryptographically unguessable`, `Audit of every balance change`],
    estimation: [`20M redemptions/day = 230/s average, 2.3k/s peak at holidays`, `Cards in circulation 500M x 150 B = 75 GB`, `Transaction log 20M x 100 B = 2 GB/day`],
    api: [`POST /v1/cards {amount, currency, quantity}`, `POST /v1/cards/activate {code}`, `GET /v1/cards/balance with code in body`, `POST /v1/cards/redeem {code, amount, orderId} with idempotency key`],
    dataModel: [`card(card_id PK, code_hash unique, balance, currency, state, expires_at, version)`, `card_txn(card_id, txn_id, type, amount, order_id, ts) append-only`, `redeem_attempt(ip, code_prefix, ts) for rate limiting`, `batch(batch_id, issuer, count, state)`],
    diagram: `flowchart LR
  P[Purchase Flow] --> IS[Issuance Service]
  IS --> CD[Card Database]
  CK[Checkout] --> RD[Redemption Service]
  RD --> RL[Rate Limiter and Fraud Check]
  RD --> CD
  CD --> TL[Card Transaction Log]
  RD --> OR[Order Service]
  IS --> EM[Email Delivery]`,
    deepDives: [
      { title: `Atomic redemption`, body: `Deduct with a conditional update of balance minus amount only where balance is at least amount, in one statement and with a unique transaction id. The unique id and the idempotency key mean a retried request returns the original result instead of deducting twice.` },
      { title: `Code security`, body: `Generate codes with a cryptographically secure random source with at least 60 bits of entropy plus a check digit, and store only a hash or encrypted form. Per-IP and per-account rate limits plus lockouts stop enumeration, since attackers try to guess valid codes.` },
      { title: `Lifecycle states`, body: `Cards move from Inactive to Active only when sold, so stolen inventory is worthless until activation. Suspicious redemptions place a hold for review, and balance liabilities are reported to finance as deferred revenue until redeemed or expired.` },
    ],
    tradeoffs: [`Hash lookup security vs ability to resend codes to the buyer`, `Strict rate limits vs legitimate retries`, `Partial redemption flexibility vs simplicity`],
    followUps: [`How would you handle a refund on an order that was paid with a gift card?`, `How would you detect scam patterns, such as victims buying cards in bulk?`, `How do you support gift cards usable at partner merchants?`] }),

  hld({ category, slug: `loyalty-points`, title: `Design a Loyalty Points System`, difficulty: `Medium`, companies: [`Starbucks`, `Marriott`, `Delta`, `Amazon`], tags: [`loyalty`, `ledger`, `expiry`, `event-driven`],
    summary: `Award, track, expire and redeem points across channels, driven by purchase events, with correct balances, tier upgrades and reversal on returns.`,
    functional: [`Earn points from purchases and promotions`, `Redeem points for rewards or discounts`, `Tiers with different earn rates`, `Points expiry`, `Reverse points on refunds and cancellations`],
    nonFunctional: [`Balance reads p99 under 50 ms`, `Earn events processed within seconds, exactly-once effect`, `Redemption strongly consistent: no overspend`, `Complete history for disputes`],
    estimation: [`100M members, 20M events/day = 230/s average, 2k/s at peak`, `Ledger row 150 B: 20M x 150 B = 3 GB/day, about 1.1 TB/year`, `Expiry: each earn creates a lot, about 20M new lots/day; a date index lets the daily job touch only lots due that day`],
    api: [`POST /v1/points/earn {memberId, orderId, amount} (event-driven, idempotent on orderId)`, `POST /v1/points/redeem {memberId, points, rewardId}`, `GET /v1/members/{id}/balance`, `GET /v1/members/{id}/history?cursor=`],
    dataModel: [`points_ledger(entry_id, member_id, delta, kind, source_ref, expires_at, ts) append-only, sharded by member_id`, `balance(member_id, available, pending, tier, version)`, `lot(member_id, earned, remaining, expires_at) for FIFO expiry`, `rules(rule_id, event_type, multiplier, validity)`],
    diagram: `flowchart LR
  OR[Order Events] --> K[Event Stream]
  K --> RE[Earn Rules Engine]
  RE --> LG[Points Ledger]
  LG --> BA[Balance Projection]
  RD[Redemption API] --> LG
  EX[Expiry Job] --> LG
  BA --> TR[Tier Evaluator]
  U[Member App] --> BAPI[Balance API]
  BAPI --> BA`,
    deepDives: [
      { title: `Ledger and lots`, body: `Record every change as an immutable ledger entry and keep per-earn lots with remaining points and expiry dates. Redemption consumes the soonest-expiring lots first, which is both fair to customers and simplifies expiry since you just expire what remains in due lots.` },
      { title: `Event-driven earning`, body: `Consume purchase events from the order stream, dedupe by order id, and evaluate campaign rules to compute points. Points from recent purchases are pending until the return window ends. A refund event emits a negative entry that may push a balance below zero, which policy must handle.` },
      { title: `Tiers`, body: `Tiers depend on rolling activity such as points earned in the past 12 months. Maintain a rolling counter updated on each earn and evaluate tier changes asynchronously, with notifications and a grace period at downgrade to avoid flapping.` },
    ],
    tradeoffs: [`Pending points delay vs immediate gratification`, `FIFO-expiry lots complexity vs a single balance with a global expiry date`, `Real-time tiers vs nightly recomputation`],
    followUps: [`How do you prevent abuse such as buy-and-return point farming?`, `How would you transfer points between members?`, `How would you accrue the liability for finance reporting?`] }),

  hld({ category, slug: `tax-calculation-service`, title: `Design a Tax Calculation Service`, difficulty: `Medium`, companies: [`Avalara`, `Stripe`, `Shopify`, `Amazon`], tags: [`tax`, `rules`, `caching`, `compliance`],
    summary: `Compute sales tax, VAT or GST for each cart line by jurisdiction and product category in milliseconds, with rules that change over time and a durable record of what was charged.`,
    functional: [`Calculate tax for a cart given ship-from, ship-to and product tax codes`, `Support rates by jurisdiction layers such as state, county and city`, `Exemptions and reverse charge`, `Record committed transactions and handle refunds`, `Rate and rule updates with effective dates`],
    nonFunctional: [`Calculation p99 under 50 ms`, `Correct per effective date, including historical recomputation`, `99.99% availability since checkout depends on it`, `Audit trail for filing`],
    estimation: [`2,000 calculations/s peak, 5 lines each = 10k line evaluations/s`, `Rate tables: 40k jurisdictions x 500 categories = 20M rules x 100 B = 2 GB, held in memory per node`, `Committed transactions 50M/day x 1 KB = 50 GB/day`],
    api: [`POST /v1/tax/calculate {from, to, lines[{sku, taxCode, amount}], date}`, `POST /v1/tax/transactions {calcId, orderId} commit`, `POST /v1/tax/transactions/{id}/refund {lines}`, `GET /v1/tax/rates?address=`],
    dataModel: [`rate_rule(jurisdiction_id, tax_code, rate, effective_from, effective_to, rule_type)`, `address_index(zip or geo cell, jurisdiction_ids[]) for geocoding to jurisdictions`, `tax_transaction(txn_id, order_id, lines, tax_total, rules_version, state)`, `exemption(customer_id, jurisdiction, certificate_ref, valid_to)`],
    diagram: `flowchart LR
  CK[Checkout] --> API[Tax Calculation API]
  API --> AD[Address to Jurisdiction Resolver]
  API --> RC[In-memory Rules Cache]
  API --> EX[Exemption Lookup]
  CK --> CM[Commit Service]
  CM --> TD[Tax Transaction Store]
  RU[Rules Update Pipeline] --> RS[Rules Store]
  RS --> RC
  TD --> RP[Filing and Reporting]`,
    deepDives: [
      { title: `Fast resolution`, body: `Map the destination address to jurisdictions through a precomputed index on postal code or geo cell, then evaluate rules from an in-memory table keyed by jurisdiction and tax code. Keep the rules versioned and load new versions atomically, so every node answers consistently for a given effective date.` },
      { title: `Calculate vs commit`, body: `Calculation is a pure, cacheable function and is called repeatedly as the cart changes, while commit happens once at order completion and creates a permanent record. Store the rules version with the commit so refunds reuse the original rates rather than today's.` },
      { title: `Rule change management`, body: `Tax law changes arrive from data providers or analysts, and each change has an effective date. Validate and stage them, replay a sample of recent transactions to see the impact, and publish with an audit entry. Rounding rules per jurisdiction, such as per line or per invoice, are configured data.` },
    ],
    tradeoffs: [`Build rules in-house vs buy a tax data provider`, `Cache by address vs recompute each time`, `Per-line vs per-invoice rounding fidelity`],
    followUps: [`How would you handle a marketplace where the platform is liable for collecting tax?`, `How do you fall back if the tax service is down at checkout?`, `How do you produce the monthly filing report per jurisdiction?`] }),
];
