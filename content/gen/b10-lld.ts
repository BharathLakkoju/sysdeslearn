import { lld } from '../helpers';
const category = `Low-Level Design (OOP)`;
export const batch10 = [
  lld({ category, slug: `car-rental-system`, title: `Design a Car Rental System`, difficulty: `Medium`, companies: [`Hertz`, `Uber`, `Zoomcar`], tags: [`reservation`, `inventory`, `pricing`, `strategy-pattern`],
    summary: `Model vehicles, branches and bookings so that a car can never be double-booked for overlapping periods while pricing and fees stay pluggable.`,
    functional: [`Search available vehicles by branch, type and date range`, `Reserve, pick up, return and cancel a booking`, `Compute price with base rate, extras, late fees and damage charges`, `Track vehicle status: available, reserved, rented, maintenance`],
    nonFunctional: [`No double booking under concurrent requests`, `Pricing rules extensible without touching booking code`, `Clear state transitions for audits`],
    patterns: [`Strategy (pricing)`, `Factory (vehicle types)`, `State (booking lifecycle)`, `Repository`],
    diagram: `classDiagram
  class RentalService {
    +search(query)
    +reserve(userId, vehicleId, period)
    +pickup(bookingId)
    +returnVehicle(bookingId)
  }
  class Vehicle {
    id
    type
    status
    +isFree(period)
  }
  class Booking {
    id
    period
    state
    +cancel()
  }
  class PricingStrategy {
    <<interface>>
    +price(booking)
  }
  class DailyPricing
  class WeekendSurgePricing
  class Branch {
    name
    fleet
  }
  RentalService --> Branch
  Branch o-- Vehicle
  RentalService --> Booking
  Booking --> Vehicle
  Booking --> PricingStrategy
  PricingStrategy <|.. DailyPricing
  PricingStrategy <|.. WeekendSurgePricing`,
    deepDives: [
      { title: `Preventing double booking`, body: `A vehicle holds a sorted list of confirmed periods. Reserve takes a per-vehicle lock, checks that the new interval does not overlap any neighbour (binary search for the insertion point), then inserts. Locking per vehicle instead of globally keeps unrelated reservations parallel; in a database the same guarantee comes from an exclusion constraint or a unique slot row per vehicle and day.` },
      { title: `Pricing and fees`, body: `Pricing is a Strategy so seasonal, weekend or loyalty rules can be swapped in config. Late fees and damage charges are separate line items added at return, so the quote shown at booking time stays reproducible. Store the strategy name and rate snapshot on the booking so later rule changes do not rewrite history.` },
      { title: `Lifecycle edge cases`, body: `Booking states are Reserved, PickedUp, Returned, Cancelled, NoShow with an explicit transition table; illegal moves throw. A scheduler expires reservations that were not picked up within a grace window, freeing the vehicle. Early or late returns recompute the price from actual timestamps.` }],
    tradeoffs: [`Pessimistic per-vehicle lock vs optimistic version check`, `Assign a specific car at booking vs only a car class until pickup`, `Computed availability vs materialised daily slots`],
    followUps: [`How would you support one-way rentals across branches?`, `How do you handle a car that is returned damaged and unavailable for the next booking?`, `How would you add dynamic pricing based on demand?`],
    twists: [{ text: `Customers now want to book a car class (SUV) not a specific vehicle.`, hint: `Count free vehicles per class and period; assign the concrete vehicle lazily at pickup.` }],
    code: { lang: `ts`, code: `type Period = { start: number; end: number };
const overlaps = (a: Period, b: Period) => a.start < b.end && b.start < a.end;

class Vehicle {
  private booked: Period[] = [];
  constructor(public id: string, public type: string) {}
  isFree(p: Period): boolean { return !this.booked.some(b => overlaps(b, p)); }
  block(p: Period): boolean {
    if (!this.isFree(p)) return false; // run under a per-vehicle lock
    this.booked.push(p);
    return true;
  }
}

interface PricingStrategy { price(days: number, type: string): number }
class DailyPricing implements PricingStrategy {
  constructor(private rates: Record<string, number>) {}
  price(days: number, type: string) { return days * (this.rates[type] ?? 50); }
}

class RentalService {
  constructor(private fleet: Vehicle[], private pricing: PricingStrategy) {}
  reserve(type: string, p: Period) {
    const v = this.fleet.find(x => x.type === type && x.isFree(p));
    if (!v || !v.block(p)) throw new Error('unavailable');
    const days = Math.ceil((p.end - p.start) / 86400000);
    return { vehicleId: v.id, total: this.pricing.price(days, type) };
  }
}` } }),

  lld({ category, slug: `airline-reservation-lld`, title: `Design an Airline Reservation System (LLD)`, difficulty: `Hard`, companies: [`Delta`, `Expedia`, `Amadeus`, `Booking.com`], tags: [`booking`, `seat-hold`, `state-machine`, `concurrency`],
    summary: `Model flights, seats, passengers and itineraries so seat selection, holds and payment-then-ticketing stay consistent when many travellers compete for the last seats.`,
    functional: [`Search flights by route and date`, `Hold seats temporarily while the user pays`, `Confirm booking, issue ticket, cancel and refund`, `Support multi-passenger itineraries and seat maps by cabin class`],
    nonFunctional: [`A seat is sold at most once`, `Holds expire automatically`, `Fare and refund rules are pluggable`],
    patterns: [`State (reservation)`, `Strategy (fare and refund)`, `Observer (notifications)`, `Builder (itinerary)`],
    diagram: `classDiagram
  class Flight {
    number
    departure
    +availableSeats(cabin)
  }
  class Seat {
    label
    cabin
    status
    +hold(ttl)
    +confirm()
    +release()
  }
  class Reservation {
    pnr
    state
    +pay()
    +cancel()
  }
  class Passenger {
    name
    documentRef
  }
  class FareRule {
    <<interface>>
    +fare(seat)
    +refund(reservation)
  }
  class ReservationService {
    +search(route, date)
    +holdSeats(flight, seats)
    +confirm(pnr)
  }
  Flight o-- Seat
  Reservation --> Passenger
  Reservation --> Seat
  Reservation --> FareRule
  ReservationService --> Flight
  ReservationService --> Reservation`,
    deepDives: [
      { title: `Seat hold protocol`, body: `A seat moves Free to Held to Booked. Hold is a compare-and-set on the seat status that also stores an expiry time and the holder id. A sweeper or lazy check on read converts expired holds back to Free, so a crashed payment page never blocks inventory forever.` },
      { title: `Multi-seat atomicity`, body: `Holding seats for a party must be all or nothing. Acquire seat locks in a fixed order (sorted by seat label) to avoid deadlock between two parties choosing overlapping seats, and roll back the already-held seats if any one fails.` },
      { title: `Pricing and overbooking`, body: `Fare rules are strategies keyed by fare class, with refund policy as a separate strategy so changing penalty tables does not touch the booking flow. Overbooking is modelled as a sellable limit above physical capacity per cabin, enforced in Flight not in Seat.` }],
    tradeoffs: [`Hold TTL length: short frees seats fast but annoys slow payers`, `Per-seat locks vs per-flight lock (simpler vs more parallel)`, `Assign seats at booking vs at check-in`],
    followUps: [`How would connecting flights be booked atomically?`, `How do you handle a flight cancellation affecting thousands of reservations?`, `How would you design the waitlist?`],
    twists: [{ text: `Two passengers click the last window seat at the same moment.`, hint: `Atomic compare-and-set on seat status; the loser gets a clear conflict and fresh seat map.` }],
    code: { lang: `ts`, code: `type SeatState = 'free' | 'held' | 'booked';
class Seat {
  state: SeatState = 'free';
  holder?: string;
  expiresAt = 0;
  constructor(public label: string) {}
  hold(user: string, ttlMs: number, now = Date.now()): boolean {
    if (this.state === 'held' && now > this.expiresAt) this.state = 'free';
    if (this.state !== 'free') return false;
    this.state = 'held'; this.holder = user; this.expiresAt = now + ttlMs;
    return true;
  }
  confirm(user: string, now = Date.now()): boolean {
    if (this.state !== 'held' || this.holder !== user || now > this.expiresAt) return false;
    this.state = 'booked';
    return true;
  }
}

function holdAll(seats: Seat[], user: string, ttlMs: number): boolean {
  const ordered = [...seats].sort((a, b) => a.label.localeCompare(b.label));
  const got: Seat[] = [];
  for (const s of ordered) {
    if (!s.hold(user, ttlMs)) { got.forEach(g => { g.state = 'free'; }); return false; }
    got.push(s);
  }
  return true;
}` } }),

  lld({ category, slug: `shopping-cart-lld`, title: `Design a Shopping Cart (LLD)`, difficulty: `Easy`, companies: [`Amazon`, `Shopify`, `Walmart`], tags: [`cart`, `discounts`, `strategy-pattern`, `decorator`],
    summary: `Model a cart with items, quantities and stacked discounts so totals are deterministic and new promotion types plug in without changing the cart.`,
    functional: [`Add, update and remove line items`, `Apply coupons and automatic promotions`, `Compute subtotal, discount, tax and total`, `Validate stock and price at checkout`],
    nonFunctional: [`Money arithmetic without float errors`, `Discount rules are order independent or explicitly ordered`, `Cart operations are idempotent`],
    patterns: [`Strategy (discount)`, `Chain of Responsibility (rule pipeline)`, `Value Object (Money)`, `Observer (price change)`],
    diagram: `classDiagram
  class Cart {
    items
    +add(sku, qty)
    +remove(sku)
    +total()
  }
  class LineItem {
    sku
    qty
    unitPrice
    +subtotal()
  }
  class Money {
    cents
    currency
    +plus(m)
    +times(n)
  }
  class DiscountRule {
    <<interface>>
    +apply(cart)
  }
  class PercentOff
  class BuyXGetY
  class CouponRule
  Cart o-- LineItem
  LineItem --> Money
  Cart --> DiscountRule
  DiscountRule <|.. PercentOff
  DiscountRule <|.. BuyXGetY
  DiscountRule <|.. CouponRule`,
    deepDives: [
      { title: `Money and rounding`, body: `Store amounts as integer minor units in a Money value object; never use floats. Define one rounding rule (round half even at the line level or at the total level) and apply it consistently, otherwise the cart total and the sum of displayed lines will disagree by a cent.` },
      { title: `Discount composition`, body: `Each rule receives the cart and returns a discount amount. A pipeline runs rules in priority order, and a rule can declare itself exclusive so two percentage coupons do not stack. Cap the total discount at the subtotal so a stack of rules never yields a negative total.` },
      { title: `Price drift and concurrency`, body: `Prices are snapshotted into line items when added, but re-validated at checkout; differences are surfaced to the user rather than silently charged. Concurrent edits from two devices are handled with a version number and last-write-wins per line item.` }],
    tradeoffs: [`Snapshot price at add time vs always live price`, `Stacking discounts vs best-single-discount`, `Cart in memory vs persisted per user`],
    followUps: [`How would you merge a guest cart into a logged-in cart?`, `How would you reserve inventory while items sit in the cart?`, `How do you test discount combinations?`],
    code: { lang: `ts`, code: `class Money {
  constructor(public readonly cents: number) {}
  plus(o: Money) { return new Money(this.cents + o.cents); }
  times(n: number) { return new Money(Math.round(this.cents * n)); }
}
interface DiscountRule { apply(items: LineItem[], subtotal: Money): Money }
class LineItem {
  constructor(public sku: string, public qty: number, public unit: Money) {}
  subtotal() { return this.unit.times(this.qty); }
}
class PercentOff implements DiscountRule {
  constructor(private pct: number) {}
  apply(_: LineItem[], subtotal: Money) { return subtotal.times(this.pct / 100); }
}
class BuyXGetY implements DiscountRule {
  constructor(private sku: string, private x: number, private y: number) {}
  apply(items: LineItem[]) {
    const li = items.find(i => i.sku === this.sku);
    if (!li) return new Money(0);
    const free = Math.floor(li.qty / (this.x + this.y)) * this.y;
    return li.unit.times(free);
  }
}
class Cart {
  private items = new Map<string, LineItem>();
  constructor(private rules: DiscountRule[]) {}
  add(sku: string, qty: number, unit: Money) {
    const cur = this.items.get(sku);
    this.items.set(sku, new LineItem(sku, (cur?.qty ?? 0) + qty, unit));
  }
  total(): Money {
    const list = [...this.items.values()];
    const sub = list.reduce((m, i) => m.plus(i.subtotal()), new Money(0));
    const off = this.rules.reduce((m, r) => m.plus(r.apply(list, sub)), new Money(0));
    return new Money(Math.max(0, sub.cents - off.cents));
  }
}` } }),

  lld({ category, slug: `stock-brokerage-lld`, title: `Design a Stock Brokerage Platform (LLD)`, difficulty: `Hard`, companies: [`Robinhood`, `Zerodha`, `Fidelity`, `Charles Schwab`], tags: [`orders`, `portfolio`, `state-machine`, `risk-checks`],
    summary: `Model accounts, orders, executions and positions so buying power is never overspent and partial fills update holdings correctly.`,
    functional: [`Place market and limit orders, cancel open orders`, `Track positions, cash and buying power per account`, `Apply partial and full fills from the exchange`, `Run pre-trade risk checks`],
    nonFunctional: [`Balance and positions are always consistent with fills`, `Order lifecycle is auditable and replayable`, `Idempotent handling of duplicate exchange messages`],
    patterns: [`State (order lifecycle)`, `Chain of Responsibility (risk checks)`, `Command (order requests)`, `Observer (fill events)`],
    diagram: `classDiagram
  class Account {
    id
    cash
    reserved
    +buyingPower()
  }
  class Order {
    id
    symbol
    side
    qty
    filledQty
    state
    +applyFill(fill)
  }
  class Position {
    symbol
    qty
    avgCost
  }
  class RiskCheck {
    <<interface>>
    +check(order, account)
  }
  class OrderService {
    +place(request)
    +cancel(orderId)
    +onFill(fill)
  }
  class ExchangeGateway {
    <<interface>>
    +send(order)
  }
  Account o-- Position
  Account --> Order
  OrderService --> RiskCheck
  OrderService --> ExchangeGateway
  OrderService --> Account`,
    deepDives: [
      { title: `Reserving buying power`, body: `On placing a buy, reserve limit price times quantity from cash so two orders cannot spend the same money. Fills convert reserved cash into a position at the actual price; cancel or expiry releases the unused remainder. All three updates happen in one transaction on the account to avoid drift.` },
      { title: `Partial fills and idempotency`, body: `Each exchange fill carries an execution id; the order keeps a set of applied ids so replays are ignored. Order state is derived: New, PartiallyFilled, Filled, Cancelled, Rejected, with transitions enforced in the Order class. Average cost is recomputed as a weighted average on every buy fill.` },
      { title: `Risk checks`, body: `Checks (sufficient funds, position limits, restricted symbols, short-sell rules) form a chain so each is unit-testable and new regulatory rules slot in. Any failure rejects the order before it reaches the exchange gateway.` }],
    tradeoffs: [`Reserve funds at order time vs check at fill time`, `Event-sourced orders vs mutable rows`, `Synchronous risk checks vs async with rollback`],
    followUps: [`How would you support margin accounts?`, `How do you handle a stock split affecting open orders and positions?`, `How would you reconcile with the exchange end of day?`],
    code: { lang: `ts`, code: `type OState = 'new' | 'partial' | 'filled' | 'cancelled';
class Order {
  state: OState = 'new';
  filledQty = 0;
  private seen = new Set<string>();
  constructor(public id: string, public side: 'buy' | 'sell', public qty: number, public limit: number) {}
  applyFill(execId: string, qty: number, price: number): { qty: number; price: number } | null {
    if (this.seen.has(execId) || this.state === 'cancelled' || this.state === 'filled') return null;
    const q = Math.min(qty, this.qty - this.filledQty);
    this.seen.add(execId);
    this.filledQty += q;
    this.state = this.filledQty === this.qty ? 'filled' : 'partial';
    return { qty: q, price };
  }
}
class Account {
  cash: number; reserved = 0;
  positions = new Map<string, { qty: number; avg: number }>();
  constructor(cash: number) { this.cash = cash; }
  buyingPower() { return this.cash - this.reserved; }
  reserve(o: Order) {
    const need = o.qty * o.limit;
    if (this.buyingPower() < need) throw new Error('insufficient funds');
    this.reserved += need;
  }
  settleBuy(sym: string, f: { qty: number; price: number }, limit: number) {
    this.reserved -= f.qty * limit; this.cash -= f.qty * f.price;
    const p = this.positions.get(sym) ?? { qty: 0, avg: 0 };
    const total = p.qty + f.qty;
    this.positions.set(sym, { qty: total, avg: (p.avg * p.qty + f.price * f.qty) / total });
  }
}` } }),

  lld({ category, slug: `social-network-lld`, title: `Design a Social Network (LLD)`, difficulty: `Medium`, companies: [`Meta`, `LinkedIn`, `Snap`, `X`], tags: [`graph`, `observer-pattern`, `feed`, `privacy`],
    summary: `Model users, friendships, posts and feeds with privacy rules and notifications while keeping the object model open to new content types.`,
    functional: [`Send, accept and remove friend or follow requests`, `Create posts with text and media and visibility settings`, `Like and comment on posts`, `Generate a feed for a user from connections`],
    nonFunctional: [`Privacy checks enforced in one place`, `Feed generation strategy is swappable`, `Mutual-friend and connection queries are efficient`],
    patterns: [`Observer (notifications)`, `Strategy (feed ranking)`, `Composite (comments tree)`, `Proxy (privacy guard)`],
    diagram: `classDiagram
  class User {
    id
    name
    +follow(userId)
    +post(content)
  }
  class Post {
    id
    author
    visibility
    +addComment(c)
  }
  class Comment {
    author
    text
    replies
  }
  class FeedStrategy {
    <<interface>>
    +build(user)
  }
  class ChronologicalFeed
  class RankedFeed
  class PrivacyPolicy {
    +canView(viewer, post)
  }
  class Notifier {
    +notify(userId, event)
  }
  User o-- Post
  Post o-- Comment
  Comment o-- Comment
  User --> FeedStrategy
  FeedStrategy <|.. ChronologicalFeed
  FeedStrategy <|.. RankedFeed
  Post --> PrivacyPolicy
  Post --> Notifier`,
    deepDives: [
      { title: `Graph storage`, body: `Keep adjacency sets per user for followers and following so edge checks are constant time and mutual friends is a set intersection. Friendship is two symmetric edges created in one operation; follow is a single directed edge.` },
      { title: `Feed strategies`, body: `Fan-out on read merges recent posts of followees at request time and suits users with many followees; fan-out on write pushes post ids into follower inboxes and suits small audiences. A FeedStrategy interface lets you choose per user type and hide celebrity accounts from push.` },
      { title: `Privacy and visibility`, body: `Visibility (public, friends, custom list) is evaluated by a single PrivacyPolicy used by feeds, search and direct links, so a bug cannot leak through one path. Blocks are checked first and override every other rule.` }],
    tradeoffs: [`Fan-out on write vs on read`, `Symmetric friendship vs asymmetric follow`, `Cascade delete comments vs tombstones`],
    followUps: [`How would you suggest people you may know?`, `How do you implement blocking so existing content disappears for both sides?`, `How would you add reactions beyond like?`],
    twists: [{ text: `A user with ten million followers posts.`, hint: `Switch that author to pull-based merging at read time instead of pushing into every inbox.` }] }),

  lld({ category, slug: `notification-service-lld`, title: `Design a Notification Service (LLD)`, difficulty: `Medium`, companies: [`Twilio`, `Amazon`, `Uber`, `Airbnb`], tags: [`observer-pattern`, `strategy-pattern`, `retries`, `templates`],
    summary: `Design the in-process object model for sending notifications over email, SMS and push with templates, user preferences and retry on failure.`,
    functional: [`Send a notification to a user through one or more channels`, `Render messages from templates with parameters`, `Respect user preferences and quiet hours`, `Retry failed deliveries and record status`],
    nonFunctional: [`Adding a channel needs no change to core logic`, `A slow provider cannot block others`, `Deliveries are idempotent per notification id`],
    patterns: [`Strategy (channel)`, `Factory (channel creation)`, `Template Method (send flow)`, `Chain of Responsibility (filters)`],
    diagram: `classDiagram
  class NotificationService {
    +send(request)
  }
  class Channel {
    <<interface>>
    +deliver(msg)
  }
  class EmailChannel
  class SmsChannel
  class PushChannel
  class TemplateEngine {
    +render(templateId, params)
  }
  class PreferenceStore {
    +allowed(userId, channel)
  }
  class RetryPolicy {
    +nextDelay(attempt)
  }
  NotificationService --> Channel
  Channel <|.. EmailChannel
  Channel <|.. SmsChannel
  Channel <|.. PushChannel
  NotificationService --> TemplateEngine
  NotificationService --> PreferenceStore
  NotificationService --> RetryPolicy`,
    deepDives: [
      { title: `Pluggable channels`, body: `Each channel implements deliver and reports a typed result (sent, transient failure, permanent failure). A registry maps channel names to instances, so a new provider is one class plus a registration. Provider-specific rate limits live inside the channel, not in the service.` },
      { title: `Retries and idempotency`, body: `Transient failures retry with exponential backoff and jitter up to a cap, then move to a dead-letter store. A notification id plus channel forms an idempotency key so a retry after an ambiguous timeout does not send twice if the provider supports dedupe.` },
      { title: `Preferences and filters`, body: `Before sending, a chain checks opt-out, quiet hours in the user time zone and per-user frequency caps. Critical categories such as security alerts bypass marketing opt-outs but never legal opt-outs.` }],
    tradeoffs: [`Synchronous send vs queue per channel`, `Fallback channels (push then SMS) vs strict single channel`, `Template storage in code vs database with versions`],
    followUps: [`How would you batch digest notifications?`, `How do you prevent a retry storm when a provider is down?`, `How would you track delivery and open rates?`],
    code: { lang: `ts`, code: `type Result = 'sent' | 'retry' | 'failed';
interface Channel { name: string; deliver(to: string, body: string): Promise<Result> }

class NotificationService {
  private sent = new Set<string>();
  constructor(
    private channels: Map<string, Channel>,
    private allowed: (user: string, ch: string) => boolean,
    private render: (tpl: string, p: Record<string, string>) => string,
  ) {}
  async send(id: string, user: string, tpl: string, params: Record<string, string>, chans: string[]) {
    const body = this.render(tpl, params);
    for (const name of chans) {
      const key = id + ':' + name;
      const ch = this.channels.get(name);
      if (!ch || this.sent.has(key) || !this.allowed(user, name)) continue;
      for (let attempt = 0; attempt < 4; attempt++) {
        const r = await ch.deliver(user, body);
        if (r === 'sent') { this.sent.add(key); break; }
        if (r === 'failed') break;
        await new Promise(res => setTimeout(res, 2 ** attempt * 100 * (0.5 + Math.random())));
      }
    }
  }
}` } }),

  lld({ category, slug: `url-shortener-lld`, title: `Design a URL Shortener (LLD)`, difficulty: `Easy`, companies: [`Bitly`, `Google`, `Twitter`], tags: [`encoding`, `repository`, `id-generation`, `strategy-pattern`],
    summary: `Design the classes behind a URL shortener: code generation, collision handling, expiry and click tracking, with storage and generator behind interfaces.`,
    functional: [`Create a short code for a long URL, optionally custom`, `Resolve a short code to the original URL`, `Support expiry and deletion`, `Count clicks`],
    nonFunctional: [`Codes are unique and unguessable enough`, `Generation strategy is swappable`, `Resolve path is O(1)`],
    patterns: [`Strategy (code generator)`, `Repository (storage)`, `Decorator (analytics)`],
    diagram: `classDiagram
  class ShortenerService {
    +shorten(url, options)
    +resolve(code)
  }
  class CodeGenerator {
    <<interface>>
    +next()
  }
  class Base62Counter
  class RandomCode
  class UrlRepository {
    <<interface>>
    +save(mapping)
    +find(code)
  }
  class Mapping {
    code
    longUrl
    expiresAt
  }
  class ClickTracker {
    +record(code)
  }
  ShortenerService --> CodeGenerator
  CodeGenerator <|.. Base62Counter
  CodeGenerator <|.. RandomCode
  ShortenerService --> UrlRepository
  UrlRepository --> Mapping
  ShortenerService --> ClickTracker`,
    deepDives: [
      { title: `Generating codes`, body: `A counter encoded in base62 gives short, collision-free codes but is guessable and needs a shared counter; random codes need a uniqueness check and retry on collision. Seven base62 characters give about 3.5 trillion codes, enough for years of writes. Both fit behind the CodeGenerator interface.` },
      { title: `Custom aliases and validation`, body: `Custom aliases are inserted with a conditional put so two users cannot claim the same alias concurrently. Validate scheme and length, reject links to the service itself to prevent redirect loops, and reserve words like api or admin.` },
      { title: `Expiry and analytics`, body: `Resolve checks expiry lazily and returns not found for expired codes; a background job purges them. Click counting is recorded off the hot path (queue or batched counter) so redirect latency stays flat.` }],
    tradeoffs: [`Sequential vs random codes (guessability vs simplicity)`, `Same long URL returns same code vs always new`, `Synchronous vs async click counting`],
    followUps: [`How would you shard the code space across servers?`, `How do you handle 301 vs 302 and caching?`, `How do you detect abusive URLs?`],
    code: { lang: `ts`, code: `const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
function toBase62(n: number): string {
  let s = '';
  do { s = ALPHABET[n % 62] + s; n = Math.floor(n / 62); } while (n > 0);
  return s;
}
interface CodeGenerator { next(): string }
class CounterGenerator implements CodeGenerator {
  constructor(private counter = 1_000_000) {}
  next() { return toBase62(this.counter++); }
}
interface Mapping { code: string; longUrl: string; expiresAt?: number }
class ShortenerService {
  private store = new Map<string, Mapping>();
  constructor(private gen: CodeGenerator) {}
  shorten(longUrl: string, alias?: string, ttlMs?: number): string {
    const code = alias ?? this.gen.next();
    if (this.store.has(code)) throw new Error('code taken');
    this.store.set(code, { code, longUrl, expiresAt: ttlMs ? Date.now() + ttlMs : undefined });
    return code;
  }
  resolve(code: string): string | null {
    const m = this.store.get(code);
    if (!m || (m.expiresAt && m.expiresAt < Date.now())) return null;
    return m.longUrl;
  }
}` } }),

  lld({ category, slug: `key-value-store-lld`, title: `Design an In-Memory Key-Value Store (LLD)`, difficulty: `Medium`, companies: [`Redis Labs`, `Amazon`, `Google`, `Databricks`], tags: [`ttl`, `concurrency`, `transactions`, `data-structures`],
    summary: `Build a thread-safe in-memory key-value store with TTL expiry, typed values and simple transactions, behind clean interfaces.`,
    functional: [`get, put, delete with optional TTL`, `Scan keys by prefix`, `Atomic transactions with commit and rollback`, `Snapshot to disk and restore`],
    nonFunctional: [`Thread-safe with low lock contention`, `Expired keys never returned`, `Memory bounded by optional eviction`],
    patterns: [`Strategy (eviction)`, `Command (transaction log)`, `Memento (snapshot)`, `Facade`],
    diagram: `classDiagram
  class KVStore {
    +get(key)
    +put(key, value, ttl)
    +delete(key)
    +begin()
  }
  class Entry {
    value
    expiresAt
  }
  class Shard {
    map
    lock
  }
  class Transaction {
    writes
    +commit()
    +rollback()
  }
  class EvictionPolicy {
    <<interface>>
    +onAccess(key)
    +victim()
  }
  class Expirer {
    +sweep()
  }
  KVStore o-- Shard
  Shard o-- Entry
  KVStore --> Transaction
  KVStore --> EvictionPolicy
  KVStore --> Expirer`,
    deepDives: [
      { title: `Concurrency`, body: `Hash keys into N shards, each with its own lock, so unrelated keys do not contend; a single global lock would serialise all clients. Multi-key operations take shard locks in sorted order to avoid deadlock. Read-heavy loads can use a read-write lock per shard.` },
      { title: `TTL handling`, body: `Expiry is enforced lazily on read (check expiresAt) and eagerly by a background sweeper that samples random keys or walks a min-heap of deadlines. Lazy alone leaves dead memory; eager alone costs CPU, so most designs use both.` },
      { title: `Transactions`, body: `A transaction buffers writes and reads its own writes first; commit locks all touched shards in order and applies the buffer atomically. Rollback just discards the buffer. For isolation, keep a version per entry and abort commit if a read key changed.` }],
    tradeoffs: [`Lazy vs active expiry`, `Optimistic vs pessimistic transactions`, `LRU bookkeeping cost on every read vs approximate sampling`],
    followUps: [`How would you add persistence with a write-ahead log?`, `How do you make eviction approximate LRU cheaply?`, `How would you replicate this to a second node?`],
    code: { lang: `ts`, code: `interface Entry { value: string; expiresAt: number }
class KVStore {
  private data = new Map<string, Entry>();
  private tx: Map<string, string | null> | null = null;
  put(key: string, value: string, ttlMs = Infinity) {
    if (this.tx) { this.tx.set(key, value); return; }
    this.data.set(key, { value, expiresAt: Date.now() + ttlMs });
  }
  get(key: string): string | undefined {
    if (this.tx?.has(key)) return this.tx.get(key) ?? undefined;
    const e = this.data.get(key);
    if (!e) return undefined;
    if (e.expiresAt < Date.now()) { this.data.delete(key); return undefined; }
    return e.value;
  }
  delete(key: string) {
    if (this.tx) this.tx.set(key, null); else this.data.delete(key);
  }
  begin() { this.tx = new Map(); }
  commit() {
    const t = this.tx; this.tx = null;
    t?.forEach((v, k) => (v === null ? this.data.delete(k) : this.data.set(k, { value: v, expiresAt: Infinity })));
  }
  rollback() { this.tx = null; }
}` } }),

  lld({ category, slug: `cricket-scoreboard-lld`, title: `Design a Cricket Scoreboard (LLD)`, difficulty: `Medium`, companies: [`ESPN`, `Cricbuzz`, `Hotstar`], tags: [`domain-modeling`, `observer-pattern`, `state-machine`, `scoring`],
    summary: `Model a cricket match with innings, overs, balls and players so every delivery updates score, wickets and statistics correctly, including extras and strike rotation.`,
    functional: [`Record each ball: runs, extras, wicket`, `Rotate strike on odd runs and at end of over`, `Track batsman and bowler statistics`, `End innings on all out, overs complete or target chased`],
    nonFunctional: [`Scoreboard views update live`, `Rules (wide, no-ball) are encapsulated and testable`, `Ball log allows undo and replay`],
    patterns: [`Observer (live views)`, `State (innings)`, `Command (ball events)`, `Strategy (match format rules)`],
    diagram: `classDiagram
  class Match {
    teams
    format
    +startInnings()
  }
  class Innings {
    battingTeam
    runs
    wickets
    +recordBall(ball)
  }
  class Over {
    number
    bowler
    balls
  }
  class Ball {
    runs
    extraType
    wicket
  }
  class Player {
    name
    stats
  }
  class ScoreObserver {
    <<interface>>
    +onUpdate(innings)
  }
  class FormatRules {
    <<interface>>
    +maxOvers()
    +isLegal(ball)
  }
  Match o-- Innings
  Innings o-- Over
  Over o-- Ball
  Innings --> Player
  Innings --> ScoreObserver
  Match --> FormatRules`,
    deepDives: [
      { title: `Ball processing rules`, body: `A ball is a value object; Innings.recordBall applies rules in order: extras (wide and no-ball add a run and do not count as a legal delivery), runs, strike swap for odd runs, wicket handling, then over completion on the sixth legal ball. Keeping this in one method with small helpers makes the rules easy to unit test with fixtures.` },
      { title: `Statistics and undo`, body: `Derive all statistics from the ball log instead of mutating counters in many places; strike rate, economy and partnerships become pure folds. Undo then means popping the last ball and recomputing, and replay for commentary is free.` },
      { title: `Formats and extensions`, body: `Test, ODI and T20 differ in over limits, powerplays and follow-on rules, so these live in a FormatRules strategy. Super overs and DLS-adjusted targets plug in as another innings with a different rule set.` }],
    tradeoffs: [`Derived stats from log vs incremental counters`, `Mutable innings vs immutable snapshots`, `Push updates to observers vs polling`],
    followUps: [`How would you handle a retired-hurt batsman?`, `How would you compute required run rate live?`, `How do you model a free hit after a no-ball?`],
    code: { lang: `ts`, code: `interface Ball { runs: number; extra?: 'wide' | 'noball'; wicket?: boolean }
class Innings {
  runs = 0; wickets = 0; legalBalls = 0;
  striker = 1; nonStriker = 2; nextBatter = 3;
  private listeners: ((i: Innings) => void)[] = [];
  constructor(private maxOvers: number, private maxWickets = 10) {}
  subscribe(fn: (i: Innings) => void) { this.listeners.push(fn); }
  get over() { return Math.floor(this.legalBalls / 6) + '.' + (this.legalBalls % 6); }
  get done() { return this.wickets >= this.maxWickets || this.legalBalls >= this.maxOvers * 6; }
  recordBall(b: Ball) {
    if (this.done) throw new Error('innings over');
    this.runs += b.runs + (b.extra ? 1 : 0);
    if (!b.extra) this.legalBalls++;
    if (b.wicket) { this.wickets++; this.striker = this.nextBatter++; }
    if (b.runs % 2 === 1) [this.striker, this.nonStriker] = [this.nonStriker, this.striker];
    if (!b.extra && this.legalBalls % 6 === 0) [this.striker, this.nonStriker] = [this.nonStriker, this.striker];
    this.listeners.forEach(l => l(this));
  }
}` } }),

  lld({ category, slug: `whatsapp-lld`, title: `Design WhatsApp (LLD)`, difficulty: `Hard`, companies: [`Meta`, `Telegram`, `Signal`, `Slack`], tags: [`messaging`, `state-machine`, `observer-pattern`, `groups`],
    summary: `Model users, chats, groups and messages with delivery states (sent, delivered, read) so the object model stays clean as media, replies and group features are added.`,
    functional: [`One-to-one and group chats`, `Send text and media messages`, `Track message status: sent, delivered, read`, `Group admin actions and last-seen or presence`],
    nonFunctional: [`Messages are ordered within a chat`, `Offline users receive messages on reconnect`, `New message types require minimal change`],
    patterns: [`Observer (delivery and presence)`, `State (message status)`, `Factory (message types)`, `Mediator (chat room)`],
    diagram: `classDiagram
  class User {
    id
    status
    +send(chatId, content)
  }
  class Chat {
    id
    messages
    +addMessage(m)
    +participants()
  }
  class DirectChat
  class GroupChat {
    admins
    +addMember(u)
    +removeMember(u)
  }
  class Message {
    id
    sender
    timestamp
    status
  }
  class TextMessage
  class MediaMessage
  class DeliveryService {
    +deliver(message, user)
  }
  Chat <|-- DirectChat
  Chat <|-- GroupChat
  Chat o-- Message
  Message <|-- TextMessage
  Message <|-- MediaMessage
  User --> Chat
  Chat --> DeliveryService`,
    deepDives: [
      { title: `Message status per recipient`, body: `In a group, status is tracked per recipient as a map from user to Sent, Delivered or Read; the sender-visible status is the minimum across members. Acks arrive as events that advance the map monotonically, and out-of-order acks are harmless because states only move forward.` },
      { title: `Ordering and offline delivery`, body: `Each chat assigns a monotonically increasing sequence number so clients can detect gaps and re-sync from the last seen number. Messages for offline users sit in a per-user inbox queue and drain on reconnect, then are deleted once acknowledged.` },
      { title: `Extending message types`, body: `A Message base class with a common envelope (id, sender, timestamp, reply-to) and subclasses per payload keeps delivery logic type-agnostic. Media messages carry only a reference and key to the blob so the chat path stays small.` }],
    tradeoffs: [`Per-chat sequence numbers vs timestamps for ordering`, `Fan-out per recipient vs single stored message with cursors`, `Read receipts as privacy-optional feature`],
    followUps: [`How would you add end-to-end encryption to this model?`, `How would you implement message edit and delete for everyone?`, `How do you handle a user being removed from a group while a message is in flight?`] }),

  lld({ category, slug: `google-drive-lld`, title: `Design Google Drive (LLD)`, difficulty: `Medium`, companies: [`Google`, `Dropbox`, `Box`, `Microsoft`], tags: [`composite-pattern`, `permissions`, `versioning`, `file-system`],
    summary: `Model files, folders, sharing permissions and versions so hierarchical operations (move, delete, share) behave consistently.`,
    functional: [`Create folders and upload files`, `Move, rename, copy and trash items`, `Share with users by viewer, commenter or editor role`, `Keep file version history and restore`],
    nonFunctional: [`Permissions inherit down the tree and are evaluated consistently`, `Operations on a folder apply to its subtree`, `Version storage is space efficient`],
    patterns: [`Composite (file and folder)`, `Proxy (access control)`, `Memento (versions)`, `Visitor (size, search)`],
    diagram: `classDiagram
  class Node {
    <<interface>>
    +size()
    +accept(visitor)
  }
  class File {
    name
    versions
    +addVersion(blob)
  }
  class Folder {
    children
    +add(node)
    +remove(node)
  }
  class Permission {
    userId
    role
  }
  class AccessController {
    +can(user, node, action)
  }
  class FileVersion {
    number
    blobRef
    createdAt
  }
  Node <|.. File
  Node <|.. Folder
  Folder o-- Node
  File o-- FileVersion
  Node --> Permission
  AccessController --> Node`,
    deepDives: [
      { title: `Composite tree and operations`, body: `File and Folder share the Node interface so size, search and delete recurse uniformly. Move is a reparent that must reject cycles by walking up from the target folder to check the moved node is not an ancestor. Deleting moves the node to trash with a deletion timestamp; purge happens later.` },
      { title: `Permission resolution`, body: `Effective access is the union of explicit grants on the node and those inherited from ancestors, with an explicit deny winning. Walking up the parent chain is cheap for shallow trees; deep trees can cache resolved ACLs and invalidate on share or move.` },
      { title: `Versions`, body: `Each upload appends a version pointing to a blob in content-addressed storage, so identical content is stored once. Restore creates a new version that references an old blob rather than deleting history, keeping the log append-only.` }],
    tradeoffs: [`Inherit permissions dynamically vs copy on share`, `Store full blobs per version vs deltas or chunks`, `Hard links for shortcuts vs copies`],
    followUps: [`How would you add real-time collaborative editing?`, `How would you implement search across shared files?`, `How do you handle a shared folder moved into another shared folder?`],
    code: { lang: `ts`, code: `type Role = 'viewer' | 'editor' | 'owner';
abstract class Node {
  parent: Folder | null = null;
  acl = new Map<string, Role>();
  constructor(public name: string) {}
  abstract size(): number;
  roleOf(user: string): Role | undefined {
    return this.acl.get(user) ?? this.parent?.roleOf(user);
  }
}
class File extends Node {
  versions: { blob: string; bytes: number }[] = [];
  addVersion(blob: string, bytes: number) { this.versions.push({ blob, bytes }); }
  size() { return this.versions.at(-1)?.bytes ?? 0; }
}
class Folder extends Node {
  children = new Map<string, Node>();
  add(n: Node) { n.parent = this; this.children.set(n.name, n); }
  size(): number {
    let s = 0;
    this.children.forEach(c => { s += c.size(); });
    return s;
  }
  move(n: Node, dest: Folder) {
    for (let p: Folder | null = dest; p; p = p.parent) if (p === n) throw new Error('cycle');
    n.parent?.children.delete(n.name);
    dest.add(n);
  }
}` } }),

  lld({ category, slug: `online-auction-lld`, title: `Design an Online Auction System (LLD)`, difficulty: `Medium`, companies: [`eBay`, `Sotheby's`, `Amazon`], tags: [`bidding`, `state-machine`, `observer-pattern`, `concurrency`],
    summary: `Model listings, bids and auction lifecycle so concurrent bids resolve to one correct winner and bidders are notified of outbid events.`,
    functional: [`Create an auction with reserve price and end time`, `Place bids that must exceed the current highest by the minimum increment`, `Notify outbid users and the winner`, `Close auctions and settle the winner`],
    nonFunctional: [`Highest valid bid always wins deterministically`, `Closing is exactly once even under races`, `Bid history is auditable`],
    patterns: [`State (auction)`, `Observer (bid events)`, `Strategy (auction type)`, `Command (bid)`],
    diagram: `classDiagram
  class Auction {
    item
    reserve
    endTime
    state
    +placeBid(bid)
    +close()
  }
  class Bid {
    bidder
    amount
    time
  }
  class AuctionType {
    <<interface>>
    +accept(auction, bid)
    +winner(auction)
  }
  class EnglishAuction
  class SealedBidAuction
  class BidListener {
    <<interface>>
    +onOutbid(user)
    +onWon(user)
  }
  class AuctionService {
    +create(item)
    +closeExpired()
  }
  Auction o-- Bid
  Auction --> AuctionType
  AuctionType <|.. EnglishAuction
  AuctionType <|.. SealedBidAuction
  Auction --> BidListener
  AuctionService --> Auction`,
    deepDives: [
      { title: `Concurrent bids`, body: `placeBid runs under the auction lock (or a compare-and-set on a version field): it re-reads the current highest, validates amount against increment and end time, appends the bid and updates the leader atomically. Two equal bids resolve by earliest timestamp from a server clock, never the client clock.` },
      { title: `Closing and sniping`, body: `A scheduler closes expired auctions; close is idempotent because it checks that state is still Open inside the lock. An anti-sniping rule extends the end time when a bid lands in the last minutes, which is a config on the English strategy.` },
      { title: `Auction variants`, body: `English (ascending), Dutch (descending) and sealed-bid differ in acceptance and winner rules, so they implement AuctionType while Auction owns state and the bid log. Proxy bidding keeps a hidden maximum and auto-raises by the increment up to it.` }],
    tradeoffs: [`Lock per auction vs optimistic retry`, `Server-side time authority vs client-visible countdown`, `Hold bidder funds on bid vs check at close`],
    followUps: [`How would you implement proxy (auto) bidding?`, `How do you stop shill bidding?`, `How would you scale to thousands of bids per second on one hot item?`],
    twists: [{ text: `A bid arrives at the exact millisecond the auction ends.`, hint: `The server evaluates against its own clock inside the lock; the state check decides, not the arrival order alone.` }] }),

  lld({ category, slug: `restaurant-reservation-lld`, title: `Design a Restaurant Reservation System (LLD)`, difficulty: `Medium`, companies: [`OpenTable`, `Resy`, `Zomato`, `Yelp`], tags: [`reservation`, `scheduling`, `waitlist`, `interval-overlap`],
    summary: `Model restaurants, tables and time slots so party-size matching, overlapping reservations and waitlists work without double-booking a table.`,
    functional: [`Search restaurants with availability for date, time and party size`, `Reserve, modify and cancel`, `Waitlist when full with auto-promotion on cancel`, `Table assignment by capacity and combinable tables`],
    nonFunctional: [`A table is never double-booked`, `Search reflects availability within seconds`, `Table assignment strategy is swappable`],
    patterns: [`Strategy (table assignment)`, `Observer (waitlist promotion)`, `Factory`, `Repository`],
    diagram: `classDiagram
  class Restaurant {
    name
    hours
    +availability(date, party)
  }
  class Table {
    id
    capacity
    +isFree(slot)
  }
  class Reservation {
    id
    party
    slot
    status
  }
  class TableAssigner {
    <<interface>>
    +assign(tables, party, slot)
  }
  class BestFitAssigner
  class Waitlist {
    +add(request)
    +promote(slot)
  }
  Restaurant o-- Table
  Restaurant --> Reservation
  Reservation --> Table
  Restaurant --> TableAssigner
  TableAssigner <|.. BestFitAssigner
  Restaurant --> Waitlist`,
    deepDives: [
      { title: `Slot model and overlap`, body: `A reservation occupies a table for a dining duration (for example 90 minutes) and a table is free if no existing interval overlaps. Storing intervals per table in sorted order lets you check overlap with a binary search. Adding turnover buffer time to the interval prevents back-to-back crunch.` },
      { title: `Table assignment`, body: `Best-fit chooses the smallest table that holds the party so large tables stay open for large parties; this is a simple greedy that works well in practice. Combining adjacent tables is an extension where a virtual table has the summed capacity and locks all members together.` },
      { title: `Waitlist promotion`, body: `On cancel the freed slot is offered to waitlist entries that fit the party size, in arrival order, with a short confirmation window. Promotion and the new booking share the same transaction so a slot cannot be both promoted and sold to a new search at once.` }],
    tradeoffs: [`Fixed dining duration vs by party size`, `Best-fit vs first-fit assignment`, `Overbooking for no-shows vs strict capacity`],
    followUps: [`How would you handle deposits and no-show fees?`, `How do you present availability across many restaurants fast?`, `How would you let a host manually reassign tables on the day?`] }),

  lld({ category, slug: `gym-management-lld`, title: `Design a Gym Management System (LLD)`, difficulty: `Easy`, companies: [`Cult.fit`, `Planet Fitness`, `Peloton`], tags: [`membership`, `scheduling`, `capacity`, `strategy-pattern`],
    summary: `Model members, membership plans, class schedules and trainers with capacity limits and plan-dependent access rules.`,
    functional: [`Register members and assign membership plans`, `Book fitness classes with capacity and waitlist`, `Check in via attendance and enforce plan limits`, `Manage trainers and their schedules`],
    nonFunctional: [`Plan rules are extensible`, `Class capacity is never exceeded`, `Expired memberships cannot book`],
    patterns: [`Strategy (plan benefits)`, `State (membership)`, `Observer (waitlist)`, `Factory (plans)`],
    diagram: `classDiagram
  class Member {
    id
    name
    +book(session)
  }
  class Membership {
    plan
    startDate
    endDate
    state
    +isActive()
  }
  class Plan {
    <<interface>>
    +canBook(member, session)
    +price()
  }
  class BasicPlan
  class PremiumPlan
  class ClassSession {
    trainer
    capacity
    booked
    +reserve(member)
  }
  class Trainer {
    name
    schedule
  }
  Member --> Membership
  Membership --> Plan
  Plan <|.. BasicPlan
  Plan <|.. PremiumPlan
  ClassSession --> Trainer
  Member --> ClassSession`,
    deepDives: [
      { title: `Plan rules`, body: `Each plan implements canBook using its own limits (classes per week, peak-hour access, guest passes). The booking service asks the plan instead of branching on plan type, so adding a student plan is a new class. Counts per week are derived from booking records, not stored counters, to avoid drift.` },
      { title: `Capacity and waitlist`, body: `ClassSession.reserve checks booked count against capacity inside a lock and either confirms or enqueues on the waitlist. A cancellation promotes the first eligible waitlisted member and notifies them. Cancel windows (no free cancel within two hours) are a rule on the session.` },
      { title: `Membership lifecycle`, body: `Membership states are Trial, Active, Frozen, Expired. Freezing pauses the end date by the frozen duration; renewal creates a new membership instead of mutating the old one, preserving billing history.` }],
    tradeoffs: [`Derived usage counts vs stored counters`, `Waitlist auto-promote vs offer and confirm`, `Per-plan classes vs flags on one plan class`],
    followUps: [`How would you support multi-branch access for premium members?`, `How would you handle trainer substitutions?`, `How would you integrate door access check-in?`] }),

  lld({ category, slug: `hospital-management-lld`, title: `Design a Hospital Management System (LLD)`, difficulty: `Medium`, companies: [`Epic`, `Cerner`, `Practo`, `Philips`], tags: [`appointments`, `roles`, `state-machine`, `domain-modeling`],
    summary: `Model patients, doctors, appointments, admissions and billing with role-based access so clinical workflows stay consistent and auditable.`,
    functional: [`Register patients and manage doctor schedules`, `Book, reschedule and cancel appointments`, `Admit and discharge patients with bed allocation`, `Generate bills from services rendered`],
    nonFunctional: [`Role-based access with an audit trail of reads and writes`, `No double-booked doctor slot or bed`, `Billing rules extensible per insurer`],
    patterns: [`State (admission)`, `Strategy (billing and insurance)`, `Observer (alerts)`, `Facade`],
    diagram: `classDiagram
  class Patient {
    id
    history
  }
  class Doctor {
    specialty
    schedule
    +isAvailable(slot)
  }
  class Appointment {
    slot
    state
    +cancel()
  }
  class Admission {
    bed
    state
    +discharge()
  }
  class Bed {
    ward
    status
  }
  class BillingStrategy {
    <<interface>>
    +compute(charges)
  }
  class AccessPolicy {
    +can(role, action, record)
  }
  Patient --> Appointment
  Appointment --> Doctor
  Patient --> Admission
  Admission --> Bed
  Admission --> BillingStrategy
  AccessPolicy --> Patient`,
    deepDives: [
      { title: `Scheduling`, body: `Doctor schedule is a set of fixed-length slots; booking claims a slot with an atomic check-and-set so two receptionists cannot take the same one. Emergency overrides create an urgent appointment that can bump a routine one, with the bumped patient moved to a reschedule queue and notified.` },
      { title: `Admission and beds`, body: `Admission moves Requested, Admitted, Discharged. Allocating a bed marks it Occupied and cleaning is a separate state before Available again, so a bed is not reused too early. Transfers are modelled as a discharge from one bed and an admit to another inside one transaction.` },
      { title: `Access and audit`, body: `Role policies (doctor, nurse, billing, admin) decide field-level access, and every read of a patient record writes an audit entry with who, when and why. A break-glass flow grants temporary access with mandatory justification and review.` }],
    tradeoffs: [`Fixed slots vs variable-length appointments`, `Role checks in a central policy vs in each method`, `Soft-delete everywhere for audit vs purge for privacy`],
    followUps: [`How would you model recurring appointments?`, `How do you integrate lab results arriving asynchronously?`, `How would you support multiple insurers with different claim rules?`] }),

  lld({ category, slug: `order-book-lld`, title: `Design a Limit Order Book (LLD)`, difficulty: `Hard`, companies: [`NASDAQ`, `Citadel`, `Coinbase`, `Jane Street`], tags: [`matching-engine`, `data-structures`, `price-time-priority`, `heap`],
    summary: `Build the in-memory matching core of an exchange: price-time priority, limit and market orders, partial fills and cancels with efficient data structures.`,
    functional: [`Add limit and market orders on buy or sell side`, `Match against the opposite side by best price then earliest time`, `Cancel and amend open orders`, `Emit trades and top-of-book depth`],
    nonFunctional: [`Deterministic matching for the same input sequence`, `O(log n) insert and O(1) best-price access`, `Single-writer design to avoid locks`],
    patterns: [`Strategy (order type handling)`, `Command (order events)`, `Observer (trade feed)`, `Single Writer`],
    diagram: `classDiagram
  class OrderBook {
    symbol
    +add(order)
    +cancel(orderId)
    +bestBid()
    +bestAsk()
  }
  class BookSide {
    levels
    +best()
    +insert(order)
  }
  class PriceLevel {
    price
    queue
    totalQty
  }
  class Order {
    id
    side
    price
    qty
    seq
  }
  class MatchingEngine {
    +match(order)
  }
  class TradeListener {
    <<interface>>
    +onTrade(trade)
  }
  OrderBook o-- BookSide
  BookSide o-- PriceLevel
  PriceLevel o-- Order
  OrderBook --> MatchingEngine
  MatchingEngine --> TradeListener`,
    deepDives: [
      { title: `Data structures`, body: `Each side keeps price levels in a sorted structure (balanced tree, or a heap plus map) giving fast best price, and each level holds a FIFO queue for time priority. A hash map from order id to its level and node makes cancel O(1) with a doubly linked list. This is why a plain array of orders is too slow.` },
      { title: `Matching algorithm`, body: `An incoming buy walks the ask side from the lowest price while price crosses, consuming the oldest orders first and emitting a trade at the resting order price per fill. Leftover quantity rests on the book for limit orders and is dropped for market or immediate-or-cancel orders.` },
      { title: `Determinism and concurrency`, body: `Assign a global sequence number on arrival and process one symbol on a single thread, so replaying the input log reproduces identical trades. Scaling is by sharding symbols across engines rather than locking inside a book.` }],
    tradeoffs: [`Tree vs array of price ticks (memory vs speed)`, `Pro-rata vs price-time priority`, `Lock-free queue into a single thread vs fine-grained locks`],
    followUps: [`How would you add stop and iceberg orders?`, `How do you recover the book after a crash?`, `How would you prevent self-trading?`],
    twists: [{ text: `A market order is larger than the whole opposite side.`, hint: `Fill what exists, then cancel the remainder; never rest a market order on the book.` }],
    code: { lang: `ts`, code: `interface Order { id: string; side: 'buy' | 'sell'; price: number; qty: number }
interface Trade { buyId: string; sellId: string; price: number; qty: number }
class OrderBook {
  private bids: Order[] = []; // sorted best first: high price, then arrival
  private asks: Order[] = []; // sorted best first: low price, then arrival
  add(o: Order): Trade[] {
    const trades: Trade[] = [];
    const opp = o.side === 'buy' ? this.asks : this.bids;
    const crosses = (r: Order) => (o.side === 'buy' ? r.price <= o.price : r.price >= o.price);
    while (o.qty > 0 && opp.length && crosses(opp[0])) {
      const rest = opp[0];
      const q = Math.min(o.qty, rest.qty);
      o.qty -= q; rest.qty -= q;
      trades.push({ buyId: o.side === 'buy' ? o.id : rest.id, sellId: o.side === 'buy' ? rest.id : o.id, price: rest.price, qty: q });
      if (rest.qty === 0) opp.shift();
    }
    if (o.qty > 0) this.rest(o);
    return trades;
  }
  private rest(o: Order) {
    const side = o.side === 'buy' ? this.bids : this.asks;
    const better = (a: Order) => (o.side === 'buy' ? a.price >= o.price : a.price <= o.price);
    let i = side.findIndex(a => !better(a));
    if (i < 0) i = side.length;
    side.splice(i, 0, o);
  }
}` } }),

  lld({ category, slug: `calendar-lld`, title: `Design a Calendar Application (LLD)`, difficulty: `Medium`, companies: [`Google`, `Microsoft`, `Apple`, `Calendly`], tags: [`recurrence`, `interval-overlap`, `time-zones`, `invitations`],
    summary: `Model events, recurrence, invitations and conflict detection so recurring series, exceptions and time zones behave correctly.`,
    functional: [`Create, edit and delete single and recurring events`, `Invite attendees with accept, decline and tentative responses`, `Detect conflicts and find free slots`, `Reminders before events`],
    nonFunctional: [`Correct across time zones and daylight saving changes`, `Recurring events stored compactly`, `Conflict check is efficient for a month view`],
    patterns: [`Strategy (recurrence rule)`, `Observer (reminders)`, `Composite (series with exceptions)`, `Builder (event)`],
    diagram: `classDiagram
  class Calendar {
    owner
    +addEvent(event)
    +eventsBetween(from, to)
    +freeSlots(duration)
  }
  class Event {
    title
    start
    end
    timeZone
    attendees
  }
  class RecurrenceRule {
    <<interface>>
    +occurrences(from, to)
  }
  class DailyRule
  class WeeklyRule
  class Invitation {
    attendee
    response
  }
  class Reminder {
    minutesBefore
  }
  Calendar o-- Event
  Event --> RecurrenceRule
  RecurrenceRule <|.. DailyRule
  RecurrenceRule <|.. WeeklyRule
  Event o-- Invitation
  Event o-- Reminder`,
    deepDives: [
      { title: `Recurring events`, body: `Store one master event plus a rule and expand occurrences lazily for the requested window instead of materialising years of rows. Edits to a single occurrence become exception records keyed by the original start; edit this and following splits the series into two masters with an end date on the first.` },
      { title: `Time zones`, body: `Persist start as a local wall time plus an IANA zone for recurring events, so a 9:00 meeting stays at 9:00 across daylight saving changes; store UTC instants only for one-off events. Converting at display time with the viewer zone avoids baked-in offsets.` },
      { title: `Conflict detection`, body: `Keep a user's events sorted by start; a new event conflicts if an earlier-starting event ends after its start, or the next one starts before its end, found via binary search. Free-slot search merges busy intervals and scans the gaps, optionally across several attendees.` }],
    tradeoffs: [`Lazy expansion vs materialised occurrences (query speed vs storage)`, `Local time plus zone vs UTC only`, `Hard conflict rejection vs warning`],
    followUps: [`How would you implement find a time that works for ten people?`, `How would you sync with external calendars?`, `How do you model all-day events?`] }),

  lld({ category, slug: `sudoku-lld`, title: `Design a Sudoku Game (LLD)`, difficulty: `Easy`, companies: [`Google`, `Microsoft`, `Zynga`], tags: [`backtracking`, `game`, `validation`, `command-pattern`],
    summary: `Design the board, move validation, puzzle generation and solver for Sudoku with undo and hints, separating the rules from the UI.`,
    functional: [`Load or generate a puzzle with a chosen difficulty`, `Place or clear a digit with rule validation`, `Undo and redo moves, request a hint`, `Detect completion and solve automatically`],
    nonFunctional: [`Validation in constant time per move`, `Generated puzzles have a unique solution`, `Core logic independent of rendering`],
    patterns: [`Command (moves with undo)`, `Strategy (solver and generator)`, `Observer (UI updates)`, `Memento`],
    diagram: `classDiagram
  class Board {
    cells
    +place(row, col, digit)
    +clear(row, col)
    +isComplete()
  }
  class Cell {
    value
    given
  }
  class Validator {
    +canPlace(board, row, col, digit)
  }
  class Solver {
    <<interface>>
    +solve(board)
  }
  class BacktrackingSolver
  class MoveCommand {
    +execute()
    +undo()
  }
  class Game {
    history
    +move()
    +undo()
    +hint()
  }
  Board o-- Cell
  Game --> Board
  Game --> MoveCommand
  Board --> Validator
  Solver <|.. BacktrackingSolver
  Game --> Solver`,
    deepDives: [
      { title: `Constant-time validation`, body: `Keep bitmasks per row, column and box recording used digits; a placement is legal if the digit bit is clear in all three masks. Place and clear flip the bits. This turns validation from a 27-cell scan into three bit tests and makes the solver much faster.` },
      { title: `Solver and generator`, body: `Backtracking picks the empty cell with the fewest candidates (minimum remaining values), tries each, and recurses, which prunes aggressively. To generate, fill a complete grid with randomised backtracking and remove cells one at a time, keeping only removals that leave exactly one solution (counted by solving with a cap of two).` },
      { title: `Undo and hints`, body: `Each move is a Command storing the cell, previous and new value; undo and redo are two stacks. A hint asks the solver for the solved grid and reveals one cell, preferring the cell with fewest candidates so it teaches a technique.` }],
    tradeoffs: [`Bitmasks vs scanning for validation`, `Strict rule enforcement vs allowing wrong entries and marking conflicts`, `Difficulty by clue count vs by required solving techniques`],
    followUps: [`How would you rate puzzle difficulty?`, `How would you generalise to 16 by 16 boards?`, `How would you add pencil marks?`],
    code: { lang: `ts`, code: `class Board {
  cells: number[][] = Array.from({ length: 9 }, () => Array(9).fill(0));
  private rows = Array(9).fill(0); private cols = Array(9).fill(0); private boxes = Array(9).fill(0);
  private box(r: number, c: number) { return Math.floor(r / 3) * 3 + Math.floor(c / 3); }
  canPlace(r: number, c: number, d: number) {
    const bit = 1 << d;
    return !(this.rows[r] & bit) && !(this.cols[c] & bit) && !(this.boxes[this.box(r, c)] & bit);
  }
  place(r: number, c: number, d: number) {
    this.cells[r][c] = d; const bit = 1 << d;
    this.rows[r] |= bit; this.cols[c] |= bit; this.boxes[this.box(r, c)] |= bit;
  }
  clear(r: number, c: number) {
    const bit = 1 << this.cells[r][c];
    this.cells[r][c] = 0;
    this.rows[r] &= ~bit; this.cols[c] &= ~bit; this.boxes[this.box(r, c)] &= ~bit;
  }
  solve(): boolean {
    for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) {
      if (this.cells[r][c] !== 0) continue;
      for (let d = 1; d <= 9; d++) {
        if (!this.canPlace(r, c, d)) continue;
        this.place(r, c, d);
        if (this.solve()) return true;
        this.clear(r, c);
      }
      return false;
    }
    return true;
  }
}` } }),

  lld({ category, slug: `minesweeper-lld`, title: `Design Minesweeper (LLD)`, difficulty: `Easy`, companies: [`Microsoft`, `Google`, `Amazon`], tags: [`game`, `grid`, `flood-fill`, `state-machine`],
    summary: `Design the board, cell states and reveal logic of Minesweeper, including first-click safety, flood-fill of empty regions, flags and win detection.`,
    functional: [`Configure rows, columns and mine count`, `Reveal a cell, flag and unflag`, `Flood-reveal zero-neighbour regions`, `Detect win and loss`],
    nonFunctional: [`First click is never a mine`, `Reveal is linear in cells touched and does not overflow the stack`, `Logic separate from UI`],
    patterns: [`State (game status)`, `Strategy (mine placement)`, `Observer (UI)`, `Factory (difficulty presets)`],
    diagram: `classDiagram
  class Game {
    status
    +reveal(row, col)
    +toggleFlag(row, col)
  }
  class Board {
    rows
    cols
    cells
    +neighbors(row, col)
  }
  class Cell {
    isMine
    adjacent
    state
  }
  class MinePlacer {
    <<interface>>
    +place(board, safeCell)
  }
  class RandomPlacer
  class GameObserver {
    <<interface>>
    +onChange()
  }
  Game --> Board
  Board o-- Cell
  Game --> MinePlacer
  MinePlacer <|.. RandomPlacer
  Game --> GameObserver`,
    deepDives: [
      { title: `First-click safety`, body: `Delay mine placement until the first reveal, then place mines avoiding that cell and optionally its neighbours so the opening is a zero region. This is why placement is a strategy that receives the safe cell, and it also makes tests deterministic with a seeded placer.` },
      { title: `Flood reveal`, body: `Reveal uses an explicit queue (breadth-first) rather than recursion to avoid stack overflow on large boards. Zero-adjacent cells enqueue their unrevealed, unflagged neighbours; numbered cells are revealed but stop the expansion. Each cell is marked before enqueueing so it is processed once.` },
      { title: `Win and loss`, body: `Count revealed safe cells; the player wins when the count equals total cells minus mines, which does not depend on flags being correct. Revealing a mine sets status Lost and reveals all mines. Chording (reveal neighbours when flags match the number) is an additional command built on the same primitives.` }],
    tradeoffs: [`Precompute adjacent counts at placement vs compute on reveal`, `Win by revealing all safe cells vs flagging all mines`, `Recursive vs iterative flood fill`],
    followUps: [`How would you guarantee a board solvable without guessing?`, `How would you support an infinite board?`, `How would you add undo?`],
    code: { lang: `ts`, code: `type CellState = 'hidden' | 'revealed' | 'flagged';
class Cell { isMine = false; adjacent = 0; state: CellState = 'hidden'; }
class Board {
  cells: Cell[][];
  constructor(public rows: number, public cols: number) {
    this.cells = Array.from({ length: rows }, () => Array.from({ length: cols }, () => new Cell()));
  }
  neighbors(r: number, c: number): [number, number][] {
    const out: [number, number][] = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const nr = r + dr, nc = c + dc;
      if ((dr || dc) && nr >= 0 && nc >= 0 && nr < this.rows && nc < this.cols) out.push([nr, nc]);
    }
    return out;
  }
  reveal(r: number, c: number): number {
    const queue: [number, number][] = [[r, c]];
    let count = 0;
    this.cells[r][c].state = 'revealed';
    while (queue.length) {
      const [cr, cc] = queue.shift()!;
      count++;
      if (this.cells[cr][cc].adjacent !== 0 || this.cells[cr][cc].isMine) continue;
      for (const [nr, nc] of this.neighbors(cr, cc)) {
        const n = this.cells[nr][nc];
        if (n.state === 'hidden') { n.state = 'revealed'; queue.push([nr, nc]); }
      }
    }
    return count;
  }
}` } }),

  lld({ category, slug: `blackjack-lld`, title: `Design a Blackjack Game (LLD)`, difficulty: `Medium`, companies: [`Zynga`, `DraftKings`, `Playtech`], tags: [`card-game`, `state-machine`, `strategy-pattern`, `polymorphism`],
    summary: `Model deck, hands, players and dealer with the hit, stand, double and split flow so rule variants and betting stay separate from game flow.`,
    functional: [`Deal from a shuffled multi-deck shoe`, `Players hit, stand, double down or split`, `Dealer plays by fixed rules`, `Settle bets with blackjack, win, push and bust outcomes`],
    nonFunctional: [`Rule variants configurable`, `Shuffle is unbiased`, `Hand value logic correct for aces`],
    patterns: [`State (round phase)`, `Strategy (dealer and player policies)`, `Template Method (round flow)`, `Factory (shoe)`],
    diagram: `classDiagram
  class Game {
    phase
    +startRound()
    +playerAction(action)
    +settle()
  }
  class Shoe {
    cards
    +draw()
    +shuffle()
  }
  class Card {
    rank
    suit
  }
  class Hand {
    cards
    bet
    +value()
    +isBust()
  }
  class Player {
    chips
    hands
  }
  class DealerPolicy {
    <<interface>>
    +shouldHit(hand)
  }
  class Stand17
  class Rules {
    blackjackPayout
    canSplit
  }
  Game --> Shoe
  Shoe o-- Card
  Game --> Player
  Player o-- Hand
  Hand o-- Card
  Game --> DealerPolicy
  DealerPolicy <|.. Stand17
  Game --> Rules`,
    deepDives: [
      { title: `Hand value with aces`, body: `Sum cards counting each ace as 11, then while the total exceeds 21 and a soft ace remains, subtract 10. Track whether the hand is soft since dealer policy may hit on soft 17 in some rule sets. A two-card 21 is a blackjack, but a 21 from a split hand usually is not.` },
      { title: `Round state machine`, body: `Phases Betting, Dealing, PlayerTurns, DealerTurn, Settlement restrict which actions are legal; an action in the wrong phase throws. Split creates a second Hand on the same player and each hand plays independently, which is why a player owns a list of hands.` },
      { title: `Shuffle and shoe`, body: `Use Fisher-Yates for an unbiased shuffle and a cut card that triggers a reshuffle before the shoe is exhausted, so card counting assumptions can be modelled. Injecting a random source makes tests deterministic.` }],
    tradeoffs: [`Rule variants as config object vs subclasses`, `Infinite shoe vs finite with reshuffle`, `Single dealer policy interface vs hard-coded rules`],
    followUps: [`How would you add insurance and surrender?`, `How would you support multiple players at a table concurrently?`, `How would you simulate a basic strategy bot?`],
    code: { lang: `ts`, code: `type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';
class Hand {
  cards: Rank[] = [];
  add(r: Rank) { this.cards.push(r); }
  value(): { total: number; soft: boolean } {
    let total = 0, aces = 0;
    for (const c of this.cards) {
      if (c === 'A') { total += 11; aces++; }
      else if (c === 'J' || c === 'Q' || c === 'K') total += 10;
      else total += Number(c);
    }
    while (total > 21 && aces > 0) { total -= 10; aces--; }
    return { total, soft: aces > 0 };
  }
  isBust() { return this.value().total > 21; }
  isBlackjack() { return this.cards.length === 2 && this.value().total === 21; }
}
interface DealerPolicy { shouldHit(h: Hand): boolean }
class Stand17 implements DealerPolicy {
  shouldHit(h: Hand) { return h.value().total < 17; }
}
function shuffle<T>(arr: T[], rnd: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}` } }),

  lld({ category, slug: `traffic-signal-lld`, title: `Design a Traffic Signal Controller (LLD)`, difficulty: `Medium`, companies: [`Siemens`, `Bosch`, `Waymo`, `Google`], tags: [`state-machine`, `timers`, `safety`, `strategy-pattern`],
    summary: `Design a controller for an intersection with safe phase sequencing, timed transitions, pedestrian requests and pluggable timing plans.`,
    functional: [`Cycle phases such as north-south green, yellow, all-red, east-west green`, `Pedestrian crossing requests`, `Emergency vehicle preemption`, `Configurable timing plans by time of day`],
    nonFunctional: [`Conflicting greens are impossible`, `Fail-safe: on fault go to flashing red`, `Timing independent from wall-clock drift in tests`],
    patterns: [`State`, `Strategy (timing plan)`, `Observer (sensors)`, `Template Method`],
    diagram: `stateDiagram-v2
  [*] --> NorthSouthGreen
  NorthSouthGreen --> NorthSouthYellow: green timer ends
  NorthSouthYellow --> AllRedOne: yellow timer ends
  AllRedOne --> EastWestGreen: clearance timer ends
  EastWestGreen --> EastWestYellow: green timer ends
  EastWestYellow --> AllRedTwo: yellow timer ends
  AllRedTwo --> NorthSouthGreen: clearance timer ends
  EastWestGreen --> Flashing: fault detected
  NorthSouthGreen --> Flashing: fault detected
  Flashing --> AllRedOne: fault cleared`,
    deepDives: [
      { title: `Safety by construction`, body: `Phases are defined as sets of compatible movements, and a validation step at startup rejects any plan whose adjacent phases could show conflicting greens. Every green to green change must pass through yellow and an all-red clearance interval so vehicles in the box can exit.` },
      { title: `Timers and testability`, body: `Each state owns its duration from the active TimingPlan and the controller advances on tick events from an injected clock, not sleep calls. Tests drive time forward deterministically. A watchdog forces flashing red if ticks stop arriving, which is the fail-safe default.` },
      { title: `Pedestrians and preemption`, body: `A pedestrian request sets a flag honoured at the next compatible phase, never cutting a green short below its minimum. An emergency preemption request transitions through yellow and all-red to the green for the emergency direction, then restores the normal cycle.` }],
    tradeoffs: [`Fixed-time vs sensor-actuated plans`, `Minimum green guarantees vs responsiveness to pedestrians`, `Central coordination of green waves vs independent intersections`],
    followUps: [`How would you coordinate several intersections along an avenue?`, `How would you handle a stuck sensor?`, `How would you add a protected left-turn phase?`],
    code: { lang: `ts`, code: `type Phase = 'NS_GREEN' | 'NS_YELLOW' | 'ALL_RED_1' | 'EW_GREEN' | 'EW_YELLOW' | 'ALL_RED_2' | 'FLASHING';
const NEXT: Record<Phase, Phase> = {
  NS_GREEN: 'NS_YELLOW', NS_YELLOW: 'ALL_RED_1', ALL_RED_1: 'EW_GREEN',
  EW_GREEN: 'EW_YELLOW', EW_YELLOW: 'ALL_RED_2', ALL_RED_2: 'NS_GREEN', FLASHING: 'ALL_RED_1',
};
interface TimingPlan { seconds(p: Phase): number }
class Controller {
  phase: Phase = 'NS_GREEN';
  private elapsed = 0;
  constructor(private plan: TimingPlan, private onChange: (p: Phase) => void) {}
  tick(dt: number) {
    if (this.phase === 'FLASHING') return;
    this.elapsed += dt;
    if (this.elapsed >= this.plan.seconds(this.phase)) this.go(NEXT[this.phase]);
  }
  fault() { this.go('FLASHING'); }
  clearFault() { if (this.phase === 'FLASHING') this.go(NEXT.FLASHING); }
  private go(p: Phase) { this.phase = p; this.elapsed = 0; this.onChange(p); }
}` } }),

  lld({ category, slug: `voting-system-lld`, title: `Design an Online Voting System (LLD)`, difficulty: `Medium`, companies: [`Election Commission`, `Microsoft`, `Votem`], tags: [`integrity`, `audit`, `state-machine`, `strategy-pattern`],
    summary: `Model elections, voters, ballots and tallying so each eligible voter votes at most once, ballots stay anonymous and results are verifiable.`,
    functional: [`Create elections with candidates and a voting window`, `Verify voter eligibility and authenticate`, `Cast one ballot per voter`, `Tally results by pluggable counting rule`],
    nonFunctional: [`One voter one vote even under retries and races`, `Ballot content not linkable to voter identity`, `Tamper-evident audit log`],
    patterns: [`State (election lifecycle)`, `Strategy (tally rule)`, `Observer (audit)`, `Facade`],
    diagram: `classDiagram
  class Election {
    id
    window
    state
    +open()
    +close()
  }
  class Voter {
    id
    eligible
  }
  class Ballot {
    id
    choices
  }
  class VoterRegistry {
    +isEligible(voterId)
    +markVoted(voterId)
  }
  class BallotBox {
    +cast(ballot)
    +all()
  }
  class TallyStrategy {
    <<interface>>
    +count(ballots)
  }
  class PluralityTally
  class RankedChoiceTally
  class AuditLog {
    +append(event)
  }
  Election --> VoterRegistry
  Election --> BallotBox
  BallotBox o-- Ballot
  Election --> TallyStrategy
  TallyStrategy <|.. PluralityTally
  TallyStrategy <|.. RankedChoiceTally
  Election --> AuditLog`,
    deepDives: [
      { title: `Once only and anonymity`, body: `Casting does two things in one atomic step: mark the voter as having voted in the registry and insert the ballot into the box. The ballot carries a random id and no voter reference, so the two stores cannot be joined. The registry records only that someone voted, which is what prevents duplicates while retries stay idempotent through a per-voter token.` },
      { title: `Counting rules`, body: `Plurality counts first choices; ranked choice runs rounds eliminating the last-place candidate and transferring ballots to next preferences. Both implement TallyStrategy so the election code does not change. Ties need a defined rule such as a runoff or random draw configured upfront.` },
      { title: `Integrity and audit`, body: `The audit log is append-only with each entry hashing the previous one, making deletion or edits detectable. Election state moves Draft, Open, Closed, Certified; ballots can only be cast in Open and tally only runs after Closed.` }],
    tradeoffs: [`Receipt for voter verification vs coercion resistance`, `Central trusted tally vs verifiable cryptographic schemes`, `Strict single device vs allowing re-vote until close`],
    followUps: [`How would you let a voter verify their ballot was counted without revealing it?`, `How would you handle a recount?`, `How would you defend against a compromised admin?`] }),

  lld({ category, slug: `email-client-lld`, title: `Design an Email Client (LLD)`, difficulty: `Medium`, companies: [`Google`, `Microsoft`, `Superhuman`, `Zoho`], tags: [`mailbox`, `composite-pattern`, `search`, `filters`],
    summary: `Model accounts, mailboxes, threads and labels with rule-based filters and offline drafts, independent of the mail protocol used.`,
    functional: [`Fetch, read, search and delete messages`, `Compose, save drafts and send with attachments`, `Organise with folders, labels and threads`, `Apply filter rules to incoming mail`],
    nonFunctional: [`Protocol (IMAP, API) hidden behind an interface`, `Search is fast on large mailboxes`, `Sync is incremental and resumable`],
    patterns: [`Adapter (protocol)`, `Chain of Responsibility (filters)`, `Observer (new mail)`, `Builder (message)`],
    diagram: `classDiagram
  class Account {
    address
    +sync()
    +send(message)
  }
  class MailProvider {
    <<interface>>
    +fetchSince(cursor)
    +send(message)
  }
  class ImapProvider
  class ApiProvider
  class Mailbox {
    name
    messages
  }
  class Thread {
    subject
    messages
  }
  class Message {
    id
    from
    to
    body
    labels
  }
  class FilterRule {
    <<interface>>
    +matches(message)
    +apply(message)
  }
  Account --> MailProvider
  MailProvider <|.. ImapProvider
  MailProvider <|.. ApiProvider
  Account o-- Mailbox
  Mailbox o-- Thread
  Thread o-- Message
  Account --> FilterRule`,
    deepDives: [
      { title: `Sync`, body: `The provider returns changes since an opaque cursor (UID or history id); the client applies them to the local store and saves the new cursor only after a successful commit, making sync resumable and idempotent. Deletions arrive as tombstones so local state converges.` },
      { title: `Threading and search`, body: `Group messages into threads using References and In-Reply-To headers, falling back to normalised subject. Search uses an inverted index over sender, subject and body tokens updated on sync, so queries avoid scanning every message.` },
      { title: `Filters`, body: `Rules are objects with a predicate and action (label, move, mark read), evaluated in priority order with an optional stop flag. Running them at sync time means filtered state is stored locally and survives restarts; the same engine can re-run on existing mail when a rule changes.` }],
    tradeoffs: [`Folders vs labels as the organising model`, `Local full-text index vs server-side search`, `Optimistic local actions vs wait for server confirmation`],
    followUps: [`How would you handle sending offline?`, `How would you support multiple accounts in a unified inbox?`, `How would you implement undo send?`] }),

  lld({ category, slug: `todo-app-lld`, title: `Design a Todo Application (LLD)`, difficulty: `Easy`, companies: [`Todoist`, `Microsoft`, `Atlassian`, `Notion`], tags: [`crud`, `observer-pattern`, `command-pattern`, `filtering`],
    summary: `Design tasks, lists, tags, due dates and recurrence with flexible filtering and undoable actions, keeping UI and storage replaceable.`,
    functional: [`Create, edit, complete and delete tasks`, `Organise by lists, tags and priority`, `Due dates, reminders and recurring tasks`, `Filter and sort with composable criteria`],
    nonFunctional: [`Storage swappable (memory, local, remote)`, `Undo for destructive actions`, `Filters composable without class explosion`],
    patterns: [`Command (undo)`, `Specification (filters)`, `Repository`, `Observer (UI)`],
    diagram: `classDiagram
  class Task {
    id
    title
    status
    due
    priority
    tags
    +complete()
  }
  class TaskList {
    name
    tasks
  }
  class TaskRepository {
    <<interface>>
    +save(task)
    +find(spec)
  }
  class Specification {
    <<interface>>
    +isSatisfiedBy(task)
  }
  class AndSpec
  class DueBeforeSpec
  class TaskService {
    +add(title)
    +query(spec)
    +undo()
  }
  class Command {
    <<interface>>
    +execute()
    +undo()
  }
  TaskList o-- Task
  TaskService --> TaskRepository
  TaskService --> Command
  Specification <|.. AndSpec
  Specification <|.. DueBeforeSpec
  TaskRepository --> Specification`,
    deepDives: [
      { title: `Composable filters`, body: `The Specification pattern models each criterion (due before, has tag, priority at least) as an object with isSatisfiedBy, and And, Or, Not combine them. This avoids a method per filter combination and lets a repository translate a spec to a query when backed by a database.` },
      { title: `Undo and redo`, body: `Each mutation is a Command capturing the data needed to reverse it; the service keeps an undo stack and clears the redo stack on a new action. Delete stores the removed task so undo restores the same id, which keeps references from subtasks valid.` },
      { title: `Recurrence`, body: `Completing a recurring task marks that occurrence done and creates the next one from the rule, computed from the completion date or the original due date depending on a setting. Storing the rule on the task and generating the next instance lazily avoids pre-creating unbounded copies.` }],
    tradeoffs: [`Specification objects vs simple predicate functions`, `Next occurrence from due date vs from completion date`, `Soft delete for sync vs hard delete`],
    followUps: [`How would you add subtasks and dependencies?`, `How would you sync across devices with conflict resolution?`, `How would you share a list with another user?`],
    code: { lang: `ts`, code: `interface Task { id: string; title: string; done: boolean; due?: number; tags: string[] }
interface Spec { ok(t: Task): boolean }
const and = (...s: Spec[]): Spec => ({ ok: t => s.every(x => x.ok(t)) });
const not = (s: Spec): Spec => ({ ok: t => !s.ok(t) });
const hasTag = (tag: string): Spec => ({ ok: t => t.tags.includes(tag) });
const dueBefore = (ms: number): Spec => ({ ok: t => t.due !== undefined && t.due < ms });

interface Command { execute(): void; undo(): void }
class TaskService {
  private tasks = new Map<string, Task>();
  private undoStack: Command[] = [];
  private run(c: Command) { c.execute(); this.undoStack.push(c); }
  add(t: Task) {
    this.run({ execute: () => { this.tasks.set(t.id, t); }, undo: () => { this.tasks.delete(t.id); } });
  }
  remove(id: string) {
    const t = this.tasks.get(id);
    if (!t) return;
    this.run({ execute: () => { this.tasks.delete(id); }, undo: () => { this.tasks.set(id, t); } });
  }
  undo() { this.undoStack.pop()?.undo(); }
  query(s: Spec) { return [...this.tasks.values()].filter(t => s.ok(t)); }
}` } }),

  lld({ category, slug: `consistent-hashing-lld`, title: `Design a Consistent Hashing Ring (LLD)`, difficulty: `Medium`, companies: [`Amazon`, `Cassandra`, `Akamai`, `Discord`], tags: [`hashing`, `virtual-nodes`, `data-structures`, `sharding`],
    summary: `Implement a consistent hash ring with virtual nodes, replica lookup and minimal key movement on node add and remove.`,
    functional: [`Add and remove nodes with weights`, `Find the node for a key`, `Find N distinct replica nodes for a key`, `Report which key ranges move when topology changes`],
    nonFunctional: [`Lookup in O(log n) over virtual nodes`, `Roughly even load distribution`, `Thread-safe reads during topology changes`],
    patterns: [`Strategy (hash function)`, `Immutable snapshot (copy on write)`, `Observer (topology change)`],
    diagram: `classDiagram
  class HashRing {
    vnodes
    +addNode(node, weight)
    +removeNode(node)
    +getNode(key)
    +getReplicas(key, n)
  }
  class VirtualNode {
    position
    physicalNode
  }
  class PhysicalNode {
    id
    weight
  }
  class HashFunction {
    <<interface>>
    +hash(input)
  }
  class RingListener {
    <<interface>>
    +onChange(change)
  }
  HashRing o-- VirtualNode
  VirtualNode --> PhysicalNode
  HashRing --> HashFunction
  HashRing --> RingListener`,
    deepDives: [
      { title: `Why virtual nodes`, body: `With one point per server, random placement leaves some servers owning much larger arcs, so load skews. Giving each server many virtual points (for example 100 to 200, scaled by weight) averages out the arc sizes and spreads a failed node load across many survivors instead of dumping it on one neighbour.` },
      { title: `Lookup and replicas`, body: `Keep virtual node positions in a sorted array; getNode hashes the key and binary-searches for the first position clockwise, wrapping to index zero. For N replicas continue clockwise collecting positions but skip virtual nodes whose physical node is already chosen, otherwise replicas may land on the same machine.` },
      { title: `Concurrency and movement`, body: `Build a new immutable sorted array on topology change and swap a reference, so readers never see a half-updated ring and take no locks. Adding a node only takes keys from the arcs its virtual nodes land in, roughly one over N of all keys, which is the whole point versus modulo hashing.` }],
    tradeoffs: [`More virtual nodes: smoother balance vs more memory and slower rebuild`, `Ring vs rendezvous hashing (simplicity vs no ring state)`, `Bounded-load variant to cap hot nodes`],
    followUps: [`How would you handle a hot key?`, `How would you make replica placement rack-aware?`, `Compare with jump consistent hash.`],
    twists: [{ text: `One server has twice the capacity of the others.`, hint: `Give it double the virtual nodes in proportion to its weight.` }],
    code: { lang: `ts`, code: `function fnv1a(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
class HashRing {
  private ring: { pos: number; node: string }[] = [];
  addNode(node: string, weight = 1, vnodes = 100) {
    const next = [...this.ring];
    for (let i = 0; i < vnodes * weight; i++) next.push({ pos: fnv1a(node + '#' + i), node });
    next.sort((a, b) => a.pos - b.pos);
    this.ring = next; // swap whole snapshot so readers never see a partial update
  }
  removeNode(node: string) { this.ring = this.ring.filter(v => v.node !== node); }
  private firstIndex(key: string): number {
    const h = fnv1a(key);
    let lo = 0, hi = this.ring.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (this.ring[mid].pos < h) lo = mid + 1; else hi = mid; }
    return lo % this.ring.length;
  }
  getNode(key: string): string { return this.ring[this.firstIndex(key)].node; }
  getReplicas(key: string, n: number): string[] {
    const out: string[] = [];
    const start = this.firstIndex(key);
    for (let i = 0; i < this.ring.length && out.length < n; i++) {
      const node = this.ring[(start + i) % this.ring.length].node;
      if (!out.includes(node)) out.push(node);
    }
    return out;
  }
}` } }),

  lld({ category, slug: `trie-autocomplete-lld`, title: `Design a Trie-Based Autocomplete (LLD)`, difficulty: `Medium`, companies: [`Google`, `Amazon`, `Microsoft`, `Spotify`], tags: [`trie`, `top-k`, `data-structures`, `ranking`],
    summary: `Design the in-memory structure that returns the top suggestions for a prefix quickly, with updates from new queries and pluggable ranking.`,
    functional: [`Insert a phrase with a weight`, `Return top K completions for a prefix`, `Update weights as queries are observed`, `Remove or blacklist phrases`],
    nonFunctional: [`Prefix lookup in O(length of prefix + K)`, `Memory-conscious storage`, `Reads are lock-free or low contention`],
    patterns: [`Composite (trie nodes)`, `Strategy (ranking)`, `Immutable snapshot (swap on rebuild)`, `Decorator (filters)`],
    diagram: `classDiagram
  class Autocomplete {
    +insert(phrase, weight)
    +suggest(prefix, k)
    +remove(phrase)
  }
  class TrieNode {
    children
    isEnd
    topK
  }
  class Ranker {
    <<interface>>
    +score(entry)
  }
  class FrequencyRanker
  class RecencyRanker
  class SuggestionFilter {
    <<interface>>
    +allow(phrase)
  }
  Autocomplete --> TrieNode
  TrieNode o-- TrieNode
  Autocomplete --> Ranker
  Ranker <|.. FrequencyRanker
  Ranker <|.. RecencyRanker
  Autocomplete --> SuggestionFilter`,
    deepDives: [
      { title: `Caching top K per node`, body: `Walking the whole subtree under a prefix to find the best K is slow for short prefixes like a single letter. Store the precomputed top K phrases at every node, so a query is one descent of prefix length plus returning a small list. The cost moves to writes, which update the lists along the inserted path.` },
      { title: `Updating weights`, body: `Updating one phrase touches at most its path length nodes, each re-evaluating whether the phrase enters its top K (a small sorted list or heap). For heavy query streams, aggregate counts offline and rebuild a new trie periodically, swapping the reference atomically so readers stay lock-free.` },
      { title: `Memory and ranking`, body: `Compress chains of single-child nodes into a radix tree to cut node count, and store phrase ids in the top K rather than strings. Ranking is a strategy so frequency, recency decay or personalised scores can be combined without changing the trie.` }],
    tradeoffs: [`Top K at every node (fast reads, more memory) vs compute on demand`, `Live updates vs periodic rebuild`, `Trie vs sorted array with binary search for a static corpus`],
    followUps: [`How would you handle typos and fuzzy matching?`, `How would you shard the trie across machines?`, `How would you personalise suggestions per user?`],
    code: { lang: `ts`, code: `class TrieNode {
  children = new Map<string, TrieNode>();
  top: { phrase: string; weight: number }[] = [];
}
class Autocomplete {
  private root = new TrieNode();
  constructor(private k = 5) {}
  insert(phrase: string, weight: number) {
    let node = this.root;
    this.touch(node, phrase, weight);
    for (const ch of phrase) {
      let next = node.children.get(ch);
      if (!next) { next = new TrieNode(); node.children.set(ch, next); }
      node = next;
      this.touch(node, phrase, weight);
    }
  }
  private touch(node: TrieNode, phrase: string, weight: number) {
    const i = node.top.findIndex(e => e.phrase === phrase);
    if (i >= 0) node.top[i].weight = weight; else node.top.push({ phrase, weight });
    node.top.sort((a, b) => b.weight - a.weight);
    if (node.top.length > this.k) node.top.length = this.k;
  }
  suggest(prefix: string): string[] {
    let node: TrieNode | undefined = this.root;
    for (const ch of prefix) { node = node.children.get(ch); if (!node) return []; }
    return node.top.map(e => e.phrase);
  }
}` } }),

  lld({ category, slug: `lfu-cache-lld`, title: `Design an LFU Cache (LLD)`, difficulty: `Hard`, companies: [`Amazon`, `Google`, `Meta`, `Microsoft`], tags: [`cache`, `eviction`, `linked-list`, `o1-operations`],
    summary: `Build a least-frequently-used cache with O(1) get and put, breaking frequency ties by recency, using a map of frequency buckets.`,
    functional: [`get(key) and put(key, value) with fixed capacity`, `Evict the least frequently used key when full`, `Break ties by least recently used`, `Update frequency on each access`],
    nonFunctional: [`O(1) average get and put`, `Thread-safe wrapper available`, `Eviction policy behind an interface`],
    patterns: [`Strategy (eviction policy)`, `Decorator (thread-safe wrapper)`, `Template Method`],
    diagram: `classDiagram
  class Cache {
    <<interface>>
    +get(key)
    +put(key, value)
  }
  class LFUCache {
    capacity
    minFreq
    +get(key)
    +put(key, value)
  }
  class Node {
    key
    value
    freq
  }
  class FreqBucket {
    freq
    list
  }
  class SynchronizedCache {
    +get(key)
    +put(key, value)
  }
  Cache <|.. LFUCache
  Cache <|.. SynchronizedCache
  SynchronizedCache --> Cache
  LFUCache o-- Node
  LFUCache o-- FreqBucket
  FreqBucket o-- Node`,
    deepDives: [
      { title: `O(1) structure`, body: `Keep a map from key to node and a map from frequency to an ordered set of keys (insertion order gives recency). Track the minimum frequency. On access, move the key from bucket f to bucket f plus one; if bucket f was the minimum and became empty, increment the minimum. Eviction removes the oldest key in the minimum bucket.` },
      { title: `Edge cases`, body: `A put on an existing key updates the value and counts as an access. A new key resets the minimum frequency to one, since it is by definition the least used. Capacity zero must be handled by ignoring puts. Frequency counters can grow unbounded, so some designs age them periodically.` },
      { title: `Concurrency`, body: `Every get mutates internal structure, so even reads need exclusion; a single lock around operations is simplest. Sharding keys into several independent caches (each with its own lock) reduces contention at the cost of per-shard rather than global eviction decisions.` }],
    tradeoffs: [`LFU keeps hot items but suffers from stale popular keys; LRU adapts faster`, `Single lock vs sharded caches`, `Exact LFU vs approximate counters such as a count-min sketch`],
    followUps: [`How would you add frequency aging so old popular keys fade?`, `How would you add TTL on top of LFU?`, `Why do production caches like TinyLFU use a sketch?`],
    twists: [{ text: `A key was hugely popular last week and is never read now.`, hint: `Add decay or periodic halving of counters so frequency reflects recent use.` }],
    code: { lang: `ts`, code: `class LFUCache {
  private values = new Map<number, number>();
  private freqs = new Map<number, number>();
  private buckets = new Map<number, Set<number>>(); // freq -> keys in insertion order
  private minFreq = 0;
  constructor(private capacity: number) {}
  private bump(key: number) {
    const f = this.freqs.get(key)!;
    const set = this.buckets.get(f)!;
    set.delete(key);
    if (set.size === 0) { this.buckets.delete(f); if (this.minFreq === f) this.minFreq = f + 1; }
    this.freqs.set(key, f + 1);
    if (!this.buckets.has(f + 1)) this.buckets.set(f + 1, new Set());
    this.buckets.get(f + 1)!.add(key);
  }
  get(key: number): number {
    if (!this.values.has(key)) return -1;
    this.bump(key);
    return this.values.get(key)!;
  }
  put(key: number, value: number) {
    if (this.capacity === 0) return;
    if (this.values.has(key)) { this.values.set(key, value); this.bump(key); return; }
    if (this.values.size >= this.capacity) {
      const victim = this.buckets.get(this.minFreq)!.values().next().value as number;
      this.buckets.get(this.minFreq)!.delete(victim);
      this.values.delete(victim); this.freqs.delete(victim);
    }
    this.values.set(key, value); this.freqs.set(key, 1);
    if (!this.buckets.has(1)) this.buckets.set(1, new Set());
    this.buckets.get(1)!.add(key);
    this.minFreq = 1;
  }
}` } }),

  lld({ category, slug: `task-queue-lld`, title: `Design a Task Queue (LLD)`, difficulty: `Medium`, companies: [`Celery`, `Sidekiq`, `Amazon`, `Uber`], tags: [`queue`, `workers`, `retries`, `visibility-timeout`],
    summary: `Design a background job queue with priorities, delayed jobs, worker leases and retries so a crashed worker never loses a task.`,
    functional: [`Enqueue tasks with priority and optional delay`, `Workers pull, process and acknowledge`, `Retry with backoff and move to a dead-letter queue`, `Query task status`],
    nonFunctional: [`At-least-once execution`, `A task is leased to one worker at a time`, `Handlers idempotent by design`],
    patterns: [`Producer-Consumer`, `Command (task)`, `State (task lifecycle)`, `Strategy (retry policy)`],
    diagram: `classDiagram
  class TaskQueue {
    +enqueue(task, options)
    +lease(workerId, ttl)
    +ack(taskId)
    +nack(taskId)
  }
  class Task {
    id
    payload
    priority
    attempts
    state
    runAt
  }
  class Worker {
    +run()
  }
  class Handler {
    <<interface>>
    +handle(payload)
  }
  class RetryPolicy {
    <<interface>>
    +nextDelay(attempt)
  }
  class DeadLetterQueue {
    +add(task)
  }
  class LeaseReaper {
    +reclaimExpired()
  }
  TaskQueue o-- Task
  Worker --> TaskQueue
  Worker --> Handler
  TaskQueue --> RetryPolicy
  TaskQueue --> DeadLetterQueue
  LeaseReaper --> TaskQueue`,
    deepDives: [
      { title: `Leases and crash safety`, body: `Leasing marks a task In-Flight with an expiry rather than removing it. If the worker acks, the task is deleted; if the lease expires, a reaper returns it to Ready so another worker retries. This gives at-least-once delivery, so handlers must be idempotent, for example by keying side effects on the task id.` },
      { title: `Priority and delay`, body: `Ready tasks live in a heap ordered by priority then enqueue time; delayed tasks sit in a second heap ordered by runAt and move to ready when due. A single timer wakes at the earliest runAt instead of polling.` },
      { title: `Retries and poison tasks`, body: `Retry policy computes exponential backoff with jitter and a max attempts cap; after the cap the task goes to a dead-letter queue with its last error for inspection and manual replay. This prevents a poison task from blocking the queue forever.` }],
    tradeoffs: [`At-least-once with idempotency vs at-most-once with possible loss`, `Short lease (fast recovery) vs long lease (no duplicate runs on slow tasks)`, `Strict priority vs weighted fairness to avoid starvation`],
    followUps: [`How would you extend a lease for long-running tasks?`, `How would you add exactly-once-effect semantics?`, `How would you scale across many queue servers?`],
    code: { lang: `ts`, code: `interface Task { id: string; payload: string; priority: number; attempts: number; runAt: number }
class TaskQueue {
  private ready: Task[] = [];
  private delayed: Task[] = [];
  private leased = new Map<string, { task: Task; expires: number }>();
  constructor(private maxAttempts = 5) {}
  enqueue(t: Task) {
    (t.runAt > Date.now() ? this.delayed : this.ready).push(t);
    this.ready.sort((a, b) => b.priority - a.priority);
  }
  lease(ttlMs: number): Task | undefined {
    this.promote();
    const t = this.ready.shift();
    if (t) this.leased.set(t.id, { task: t, expires: Date.now() + ttlMs });
    return t;
  }
  ack(id: string) { this.leased.delete(id); }
  nack(id: string) {
    const l = this.leased.get(id);
    if (!l) return;
    this.leased.delete(id);
    l.task.attempts++;
    if (l.task.attempts >= this.maxAttempts) return; // would go to the dead-letter queue
    l.task.runAt = Date.now() + 2 ** l.task.attempts * 1000;
    this.delayed.push(l.task);
  }
  private promote() {
    const now = Date.now();
    this.leased.forEach((l, id) => { if (l.expires < now) { this.leased.delete(id); this.ready.push(l.task); } });
    this.delayed = this.delayed.filter(t => (t.runAt <= now ? (this.ready.push(t), false) : true));
    this.ready.sort((a, b) => b.priority - a.priority);
  }
}` } }),

  lld({ category, slug: `workflow-engine-lld`, title: `Design a Workflow Engine (LLD)`, difficulty: `Hard`, companies: [`Airflow`, `Temporal`, `Uber`, `Netflix`], tags: [`dag`, `state-machine`, `persistence`, `retries`],
    summary: `Design an engine that runs a DAG of steps with dependencies, retries and durable state so a crashed run resumes where it left off.`,
    functional: [`Define workflows as steps with dependencies`, `Execute steps in parallel when dependencies are met`, `Retry, timeout and compensate on failure`, `Persist state and resume after restart`],
    nonFunctional: [`Each step executes at least once with idempotent handlers`, `Cycles rejected at definition time`, `Execution state is durable and queryable`],
    patterns: [`State (step and run status)`, `Command (step)`, `Observer (events)`, `Saga (compensation)`],
    diagram: `classDiagram
  class WorkflowDefinition {
    steps
    +validate()
  }
  class Step {
    id
    dependsOn
    retryPolicy
    +execute(context)
    +compensate(context)
  }
  class WorkflowRun {
    id
    state
    stepStates
    context
  }
  class Scheduler {
    +readySteps(run)
    +tick()
  }
  class StepExecutor {
    <<interface>>
    +run(step, context)
  }
  class RunStore {
    <<interface>>
    +save(run)
    +load(runId)
  }
  WorkflowDefinition o-- Step
  WorkflowRun --> WorkflowDefinition
  Scheduler --> WorkflowRun
  Scheduler --> StepExecutor
  Scheduler --> RunStore`,
    deepDives: [
      { title: `Dependency scheduling`, body: `Validate the definition with a topological sort that rejects cycles and unknown dependencies. At runtime a step is ready when all dependencies are Succeeded; keep a count of unmet dependencies per step and decrement on completion, so finding ready steps is cheap. Independent branches run in parallel up to a concurrency limit.` },
      { title: `Durability and resume`, body: `Persist each step state transition before acting on it (Pending, Running, Succeeded, Failed) in the RunStore. On restart, the scheduler reloads runs, treats steps left Running as needing retry, and continues. Because a crash can occur after the side effect but before the save, handlers must be idempotent.` },
      { title: `Failure and compensation`, body: `Each step has retry policy and timeout; when retries are exhausted the run enters Failing and the saga runs compensations in reverse order of completed steps. Compensation steps are themselves retried, since leaving the system half-undone is worse than a failed run.` }],
    tradeoffs: [`Persist state per transition (safe, slower) vs checkpoints`, `Central scheduler vs decentralised workers pulling steps`, `Static DAG vs dynamic branching decided at runtime`],
    followUps: [`How would you support long waits such as waiting for human approval?`, `How would you version a workflow while runs are in flight?`, `How would you make the scheduler highly available?`],
    twists: [{ text: `A step succeeded but the engine crashed before recording it.`, hint: `The step will rerun on resume, so it must be idempotent; use the run id and step id as the idempotency key.` }],
    code: { lang: `ts`, code: `type Status = 'pending' | 'running' | 'succeeded' | 'failed';
interface Step { id: string; deps: string[]; run: (ctx: Record<string, unknown>) => Promise<void> }
class WorkflowRun {
  status = new Map<string, Status>();
  ctx: Record<string, unknown> = {};
  constructor(public steps: Step[]) { steps.forEach(s => this.status.set(s.id, 'pending')); }
  ready(): Step[] {
    return this.steps.filter(s => this.status.get(s.id) === 'pending' && s.deps.every(d => this.status.get(d) === 'succeeded'));
  }
  async execute(save: (r: WorkflowRun) => void) {
    while (true) {
      const batch = this.ready();
      if (batch.length === 0) break;
      batch.forEach(s => this.status.set(s.id, 'running'));
      save(this);
      await Promise.all(batch.map(async s => {
        try { await s.run(this.ctx); this.status.set(s.id, 'succeeded'); }
        catch { this.status.set(s.id, 'failed'); }
      }));
      save(this);
      if ([...this.status.values()].includes('failed')) break;
    }
  }
}` } }),

  lld({ category, slug: `dependency-injection-lld`, title: `Design a Dependency Injection Container (LLD)`, difficulty: `Hard`, companies: [`Google`, `Spring`, `Microsoft`, `JetBrains`], tags: [`ioc`, `lifecycle`, `graph`, `factory-pattern`],
    summary: `Build a small IoC container that registers providers, resolves dependency graphs with scopes, and detects cycles and missing bindings.`,
    functional: [`Register bindings from a token to a class or factory`, `Resolve an instance with its transitive dependencies`, `Support singleton and transient lifetimes`, `Detect circular and missing dependencies with clear errors`],
    nonFunctional: [`Resolution is deterministic and fast after warm-up`, `Singletons created exactly once even under concurrency`, `Container usable in tests with overrides`],
    patterns: [`Factory`, `Registry`, `Singleton (scoped)`, `Builder (module configuration)`],
    diagram: `classDiagram
  class Container {
    bindings
    +register(token, provider, scope)
    +resolve(token)
    +createChild()
  }
  class Binding {
    token
    provider
    scope
  }
  class Provider {
    <<interface>>
    +create(container)
  }
  class ClassProvider
  class FactoryProvider
  class Scope {
    <<interface>>
    +get(binding, create)
  }
  class SingletonScope
  class TransientScope
  class ResolutionContext {
    stack
  }
  Container o-- Binding
  Binding --> Provider
  Provider <|.. ClassProvider
  Provider <|.. FactoryProvider
  Binding --> Scope
  Scope <|.. SingletonScope
  Scope <|.. TransientScope
  Container --> ResolutionContext`,
    deepDives: [
      { title: `Resolution and cycle detection`, body: `Resolving a token pushes it on a resolution stack, resolves each declared dependency recursively, then pops. If a token appears twice on the stack the container throws an error showing the full path (A to B to C to A), which is far more useful than a stack overflow. Missing bindings fail with the requesting class and parameter name.` },
      { title: `Scopes and lifetimes`, body: `A Scope decides whether to reuse an instance: singleton caches it in the binding, transient always calls the provider, and request scope caches per child container. Capturing a shorter-lived dependency inside a longer-lived one (a transient inside a singleton) is a known pitfall; the container can validate lifetimes at startup and warn.` },
      { title: `Concurrency and testing`, body: `Singleton creation uses a per-binding lazy initialiser (or promise) so two threads racing still build one instance. Child containers inherit parent bindings and can override them, which lets tests replace a database client with a fake without touching production registrations.` }],
    tradeoffs: [`Constructor injection (explicit, testable) vs field injection (terse, hidden)`, `Reflection and decorators vs explicit registration`, `Fail fast graph validation at startup vs lazy errors at first use`],
    followUps: [`How would you support circular dependencies with lazy proxies?`, `How would you handle disposal of resources at scope end?`, `How would you add named or multiple bindings for one interface?`],
    code: { lang: `ts`, code: `type Token = string;
type Factory = (c: Container) => unknown;
interface Binding { factory: Factory; singleton: boolean; instance?: unknown; built?: boolean }
class Container {
  private bindings = new Map<Token, Binding>();
  constructor(private parent?: Container) {}
  register(token: Token, factory: Factory, singleton = false) {
    this.bindings.set(token, { factory, singleton });
    return this;
  }
  createChild() { return new Container(this); }
  private find(token: Token): Binding | undefined {
    return this.bindings.get(token) ?? this.parent?.find(token);
  }
  resolve<T>(token: Token, stack: Token[] = []): T {
    if (stack.includes(token)) throw new Error('cycle: ' + [...stack, token].join(' -> '));
    const b = this.find(token);
    if (!b) throw new Error('no binding for ' + token);
    if (b.singleton && b.built) return b.instance as T;
    const scoped = new Proxy(this, { get: (t, p) => (p === 'resolve' ? (k: Token) => t.resolve(k, [...stack, token]) : (t as any)[p]) });
    const value = b.factory(scoped as Container);
    if (b.singleton) { b.instance = value; b.built = true; }
    return value as T;
  }
}` } }),
];
