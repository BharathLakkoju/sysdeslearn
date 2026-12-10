import { rt } from './helpers';

// Real-time / aerospace-style design problems. Framed generically ("in the style of"): no claims about any company's internal systems.
export const rtList = [
  rt({
    slug: 'telemetry-ingestion', title: 'Design a Vehicle Telemetry Ingestion Pipeline', difficulty: 'Hard', companies: ['SpaceX-style', 'Tesla-style', 'Aerospace'], tags: ['time-series', 'high-throughput', 'backpressure', 'clock-sync'],
    summary: 'Ingest hundreds of thousands of sensor channels at high sample rates from test stands and vehicles, with live display and long-term archive.',
    functional: ['Ingest channels (pressure, temperature, IMU) at 100 Hz–50 kHz', 'Live view with sub-second latency', 'Replay any time window', 'Alerting on limit violations'],
    nonFunctional: ['No silent data loss; gaps must be explicit', 'Accurate timestamps across sources (µs)', 'Survive link loss with store-and-forward', 'Predictable latency under bursts'],
    estimation: ['300k channels × avg 1 kHz × 8 B = 2.4 GB/s raw; with compression ≈ 5–10x smaller', 'One hour of a test = ~8.6 TB raw before compression; archive hot 30 days, cold forever'],
    api: ['Producers: UDP/TCP framed packets {sourceId, seq, t0, samples[]}', 'Query: GET /v1/series?channel=&from=&to=&downsample=', 'Subscribe: WS /v1/live?channels='],
    dataModel: ['Packet: (source, seq, hw_timestamp, channel_block)', 'Time-series store partitioned by (channel group, time bucket); columnar blocks with delta-of-delta + XOR compression', 'Gap table: (source, seq_from, seq_to)'],
    diagram: `flowchart LR
  S[Sensors and DAQ] --> E[Edge Gateway Local Buffer]
  E --> I[Ingest Service]
  I --> K[[Partitioned Log]]
  K --> W[Writers Compressed Blocks]
  W --> H[(Hot Time-Series Store)]
  H --> C[(Cold Object Storage)]
  K --> L[Live Fan-out]
  L --> D[Dashboards]
  K --> A[Alert Evaluator]
  I --> G[Gap Detector by seq]`,
    deepDives: [
      { title: 'Loss and ordering', body: 'Per-source sequence numbers detect gaps immediately. The edge gateway buffers on disk when the uplink drops and replays in order afterward. Late data is merged by timestamp, never by arrival time.' },
      { title: 'Time', body: 'Use hardware timestamps from a disciplined clock (GPS/PTP) at the DAQ. Store both device time and ingest time; the difference is a health metric.' },
      { title: 'Storage layout', body: 'Write columnar blocks per channel group per time bucket; keep min/max/avg rollups per block so dashboards can render a day of data by reading rollups, not raw samples.' },
      { title: 'Backpressure', body: 'Bounded queues with explicit policy per stream class: safety-critical channels never drop; high-rate diagnostic channels may down-sample under pressure and record that they did.' },
    ],
    tradeoffs: ['Exactness (no loss) vs. latency under bursts', 'Raw retention cost vs. rollups', 'Push vs. pull from edge'],
    followUps: ['How would you detect a sensor that is stuck at a constant value?', 'How do you correlate telemetry with video and command logs?', 'What changes if the link has a 20-minute outage during a test?'],
    twists: [{ text: 'The uplink drops for 20 minutes and then returns at 3x capacity. Live view must catch up without losing the real-time view.', hint: 'Separate live path from backfill path; backfill at lower priority with rate limit; mark gaps filled.' }],
  }),
  rt({
    slug: 'ground-station-scheduling', title: 'Design a Satellite Ground-Station Scheduling Service', difficulty: 'Hard', companies: ['SpaceX-style', 'Aerospace'], tags: ['scheduling', 'interval-scheduling', 'orbital-mechanics', 'optimization'],
    summary: 'Assign limited antenna time to thousands of satellite passes while respecting priorities, hardware limits and last-minute changes.',
    functional: ['Predict passes (visibility windows) from orbit data', 'Allocate antennas to passes', 'Handle priority customers, handovers and maintenance', 'Re-plan on failure'],
    nonFunctional: ['Plan generated within minutes; re-plan in seconds', 'No double-booked antenna', 'Auditable decisions'],
    estimation: ['5,000 satellites × ~6 passes/day over 100 antennas = 30k passes/day; each pass 5–12 minutes'],
    api: ['POST /v1/requests {satellite, minDuration, priority, window}', 'GET /v1/plan?from=&to=', 'POST /v1/antennas/{id}/outage'],
    dataModel: ['pass(id, sat, antenna, aos, los, elevation_max)', 'booking(pass_id, state, priority, version)', 'constraint(antenna, band, slew_time)'],
    diagram: `flowchart LR
  O[Orbit Data TLE or Ephemeris] --> P[Pass Predictor]
  P --> PS[(Candidate Passes)]
  R[Contact Requests] --> S[Scheduler Optimizer]
  PS --> S
  S --> PL[(Plan Store versioned)]
  PL --> C[Antenna Controllers]
  C --> T[Telemetry and Status]
  T --> S`,
    deepDives: [
      { title: 'Problem shape', body: 'Weighted interval scheduling on multiple machines with setup times (antenna slew). Start with greedy by priority then earliest end; improve with ILP/local search for the daily plan, and use fast heuristics for re-planning.' },
      { title: 'Re-planning', body: 'Treat the plan as versioned. A failure invalidates only affected bookings; re-solve a small neighborhood and keep other assignments stable so ground crews and customers see minimal churn.' },
      { title: 'Correctness', body: 'Enforce non-overlap with a DB constraint or transactional claim per antenna-time range; the optimizer proposes, the booking service commits.' },
    ],
    tradeoffs: ['Optimal vs. stable plans', 'Centralized vs. per-region schedulers', 'Planning horizon length vs. forecast accuracy'],
    followUps: ['How do you handle predicted weather degradation?', 'How do you give emergency passes the highest priority?', 'How do you verify the plan before executing?'],
  }),
  rt({
    slug: 'constellation-routing', title: 'Design Routing for a LEO Satellite Constellation', difficulty: 'Hard', companies: ['SpaceX-style', 'Aerospace', 'Telecom'], tags: ['routing', 'dynamic-topology', 'latency', 'graph'],
    summary: 'Route user traffic across thousands of fast-moving satellites and ground gateways with low latency and graceful failure.',
    functional: ['Route packets user → satellite(s) → gateway', 'Handle handovers as satellites move', 'Avoid failed links and satellites', 'Traffic engineering across congested links'],
    nonFunctional: ['Low and stable latency', 'Rapid reconvergence after failure', 'Scalable control plane with predictable topology'],
    estimation: ['4,000+ satellites × 4 inter-satellite links; topology changes continuously but predictably'],
    api: ['Control plane: topology snapshot at time t → forwarding tables', 'User terminal: attach(location) → serving satellite + handover plan'],
    dataModel: ['Time-indexed topology graph: nodes (sat, gateway), edges (link, latency, capacity, availability window)', 'Forwarding table per satellite per epoch'],
    diagram: `flowchart LR
  U[User Terminal] --> S1[Satellite A]
  S1 --> S2[Satellite B]
  S2 --> S3[Satellite C]
  S3 --> G[Ground Gateway]
  G --> I[Internet]
  CP[Central Control Plane] --> S1
  CP --> S2
  CP --> S3
  EP[Ephemeris and Link Predictor] --> CP`,
    deepDives: [
      { title: 'Predictable topology', body: 'Orbits are deterministic, so the control plane can precompute time-indexed topologies and forwarding tables and push them ahead of time. This avoids running a slow distributed protocol for routine movement.' },
      { title: 'Failures', body: 'Unexpected failures need fast local repair: precomputed backup next hops (fast reroute) at the satellite, then the control plane recomputes globally.' },
      { title: 'Handover', body: 'Make-before-break: the terminal attaches to the next satellite before leaving the current one; session state is kept at the gateway so handover does not reset flows.' },
    ],
    tradeoffs: ['Centralized control vs. onboard distributed routing', 'Lowest-latency path vs. load-balanced path', 'Precompute horizon vs. reaction to surprises'],
    followUps: ['How would you do congestion-aware routing?', 'What happens if a gateway fails?', 'How do you update the satellite software safely?'],
  }),
  rt({
    slug: 'mission-control-dashboard', title: 'Design a Mission Control Live Dashboard', difficulty: 'Medium', companies: ['SpaceX-style', 'Aerospace', 'Tesla-style'], tags: ['real-time', 'websocket', 'downsampling', 'time-sync'],
    summary: 'Show thousands of live channels and state machines to hundreds of operators with low latency, correct time alignment and no misleading data.',
    functional: ['Live plots and numeric displays', 'Limit/alarm indications with acknowledgement', 'Time-synchronized replay and scrubbing', 'Role-based views'],
    nonFunctional: ['< 200 ms glass-to-glass for critical values', 'Never display stale data as current', 'Graceful under 100x load spikes'],
    estimation: ['500 operators × 200 channels each; server-side downsampling to ≤ 60 points/s per plot'],
    api: ['WS /v1/live {channels, rate}', 'GET /v1/replay?from=&to='],
    dataModel: ['Channel value: (channel, t, value, quality)', 'Quality flags: GOOD, STALE, SUBSTITUTED, INVALID'],
    diagram: `flowchart LR
  T[Telemetry Stream] --> N[Normalizer and Quality Flags]
  N --> M[(In-Memory Latest Value Cache)]
  N --> A[Alarm Engine]
  M --> F[Fan-out Gateway]
  A --> F
  F --> O[Operator Consoles]
  N --> R[(Replay Store)]
  R --> O`,
    deepDives: [
      { title: 'Stale data safety', body: 'Every value carries a timestamp and quality; the UI greys out or flags any value older than its channel-specific freshness limit. A dashboard that shows an old value as live is worse than no dashboard.' },
      { title: 'Fan-out', body: 'Subscribe once per channel per gateway, share the stream among users, downsample (min/max per pixel bucket) on the server to protect browsers and links.' },
      { title: 'Alarms', body: 'Alarm state machine with hysteresis and acknowledgement; alarms are evaluated server-side so they do not depend on any one console.' },
    ],
    tradeoffs: ['Server-side vs. client-side downsampling', 'Alarm sensitivity vs. noise (alarm fatigue)', 'Latest-value cache vs. replay from storage'],
    followUps: ['How do you test the dashboard during a launch rehearsal?', 'How do you prevent one console from overloading the gateway?', 'How do you handle operators with different time zones/time bases (MET vs UTC)?'],
  }),
  rt({
    slug: 'ota-firmware-update', title: 'Design a Safe Over-the-Air Firmware Update System', difficulty: 'Hard', companies: ['Tesla-style', 'SpaceX-style', 'Automotive', 'IoT'], tags: ['rollout', 'rollback', 'signing', 'fleet'],
    summary: 'Update millions of vehicles or devices with signed firmware, staged rollouts and automatic rollback so a bad build cannot brick the fleet.',
    functional: ['Publish signed builds', 'Target cohorts (model, region, hardware revision)', 'Staged rollout with automatic halt', 'Rollback and safe mode'],
    nonFunctional: ['Never brick a device', 'Resumable downloads over poor links', 'Authenticity and integrity end to end', 'Update only when safe (parked, battery OK)'],
    estimation: ['5M devices × 2 GB image = 10 PB per full rollout; delta updates (≈10–20%) and CDN reduce to 1–2 PB'],
    api: ['Device: POST /v1/check {hw, version, health} → {manifest, url, signature}', 'Operator: POST /v1/rollouts {build, cohort, stages, halt_rules}'],
    dataModel: ['build(id, hash, signature, min_version)', 'rollout(id, stage, cohort_filter, success_rate, state)', 'device_state(id, current, previous, last_check, health)'],
    diagram: `flowchart LR
  B[Build and Sign Pipeline] --> R[(Artifact Registry)]
  R --> CDN[CDN]
  OP[Rollout Controller] --> M[Manifest Service]
  D[Device Agent] --> M
  D --> CDN
  D --> H[Health Telemetry]
  H --> OP
  OP -->|halt on failure rate| M`,
    deepDives: [
      { title: 'A/B partitions', body: 'Write the new image to the inactive slot, verify hash and signature, reboot into it, run health checks, and mark it good only after success. On failure or watchdog timeout, boot the previous slot automatically.' },
      { title: 'Staged rollout', body: 'Canary employees → 0.1% → 1% → 10% → 100% with soak time. The controller halts automatically when failure rate, crash loops or health metrics regress versus the control group.' },
      { title: 'Security', body: 'Offline signing keys (HSM), chain of trust from boot ROM, anti-rollback counters, per-device authentication to the update server.' },
    ],
    tradeoffs: ['Rollout speed vs. blast radius', 'Delta vs. full images (complexity vs. bandwidth)', 'Forced vs. user-scheduled installs'],
    followUps: ['A critical security fix must reach everyone in 24 hours. What changes?', 'How do you update the update agent itself?', 'How do you handle devices that were offline for a year?'],
    twists: [{ text: '0.5% of devices in the 1% stage report crash loops after the update. Do you halt? What data do you look at?', hint: 'Compare against control cohort, check hardware revision correlation, halt first (cheap), investigate second.' }],
  }),
  rt({
    slug: 'redundant-voting-controller', title: 'Design a Triple-Redundant Flight Computer (Voting)', difficulty: 'Hard', companies: ['SpaceX-style', 'Aerospace', 'Automotive'], tags: ['fault-tolerance', 'redundancy', 'determinism', 'tmr'],
    summary: 'Keep a control system correct when individual computers, sensors or links fail or produce wrong answers.',
    functional: ['Run the same control loop on N computers', 'Vote on outputs and detect disagreement', 'Isolate a faulty unit and continue', 'Safe degradation when too many fail'],
    nonFunctional: ['Hard deadline per cycle (e.g. 10 ms)', 'Deterministic behavior', 'Single faults never cause a wrong command', 'Fault detection time bounded'],
    estimation: ['100 Hz loop; 3 computers; each cycle budget 10 ms including voting and communication'],
    api: ['Internal bus: cycle(n) {inputs_hash, outputs, health}', 'Command: voted output → actuators'],
    dataModel: ['Per cycle: inputs snapshot, outputs, health word, cycle counter', 'Fault log: unit, cycle, type'],
    diagram: `flowchart LR
  S1[Sensor Set A] --> C1[Computer 1]
  S2[Sensor Set B] --> C2[Computer 2]
  S3[Sensor Set C] --> C3[Computer 3]
  C1 --> V[Voter]
  C2 --> V
  C3 --> V
  C1 <--> C2
  C2 <--> C3
  C1 <--> C3
  V --> ACT[Actuators]
  V --> FD[Fault Detector]`,
    deepDives: [
      { title: 'Voting and agreement', body: 'Exchange inputs first so all computers compute on identical data (input consistency); then exchange outputs and take majority or median (for continuous values). Byzantine faults need 3f+1 units, so know which failure model you design for.' },
      { title: 'Determinism', body: 'Same inputs and same software must produce the same outputs: fixed-step loops, no dynamic allocation or unbounded loops, careful with floating point and time sources. Use a synchronized cycle boundary.' },
      { title: 'Common-mode failures', body: 'Redundancy does not help with the same software bug in all three. Add diversity (independent implementations or monitors), watchdog, and a simple independent safe-mode controller.' },
    ],
    tradeoffs: ['Majority vote vs. median select', 'Hot spares vs. N-modular redundancy', 'Fail-operational vs. fail-safe'],
    followUps: ['What if two of three disagree with the third and each other?', 'How do you test fault handling?', 'How do you upgrade software on a redundant system?'],
  }),
  rt({
    slug: 'launch-abort-system', title: 'Design a Launch Countdown and Abort System', difficulty: 'Hard', companies: ['SpaceX-style', 'Aerospace'], tags: ['safety-critical', 'state-machine', 'fail-safe', 'latency'],
    summary: 'Coordinate hundreds of automated checks and human go/no-go polls in a countdown, and abort safely on any violation within strict time bounds.',
    functional: ['Countdown sequencer with timed steps', 'Continuous monitoring of constraints (limits, weather, range)', 'Operator go/no-go polling', 'Automatic and manual abort with safe-state transitions'],
    nonFunctional: ['Abort path latency bounded and tested', 'Fail-safe: loss of signal or controller = safe state/hold', 'Complete audit trail', 'No single point of failure in the abort path'],
    estimation: ['2,000 monitored parameters; evaluate rules at 100 Hz; abort command path < 50 ms (assumed target)'],
    api: ['Sequencer: HOLD, RESUME, ABORT(reason)', 'Rule engine: constraint(id, expr, severity, action)'],
    dataModel: ['Sequence step(id, t_offset, preconditions, action)', 'Constraint(id, expr, severity: HOLD|ABORT)', 'Event log append-only with signed entries'],
    diagram: `stateDiagram-v2
  [*] --> Idle
  Idle --> Counting: start
  Counting --> Hold: constraint violated or hold
  Hold --> Counting: resume after clearance
  Counting --> Terminal: reach terminal count
  Hold --> Abort: unrecoverable
  Counting --> Abort: abort criteria
  Terminal --> Launched
  Abort --> SafeState
  SafeState --> [*]`,
    deepDives: [
      { title: 'Fail-safe default', body: 'Design so that loss of heartbeat, power or comms moves to the safe state automatically (dead-man). Safety logic should be small, simple and independent from the main automation.' },
      { title: 'Constraint evaluation', body: 'A rule engine evaluates declarative constraints on a deterministic cycle; severity maps to HOLD (recoverable) or ABORT. Debounce noisy sensors but never debounce past a safety deadline.' },
      { title: 'Humans', body: 'Go/no-go polls are recorded with timestamps; any single "no-go" holds automatically. Make the safe action the easy one.' },
    ],
    tradeoffs: ['False aborts vs. missed aborts', 'Automation vs. human authority', 'Simplicity of safety logic vs. richness of checks'],
    followUps: ['How do you test the abort path without a real abort?', 'How do you handle a sensor that flickers around its limit?', 'What changes for a crewed vs. uncrewed vehicle?'],
  }),
  rt({
    slug: 'test-stand-archive', title: 'Design a High-Rate Sensor Data Archive and Query Service', difficulty: 'Medium', companies: ['SpaceX-style', 'Tesla-style', 'Aerospace'], tags: ['time-series', 'columnar', 'compression', 'tiering'],
    summary: 'Store years of high-frequency test data and let engineers query any signal over any window quickly, including cross-test comparison.',
    functional: ['Ingest test sessions with metadata', 'Query by signal, time window, test, tags', 'Downsampled views and overlay across tests', 'Export to analysis tools'],
    nonFunctional: ['Interactive queries (< 2 s) for typical plots', 'Low storage cost per TB-year', 'Immutable raw data'],
    estimation: ['10 PB total; each test 1–5 TB; engineers plot 10 signals over 1 hour at 1 kHz = 36M points → needs rollups'],
    api: ['GET /v1/tests?tag=', 'GET /v1/signal/{id}?test=&from=&to=&resolution='],
    dataModel: ['test(id, vehicle, config, start, end, tags)', 'Parquet-like blocks keyed (signal, time bucket); sidecar min/max/avg pyramid levels', 'Catalog in SQL'],
    diagram: `flowchart LR
  I[Ingest Jobs] --> RAW[(Raw Immutable Blocks Object Store)]
  I --> RU[Rollup Builder]
  RU --> PY[(Rollup Pyramid)]
  CAT[(Metadata Catalog SQL)] --> Q[Query Service]
  PY --> Q
  RAW --> Q
  Q --> UI[Plots and Notebooks]`,
    deepDives: [
      { title: 'Rollup pyramid', body: 'Precompute min/max/mean at 1 s, 1 min, 1 hr resolutions. A zoomed-out plot reads the coarse level; zooming in switches to finer levels until raw. Min/max preserve spikes that averaging would hide.' },
      { title: 'Layout and tiering', body: 'Columnar blocks by signal group and time; hot on SSD for recent tests, cold in object storage with a local block cache. Immutable blocks make caching and replication simple.' },
    ],
    tradeoffs: ['Rollup storage vs. query speed', 'Row vs. columnar layout', 'Retention policy for derived vs. raw data'],
    followUps: ['How do you correct a mis-calibrated sensor after the fact?', 'How do you search for similar waveforms?', 'How do you enforce access control for restricted programs?'],
  }),
];
