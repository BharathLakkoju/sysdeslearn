import { rt } from '../helpers';
const category = `Real-time and Embedded`;

// Generic engineering problems. No claims about any company's internal systems.
export const batch11 = [
  rt({ category, slug: `autonomous-vehicle-data-pipeline`, title: `Design an Autonomous Vehicle Data Pipeline`, difficulty: `Hard`, companies: [`Automotive`, `Waymo-style`, `Cruise-style`, `Aurora-style`], tags: [`data-pipeline`, `edge-upload`, `data-curation`, `ml-ops`],
    summary: `Collect multi-gigabyte drive logs from a fleet of test vehicles, upload them over unreliable links, and turn them into searchable, labeled datasets for training and regression testing.`,
    functional: [`Record camera, lidar, radar, GPS and CAN streams on the vehicle`, `Upload logs opportunistically over Wi-Fi or cellular with resume`, `Index logs by time, location and detected events`, `Query for scenarios such as hard braking at night`, `Feed selected clips to labeling and training jobs`],
    nonFunctional: [`No log lost once recorded; upload is at-least-once with dedup`, `Event index available within 15 minutes of upload completion`, `Raw data durability 11 nines in object storage`, `Vehicle recording must never be blocked by upload activity`],
    estimation: [`Per vehicle: 4 GB/min recorded x 480 min/day = about 1.9 TB/day`, `Fleet of 500 vehicles = about 960 TB/day raw; most is discarded by on-vehicle triage keeping about 10 percent = 96 TB/day uploaded`, `Upload at 1 Gbps depot Wi-Fi moves 125 MB/s = 450 GB/hour, so a vehicle with 190 GB kept data needs about 25 minutes`],
    api: [`POST /v1/uploads {vehicleId, logId, parts, checksum} returns resumable upload URLs`, `PUT part URL with Content-MD5 header; POST /v1/uploads/{id}/complete`, `GET /v1/scenarios?event=hard-brake&region=&from=&to=`, `POST /v1/datasets {query, version} creates a frozen dataset snapshot`],
    dataModel: `Log(logId, vehicleId, start, end, sw_version, state) in a relational catalog|Event(logId, t_start, t_end, type, geohash, attrs) partitioned by day, secondary index on type and geohash|Blob keys: raw/{vehicle}/{log}/{sensor}/{chunk} in object storage|Dataset(datasetId, query, snapshot_manifest) immutable`.split(`|`),
    diagram: `flowchart LR
  V[Vehicle Recorder] --> T[On-vehicle Triage]
  T --> Q[Upload Queue Disk]
  Q --> G[Upload Gateway]
  G --> O[(Object Storage)]
  O --> P[Extraction Workers]
  P --> X[(Event Index)]
  X --> S[Scenario Search]
  S --> D[Dataset Builder]
  D --> M[Training and Sim Jobs]`,
    deepDives: [
      { title: `Resumable chunked upload`, body: `Split each log into content-addressed chunks of a few tens of MB and upload them independently with per-chunk checksums. On reconnect the vehicle asks which chunks the server has and sends only the rest, so a flaky link wastes at most one chunk. Content addressing also makes retries idempotent.` },
      { title: `On-vehicle triage`, body: `Recording everything is cheap but uploading it is not. A small rules engine marks interesting windows such as disengagements, hard braking or model disagreement, and keeps full-rate data only for those plus a random baseline sample. The baseline matters because training only on flagged events biases the dataset.` },
      { title: `Event indexing and dataset versioning`, body: `Workers decode chunks and emit compact event rows so searches never touch raw blobs. Datasets are manifests of chunk ids plus a query version, which makes training runs reproducible even when new logs arrive or old ones are deleted for retention.` },
    ],
    tradeoffs: [`Upload more raw data vs. cost and bias from aggressive triage`, `Process on vehicle vs. in cloud (compute cost vs. flexibility to re-extract)`, `Strict immutable datasets vs. storage duplication`],
    followUps: [`How do you handle a vehicle that never reaches Wi-Fi for a week?`, `How would you delete data for a privacy request while keeping dataset reproducibility?`, `How do you re-run extraction when the event definition changes?`],
    twists: [{ text: `A new perception model needs every log from the last year re-indexed for a new event type within two days.`, hint: `Event extraction as an idempotent batch job over chunk manifests, fan out by chunk, prioritise by region, and write to a versioned index rather than mutating the old one.` }],
  }),
  rt({ category, slug: `fleet-digital-twin`, title: `Design a Fleet Digital Twin Platform`, difficulty: `Medium`, companies: [`Industrial IoT`, `Automotive`, `Aerospace`], tags: [`digital-twin`, `iot`, `state-sync`, `time-series`],
    summary: `Maintain a continuously updated virtual model of each machine in a large fleet, combining reported state, derived health metrics and desired configuration, and expose it to apps and simulations.`,
    functional: [`Ingest device state and telemetry and merge it into a twin per device`, `Store desired state and push configuration changes to devices`, `Query twins by attribute such as all units with firmware older than 4.2`, `Run what-if models against a twin snapshot`, `Notify subscribers on twin changes`],
    nonFunctional: [`Twin reflects device state within 5 seconds at p99 when online`, `Desired-state writes survive device offline periods and apply in order`, `Platform availability 99.95 percent`, `Per-twin updates are serialised so no lost writes`],
    estimation: [`200k devices each sending 1 update per 10 s = 20k updates/s`, `Twin document averages 4 KB so working set is 200k x 4 KB = 800 MB, fits in memory across a small cluster`, `Raw telemetry history at 20k/s x 200 B = 4 MB/s = about 345 GB/day`],
    api: [`PUT /v1/twins/{id}/desired {version, properties}`, `GET /v1/twins/{id}?at=timestamp`, `GET /v1/twins?filter=fw<4.2&limit=`, `WS /v1/subscribe?filter= for change events`],
    dataModel: `Twin(deviceId PK, reported{}, desired{}, version, lastSeen) in a document store partitioned by deviceId|TwinHistory(deviceId, ts, delta) append-only in a time-series store|AttributeIndex(attr, value, deviceId) for fleet queries|Model(modelId, version, inputs, outputs) registry`.split(`|`),
    diagram: `flowchart LR
  D[Devices] --> B[Message Broker]
  B --> U[Twin Updater]
  U --> T[(Twin Store)]
  U --> H[(History Store)]
  U --> E[Change Events]
  E --> N[Subscribers]
  A[Apps and Operators] --> API[Twin API]
  API --> T
  API --> B
  T --> M[Model Runner]`,
    deepDives: [
      { title: `Reported vs desired state`, body: `Keep reported and desired state separate with a version on each; the device reports the version it has applied. The delta is computed server side, so an offline device simply receives the latest desired document when it reconnects instead of a replay of every command.` },
      { title: `Ordered per-device updates`, body: `Partition the broker by deviceId so one consumer owns one twin at a time and updates apply in order without distributed locks. Use conditional writes on the version field to reject stale writers such as a retried message after a rebalance.` },
      { title: `Fleet queries`, body: `Scanning 200k documents per query is wasteful. Maintain secondary indexes for the few attributes people filter on, updated from the change stream, and accept that they are eventually consistent by a second or two.` },
    ],
    tradeoffs: [`Full twin history vs. storage cost (keep deltas, compact old ones)`, `Strong per-twin consistency vs. cross-twin query freshness`, `Generic schema-less twins vs. typed models with validation`],
    followUps: [`How do you roll out a configuration change to 10 percent of the fleet first?`, `What happens when two operators set conflicting desired values?`, `How would you model a twin composed of sub-component twins?`],
  }),
  rt({ category, slug: `robot-teleoperation`, title: `Design a Robot Teleoperation System`, difficulty: `Hard`, companies: [`Robotics`, `Delivery robots`, `Industrial automation`], tags: [`low-latency`, `video-streaming`, `safety`, `webrtc`],
    summary: `Let a remote human operator drive or assist a robot over cellular or Wi-Fi with low-latency video and commands, while keeping the robot safe whenever the link degrades.`,
    functional: [`Stream multi-camera video and robot state to an operator console`, `Send velocity or waypoint commands from the operator`, `Request-assist workflow: robot asks for help and a free operator takes over`, `Record sessions for audit and training`, `Hand control back to autonomy`],
    nonFunctional: [`Glass-to-glass video latency under 200 ms at p95`, `Command-to-actuation under 100 ms excluding network RTT`, `Robot enters a safe stop within 500 ms of losing the link`, `Only one operator may hold control at any time`],
    estimation: [`4 cameras x 2 Mbps = 8 Mbps uplink per robot; 1,000 concurrent sessions = 8 Gbps media egress to operators`, `Commands at 50 Hz x 64 B = 3.2 KB/s per robot, negligible`, `Session recording at 8 Mbps = 1 MB/s = 3.6 GB per hour per robot`],
    api: [`POST /v1/assist-requests {robotId, reason, priority}`, `WS /v1/control/{robotId} carrying commands {seq, t, vx, wz} and acks`, `WebRTC signaling: POST /v1/rtc/offer`, `POST /v1/control/{robotId}/release`],
    dataModel: `ControlLease(robotId PK, operatorId, epoch, expiresAt) in a strongly consistent store|AssistQueue(requestId, robotId, priority, state)|SessionRecord(sessionId, robotId, operator, start, end, media_manifest)|Command log keyed by (robotId, seq)`.split(`|`),
    diagram: `flowchart LR
  R[Robot Onboard Safety Layer] --> W[Media Relay]
  W --> O[Operator Console]
  O --> C[Control Gateway]
  C --> R
  R --> S[Assist Request Service]
  S --> L[(Control Lease Store)]
  L --> C
  W --> REC[(Session Recorder)]
  R --> M[Link Monitor]`,
    deepDives: [
      { title: `Safety lives on the robot`, body: `Never rely on the network for safety. The onboard layer enforces speed limits, obstacle stops and a watchdog: commands must arrive with a fresh sequence number every 100 ms or the robot decelerates to a stop. The operator is an advisory input to a local controller, not a direct actuator driver.` },
      { title: `Latency engineering`, body: `Use WebRTC or UDP-based transport with a small jitter buffer, hardware encoding with low-latency presets and adaptive bitrate that favours frame rate over resolution. Relay media through regionally close points of presence, because every extra hop adds tens of milliseconds.` },
      { title: `Exclusive control`, body: `A lease with an increasing epoch in a consistent store grants control. The robot rejects commands whose epoch is older than the one it has seen, which prevents a stale operator tab from fighting a new operator after a takeover.` },
    ],
    tradeoffs: [`Video quality vs. latency under constrained uplink`, `Direct driving vs. waypoint-level supervision (tolerates latency better)`, `Recording everything vs. privacy and storage cost`],
    followUps: [`How do you estimate and display latency to the operator?`, `What if the operator console crashes mid-maneuver?`, `How do you scale operator staffing against assist-request rate?`],
    twists: [{ text: `Cellular latency suddenly jumps from 60 ms to 600 ms while the robot is crossing a road.`, hint: `Local safety layer detects stale commands and uses a minimal-risk maneuver; the console shows predicted-vs-actual state and disables direct driving above a latency threshold.` }],
  }),
  rt({ category, slug: `flight-data-analytics`, title: `Design a Flight Data Analytics Platform`, difficulty: `Medium`, companies: [`Aviation`, `Aerospace`, `Airline operations`], tags: [`batch-processing`, `time-series`, `anomaly-detection`, `data-lake`],
    summary: `Ingest recorded flight data from thousands of aircraft after each flight, normalise parameters across aircraft types, and detect exceedances and trends for safety and maintenance teams.`,
    functional: [`Ingest flight data files uploaded after landing`, `Decode raw parameters using per-aircraft-type definitions`, `Evaluate exceedance rules such as hard landing or unstable approach`, `Trend component health across flights`, `Search and visualise a single flight`],
    nonFunctional: [`Flight available for review within 30 minutes of upload`, `Raw files kept for years, immutable and auditable`, `Rule changes can be re-run historically`, `Access controlled per airline and per role`],
    estimation: [`2,000 aircraft x 4 flights/day = 8,000 flights/day`, `Each flight records 1,000 parameters at average 4 Hz x 2 B = 8 KB/s; 2-hour flight = 57.6 MB, so about 460 GB/day raw`, `Peak at hub banks: 500 uploads in 10 minutes is under 1 file/s, so decode is CPU bound not request bound`],
    api: [`POST /v1/flights/upload {tail, file} returns flightId`, `GET /v1/flights/{id}/parameters?names=&from=&to=&hz=`, `GET /v1/events?type=&tail=&from=`, `POST /v1/rules {definition, version} triggers optional backfill`],
    dataModel: `Raw object: s3-style key raw/{airline}/{tail}/{date}/{flightId} immutable|Flight(flightId, tail, type, dep, arr, state) relational|Parameter columns in columnar files partitioned by airline, month and parameter|Event(flightId, rule, version, t_start, severity, value)|Rule(ruleId, version, expression, aircraft_types)`.split(`|`),
    diagram: `flowchart LR
  A[Aircraft Data Offload] --> U[Upload API]
  U --> RAW[(Raw Object Store)]
  RAW --> D[Decoder by Aircraft Type]
  D --> N[Normalizer Common Units]
  N --> COL[(Columnar Lake)]
  COL --> R[Rule Engine]
  R --> EV[(Event Store)]
  COL --> TR[Trend Jobs]
  EV --> UI[Safety and Maintenance UI]
  TR --> UI`,
    deepDives: [
      { title: `Decoding and normalisation`, body: `Each aircraft type has a frame layout describing word positions, scaling and units. Keep these definitions versioned data, not code, so adding a type is configuration. Normalise to SI units and a canonical parameter name so one rule works across types.` },
      { title: `Rule engine with reprocessing`, body: `Rules are small expressions over time-aligned parameters with windows and persistence conditions to avoid single-sample noise. Store the rule version on each event; changing a rule triggers a batch backfill over the columnar lake, which is cheap because only the needed parameter columns are read.` },
      { title: `Trending`, body: `Reduce each flight to per-phase summary statistics such as takeoff EGT margin, then trend those compact values over hundreds of flights. This makes degradation visible without scanning raw series and keeps dashboards fast.` },
    ],
    tradeoffs: [`Batch after landing vs. in-flight streaming (cost and bandwidth vs. immediacy)`, `Columnar lake vs. time-series DB (cheap scans vs. low-latency point queries)`, `Per-airline isolation vs. cross-fleet benchmarking`],
    followUps: [`How would you add near-real-time alerts for a subset of parameters?`, `How do you handle corrupted or partially recorded files?`, `How do you let airlines share anonymised benchmarks?`],
  }),
  rt({ category, slug: `avionics-message-bus`, title: `Design an Avionics Message Bus`, difficulty: `Hard`, companies: [`Aerospace`, `Avionics`, `Defense`], tags: [`deterministic`, `fault-tolerance`, `time-triggered`, `redundancy`],
    summary: `Design a deterministic, redundant data bus connecting flight-critical computers, sensors and displays, with bounded latency and no single point of failure.`,
    functional: [`Periodic publish of sensor and state messages to many subscribers`, `Command messages with acknowledgment`, `Redundant channels with automatic failover`, `Per-message validity and freshness indication`, `Bus monitoring and fault logging`],
    nonFunctional: [`Worst-case latency bounded and verifiable, for example under 5 ms for critical messages`, `Tolerate any single link or switch failure with zero message loss for critical flows`, `Deterministic bandwidth allocation so one noisy node cannot starve others`, `Fault detection within 2 message periods`],
    estimation: [`100 critical virtual links x 64 B x 50 Hz = 320 KB/s = 2.56 Mbps payload`, `With 100 Mbps links, 30 percent budget cap for critical traffic = 30 Mbps, leaving over 10x headroom`, `Worst-case queuing: 8 hops x one 1500 B frame at 100 Mbps = 8 x 0.12 ms = about 1 ms`],
    api: [`publish(vlinkId, payload) called in the sender time slot`, `subscribe(vlinkId, maxAge) returns payload with validity flag and age`, `sendCommand(dest, cmd) with ack within deadline or fault raised`, `getBusHealth() returns link status and error counters`],
    dataModel: `VirtualLink(vlinkId, sender, receivers, period, maxFrame, bandwidthGap) static configuration table|Schedule(slot, vlinkId, offset) compiled at build time|Message header: vlinkId, seq, sourceTime, validity|FaultLog(ts, node, type, channel)`.split(`|`),
    diagram: `flowchart TB
  S1[Sensor Unit A] --> SWA[Switch Channel A]
  S1 --> SWB[Switch Channel B]
  SWA --> F1[Flight Computer 1]
  SWB --> F1
  SWA --> F2[Flight Computer 2]
  SWB --> F2
  F1 --> V[Voter and Redundancy Manager]
  F2 --> V
  V --> ACT[Actuator Controllers]
  SWA --> MON[Bus Monitor]
  SWB --> MON`,
    deepDives: [
      { title: `Static configuration for determinism`, body: `Every flow is declared at design time with sender, receivers, period and maximum frame size. Switches enforce each flow bandwidth allocation gap, so worst-case delay is computed by analysis rather than measured. Dynamic discovery is deliberately absent because it cannot be certified.` },
      { title: `Dual-channel redundancy`, body: `Each frame is sent on both channels and receivers keep the first valid copy, using sequence numbers to discard the duplicate. A failed channel then costs nothing in latency, unlike failover schemes that must first detect the fault. Integrity checks stop a corrupted copy from being accepted.` },
      { title: `Freshness and validity`, body: `Consumers must not use stale data silently. Each message carries a validity flag and source time; if no new frame arrives within the allowed age the value is marked invalid and downstream logic switches to a fallback or degrades the mode.` },
    ],
    tradeoffs: [`Time-triggered determinism vs. flexibility and bandwidth efficiency`, `Full dual transmission vs. lower-cost single channel with fast failover`, `Many small flows (isolation) vs. few shared flows (simplicity)`],
    followUps: [`How do you prove the worst-case latency to a certifier?`, `How do you handle a babbling node?`, `How would you add a new subsystem without recertifying everything?`],
  }),
  rt({ category, slug: `satellite-command-uplink`, title: `Design a Satellite Command Uplink System`, difficulty: `Hard`, companies: [`Aerospace`, `Space operations`, `Telecom`], tags: [`command-and-control`, `security`, `reliability`, `intermittent-links`],
    summary: `Safely author, authorise and transmit commands to satellites over short, intermittent contact windows, with strong authentication, verification before execution and clear audit.`,
    functional: [`Author command sequences and validate them against a satellite model`, `Require two-person approval for critical commands`, `Queue commands and uplink during contact windows`, `Receive and verify acknowledgments and telemetry confirmation`, `Full audit trail of who sent what and when`],
    nonFunctional: [`No command executes twice and none executes out of order`, `Authentication with replay protection on every frame`, `Uplink completes inside a 8-minute pass with margin`, `Operations tooling available 99.9 percent, degraded mode via backup site`],
    estimation: [`Command frame 256 B at 64 kbps uplink = about 32 ms per frame`, `A 10,000-command load = 2.56 MB = about 320 s at 64 kbps before retries, so large loads must be split over passes`, `With 20 percent frame loss and ack-based retransmit, budget 1.25x = 400 s of an 480 s pass`],
    api: [`POST /v1/sequences {satellite, commands[], executeAt}`, `POST /v1/sequences/{id}/approve by a second operator`, `POST /v1/passes/{id}/uplink starts transmission`, `GET /v1/sequences/{id}/status with per-command state`],
    dataModel: `Sequence(id, satellite, state, author, approver, hash)|Command(seqId, index, opcode, args, counter, state: queued sent acked executed)|Key material in HSM; per-satellite monotonically increasing counter|AuditEvent(ts, actor, action, objectId) append-only`.split(`|`),
    diagram: `flowchart LR
  OP[Operator Console] --> V[Validator and Model Checker]
  V --> AP[Approval Service]
  AP --> Q[(Command Queue)]
  Q --> SG[Signing Service with HSM]
  SG --> GS[Ground Station Link]
  GS --> SAT[Satellite]
  SAT --> GS
  GS --> TM[Telemetry and Ack Processor]
  TM --> Q
  AP --> AU[(Audit Log)]`,
    deepDives: [
      { title: `Exactly-once effect over a lossy link`, body: `Give each command a per-satellite counter and have the spacecraft accept only the next expected value. Retransmits of an already-executed counter are acked but ignored. This yields ordering and idempotence even if the ground sends a frame five times.` },
      { title: `Verify before execute`, body: `For risky commands use a load-then-execute pattern: upload the sequence, have the satellite report a checksum in telemetry, compare on the ground, and only then send a short execute command. This separates the large lossy transfer from the single critical trigger.` },
      { title: `Authentication and key handling`, body: `Sign or MAC every frame with a key held in an HSM, include the counter in the authenticated data to defeat replay, and support key rotation with an overlap window. Authorisation is checked at the ground before signing, but the satellite is the final enforcer.` },
    ],
    tradeoffs: [`Two-person approval safety vs. response time in anomalies`, `Large batched uploads vs. many small commands (contact time vs. flexibility)`, `Autonomy onboard vs. ground control of every action`],
    followUps: [`What if the contact window is lost mid-sequence?`, `How do you design an emergency command path without weakening authentication?`, `How would you test command sequences without risking the spacecraft?`],
    twists: [{ text: `The primary ground station is struck by an outage 2 minutes before a time-critical pass.`, hint: `Pre-signed approved sequences held in the queue, a backup station with an alternate uplink path, and counters that are per-satellite not per-station so either site can continue.` }],
  }),
  rt({ category, slug: `space-debris-tracking`, title: `Design a Space Debris Tracking and Conjunction Alert System`, difficulty: `Hard`, companies: [`Space situational awareness`, `Aerospace`, `Government agencies`], tags: [`orbit-propagation`, `spatial-index`, `batch-compute`, `alerting`],
    summary: `Maintain orbit estimates for tens of thousands of objects from noisy observations, and efficiently screen for close approaches to warn satellite operators.`,
    functional: [`Ingest radar and optical observations`, `Update each object orbit estimate`, `Screen all pairs for predicted close approaches over several days`, `Compute collision probability for flagged pairs`, `Notify affected operators with updated warnings`],
    nonFunctional: [`Full catalog screening completes in under 30 minutes and reruns several times a day`, `High-risk alert delivered within 5 minutes of detection`, `Reproducible results: same inputs and version yield same output`, `Alerts deduplicated and updated, not repeated`],
    estimation: [`30,000 objects gives n(n-1)/2 = about 450 million pairs; naive pairwise propagation is infeasible`, `Spatial filtering by altitude shells and time bucketing cuts candidates by roughly 1000x to under 500k pairs to examine in detail`, `7-day horizon at 60 s steps = 10,080 steps; 30,000 objects x 10,080 x 24 B = about 7.3 GB of ephemeris per run`],
    api: [`POST /v1/observations {sensor, objectHint, t, measurement, covariance}`, `GET /v1/objects/{id}/ephemeris?from=&to=`, `GET /v1/conjunctions?operator=&minProbability=`, `POST /v1/subscriptions {operator, satellites, threshold}`],
    dataModel: `Object(id, type, state_vector, covariance, epoch, version)|Observation(id, sensor, t, measurement) partitioned by day|Ephemeris blocks keyed by (objectId, timeBucket)|Conjunction(id, objA, objB, tca, miss_distance, probability, version, status)`.split(`|`),
    diagram: `flowchart LR
  OB[Sensor Observations] --> OD[Orbit Determination]
  OD --> CAT[(Object Catalog)]
  CAT --> PR[Propagator Workers]
  PR --> EP[(Ephemeris Store)]
  EP --> SC[Coarse Screening Spatial Index]
  SC --> FN[Fine Close Approach Solver]
  FN --> PC[Probability Calculator]
  PC --> AL[Alert Service]
  AL --> OPS[Satellite Operators]`,
    deepDives: [
      { title: `Avoiding n squared`, body: `Filter in stages. First discard pairs whose perigee-apogee altitude bands cannot overlap, then bucket remaining objects in time and a 3D grid or k-d tree so only neighbours are compared. Only pairs that pass a generous distance threshold go to the expensive refinement.` },
      { title: `Uncertainty matters`, body: `Each orbit carries a covariance that grows with time since last observation. Use padded screening volumes derived from it so poorly tracked objects are not missed, and compute collision probability from the combined covariance rather than raw miss distance.` },
      { title: `Alert lifecycle`, body: `Conjunction events are keyed by pair and approximate time of closest approach and updated as new observations tighten the estimate. Operators receive a stable event id with versions, and alerts are suppressed when probability falls below threshold, avoiding fatigue.` },
    ],
    tradeoffs: [`Wider screening margins (fewer misses) vs. alert noise`, `Recompute everything on a schedule vs. incremental updates for changed objects only`, `Fidelity of force models vs. compute time`],
    followUps: [`How do you handle a breakup event that creates thousands of new objects?`, `How do you merge data from sensors with different accuracy?`, `How would you incorporate operator-provided maneuver plans?`],
  }),
  rt({ category, slug: `engine-test-control-system`, title: `Design an Engine Test Stand Control and Safety System`, difficulty: `Hard`, companies: [`Aerospace`, `Propulsion test`, `Industrial automation`], tags: [`control-system`, `safety-interlock`, `deterministic`, `state-machine`],
    summary: `Automate a hazardous test sequence with valves, igniters and sensors under hard timing, with independent safety interlocks that abort to a safe state regardless of software faults.`,
    functional: [`Execute a timed countdown and test sequence`, `Read sensors and drive valves and actuators in a closed loop`, `Evaluate redline limits and abort automatically`, `Provide operator displays with manual hold and abort`, `Record all data and events with synchronised timestamps`],
    nonFunctional: [`Control loop period 1 ms with jitter under 100 microseconds`, `Abort action begins within 10 ms of a redline violation`, `Safety interlock independent of the main controller and fail-safe on power or link loss`, `Zero data loss in the sequence recording`],
    estimation: [`500 sensors x 1 kHz x 4 B = 2 MB/s raw, 7.2 GB per hour`, `Control loop budget 1 ms: sensor read 200 us, compute 300 us, actuate 200 us, 300 us margin`, `Redline check on 50 critical channels x 3 sample debounce = 3 ms detection plus 5 ms valve actuation = 8 ms, under the 10 ms target`],
    api: [`Operator commands: ARM, START_SEQUENCE, HOLD, RESUME, ABORT over authenticated channel`, `Controller publishes state {phase, T-minus, channels} at 100 Hz`, `Sequence file loaded and hashed before arming`, `GET /v1/runs/{id}/events for post-test review`],
    dataModel: `Sequence(step, time_offset, action, precondition, abort_action) immutable file with hash|Limits(channel, low, high, debounce, phase) per test configuration|Run(runId, sequenceHash, config, start, end)|Event log (t, source, type, value) append-only`.split(`|`),
    diagram: `flowchart LR
  SN[Sensors] --> DAQ[Real-time DAQ]
  DAQ --> CTL[Real-time Controller]
  CTL --> ACT[Valve and Igniter Drivers]
  SN --> SAF[Independent Safety PLC]
  SAF --> ACT
  CTL --> REC[Recorder]
  REC --> DB[(Time-series Archive)]
  CTL --> HMI[Operator Display]
  HMI --> CTL
  HMI --> SAF`,
    deepDives: [
      { title: `Layered safety`, body: `A simple hardwired or PLC safety layer watches the critical channels and can drive the system to a safe state without involvement of the main controller. De-energised outputs default to the safe position, so loss of power or comms aborts the test rather than continuing blind.` },
      { title: `Deterministic execution`, body: `Run the control loop on an RTOS or PREEMPT_RT kernel with pinned cores, preallocated memory and no blocking IO or garbage collection in the loop. Logging goes through a lock-free ring buffer drained by a lower-priority thread, so recording can never delay actuation.` },
      { title: `Sequence as a state machine`, body: `Model the countdown as explicit states with preconditions, such as pressure within band before opening the next valve. Hold and abort are transitions available in every state, and each abort path is predefined and tested, not computed on the fly.` },
    ],
    tradeoffs: [`Automated abort vs. risk of false aborts from noisy sensors (debounce and voting)`, `Single fast controller vs. distributed controllers with network jitter`, `Flexible scripting of sequences vs. verified immutable sequences`],
    followUps: [`How do you handle a sensor that fails mid-test?`, `How would you validate a new sequence before a live test?`, `What happens if the operator console freezes?`],
  }),
  rt({ category, slug: `time-sync-ptp-service`, title: `Design a Time Synchronization Service`, difficulty: `Medium`, companies: [`Telecom`, `Finance`, `Industrial automation`, `Data centers`], tags: [`ptp`, `clock-sync`, `monitoring`, `distributed-systems`],
    summary: `Provide sub-microsecond synchronised time to hundreds of machines and devices from redundant grandmaster clocks, with monitoring that detects drift and failure before timestamps become wrong.`,
    functional: [`Distribute time from GPS-disciplined grandmasters over a PTP network`, `Automatic best-master selection and failover`, `Per-node offset and path-delay measurement`, `Expose a time API with an error bound to applications`, `Alert on drift, asymmetry or loss of reference`],
    nonFunctional: [`Offset from reference under 1 microsecond at p99 for hardware-timestamped nodes`, `Failover to a backup grandmaster in under 5 seconds with offset bounded during holdover`, `Holdover drift under 10 microseconds over 1 hour with an oscillator of good quality`, `Monitoring detects a 1 microsecond fault within 10 seconds`],
    estimation: [`PTP sync messages at 16 per second for 500 nodes = 8,000 sync msgs/s plus equal delay requests, tiny bandwidth`, `Monitoring samples 1/s x 500 nodes x 64 B = 32 KB/s, about 2.8 GB/day`, `Oscillator error 0.1 ppm drift = 0.1 microsecond per second, so 1 hour holdover = 360 microseconds uncorrected, hence need a disciplined OCXO or rubidium to reach the 10 microsecond target`],
    api: [`clock_gettime-style API returning {time, errorBound, syncState}`, `GET /v1/nodes/{id}/offset?from=&to=`, `GET /v1/grandmasters with state and holdover estimate`, `POST /v1/alerts/rules {metric, threshold, duration}`],
    dataModel: `OffsetSample(nodeId, ts, offsetNs, pathDelayNs, gmId) time-series partitioned by node and hour|Node(id, nicTimestamping, boundaryClockHops, role)|Grandmaster(id, reference, state, holdoverSince)|AlertState(rule, node, since)`.split(`|`),
    diagram: `flowchart TB
  GPS[GNSS Receivers] --> GM1[Grandmaster A]
  GPS --> GM2[Grandmaster B]
  GM1 --> BC[PTP Boundary Switches]
  GM2 --> BC
  BC --> N1[Server Nodes with HW Timestamping]
  BC --> N2[Device Nodes]
  N1 --> MON[Offset Collector]
  N2 --> MON
  MON --> TS[(Time-series Store)]
  TS --> AL[Alerting]`,
    deepDives: [
      { title: `Hardware timestamping and boundary clocks`, body: `Software timestamps in the kernel add tens of microseconds of jitter. NIC hardware timestamps at the wire and PTP-aware boundary or transparent clock switches remove queuing delay from the measurement, which is what makes sub-microsecond accuracy possible.` },
      { title: `Holdover and reference loss`, body: `GNSS can be jammed, spoofed or blocked. Use at least two independent grandmasters, cross-check them against each other, and discipline a good oscillator so a node can hold time for a bounded interval when the reference is lost, while the error bound reported to applications grows honestly.` },
      { title: `Exposing uncertainty`, body: `Applications should receive a time plus an error bound, not just a time. Services needing external consistency can wait out the bound before committing, trading a little latency for correctness, and refuse to run when the bound exceeds a limit.` },
    ],
    tradeoffs: [`PTP hardware cost vs. NTP simplicity and lower accuracy`, `Single reference type vs. multiple independent references (cost vs. resilience to GNSS attack)`, `Fast filter response vs. stability under network noise`],
    followUps: [`How do you detect asymmetric path delay, which PTP cannot see?`, `What happens to a node when its offset exceeds the limit?`, `How do you test the system for leap seconds?`],
  }),
  rt({ category, slug: `hard-real-time-scheduler`, title: `Design a Hard Real-Time Task Scheduler`, difficulty: `Hard`, companies: [`Embedded systems`, `Automotive`, `Aerospace`, `Industrial automation`], tags: [`rtos`, `scheduling`, `priority-inversion`, `worst-case-latency`],
    summary: `Build the scheduler of a small RTOS that guarantees periodic tasks meet their deadlines, and show by analysis that bounded blocking and interrupt load do not break the guarantee.`,
    functional: [`Create periodic and sporadic tasks with period, deadline and priority`, `Preemptive priority scheduling with fast context switch`, `Mutexes with priority inheritance or ceiling`, `Timers and interrupt handlers that defer work to tasks`, `Detect and report deadline misses and stack overflow`],
    nonFunctional: [`Context switch and scheduler decision under 5 microseconds on the target MCU`, `Scheduling decision O(1) independent of task count`, `Interrupt latency bounded and documented`, `Schedulability provable offline for the configured task set`],
    estimation: [`Rate-monotonic bound for n=3 tasks is 3 x (2^(1/3) - 1) = 0.78 utilisation`, `Task set: 1 ms task C=0.2, 5 ms task C=1.0, 20 ms task C=4.0 gives U = 0.2 + 0.2 + 0.2 = 0.6, under 0.78 so schedulable`, `Add a worst-case blocking of 0.3 ms on the 1 ms task: response = 0.2 + 0.3 = 0.5 ms plus interrupt time 0.1 = 0.6 ms, under its 1 ms deadline`],
    api: [`task_create(entry, period, deadline, priority, stack)`, `mutex_lock(m, timeout) and mutex_unlock(m)`, `sleep_until(absolute_time)`, `sched_stats(task) returns max_response, misses`],
    dataModel: `TCB(id, priority, state, period, nextRelease, deadline, stackBase, stackLimit)|ReadyBitmap: one bit per priority level plus per-level FIFO queues|MutexControlBlock(owner, ceiling, waiters)|TimerWheel or sorted delta list for releases`.split(`|`),
    diagram: `flowchart LR
  TICK[Timer Interrupt] --> REL[Release Manager]
  REL --> RQ[Ready Bitmap and Queues]
  RQ --> SCH[Scheduler Picks Highest Priority]
  SCH --> CTX[Context Switch]
  CTX --> TASK[Running Task]
  TASK --> MTX[Mutex with Priority Inheritance]
  MTX --> RQ
  ISR[Device Interrupts] --> DEF[Deferred Work Queue]
  DEF --> RQ
  TASK --> WD[Deadline Monitor]`,
    deepDives: [
      { title: `O(1) dispatch`, body: `Keep a bitmap with one bit per priority and use a count-leading-zeros instruction to find the highest ready level in constant time, then pop that level queue. This makes scheduler overhead independent of task count, which keeps the analysis simple.` },
      { title: `Priority inversion`, body: `If a low-priority task holds a lock needed by a high-priority task, a medium task can preempt the holder and delay the high task indefinitely. Priority inheritance or the immediate priority ceiling protocol bounds blocking to one critical section, a number you can add to the response time analysis.` },
      { title: `Interrupts and analysis`, body: `Keep ISRs minimal: acknowledge the device, push an event and let a task do the work, so interrupt time is small and bounded. Include ISR cost and scheduler overhead as extra high-priority load in the response-time equation instead of ignoring it.` },
    ],
    tradeoffs: [`Fixed priority (simple, analysable) vs. EDF (higher utilisation, harder overload behaviour)`, `Tick-based vs. tickless timer (power vs. complexity)`, `Preemptive vs. cooperative (latency vs. fewer race conditions)`],
    followUps: [`What happens when a task overruns its worst-case time?`, `How would you extend the scheduler to multiple cores?`, `How do you measure worst-case execution time credibly?`],
    twists: [{ text: `A new 2 ms task is added and utilisation hits 0.85, over the rate-monotonic bound.`, hint: `The bound is sufficient, not necessary: run exact response-time analysis, and if it fails consider harmonic periods, reducing blocking, or moving to EDF.` }],
  }),
  rt({ category, slug: `can-bus-gateway`, title: `Design a CAN Bus Gateway`, difficulty: `Medium`, companies: [`Automotive`, `Heavy machinery`, `Industrial automation`], tags: [`can-bus`, `gateway`, `embedded`, `network-security`],
    summary: `Build an in-vehicle gateway that bridges several CAN buses and Ethernet, routes and filters messages with bounded latency, and isolates safety-critical networks from external connectivity.`,
    functional: [`Receive frames on multiple CAN channels`, `Route and translate selected frames between channels by ID table`, `Forward diagnostic requests to the right ECU`, `Provide filtered signals to a telematics uplink`, `Log frames and errors for diagnostics`],
    nonFunctional: [`Routing latency under 500 microseconds for priority frames`, `No loss at 100 percent bus load on 500 kbps CAN channels`, `Default-deny between powertrain and external networks`, `Gateway must start and be routing within 100 ms of power-on`],
    estimation: [`Classic CAN frame about 130 bits worst case; at 500 kbps one frame = 0.26 ms, max about 3,800 frames/s per bus`, `4 buses at full load = about 15,400 frames/s through the gateway`, `Buffer budget: 8 ms of burst x 15,400/s = about 123 frames; use 256-frame queues of 16 B headers plus 8 B data = 6 KB per queue`],
    api: [`route_table: {srcBus, canId, mask, dstBus, rewriteId, rateLimit}`, `send_frame(bus, id, data) with priority queue`, `diag_request(ecuAddr, service, payload) over ISO-TP`, `telematics_signals() publishes decoded signals at fixed rate`],
    dataModel: `RouteEntry table in flash, sorted for binary search or hash by CAN ID|Per-bus TX ring buffers with priority ordering|Signal database (id, startBit, length, scale, offset) for decoding|Error counters and frame log ring in RAM with periodic flush`.split(`|`),
    diagram: `flowchart LR
  PT[Powertrain CAN] --> GW[Gateway MCU]
  BD[Body CAN] --> GW
  CH[Chassis CAN] --> GW
  GW --> FW[Filter and Rate Limiter]
  FW --> TM[Telematics Unit]
  TM --> CL[Cloud]
  GW --> DG[Diagnostic Port]
  GW --> LG[(Frame Log)]
  FW --> GW`,
    deepDives: [
      { title: `Arbitration-aware forwarding`, body: `CAN priority is encoded in the identifier, so the gateway must preserve it: keep per-destination queues ordered by ID and transmit highest priority first. A FIFO queue would let a flood of low-priority frames delay a brake message by many frame times.` },
      { title: `Security boundary`, body: `Treat the telematics side as hostile. Only allow-listed IDs flow outward, and inward writes are accepted only for a narrow set of commands with rate limits and plausibility checks, such as rejecting a speed command above a limit. Diagnostic sessions require authentication and are blocked while the vehicle is moving.` },
      { title: `Rate limiting and bus-off`, body: `Per-ID rate limits stop a compromised or faulty node from flooding a destination bus. The gateway also watches error counters and isolates a channel in bus-off state so a wiring fault on one network does not stall routing on the others.` },
    ],
    tradeoffs: [`Hardware acceptance filters (fast, limited slots) vs. software filtering (flexible, CPU cost)`, `Rewriting IDs between buses vs. keeping a global ID plan`, `Logging detail vs. RAM and flash wear`],
    followUps: [`How would you add CAN FD with larger frames?`, `How do you protect against replay of valid frames?`, `How would you support over-the-air updates of the route table?`],
  }),
  rt({ category, slug: `battery-management-cloud`, title: `Design a Cloud Battery Management and Health Platform`, difficulty: `Medium`, companies: [`Automotive`, `Energy storage`, `Micromobility`], tags: [`telemetry`, `predictive-maintenance`, `iot`, `time-series`],
    summary: `Collect cell-level battery data from a large fleet of packs, estimate state of health and remaining life, and detect safety anomalies early, while the pack itself stays safe without the cloud.`,
    functional: [`Ingest pack telemetry such as voltage, current, temperature and cycle count`, `Estimate state of health and remaining useful life per pack`, `Detect anomalies such as cell imbalance or abnormal heating`, `Send alerts and charging-limit recommendations back to the vehicle`, `Fleet reports for warranty and second-life decisions`],
    nonFunctional: [`Safety actions are local to the pack controller; the cloud is advisory`, `Critical anomaly alert to operators within 1 minute of upload`, `Health estimates recomputed daily per pack`, `Data retained for the pack lifetime plus warranty, around 10 years`],
    estimation: [`1 million packs uploading a 2 KB summary every 5 minutes = 3,333 msgs/s and 6.7 MB/s`, `Daily volume = 6.7 MB/s x 86,400 = about 576 GB/day, or 210 TB/year before compression`, `Per-cell detail kept only on trigger: 100 cells x 4 B x 1 Hz x 10 min = 240 KB per anomaly snapshot`],
    api: [`POST /v1/packs/{id}/telemetry {t, summary, cycleCount, cells?}`, `GET /v1/packs/{id}/health`, `GET /v1/fleet/anomalies?severity=&from=`, `PUT /v1/packs/{id}/limits {maxChargeRate, maxSoc}`],
    dataModel: `Telemetry(packId, ts, v, i, tmin, tmax, soc, cycles) time-series partitioned by packId and month|PackHealth(packId, soh, rul, model_version, updated)|AnomalyEvent(packId, ts, type, severity, snapshot_ref)|Limits(packId, value, source, expires) with versions`.split(`|`),
    diagram: `flowchart LR
  BMS[Pack BMS Controller] --> GW[Ingest Gateway]
  GW --> ST[Stream Processor]
  ST --> TS[(Time-series Store)]
  ST --> AD[Anomaly Detector]
  AD --> AL[Alert Service]
  TS --> ML[Health Model Batch Job]
  ML --> HS[(Pack Health Store)]
  HS --> LIM[Limit Recommender]
  LIM --> GW
  HS --> RP[Fleet Reports]`,
    deepDives: [
      { title: `Health estimation`, body: `Compute features per charge cycle such as capacity from coulomb counting between known voltage points and internal resistance from voltage steps under load. Fit a degradation model per chemistry and update it with fleet data, so each pack is compared with the expected curve for its age and usage.` },
      { title: `Anomaly detection`, body: `Combine simple physical rules, such as temperature rising faster than a threshold during low current, with statistical comparison of a cell against its pack neighbours. Rules give explainable, low-latency alerts while models catch slow drift; both keep false positives low by requiring persistence over several samples.` },
      { title: `Advisory control loop`, body: `Limits sent from the cloud are bounded and expire, so a lost connection returns the pack to default conservative limits. The pack controller always enforces hard cell voltage and temperature cutoffs regardless of any cloud instruction.` },
    ],
    tradeoffs: [`Upload summaries (cheap) vs. raw cell data (diagnostic power)`, `Edge anomaly detection (fast, offline) vs. cloud models (fleet context)`, `Aggressive charging limits vs. battery longevity and customer experience`],
    followUps: [`How do you validate the health model across different chemistries and climates?`, `What if a firmware bug reports wrong voltages across a batch?`, `How would you support second-life grading of retired packs?`],
  }),
  rt({ category, slug: `vehicle-charging-sessions`, title: `Design an EV Charging Session Management System`, difficulty: `Medium`, companies: [`EV charging networks`, `Utilities`, `Automotive`], tags: [`ocpp`, `session-management`, `load-balancing`, `payments`],
    summary: `Manage charging sessions across a large network of chargers with flaky connectivity, from authorisation to metering and billing, while keeping total site power within grid limits.`,
    functional: [`Charger connects and stays online via a persistent protocol such as OCPP over WebSocket`, `Authorise a driver and start a session`, `Collect meter values and stop the session`, `Dynamic load management per site to respect connection capacity`, `Produce a bill from verified meter data`],
    nonFunctional: [`Session start authorisation under 2 seconds`, `Meter data never lost; chargers buffer offline and replay`, `Exactly one active session per connector`, `Site power never exceeds the configured limit even if the cloud link drops`],
    estimation: [`500,000 chargers, 40 percent connected at peak hour with sessions = 200,000 sessions`, `Meter values every 30 s per session = 6,667 msgs/s`, `Persistent WebSocket connections 500,000 x about 10 KB state = 5 GB across the gateway tier, at around 50k connections per node needs 10 nodes plus headroom`],
    api: [`Charger to cloud: BootNotification, Authorize, StartTransaction, MeterValues, StopTransaction`, `Cloud to charger: RemoteStart, SetChargingProfile {limit}`, `POST /v1/sessions/{id}/stop`, `GET /v1/sessions?driver=&from=`],
    dataModel: `Connector(chargerId, connectorNo, state, activeSessionId) with unique active session constraint|Session(sessionId, driver, connector, start, stop, kwh, state)|MeterValue(sessionId, ts, kwh, powerKw, signature) append-only|SiteLimit(siteId, maxKw, profile)`.split(`|`),
    diagram: `flowchart LR
  CH[Charger] --> WS[WebSocket Gateway]
  WS --> SM[Session Manager]
  SM --> AU[Authorization Service]
  SM --> DB[(Session Store)]
  WS --> MQ[Meter Value Stream]
  MQ --> BL[Billing Aggregator]
  BL --> PAY[Payment Service]
  SM --> LM[Site Load Manager]
  LM --> WS`,
    deepDives: [
      { title: `Connection management and idempotency`, body: `Chargers reconnect frequently on poor cellular links, so every message carries a transaction id and message id and the server handles duplicates idempotently. Route each charger consistently to one gateway node and keep a short-lived mapping so the session manager can find the connection for a remote command.` },
      { title: `Offline operation`, body: `Chargers must authorise from a local cache of known tokens and queue transactions and meter values when disconnected. On reconnect they replay in order; the server reconciles by transaction id, so a session that ran offline is billed exactly once.` },
      { title: `Dynamic load management`, body: `A site load manager divides available kW among active sessions, for example proportionally with a floor per vehicle, and pushes charging profiles to chargers. Profiles carry a safe default that the charger applies on its own if the cloud goes silent, so the connection limit is never exceeded.` },
    ],
    tradeoffs: [`Fair sharing vs. priority or paid fast-lane sessions`, `Central load decisions vs. local site controller autonomy`, `Real-time payment capture vs. post-session billing`],
    followUps: [`How do you detect and handle a charger that reports implausible energy?`, `How do you roll out firmware to chargers safely?`, `How would you integrate grid signals asking to reduce load by 20 percent?`],
  }),
  rt({ category, slug: `hardware-in-loop-simulation`, title: `Design a Hardware-in-the-Loop Simulation Platform`, difficulty: `Hard`, companies: [`Automotive`, `Aerospace`, `Robotics`], tags: [`simulation`, `real-time`, `test-automation`, `resource-scheduling`],
    summary: `Run automated tests where real controllers are wired to a real-time simulated plant, scheduling scarce test rigs across teams while keeping the simulation deterministic and results reproducible.`,
    functional: [`Define test cases with scenarios, fault injections and pass criteria`, `Reserve and schedule physical rigs with the correct hardware variant`, `Deploy controller software and plant model to a rig`, `Execute in lockstep real time and capture signals`, `Report results and link failures to software versions`],
    nonFunctional: [`Simulation step jitter under 50 microseconds at a 1 ms step`, `Reproducibility: same inputs and versions give same outputs`, `Rig utilisation above 70 percent through queueing and priority`, `Rig always returns to a known safe state between runs`],
    estimation: [`20 rigs x 20 hours/day = 400 rig-hours/day; average test 6 minutes plus 4 minutes setup = 10 minutes gives 2,400 test runs/day`, `Signal logging 2,000 signals x 1 kHz x 4 B = 8 MB/s per rig; 20 rigs = 160 MB/s`, `Daily log volume = 160 MB/s x 72,000 s = about 11.5 TB if all rigs logging, so keep full logs for failures only and metrics for passes`],
    api: [`POST /v1/test-runs {suite, swVersion, rigClass, priority}`, `GET /v1/rigs?class=&state=`, `POST /v1/rigs/{id}/reserve {from, to}`, `GET /v1/test-runs/{id}/results with signal links`],
    dataModel: `Rig(id, class, hwVariant, state, currentRun)|TestRun(id, suite, swVersion, modelVersion, rigId, state, verdict)|Scenario(id, version, parameters, faultInjections, criteria)|SignalLog stored as columnar files keyed by runId`.split(`|`),
    diagram: `flowchart LR
  CI[CI Pipeline] --> SC[Test Scheduler]
  SC --> RQ[(Run Queue)]
  RQ --> RM[Rig Manager]
  RM --> RIG[HIL Rig Real-time Simulator]
  RIG --> ECU[Controller Under Test]
  ECU --> RIG
  RIG --> LG[Signal Logger]
  LG --> ST[(Results Store)]
  ST --> RP[Verdict and Report Service]
  RP --> CI`,
    deepDives: [
      { title: `Deterministic simulation`, body: `The plant model runs on a dedicated real-time target with a fixed step, preallocated memory and I/O synchronised to the step boundary. Anything non-deterministic, such as networking or logging, is decoupled through buffers, so a slow disk cannot cause a missed step and a false failure.` },
      { title: `Rig scheduling`, body: `Rigs are heterogeneous, so match runs on class and hardware variant constraints, then pick by priority and age to avoid starvation. Group runs needing the same software and model onto a rig to avoid repeated flashing, and treat setup time as part of job cost.` },
      { title: `Safe state and reproducibility`, body: `Between runs power-cycle, reset I/O and verify a self-test before declaring the rig free; a failed self-test takes it out of rotation. Record software, model, scenario and rig calibration versions with each run so a failure can be replayed and compared.` },
    ],
    tradeoffs: [`Model fidelity vs. real-time step budget`, `Many cheap software-only simulations vs. fewer realistic HIL runs (cost and coverage)`, `Dedicated rigs per team vs. a shared pool`],
    followUps: [`How do you tell a flaky rig from a real software regression?`, `How would you let engineers debug interactively on a rig without blocking the pool?`, `How do you handle a test that must run overnight for 12 hours?`],
    twists: [{ text: `A release candidate needs the full 2,400-run regression in 8 hours but only 20 rigs exist.`, hint: `Prioritise by risk and impacted components, run software-in-the-loop in parallel for cheap coverage, and shard long suites across rigs while keeping setup grouping.` }],
  }),
  rt({ category, slug: `sensor-fusion-pipeline`, title: `Design a Sensor Fusion Pipeline`, difficulty: `Hard`, companies: [`Autonomous vehicles`, `Robotics`, `Aerospace`, `Drones`], tags: [`sensor-fusion`, `kalman-filter`, `time-alignment`, `low-latency`],
    summary: `Combine asynchronous, noisy data from cameras, radar, lidar and inertial sensors into a single consistent state estimate with bounded latency and graceful handling of sensor failure.`,
    functional: [`Ingest sensor streams with hardware timestamps`, `Align and transform measurements to a common time and coordinate frame`, `Run a filter or tracker to estimate object and ego state`, `Publish fused tracks with covariance at a fixed rate`, `Detect sensor degradation and switch to degraded modes`],
    nonFunctional: [`End-to-end latency from measurement to fused output under 50 ms at p99`, `Output rate steady at 50 Hz regardless of input jitter`, `Time alignment error under 1 ms between sensors`, `Single sensor failure does not stop output; confidence drops visibly`],
    estimation: [`Camera 30 Hz, lidar 10 Hz, radar 20 Hz, IMU 200 Hz: about 260 measurement events/s of detection-level data`, `Lidar raw 1.2 million points x 16 B x 10 Hz = 192 MB/s; camera 6 x 3 MB x 30 = 540 MB/s; so raw bandwidth near 0.75 GB/s stays in node memory and only detections cross the network`, `Latency budget 50 ms: capture 10, per-sensor processing 20, fusion 5, publish 5, margin 10`],
    api: [`on_measurement(sensorId, tHw, frame, detections, covariance)`, `get_state(t) returns ego pose and tracks at time t with covariance`, `publish FusedTracks {t, tracks[], health}`, `calibration: set_extrinsics(sensorId, transform, version)`],
    dataModel: `Measurement ring buffer per sensor ordered by hardware time|Track(id, state vector, covariance, classProb, age, missedCount)|Calibration(sensorId, extrinsics, intrinsics, timeOffset, version)|State history window of the last 1 to 2 seconds for late measurements`.split(`|`),
    diagram: `flowchart LR
  CAM[Camera Detector] --> TS[Time Alignment Buffer]
  LID[Lidar Detector] --> TS
  RAD[Radar Processor] --> TS
  IMU[IMU and Wheel Odometry] --> EGO[Ego Motion Estimator]
  EGO --> TS
  TS --> ASC[Data Association]
  ASC --> FIL[Filter and Track Manager]
  FIL --> HM[Health Monitor]
  FIL --> OUT[Fused Track Output]
  HM --> FIL`,
    deepDives: [
      { title: `Time alignment and out-of-order data`, body: `Sensors have different latencies, so use hardware timestamps from a common clock and process by measurement time, not arrival time. Keep a short state history; when a late measurement arrives, roll the filter back to that time and re-apply later measurements, or propagate the measurement forward, depending on cost.` },
      { title: `Association and filtering`, body: `Predict each track to the measurement time, then match with a gating test based on Mahalanobis distance and an assignment algorithm such as Hungarian or a greedy variant. Update matched tracks with a Kalman-family filter; unmatched tracks age out after several misses and unmatched detections spawn tentative tracks that need confirmation.` },
      { title: `Degradation handling`, body: `Monitor each sensor for dropped frames, covariance inflation and disagreement with the fused estimate. A sensor judged unhealthy has its measurement noise raised or is excluded, and the output reports reduced confidence so planning downstream can slow down rather than trust a blind estimate.` },
    ],
    tradeoffs: [`Early fusion of raw data (more information) vs. late fusion of detections (cheaper, modular)`, `Rollback for late data (accurate) vs. dropping late data (bounded compute)`, `Centralised fusion vs. distributed filters with fewer single points of failure`],
    followUps: [`How do you calibrate and monitor extrinsic drift between sensors?`, `How would you test fusion offline against recorded drives?`, `What changes if one sensor clock drifts by 5 ms?`],
  }),
];
