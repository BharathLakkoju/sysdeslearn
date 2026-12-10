import { lld } from './helpers';

export const lldB = [
  lld({
    slug: 'connection-pool', title: 'Design a Connection Pool (concurrency)', difficulty: 'Medium', companies: ['Amazon', 'Uber', 'Atlassian'], tags: ['concurrency', 'blocking-queue', 'resource-management'],
    summary: 'Bounded pool of expensive connections with timeouts, health checks and safe release.',
    functional: ['acquire(timeout)', 'release(conn)', 'Max size, min idle', 'Validate and evict broken connections'], nonFunctional: ['Thread-safe', 'No leaks', 'Fairness under contention'],
    patterns: ['Object Pool', 'Factory', 'Proxy (auto-return on close)'],
    diagram: `classDiagram
  class Pool { -idle; -inUse; -max; +acquire(timeout) Conn; +release(c) }
  class ConnectionFactory { <<interface>> +create() Conn; +validate(c) bool }
  class Conn { +close() }
  class PooledConn { -real; -pool; +close() }
  Pool --> ConnectionFactory
  Pool o-- PooledConn
  PooledConn --> Conn`,
    deepDives: [{ title: 'Blocking acquire', body: 'Use a semaphore of size max for permits plus a queue of idle connections. acquire waits on the semaphore with a timeout, then takes an idle connection or creates a new one. release validates and returns it to the queue and releases the permit.' }, { title: 'Leaks and failure', body: 'Wrap connections in a proxy whose close() returns to the pool; track checkout stack traces to detect leaks; a background reaper evicts idle/broken connections.' }],
    tradeoffs: ['Fair vs. unfair queueing', 'Eager vs. lazy creation', 'Validation on borrow vs. on a timer'], followUps: ['How would you resize dynamically?', 'How do you handle fork/restart?'],
    code: { lang: 'ts', code: `class Semaphore {
  private waiters: (() => void)[] = [];
  constructor(private permits: number) {}
  async acquire(timeoutMs: number): Promise<void> {
    if (this.permits > 0) { this.permits--; return; }
    await new Promise<void>((res, rej) => {
      const t = setTimeout(() => { this.waiters = this.waiters.filter(w => w !== go); rej(new Error('timeout')); }, timeoutMs);
      const go = () => { clearTimeout(t); res(); };
      this.waiters.push(go);
    });
  }
  release() { const w = this.waiters.shift(); if (w) w(); else this.permits++; }
}
class Pool<C> {
  private idle: C[] = []; private sem: Semaphore;
  constructor(max: number, private create: () => Promise<C>, private valid: (c: C) => boolean) { this.sem = new Semaphore(max); }
  async acquire(timeoutMs = 1000): Promise<C> {
    await this.sem.acquire(timeoutMs);
    while (this.idle.length) { const c = this.idle.pop()!; if (this.valid(c)) return c; }
    try { return await this.create(); } catch (e) { this.sem.release(); throw e; }
  }
  release(c: C) { this.idle.push(c); this.sem.release(); }
}` },
  }),
  lld({
    slug: 'thread-pool', title: 'Design a Thread Pool / Executor', difficulty: 'Medium', companies: ['Google', 'Amazon', 'Microsoft'], tags: ['concurrency', 'producer-consumer', 'backpressure'],
    summary: 'Run submitted tasks on a fixed set of workers with a bounded queue, rejection policy and graceful shutdown.',
    functional: ['submit(task) → future', 'Fixed/min-max workers', 'Rejection policy', 'shutdown/await'], nonFunctional: ['Thread-safe', 'No lost tasks', 'Bounded memory'],
    patterns: ['Producer–Consumer', 'Command', 'Strategy (rejection policy)'],
    diagram: `classDiagram
  class Executor { <<interface>> +submit(task) Future }
  class ThreadPool { -queue; -workers; +submit(); +shutdown() }
  class Worker { +run() }
  class RejectionPolicy { <<interface>> +reject(task) }
  Executor <|.. ThreadPool
  ThreadPool o-- Worker
  ThreadPool --> RejectionPolicy`,
    deepDives: [{ title: 'Queue & backpressure', body: 'A bounded blocking queue protects memory. When full: caller-runs (natural backpressure), abort, discard-oldest, or block. Choose per workload.' }, { title: 'Shutdown', body: 'Graceful: stop accepting, drain queue, join workers with a deadline; poison pill per worker or a closed flag with notify-all.' }],
    tradeoffs: ['Unbounded queue (hides overload) vs. bounded (needs rejection)', 'Core/max sizing for IO vs. CPU work'], followUps: ['Work stealing?', 'Priority tasks?'],
  }),
  lld({
    slug: 'circuit-breaker', title: 'Design a Circuit Breaker', difficulty: 'Medium', companies: ['Netflix', 'Uber', 'Amazon'], tags: ['state-pattern', 'resilience', 'sliding-window'],
    summary: 'Stop calling a failing dependency, probe for recovery, and fail fast to protect the caller (and the dependency).',
    functional: ['Closed/Open/Half-open states', 'Failure-rate threshold over a window', 'Probe requests', 'Fallbacks'], nonFunctional: ['Thread-safe', 'Low overhead', 'Configurable per dependency'],
    patterns: ['State', 'Decorator', 'Strategy (window)'],
    diagram: `stateDiagram-v2
  [*] --> Closed
  Closed --> Open: failure rate above threshold
  Open --> HalfOpen: after cool-down
  HalfOpen --> Closed: probes succeed
  HalfOpen --> Open: a probe fails`,
    deepDives: [{ title: 'Window', body: 'Count failures in a rolling window (ring buffer of buckets). Require a minimum request volume before tripping to avoid noise.' }, { title: 'Half-open', body: 'Allow a few probes only; a single failure reopens. Add jitter to cool-down so many instances do not probe simultaneously, and pair with retry budgets to avoid a retry storm.' }],
    tradeoffs: ['Sensitivity vs. flapping', 'Per-host vs. per-service breakers'], followUps: ['Bulkheads?', 'How does it interact with load shedding?'],
    code: { lang: 'ts', code: `type State = 'closed' | 'open' | 'half';
class CircuitBreaker {
  private state: State = 'closed'; private fails = 0; private total = 0; private openedAt = 0; private probes = 0;
  constructor(private threshold = 0.5, private minCalls = 20, private coolMs = 5000, private maxProbes = 3) {}
  async call<T>(fn: () => Promise<T>, fallback: () => T): Promise<T> {
    if (this.state === 'open') {
      if (Date.now() - this.openedAt < this.coolMs) return fallback();
      this.state = 'half'; this.probes = 0;
    }
    if (this.state === 'half' && this.probes >= this.maxProbes) return fallback();
    if (this.state === 'half') this.probes++;
    try { const r = await fn(); this.record(true); return r; }
    catch { this.record(false); return fallback(); }
  }
  private record(ok: boolean) {
    if (this.state === 'half') { if (ok) { this.state = 'closed'; this.fails = this.total = 0; } else this.trip(); return; }
    this.total++; if (!ok) this.fails++;
    if (this.total >= this.minCalls && this.fails / this.total >= this.threshold) this.trip();
  }
  private trip() { this.state = 'open'; this.openedAt = Date.now(); }
}` },
  }),
  lld({
    slug: 'event-bus', title: 'Design an In-Process Event Bus', difficulty: 'Easy', companies: ['Atlassian', 'Google', 'Microsoft'], tags: ['observer', 'async', 'typing'],
    summary: 'Typed publish/subscribe inside a process with sync and async handlers and error isolation.',
    functional: ['subscribe(type, handler)', 'publish(event)', 'Unsubscribe', 'Async delivery'], nonFunctional: ['One bad handler must not break others', 'Ordering per subscriber'],
    patterns: ['Observer', 'Mediator'],
    diagram: `classDiagram
  class EventBus { +subscribe(type, h) Unsubscribe; +publish(e) }
  class Handler { <<interface>> +handle(e) }
  EventBus o-- Handler`,
    deepDives: [{ title: 'Isolation', body: 'Catch and log per-handler exceptions; run slow handlers on their own queues so they cannot stall publishers. Decide delivery semantics: at-most-once in memory, no replay.' }],
    tradeoffs: ['Sync (simple, ordered) vs. async (decoupled, harder to debug)'], followUps: ['Wildcard topics?', 'Dead-letter handling?'],
  }),
  lld({
    slug: 'priority-task-scheduler', title: 'Design a Priority Task Scheduler (delayed and recurring)', difficulty: 'Medium', companies: ['Amazon', 'Uber', 'Atlassian'], tags: ['heap', 'timers', 'concurrency'],
    summary: 'Schedule tasks to run at a time, with priorities and recurrence, using one or a few worker threads.',
    functional: ['schedule(task, runAt, priority)', 'Recurring tasks', 'Cancel', 'Run on worker pool'], nonFunctional: ['Efficient wakeup (no busy loop)', 'Thread-safe', 'Accurate timing'],
    patterns: ['Command', 'Producer–Consumer'],
    diagram: `classDiagram
  class Scheduler { -heap; +schedule(t) Handle; +cancel(h) }
  class ScheduledTask { runAt; priority; period; run() }
  class Worker { +loop() }
  Scheduler o-- ScheduledTask
  Scheduler --> Worker`,
    deepDives: [{ title: 'Min-heap by (runAt, priority)', body: 'A worker waits on a condition variable until the earliest task is due, using a timed wait. A new earlier task signals the condition to re-evaluate the wait.' }, { title: 'Recurring', body: 'After running, reinsert with next runAt (fixed-rate vs. fixed-delay), unless cancelled.' }],
    tradeoffs: ['Heap (log n) vs. timing wheel (O(1) for many timers)'], followUps: ['Persist tasks across restarts?', 'Distribute across nodes?'],
  }),
  lld({
    slug: 'in-memory-database', title: 'Design an In-Memory SQL-like Database', difficulty: 'Hard', companies: ['Google', 'Amazon', 'Snowflake', 'Databricks'], tags: ['indexes', 'parsing', 'transactions'],
    summary: 'Tables, typed columns, inserts, selects with predicates, indexes and simple transactions.',
    functional: ['CREATE TABLE', 'INSERT/UPDATE/DELETE', 'SELECT with WHERE/ORDER BY', 'Index on a column', 'BEGIN/COMMIT/ROLLBACK'], nonFunctional: ['Index-assisted queries', 'Extensible operators', 'Thread-safety'],
    patterns: ['Interpreter (expressions)', 'Strategy (index types)', 'Memento/undo log (rollback)'],
    diagram: `classDiagram
  class Database { tables; +execute(sql) ResultSet }
  class Table { schema; rows; indexes }
  class Index { <<interface>> +lookup(v); +range(a,b) }
  class QueryPlanner { +plan(query) Plan }
  class Expr { <<interface>> +eval(row) bool }
  Database o-- Table
  Table o-- Index
  Database --> QueryPlanner
  QueryPlanner --> Expr
  Index <|.. HashIndex
  Index <|.. TreeIndex`,
    deepDives: [{ title: 'Planning', body: 'If a WHERE equality hits an indexed column, use the index; otherwise full scan. Range predicates use an ordered index. Evaluate remaining predicates as filters.' }, { title: 'Transactions', body: 'Keep an undo log of row changes; rollback applies it in reverse. For concurrency add per-table read/write locks or MVCC versions.' }],
    tradeoffs: ['Row vs. column storage', 'Locking vs. MVCC'], followUps: ['Joins?', 'Persistence with a WAL?'],
  }),
  lld({
    slug: 'url-router', title: 'Design an HTTP URL Router', difficulty: 'Medium', companies: ['Google', 'Cloudflare', 'Atlassian'], tags: ['trie', 'pattern-matching', 'middleware'],
    summary: 'Map method + path (with params and wildcards) to handlers with middleware.',
    functional: ['Register routes with :params and *wildcards', 'Match requests', 'Middleware chain', '404/405'], nonFunctional: ['Fast matching independent of route count', 'Deterministic precedence'],
    patterns: ['Trie', 'Chain of Responsibility (middleware)'],
    diagram: `classDiagram
  class Router { +add(method, pattern, h); +handle(req) }
  class TrieNode { children; paramChild; wildcard; handlers }
  class Middleware { <<interface>> +handle(req, next) }
  Router o-- TrieNode
  Router --> Middleware`,
    deepDives: [{ title: 'Precedence', body: 'Static segments beat params, which beat wildcards. Backtrack if a static branch dead-ends. Store handlers per method at terminal nodes to produce 405 vs 404.' }],
    tradeoffs: ['Trie vs. regex list', 'Radix compression vs. simplicity'], followUps: ['Route groups with prefixes?', 'Conflict detection at registration time?'],
  }),
  lld({
    slug: 'spreadsheet-formulas', title: 'Design a Spreadsheet with Formulas', difficulty: 'Hard', companies: ['Google', 'Microsoft', 'Airtable', 'Notion'], tags: ['dag', 'topological-sort', 'cycle-detection', 'observer'],
    summary: 'Cells with values and formulas that recompute when their dependencies change, detecting cycles.',
    functional: ['set(cell, value|formula)', 'get(cell)', 'Recompute dependents', 'Detect circular references'], nonFunctional: ['Recompute only what changed', 'Efficient for large sheets'],
    patterns: ['Observer', 'Interpreter (formula AST)', 'Memoization'],
    diagram: `classDiagram
  class Sheet { cells; +set(ref, input); +get(ref) }
  class Cell { value; formula; dependents; precedents }
  class Expr { <<interface>> +eval(sheet) number }
  Sheet o-- Cell
  Cell --> Expr`,
    deepDives: [{ title: 'Dependency graph', body: 'Each cell tracks precedents (cells it reads) and dependents (cells reading it). On change, topologically order the affected dependents and recompute once each.' }, { title: 'Cycles', body: 'When setting a formula, DFS from the new precedents; if the cell is reachable, reject with a cycle error and keep the old formula.' }],
    tradeoffs: ['Eager recompute vs. lazy (dirty flags)', 'Memory for edges vs. recompute time'], followUps: ['Ranges like A1:A100000?', 'Undo/redo?'],
    code: { lang: 'ts', code: `class Sheet {
  private raw = new Map<string, string>();
  private deps = new Map<string, Set<string>>(); // cell -> cells it reads
  set(ref: string, input: string) {
    const reads = [...input.matchAll(/[A-Z]+[0-9]+/g)].map(m => m[0]);
    if (input.startsWith('=') && this.reaches(reads, ref)) throw new Error('cycle');
    this.raw.set(ref, input); this.deps.set(ref, new Set(input.startsWith('=') ? reads : []));
  }
  private reaches(starts: string[], target: string, seen = new Set<string>()): boolean {
    for (const s of starts) { if (s === target) return true; if (seen.has(s)) continue; seen.add(s);
      if (this.reaches([...(this.deps.get(s) ?? [])], target, seen)) return true; }
    return false;
  }
  get(ref: string): number {
    const r = this.raw.get(ref) ?? '0';
    if (!r.startsWith('=')) return Number(r);
    return Function('v', 'return ' + r.slice(1).replace(/[A-Z]+[0-9]+/g, m => 'v("' + m + '")'))((k: string) => this.get(k));
  }
}` },
  }),
  lld({
    slug: 'bank-account-ledger-lld', title: 'Design a Bank Account System (transfers and concurrency)', difficulty: 'Medium', companies: ['JP Morgan', 'Goldman Sachs', 'Stripe', 'Amazon'], tags: ['concurrency', 'deadlock', 'idempotency', 'transactions'],
    summary: 'Accounts with deposits, withdrawals and transfers that stay correct under concurrent access.',
    functional: ['Deposit/withdraw', 'Transfer between accounts', 'Statement history', 'Overdraft rules'], nonFunctional: ['No lost updates, no negative balances', 'Deadlock-free transfers', 'Idempotent requests'],
    patterns: ['Command', 'Strategy (overdraft/fees)', 'Template Method'],
    diagram: `classDiagram
  class Bank { +transfer(from,to,amt,key) }
  class Account { id; balance; lock; +debit(a); +credit(a) }
  class Transaction { id; type; amount; ts }
  class OverdraftPolicy { <<interface>> +allow(acct, amt) bool }
  Bank o-- Account
  Account o-- Transaction
  Account --> OverdraftPolicy`,
    deepDives: [{ title: 'Deadlock avoidance', body: 'Acquire locks in a global order (by account id) for both accounts in a transfer. Without ordering, A→B and B→A concurrently can deadlock.' }, { title: 'Idempotency', body: 'Store processed request keys with their result; return the stored result on retries.' }],
    tradeoffs: ['Per-account locks vs. optimistic version checks', 'In-memory vs. DB transactions'], followUps: ['Scheduled transfers?', 'Distributed version across shards (saga)?'],
    code: { lang: 'ts', code: `class Account { balance = 0; constructor(public id: number) {} }
class Mutex { private p: Promise<void> = Promise.resolve();
  lock(): Promise<() => void> { let r!: () => void; const next = new Promise<void>(res => (r = res)); const prev = this.p; this.p = prev.then(() => next); return prev.then(() => r); } }
class Bank {
  private locks = new Map<number, Mutex>(); private done = new Map<string, boolean>();
  private m(id: number) { if (!this.locks.has(id)) this.locks.set(id, new Mutex()); return this.locks.get(id)!; }
  async transfer(a: Account, b: Account, amt: number, key: string) {
    if (this.done.has(key)) return this.done.get(key)!;
    const [first, second] = a.id < b.id ? [a, b] : [b, a]; // global lock order
    const r1 = await this.m(first.id).lock(); const r2 = await this.m(second.id).lock();
    try {
      if (a.balance < amt) { this.done.set(key, false); return false; }
      a.balance -= amt; b.balance += amt; this.done.set(key, true); return true;
    } finally { r2(); r1(); }
  }
}` },
  }),
];
