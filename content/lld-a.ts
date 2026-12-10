import { lld } from './helpers';

export const lldA = [
  lld({
    slug: 'parking-lot', title: 'Design a Parking Lot', difficulty: 'Easy', companies: ['Amazon', 'Microsoft', 'Uber'], tags: ['oop', 'strategy', 'factory'],
    summary: 'Model multi-level parking with vehicle types, ticketing, pricing and spot allocation.',
    functional: ['Park/unpark vehicles', 'Multiple vehicle & spot types', 'Issue ticket, compute fee', 'Display availability'],
    nonFunctional: ['Extensible pricing & allocation strategies', 'Thread-safe allocation'],
    patterns: ['Strategy (pricing, spot allocation)', 'Factory (vehicles)', 'Singleton (ParkingLot)'],
    diagram: `classDiagram
  class ParkingLot { +park(Vehicle) Ticket +unpark(Ticket) Receipt }
  class Level { +findSpot(VehicleType) Spot }
  class Spot { id; type; occupied }
  class Vehicle { plate; type }
  class Ticket { id; spot; entryTime }
  class PricingStrategy { <<interface>> +compute(Ticket) Money }
  class SpotAllocator { <<interface>> +allocate(VehicleType) Spot }
  ParkingLot "1" o-- "*" Level
  Level "1" o-- "*" Spot
  ParkingLot --> PricingStrategy
  ParkingLot --> SpotAllocator
  Ticket --> Spot
  Ticket --> Vehicle`,
    deepDives: [{ title: 'Concurrency', body: 'Two cars must not get the same spot: make allocate+mark-occupied atomic (lock per level or CAS on spot).' }, { title: 'Extensibility', body: 'Add EV charging spots via new SpotType and allocator without touching ParkingLot.' }],
    tradeoffs: ['Nearest-to-entrance vs fill-lowest-level allocation', 'In-memory vs persisted state'], followUps: ['Add reservations?', 'Payment integration?'],
    code: { lang: 'ts', code: `enum VehicleType { Bike, Car, Truck }
class Spot { constructor(public id: string, public type: VehicleType, public occupied = false) {} }
interface PricingStrategy { compute(entry: Date, exit: Date, t: VehicleType): number }
class HourlyPricing implements PricingStrategy {
  constructor(private rates: Record<VehicleType, number>) {}
  compute(entry: Date, exit: Date, t: VehicleType) {
    const hours = Math.ceil((+exit - +entry) / 3.6e6);
    return hours * this.rates[t];
  }
}
class Ticket { constructor(public id: string, public spot: Spot, public type: VehicleType, public entry = new Date()) {} }
class ParkingLot {
  private tickets = new Map<string, Ticket>();
  constructor(private spots: Spot[], private pricing: PricingStrategy) {}
  park(plate: string, type: VehicleType): Ticket {
    const spot = this.spots.find(s => !s.occupied && s.type === type);
    if (!spot) throw new Error('Lot full');
    spot.occupied = true;
    const t = new Ticket(plate + '-' + Date.now(), spot, type);
    this.tickets.set(t.id, t);
    return t;
  }
  unpark(id: string): number {
    const t = this.tickets.get(id)!;
    t.spot.occupied = false;
    this.tickets.delete(id);
    return this.pricing.compute(t.entry, new Date(), t.type);
  }
}` },
  }),
  lld({
    slug: 'lru-cache', title: 'Design an LRU Cache', difficulty: 'Medium', companies: ['Amazon', 'Google', 'Meta', 'Microsoft'], tags: ['data-structures', 'hashmap', 'linked-list'],
    summary: 'O(1) get/put cache with least-recently-used eviction.',
    functional: ['get(key)', 'put(key, value)', 'Evict LRU at capacity'], nonFunctional: ['O(1) operations', 'Thread-safe variant', 'Pluggable eviction policy'],
    patterns: ['Strategy (eviction policy)', 'Decorator (thread-safety)'],
    diagram: `classDiagram
  class Cache { <<interface>> +get(k) +put(k,v) }
  class LRUCache { -capacity; -map; -list }
  class Node { key; value; prev; next }
  Cache <|.. LRUCache
  LRUCache o-- Node`,
    deepDives: [{ title: 'Structure', body: 'HashMap<key, Node> + doubly linked list. On access move node to head; on overflow remove tail. Sentinel head/tail nodes remove edge cases.' }, { title: 'Concurrency', body: 'Coarse lock is simplest; for scale use striped locks/segments or approximate LRU (CLOCK) to avoid contention on list head.' }],
    tradeoffs: ['LRU vs LFU vs TinyLFU', 'Lock granularity'], followUps: ['Add TTL?', 'Make it distributed?'],
    code: { lang: 'ts', code: `class LRUCache<K, V> {
  private map = new Map<K, V>(); // Map preserves insertion order
  constructor(private capacity: number) {}
  get(key: K): V | undefined {
    if (!this.map.has(key)) return undefined;
    const v = this.map.get(key)!;
    this.map.delete(key); this.map.set(key, v); // mark most recent
    return v;
  }
  put(key: K, value: V) {
    if (this.map.has(key)) this.map.delete(key);
    else if (this.map.size >= this.capacity) {
      const oldest = this.map.keys().next().value as K;
      this.map.delete(oldest);
    }
    this.map.set(key, value);
  }
}` },
  }),
  lld({
    slug: 'elevator-system', title: 'Design an Elevator System', difficulty: 'Medium', companies: ['Amazon', 'Microsoft', 'Goldman Sachs'], tags: ['state-machine', 'scheduling', 'observer'],
    summary: 'Control multiple elevators serving floor requests with an efficient scheduling policy.',
    functional: ['Hall calls (up/down) & cabin calls', 'Dispatch to best elevator', 'Doors, direction, status'], nonFunctional: ['Minimize wait', 'Safe state transitions', 'Extensible scheduling'],
    patterns: ['State (Idle/Moving/DoorOpen)', 'Strategy (dispatch)', 'Observer (display panels)'],
    diagram: `classDiagram
  class ElevatorController { +request(floor, dir) +step() }
  class Elevator { id; floor; direction; state; stops }
  class DispatchStrategy { <<interface>> +pick(elevators, req) Elevator }
  class ElevatorState { <<interface>> +handle(e) }
  ElevatorController o-- Elevator
  ElevatorController --> DispatchStrategy
  Elevator --> ElevatorState
  ElevatorState <|.. Idle
  ElevatorState <|.. Moving
  ElevatorState <|.. DoorOpen`,
    deepDives: [{ title: 'SCAN scheduling', body: 'Continue in current direction serving stops en route, then reverse (like disk SCAN). Dispatch picks elevator with lowest cost = distance + pending stops, preferring same direction.' }, { title: 'Safety', body: 'Overweight, door obstruction, emergency stop as states with guarded transitions.' }],
    tradeoffs: ['Nearest-car vs SCAN vs zoning', 'Centralized vs per-elevator logic'], followUps: ['Peak-hour modes?', 'Express elevators?'],
  }),
  lld({
    slug: 'splitwise', title: 'Design Splitwise', difficulty: 'Medium', companies: ['Uber', 'Flipkart', 'Atlassian', 'Google'], tags: ['graph', 'debt-simplification', 'strategy'],
    summary: 'Track shared expenses among groups and simplify who owes whom.',
    functional: ['Add expense (equal/exact/percent split)', 'Balances per user', 'Simplify debts', 'Groups'], nonFunctional: ['Correct money math (integer cents)', 'Extensible split types'],
    patterns: ['Strategy (split types)', 'Factory (split creation)', 'Observer (notifications)'],
    diagram: `classDiagram
  class ExpenseService { +addExpense(e) +balances(user) }
  class Expense { id; paidBy; amount; splits }
  class SplitStrategy { <<interface>> +split(amount, users) Map }
  class BalanceSheet { +apply(expense) +simplify() }
  SplitStrategy <|.. EqualSplit
  SplitStrategy <|.. ExactSplit
  SplitStrategy <|.. PercentSplit
  ExpenseService --> BalanceSheet
  Expense --> SplitStrategy`,
    deepDives: [{ title: 'Simplify debts', body: 'Compute net balance per person; repeatedly match max creditor with max debtor using two heaps to minimize transactions (greedy; exact minimum is NP-hard).' }, { title: 'Money', body: 'Store integer minor units; distribute remainder cents deterministically.' }],
    tradeoffs: ['Store expenses vs materialized balances'], followUps: ['Multi-currency?', 'Recurring expenses?'],
    code: { lang: 'ts', code: `function simplify(net: Map<string, number>) {
  const cr: [string, number][] = [], db: [string, number][] = [];
  net.forEach((v, k) => (v > 0 ? cr : db).push([k, Math.abs(v)]));
  const out: string[] = [];
  cr.sort((a, b) => b[1] - a[1]); db.sort((a, b) => b[1] - a[1]);
  let i = 0, j = 0;
  while (i < cr.length && j < db.length) {
    const amt = Math.min(cr[i][1], db[j][1]);
    out.push(db[j][0] + ' pays ' + cr[i][0] + ' ' + amt);
    cr[i][1] -= amt; db[j][1] -= amt;
    if (!cr[i][1]) i++; if (!db[j][1]) j++;
  }
  return out;
}` },
  }),
  lld({
    slug: 'tic-tac-toe', title: 'Design Tic-Tac-Toe (N×N)', difficulty: 'Easy', companies: ['Amazon', 'Microsoft'], tags: ['oop', 'o1-win-check'],
    summary: 'Two-player game with O(1) win detection and extensible players.',
    functional: ['Make moves', 'Detect win/draw', 'N×N board'], nonFunctional: ['O(1) per move', 'Extensible to AI players'],
    patterns: ['Strategy (player type)', 'State (game status)'],
    diagram: `classDiagram
  class Game { +move(r,c) Status }
  class Board { size; cells; rows; cols; diag; anti }
  class Player { <<interface>> +nextMove() Move }
  Player <|.. HumanPlayer
  Player <|.. BotPlayer
  Game o-- Board
  Game o-- Player`,
    deepDives: [{ title: 'O(1) win check', body: 'Keep counters per row, column and both diagonals, +1 for X and −1 for O; a counter reaching ±N means a win.' }],
    tradeoffs: ['Counters vs scanning'], followUps: ['Undo?', 'Minimax bot?'],
  }),
  lld({
    slug: 'vending-machine', title: 'Design a Vending Machine', difficulty: 'Easy', companies: ['Amazon', 'Walmart'], tags: ['state-pattern', 'inventory'],
    summary: 'State-machine driven machine handling coins, selection, dispensing and change.',
    functional: ['Insert money', 'Select product', 'Dispense & change', 'Refund/cancel', 'Restock'], nonFunctional: ['Valid transitions only', 'Accurate change'],
    patterns: ['State', 'Strategy (change-making)'],
    diagram: `stateDiagram-v2
  [*] --> Idle
  Idle --> HasMoney: insertCoin
  HasMoney --> HasMoney: insertCoin
  HasMoney --> Dispensing: select
  HasMoney --> Idle: cancel
  Dispensing --> Idle: done`,
    deepDives: [{ title: 'Change making', body: 'Greedy works for canonical coin systems; use DP otherwise. Handle inability to give exact change.' }],
    tradeoffs: ['State pattern vs enum switch'], followUps: ['Cashless payments?', 'Remote monitoring?'],
  }),
  lld({
    slug: 'atm', title: 'Design an ATM', difficulty: 'Medium', companies: ['Amazon', 'JP Morgan', 'Goldman Sachs'], tags: ['state-pattern', 'chain-of-responsibility'],
    summary: 'Card auth, balance, withdrawal with cash-dispense denominations.',
    functional: ['Insert card & PIN', 'Balance', 'Withdraw', 'Deposit'], nonFunctional: ['Security', 'Atomic transactions', 'Cash inventory'],
    patterns: ['State', 'Chain of Responsibility (denomination dispensers)', 'Facade (bank API)'],
    diagram: `classDiagram
  class ATM { state; cashInventory }
  class ATMState { <<interface>> }
  class BankService { <<interface>> +authorize() +debit() }
  class CashDispenser { next; denom; +dispense(amt) }
  ATM --> ATMState
  ATM --> BankService
  ATM --> CashDispenser
  CashDispenser --> CashDispenser`,
    deepDives: [{ title: 'Dispense chain', body: '2000 → 500 → 200 → 100 handlers each dispense as many notes as they can then pass remainder.' }, { title: 'Atomicity', body: 'Debit account before dispensing; reverse via compensating transaction if dispense fails.' }],
    tradeoffs: ['Debit-first vs dispense-first'], followUps: ['Daily limits?', 'Network failure handling?'],
  }),
  lld({
    slug: 'library-management', title: 'Design a Library Management System', difficulty: 'Easy', companies: ['Amazon', 'Microsoft', 'Infosys'], tags: ['oop', 'observer'],
    summary: 'Catalog, members, checkout/return, holds and fines.',
    functional: ['Search catalog', 'Checkout/return', 'Reservations', 'Fines'], nonFunctional: ['Consistency of copies', 'Extensible fine rules'],
    patterns: ['Observer (hold notifications)', 'Strategy (fine calculation)'],
    diagram: `classDiagram
  class Book { isbn; title }
  class BookItem { barcode; status }
  class Member { id; loans }
  class Loan { item; member; due }
  class Library { +checkout() +return() +search() }
  Book "1" o-- "*" BookItem
  Member "1" o-- "*" Loan
  Loan --> BookItem
  Library --> Member`,
    deepDives: [{ title: 'Book vs BookItem', body: 'Separate the abstract title from physical copies so availability is per copy.' }],
    tradeoffs: ['Eager vs lazy fine computing'], followUps: ['Digital lending?'],
  }),
  lld({
    slug: 'bookmyshow-lld', title: 'Design BookMyShow (Class Design)', difficulty: 'Medium', companies: ['Flipkart', 'Amazon', 'Uber'], tags: ['concurrency', 'locking'],
    summary: 'Cinema/shows/seats data model with safe concurrent seat selection.',
    functional: ['Browse movies/shows', 'Select seats', 'Lock & pay', 'Cancel'], nonFunctional: ['No double booking', 'Seat lock timeout'],
    patterns: ['State (SeatStatus)', 'Observer (lock expiry)'],
    diagram: `classDiagram
  class Theatre { screens }
  class Screen { seats }
  class Show { movie; screen; time }
  class ShowSeat { seat; status; lockedUntil }
  class Booking { user; showSeats; payment }
  Theatre o-- Screen
  Show --> Screen
  Show o-- ShowSeat
  Booking --> ShowSeat`,
    deepDives: [{ title: 'Seat locking', body: 'Atomic transition AVAILABLE → LOCKED(user, expiry) using compare-and-set; a sweeper (or lazy check) frees expired locks.' }],
    tradeoffs: ['Optimistic vs pessimistic locking'], followUps: ['Dynamic pricing?', 'Group bookings?'],
  }),
  lld({
    slug: 'rate-limiter-lld', title: 'Design a Rate Limiter (Code)', difficulty: 'Medium', companies: ['Stripe', 'Uber', 'Atlassian'], tags: ['token-bucket', 'strategy', 'thread-safety'],
    summary: 'In-process pluggable rate limiter library with multiple algorithms.',
    functional: ['allow(key)', 'Multiple algorithms', 'Per-key config'], nonFunctional: ['Thread-safe', 'O(1) time per call', 'Memory cleanup of idle keys'],
    patterns: ['Strategy', 'Factory'],
    diagram: `classDiagram
  class RateLimiter { <<interface>> +allow(key) bool }
  RateLimiter <|.. TokenBucket
  RateLimiter <|.. SlidingWindowCounter
  RateLimiter <|.. FixedWindow
  class LimiterFactory { +create(config) RateLimiter }`,
    deepDives: [{ title: 'Token bucket math', body: 'tokens = min(cap, tokens + elapsed × rate); allow if tokens ≥ 1, then decrement. Lazy refill avoids timers.' }],
    tradeoffs: ['Burst tolerance vs smoothness'], followUps: ['Distribute it?'],
    code: { lang: 'ts', code: `class TokenBucket {
  private tokens: number; private last = Date.now();
  constructor(private cap: number, private ratePerSec: number) { this.tokens = cap; }
  allow(cost = 1): boolean {
    const now = Date.now();
    this.tokens = Math.min(this.cap, this.tokens + ((now - this.last) / 1000) * this.ratePerSec);
    this.last = now;
    if (this.tokens >= cost) { this.tokens -= cost; return true; }
    return false;
  }
}` },
  }),
  lld({
    slug: 'pub-sub', title: 'Design an In-Memory Pub/Sub', difficulty: 'Medium', companies: ['Google', 'Atlassian', 'Uber'], tags: ['observer', 'concurrency', 'queues'],
    summary: 'Topics, publishers, subscribers with async delivery and backpressure.',
    functional: ['Create topic', 'Publish', 'Subscribe/unsubscribe', 'Ordered delivery per subscriber'], nonFunctional: ['Slow subscribers do not block others', 'Thread-safe'],
    patterns: ['Observer', 'Producer–Consumer'],
    diagram: `classDiagram
  class Broker { topics; +publish(t,m) +subscribe(t,s) }
  class Topic { name; subscribers }
  class Subscriber { <<interface>> +onMessage(m) }
  class SubscriberWorker { queue; thread }
  Broker o-- Topic
  Topic o-- SubscriberWorker
  SubscriberWorker --> Subscriber`,
    deepDives: [{ title: 'Isolation', body: 'Per-subscriber bounded queue + worker thread; apply backpressure policy (block, drop oldest, DLQ).' }],
    tradeoffs: ['Push vs pull', 'Bounded vs unbounded queues'], followUps: ['Persistence & replay?'],
  }),
  lld({
    slug: 'logger-framework', title: 'Design a Logging Framework', difficulty: 'Medium', companies: ['Amazon', 'Atlassian', 'Microsoft'], tags: ['chain-of-responsibility', 'singleton', 'async'],
    summary: 'Log levels, appenders (console/file/remote), formatting and async buffering.',
    functional: ['Log levels', 'Multiple appenders', 'Formatters'], nonFunctional: ['Non-blocking', 'Thread-safe', 'Config at runtime'],
    patterns: ['Chain of Responsibility', 'Strategy (formatter)', 'Singleton/Registry'],
    diagram: `classDiagram
  class Logger { level; +log(level,msg) }
  class Appender { <<interface>> +append(e) }
  class Formatter { <<interface>> +format(e) }
  Appender <|.. ConsoleAppender
  Appender <|.. FileAppender
  Appender <|.. AsyncAppender
  Logger o-- Appender
  Appender --> Formatter`,
    deepDives: [{ title: 'Async', body: 'AsyncAppender decorates others with a bounded ring buffer and background flusher.' }],
    tradeoffs: ['Drop vs block on overflow'], followUps: ['Log rotation?'],
  }),
  lld({
    slug: 'chess', title: 'Design Chess', difficulty: 'Hard', companies: ['Amazon', 'Microsoft', 'Google'], tags: ['polymorphism', 'rules-engine', 'command'],
    summary: 'Board, pieces with movement rules, check/checkmate and move history.',
    functional: ['Move validation per piece', 'Check/checkmate/stalemate', 'Castling, en passant, promotion', 'Undo'], nonFunctional: ['Extensible rules', 'Testable'],
    patterns: ['Polymorphism (Piece.getMoves)', 'Command (Move + undo)', 'Memento'],
    diagram: `classDiagram
  class Game { board; turn; history; +move(from,to) }
  class Board { cells }
  class Piece { <<abstract>> color; +moves(board) }
  Piece <|-- King
  Piece <|-- Queen
  Piece <|-- Rook
  Piece <|-- Bishop
  Piece <|-- Knight
  Piece <|-- Pawn
  Game o-- Board
  Game o-- Move`,
    deepDives: [{ title: 'Legality', body: 'Generate pseudo-legal moves per piece, then filter those leaving own king in check by simulating on the board.' }],
    tradeoffs: ['Mailbox vs bitboards'], followUps: ['AI engine?', 'PGN import?'],
  }),
  lld({
    slug: 'snake-and-ladder', title: 'Design Snake and Ladder', difficulty: 'Easy', companies: ['Flipkart', 'Amazon'], tags: ['oop', 'game'],
    summary: 'Board with jumps, dice, and multiple players.',
    functional: ['Roll dice', 'Apply snakes/ladders', 'Detect winner'], nonFunctional: ['Configurable board and dice'],
    patterns: ['Strategy (dice)', 'Factory (board)'],
    diagram: `classDiagram
  class Game { players; board; dice; +play() }
  class Board { size; jumps }
  class Dice { <<interface>> +roll() int }
  Game o-- Board
  Game --> Dice
  Dice <|.. NormalDice`,
    deepDives: [{ title: 'Jumps map', body: 'Store snakes and ladders in one Map<start,end>; resolve repeatedly until no jump applies.' }],
    tradeoffs: ['Exact-100 rule variant'], followUps: ['Multiple dice?'],
  }),
  lld({
    slug: 'food-ordering-lld', title: 'Design a Food Ordering App (Class Design)', difficulty: 'Medium', companies: ['Swiggy', 'Zomato', 'Uber'], tags: ['state', 'strategy', 'observer'],
    summary: 'Restaurants, menus, cart, orders, payments and delivery assignment.',
    functional: ['Menu browsing', 'Cart & order', 'Payment', 'Delivery assignment', 'Order tracking'], nonFunctional: ['Extensible discounts & payment methods'],
    patterns: ['State (order)', 'Strategy (payment, discount)', 'Observer (status updates)'],
    diagram: `classDiagram
  class Restaurant { menu }
  class Cart { items; +total() }
  class Order { state; items; +advance() }
  class PaymentStrategy { <<interface>> +pay(amt) }
  class DiscountStrategy { <<interface>> +apply(cart) }
  Cart --> DiscountStrategy
  Order --> PaymentStrategy
  Order --> DeliveryAgent
  Restaurant o-- MenuItem`,
    deepDives: [{ title: 'Order state', body: 'Explicit allowed transitions prevent illegal jumps (e.g. DELIVERED → PREPARING).' }],
    tradeoffs: ['Inheritance vs composition for discounts'], followUps: ['Coupons stacking?'],
  }),
  lld({
    slug: 'hotel-booking', title: 'Design a Hotel Booking System', difficulty: 'Medium', companies: ['Booking.com', 'Airbnb', 'Expedia'], tags: ['availability', 'date-ranges', 'concurrency'],
    summary: 'Rooms, reservations over date ranges, pricing and cancellations.',
    functional: ['Search availability', 'Reserve', 'Cancel & refund policy'], nonFunctional: ['No overlapping reservations per room'],
    patterns: ['Strategy (pricing, cancellation)', 'Builder (Reservation)'],
    diagram: `classDiagram
  class Hotel { rooms }
  class Room { id; type; rate }
  class Reservation { room; guest; from; to; status }
  class CancellationPolicy { <<interface>> +refund(res) }
  Hotel o-- Room
  Reservation --> Room
  Reservation --> CancellationPolicy`,
    deepDives: [{ title: 'Overlap check', body: 'Two ranges [a,b) and [c,d) overlap iff a<d and c<b. Enforce in a transaction or with an exclusion constraint.' }],
    tradeoffs: ['Date table vs interval tree'], followUps: ['Overbooking policy?'],
  }),
  lld({
    slug: 'ride-sharing-lld', title: 'Design Ride Sharing (Class Design)', difficulty: 'Medium', companies: ['Uber', 'Ola', 'Lyft'], tags: ['strategy', 'state', 'observer'],
    summary: 'Rider/driver models, matching strategies, trip lifecycle and fare calculation.',
    functional: ['Request trip', 'Match driver', 'Trip lifecycle', 'Fare & rating'], nonFunctional: ['Pluggable matching/pricing'],
    patterns: ['Strategy (matching, pricing)', 'State (Trip)', 'Observer'],
    diagram: `classDiagram
  class TripService { +request() +complete() }
  class MatchingStrategy { <<interface>> +match(req, drivers) Driver }
  class PricingStrategy { <<interface>> +fare(trip) Money }
  class Trip { state; rider; driver }
  TripService --> MatchingStrategy
  TripService --> PricingStrategy
  TripService --> Trip`,
    deepDives: [{ title: 'Driver lock', body: 'Mark driver OFFERED atomically to avoid double offers.' }],
    tradeoffs: ['Nearest vs highest-rated matching'], followUps: ['Pool rides?'],
  }),
  lld({
    slug: 'file-system', title: 'Design an In-Memory File System', difficulty: 'Medium', companies: ['Amazon', 'Google', 'Microsoft'], tags: ['composite', 'trie', 'tree'],
    summary: 'Directories and files with ls, mkdir, create, read, delete, search.',
    functional: ['mkdir/ls/cd', 'create/read/write/delete', 'find by name/size'], nonFunctional: ['Path resolution efficiency', 'Extensible filters'],
    patterns: ['Composite', 'Visitor/Specification for search'],
    diagram: `classDiagram
  class FSNode { <<abstract>> name; parent }
  class File { content; size }
  class Directory { children }
  FSNode <|-- File
  FSNode <|-- Directory
  Directory o-- FSNode`,
    deepDives: [{ title: 'Composite', body: 'Directory and File share FSNode so size() and traversal treat them uniformly.' }],
    tradeoffs: ['Map children vs sorted list'], followUps: ['Permissions & symlinks?'],
  }),
  lld({
    slug: 'text-editor-undo-redo', title: 'Design a Text Editor with Undo/Redo', difficulty: 'Medium', companies: ['Microsoft', 'Atlassian', 'Google'], tags: ['command', 'memento', 'stacks'],
    summary: 'Edit operations with unlimited undo/redo using the Command pattern.',
    functional: ['Insert/delete', 'Undo/redo', 'Cursor'], nonFunctional: ['O(1) undo per op', 'Memory efficiency'],
    patterns: ['Command', 'Memento (snapshots)'],
    diagram: `classDiagram
  class Editor { doc; undo; redo; +execute(cmd) }
  class Command { <<interface>> +do() +undo() }
  Command <|.. InsertCmd
  Command <|.. DeleteCmd
  Editor o-- Command`,
    deepDives: [{ title: 'Stacks', body: 'Execute pushes to undo stack and clears redo; undo pops and pushes to redo. Coalesce consecutive typing into one command.' }, { title: 'Data structure', body: 'Gap buffer or rope for efficient edits.' }],
    tradeoffs: ['Command inverse vs snapshots'], followUps: ['Collaborative editing?'],
  }),
  lld({
    slug: 'cache-eviction-policies', title: 'Design a Cache with Pluggable Eviction', difficulty: 'Medium', companies: ['Amazon', 'Uber', 'Atlassian'], tags: ['strategy', 'lfu', 'lru', 'ttl'],
    summary: 'Generic cache supporting LRU, LFU, FIFO and TTL via strategies.',
    functional: ['get/put', 'Capacity', 'Switchable eviction', 'TTL'], nonFunctional: ['O(1) ops', 'Open/closed principle'],
    patterns: ['Strategy', 'Template'],
    diagram: `classDiagram
  class Cache { +get() +put() }
  class EvictionPolicy { <<interface>> +onAccess(k) +onInsert(k) +evict() K }
  EvictionPolicy <|.. LRUPolicy
  EvictionPolicy <|.. LFUPolicy
  EvictionPolicy <|.. FIFOPolicy
  Cache --> EvictionPolicy
  Cache --> Storage`,
    deepDives: [{ title: 'O(1) LFU', body: 'Map key→node plus frequency→doubly linked list, tracking minFreq; on access move node to freq+1 list.' }],
    tradeoffs: ['LFU pollution vs LRU scan-resistance'], followUps: ['Write-through vs write-back?'],
  }),
];
