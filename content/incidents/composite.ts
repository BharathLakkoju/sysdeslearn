import type { Incident } from '@/lib/types';

// Composite teaching scenarios modeled on common failure patterns (not a specific company's incident).
const c = (x: Omit<Incident, 'org' | 'year' | 'source' | 'confidence'>): Incident => ({ org: 'Composite', year: 2026, source: '', confidence: 'composite', ...x });

export const composite: Incident[] = [
  c({
    slug: 'retry-storm-metastable', title: 'Retry storm: the outage that outlives its trigger', tags: ['retries', 'metastable', 'load-shedding'], duration: 'Hours, until load is shed',
    symptoms: ['A dependency had a 2-minute blip that ended 20 minutes ago', 'API latency is still climbing and error rate is 60%', 'Request rate to the backend is 4x the normal peak, though user traffic is flat'],
    triage: [
      { check: 'Is the original dependency still failing?', finding: 'No. It is healthy but saturated, serving requests that clients have already given up on.', useful: true },
      { check: 'Compare request volume at clients vs. at the backend', finding: 'Clients retry 3 times with no backoff, and each service layer also retries, multiplying load up to 27x on the leaf.', useful: true },
      { check: 'Check CPU on the dependency\'s hosts', finding: 'Pegged, with deep queues. Most work is for requests whose callers have already timed out.', useful: true },
      { check: 'Scale up the dependency', finding: 'New instances warm slowly and are overwhelmed on arrival. Capacity alone does not escape the loop.', useful: false },
    ],
    timeline: ['Short blip makes some calls time out', 'Clients retry immediately; load rises above capacity', 'Queues grow, latency exceeds client timeouts, retries rise further', 'System stays down after the trigger has ended: a metastable failure'],
    rootCause: 'Unbudgeted retries at several layers amplified load; unbounded queues served stale work. The system had a stable bad state that the initial blip pushed it into.',
    blastRadius: 'Everything calling the dependency; recovery requires reducing load below capacity, not fixing the original fault.',
    mitigation: 'Shed load (reject at the edge or drop queued requests older than the timeout), disable retries or cut them via a flag, then ramp traffic back gradually.',
    longTermFixes: ['Retry budgets (e.g. at most 10% extra) and exponential backoff with jitter', 'Retry at one layer only', 'Deadline propagation so servers drop expired work', 'Bounded queues with LIFO or drop-oldest policy', 'Circuit breakers and load shedding with priorities'],
    designLessons: ['Overload has a stable bad state; capacity does not necessarily break it', 'Retries are load multipliers: budget them', 'Do not do work no one is waiting for'],
    interviewPrompt: 'Design the client and server resilience policy for a 12-service call chain so that a brief dependency blip cannot become a prolonged outage.',
  }),
  c({
    slug: 'cache-stampede-cold-start', title: 'Cache stampede after a cache flush', tags: ['cache', 'thundering-herd', 'database'], duration: '30–90 min',
    symptoms: ['After a routine cache cluster restart, database CPU is at 100%', 'p99 latency jumped from 40 ms to 8 s', 'Cache hit rate shows 3% and is climbing slowly'],
    triage: [
      { check: 'What changed?', finding: 'The cache cluster was restarted for a patch. All keys are cold.', useful: true },
      { check: 'Is the database query itself slow?', finding: 'Each query is normal; the database is receiving 30x its usual read rate.', useful: true },
      { check: 'Are many requests fetching the same key at once?', finding: 'Yes. Popular keys have hundreds of concurrent misses, each recomputing the same value.', useful: true },
      { check: 'Add database read replicas', finding: 'Would help eventually but replicas are also cold and take time to provision.', useful: false },
    ],
    timeline: ['Cache restart empties it', 'Misses fall through to the database', 'Concurrent misses on hot keys pile up; DB saturates; timeouts cause retries', 'Slow recovery as the cache refills'],
    rootCause: 'No protection against concurrent misses on hot keys, and no warm-up procedure; synchronized TTLs add further waves later.',
    blastRadius: 'All read paths that rely on the cache and the shared database.',
    mitigation: 'Throttle traffic at the edge, enable request coalescing for misses, restore cache from a snapshot or pre-warm hot keys, then ramp load.',
    longTermFixes: ['Single-flight/coalesce misses per key', 'TTL jitter and stale-while-revalidate', 'Rolling cache restarts with replicas, not whole-cluster', 'Pre-warm from top-N keys', 'Database admission control'],
    designLessons: ['A cache is a load-bearing component, not an optimization', 'Plan for cold start explicitly', 'Coalesce duplicate work'],
    interviewPrompt: 'Your service depends on a cache for 97% hit rate. Design maintenance, restart and failure procedures so that losing the cache never takes the database down.',
  }),
  c({
    slug: 'hot-partition-celebrity', title: 'Hot partition: one key melts one shard', tags: ['sharding', 'hot-key', 'dynamo-style'], duration: '45 min',
    symptoms: ['Writes to one partition throttled; others idle at 5% utilization', 'Errors concentrated on one tenant/user ID', 'Total provisioned capacity is far above total traffic'],
    triage: [
      { check: 'Look at per-partition utilization, not the fleet average', finding: 'One partition at 100%, the rest nearly idle: skew.', useful: true },
      { check: 'Which key is hot?', finding: 'A single entity (viral post/large tenant) takes 40% of writes.', useful: true },
      { check: 'Increase provisioned capacity for the table', finding: 'Capacity is per-partition; the hot partition cannot use the extra.', useful: false },
      { check: 'Check shard-key choice', finding: 'The shard key is the entity ID, so all of its traffic lands on one partition.', useful: true },
    ],
    timeline: ['Entity goes viral', 'Its partition saturates', 'Retries worsen the pressure', 'Neighbors on the same partition are also affected'],
    rootCause: 'Shard key concentrates a heavy-hitter on one node; no hot-key mitigation.',
    blastRadius: 'The hot entity and every other entity sharing its partition.',
    mitigation: 'Split the key (append a random suffix across N sub-keys and aggregate on read), add a write-behind buffer or local aggregation, apply per-key rate limiting.',
    longTermFixes: ['Detect heavy hitters (count-min sketch) and auto-split', 'Write aggregation (counters batched)', 'Caching for hot reads', 'Isolation for large tenants'],
    designLessons: ['Average utilization hides skew', 'Choose shard keys by access distribution', 'Have a plan for the 1000x key'],
    interviewPrompt: 'Design a like-counter service where one post can get 500k likes per minute while most get 10 per day.',
  }),
  c({
    slug: 'cert-expiry-internal-ca', title: 'Expired internal certificate halts service-to-service calls', tags: ['tls', 'pki', 'automation', 'dependency-cycle'], duration: '2 hours',
    symptoms: ['At 02:00 UTC, all calls between services fail with TLS handshake errors', 'Pods restart but nothing recovers', 'The tool used to deploy fixes also reports TLS errors'],
    triage: [
      { check: 'What is common to all failing calls?', finding: 'All use the internal CA\'s intermediate certificate, which expired at 02:00 UTC.', useful: true },
      { check: 'Check application logs for code changes', finding: 'No deploys. This is time-triggered.', useful: false },
      { check: 'Can we deploy a fix with the normal pipeline?', finding: 'The pipeline authenticates with the same expired chain; deploys fail.', useful: true },
      { check: 'Is there an out-of-band path to rotate certs?', finding: 'A break-glass procedure exists but has not been practiced for two years.', useful: true },
    ],
    timeline: ['Intermediate cert expires', 'All mutual-TLS handshakes fail', 'Deploy tooling and config distribution also fail', 'Engineers use break-glass to push a new chain'],
    rootCause: 'Manual expiry tracking for a long-lived certificate; recovery tooling shares fate with the thing that failed.',
    blastRadius: 'Every service using mTLS under that CA, plus the deploy system.',
    mitigation: 'Use break-glass access to install the new chain and restart the control plane first, then workloads.',
    longTermFixes: ['Automated rotation with short-lived certs', 'Expiry monitoring with multi-week alerts for every cert in the chain', 'Quarterly drills of the break-glass path', 'Overlapping validity windows for CAs'],
    designLessons: ['Time bombs are outages scheduled in advance', 'Recovery tools must not depend on what is broken', 'Short-lived credentials force automation to be proven'],
    interviewPrompt: 'Design a certificate and identity system for 5,000 services so expiry is never an incident, and so you can recover if the CA itself is compromised.',
  }),
];
