import { hld } from '../helpers';

const category = `Infrastructure and Platform`;

export const batch4 = [
  hld({
    category, slug: `api-gateway`, title: `Design an API Gateway`, difficulty: `Medium`, companies: [`Amazon`, `Kong`, `Netflix`, `Google`], tags: [`gateway`, `routing`, `authn`, `rate-limiting`],
    summary: `A single front door that authenticates, rate limits, routes and observes traffic to hundreds of backend services without becoming a latency bottleneck or single point of failure.`,
    functional: [`Route requests to backend services by host, path and method`, `Authenticate callers (API keys, JWT, mTLS) and authorize per route`, `Apply rate limits, quotas and request/response transforms`, `Publish route changes without restarts`, `Emit access logs, metrics and traces`],
    nonFunctional: [`Added latency under 5 ms p99 at the gateway`, `99.99% availability with stateless data plane nodes`, `Config changes visible fleet-wide within 10 seconds`, `Fail-safe behavior if the control plane is down (serve last known config)`],
    estimation: [`200k RPS peak, avg 1 KB request + 4 KB response = 5 KB x 200k = 1 GB/s ≈ 8 Gbps through the fleet`, `One node handles ~20k RPS with TLS offload, so 200k / 20k = 10 nodes; run 30 for 3x headroom and zone loss`, `5k routes x 2 KB config = 10 MB, small enough to hold fully in memory on every node`],
    api: [`PUT /admin/v1/routes/{id} {match, upstream, plugins[], timeoutMs}`, `POST /admin/v1/consumers {name, credentials[], plan}`, `GET /admin/v1/routes?version= (config snapshot for data plane)`],
    dataModel: [`routes(route_id, host, path_prefix, methods, upstream_id, plugin_chain, version) in a strongly consistent config store`, `consumers(consumer_id, key_hash, plan_id, status) indexed by key_hash`, `upstreams(upstream_id, targets[], health_policy, lb_algo)`],
    diagram: `flowchart LR
  C[Clients] --> LB[L4 Load Balancer]
  LB --> GW[Gateway Data Plane]
  GW --> AU[Auth Plugin]
  GW --> RL[(Rate Limit Counters)]
  GW --> S1[Service A]
  GW --> S2[Service B]
  CP[Control Plane API] --> CS[(Config Store)]
  CS --> GW
  GW --> OBS[Logs Metrics Traces]`,
    deepDives: [
      { title: `Control plane vs data plane`, body: `Keep request handling on stateless data plane nodes that hold a compiled routing table in memory, and push versioned snapshots from the control plane. If the control plane dies, nodes keep serving the last good snapshot, so a config-store outage never takes down traffic. Compile routes into a radix tree or trie so matching is O(path length) rather than a linear scan.` },
      { title: `Plugin chain and latency budget`, body: `Auth, rate limiting and transforms run as an ordered plugin chain with per-plugin timeouts. Cache JWT validation results and JWKS keys locally, and call remote services (key lookup, quota) only on cache miss. Every synchronous remote call must have a budget and a fail-open or fail-closed policy chosen per plugin, because an auth outage and a rate-limit outage deserve different answers.` },
      { title: `Resilience toward upstreams`, body: `Use connection pooling with keep-alive, per-upstream circuit breakers and outlier ejection, and bounded retries only for idempotent requests. Without a retry budget the gateway amplifies an upstream brownout into a full outage, so cap retries to a small percentage of traffic.` },
    ],
    tradeoffs: [`Central gateway vs. per-service sidecars (single policy point vs. extra hop and blast radius)`, `Fail-open vs. fail-closed when auth or quota dependencies are unavailable`, `Rich plugin ecosystem vs. the latency and risk of running arbitrary code on the hot path`],
    followUps: [`How would you roll out a bad route change safely and roll it back in seconds?`, `How do you support WebSockets and long-lived gRPC streams through the gateway?`, `How do you prevent one tenant's slow upstream from exhausting gateway connections for everyone?`],
  }),
  hld({
    category, slug: `service-mesh`, title: `Design a Service Mesh`, difficulty: `Hard`, companies: [`Google`, `Lyft`, `Microsoft`, `Amazon`], tags: [`service-mesh`, `mtls`, `sidecar`, `xds`],
    summary: `Provide uniform mTLS, traffic management and telemetry for service-to-service calls by moving networking concerns into proxies configured by a central control plane, without per-hop cost or config pushes overwhelming the fleet.`,
    functional: [`Transparent mTLS with automatic workload identity and certificate rotation`, `Traffic policy: retries, timeouts, weighted routing, circuit breaking`, `Authorization policy between workloads (who may call whom)`, `Uniform metrics, traces and access logs for every hop`],
    nonFunctional: [`Proxy adds under 1 ms p99 per hop`, `Control plane outage must not break existing traffic`, `Policy and endpoint updates reach proxies within 5 seconds`, `Certificates rotated every 24h or less with zero dropped connections`],
    estimation: [`2,000 services x 20 pods = 40,000 sidecars; at 50 MB RAM each that is 40,000 x 50 MB = 2 TB RAM of mesh overhead`, `Endpoint churn of 1,000 changes/min pushed to 40k proxies = 40M deltas/min unless scoped; scoping each proxy to ~50 dependencies cuts it ~100x`, `100k mesh RPS at 0.1 core per 1k RPS = 10 cores of proxy CPU, plus 2 extra hops per call`],
    api: [`xDS stream: DiscoveryRequest/Response for clusters, endpoints, routes, secrets`, `POST /v1/policies/authz {source, destination, ports, action}`, `POST /v1/identity/sign {csr, serviceAccountToken} returns short-lived cert`],
    dataModel: [`Service registry: service -> endpoints(ip, port, zone, health, labels)`, `Policy objects: route rules, authz rules, keyed by namespace and workload selector`, `Identity: SPIFFE-style id -> signed cert (24h TTL), root CA in HSM-backed store`],
    diagram: `flowchart TB
  CP[Control Plane] --> REG[(Service Registry)]
  CP --> CA[Certificate Authority]
  CP -->|xDS push| PA[Sidecar A]
  CP -->|xDS push| PB[Sidecar B]
  SA[Service A] --> PA
  PA -->|mTLS| PB
  PB --> SB[Service B]
  PA --> TEL[Telemetry Pipeline]
  PB --> TEL`,
    deepDives: [
      { title: `Config distribution at scale`, body: `Pushing full config to every proxy is quadratic in service count. Scope each sidecar to only the services it declares dependencies on, send incremental deltas over a long-lived stream, and debounce bursts so a rolling deploy does not trigger thousands of full recomputations. The reason is memory and CPU in both control plane and proxies.` },
      { title: `Identity and mTLS`, body: `Each workload proves identity via its platform token, receives a short-lived certificate from the mesh CA, and proxies renew in the background before expiry. Short TTLs make revocation mostly unnecessary, and both sides verify the peer identity, not just the IP, which gives authorization policy a trustworthy subject.` },
      { title: `Failure behavior`, body: `Proxies cache last known config so a control plane outage is a non-event for traffic, only for changes. Use locality-aware load balancing and outlier ejection so a bad zone is drained automatically, and set retry budgets to avoid retry storms across multiple hops.` },
    ],
    tradeoffs: [`Sidecar per pod vs. per-node proxy or proxyless library (isolation vs. resource cost)`, `Strict mTLS everywhere vs. gradual permissive rollout`, `Rich L7 policy vs. proxy CPU and added latency`],
    followUps: [`How do you upgrade the sidecar fleet without restarting every application?`, `How do you extend the mesh across two clusters or a VM fleet?`, `What do you do when the CA is unavailable and certificates are about to expire?`],
    twists: [{ text: `A legacy service speaks plain TCP with a custom protocol and cannot be restarted. How does it join the mesh?`, hint: `Think L4 passthrough, a node-level proxy, and identity-based authz without HTTP semantics.` }],
  }),
  hld({
    category, slug: `service-discovery`, title: `Design a Service Discovery System`, difficulty: `Medium`, companies: [`Netflix`, `HashiCorp`, `Google`, `Airbnb`], tags: [`discovery`, `health-checks`, `consensus`, `dns`],
    summary: `Let thousands of dynamic instances register, be health-checked and be found by clients in seconds, while remaining available even when the registry itself is partitioned or degraded.`,
    functional: [`Register and deregister instances with metadata (zone, version, weight)`, `Health checking with automatic removal of unhealthy instances`, `Lookup by service name, with watch/subscribe for changes`, `Support DNS and API-based discovery`],
    nonFunctional: [`Lookup latency under 5 ms p99 from a local cache`, `Failed instance removed from results within 15 seconds`, `Availability over consistency during partitions (stale reads acceptable)`, `Registry handles 50k instances without operator tuning`],
    estimation: [`50k instances heartbeating every 10 s = 5,000 writes/s`, `Instance record 500 B x 50k = 25 MB total, fits in memory on every registry node`, `50k clients polling every 30 s = ~1,667 lookups/s; with watch streams this drops to change events only`],
    api: [`PUT /v1/services/{name}/instances/{id} {addr, port, zone, meta, ttl}`, `GET /v1/services/{name}?zone=&healthy=true`, `GET /v1/services/{name}/watch?index= (long poll or stream)`],
    dataModel: [`instances(service, instance_id, addr, port, zone, meta, last_heartbeat, status) keyed by service`, `services(name, owner, health_check_policy)`, `Change log with monotonically increasing index for watchers`],
    diagram: `flowchart LR
  I[Service Instances] -->|register heartbeat| R1[Registry Node 1]
  I --> R2[Registry Node 2]
  R1 <--> R2
  R2 <--> R3[Registry Node 3]
  HC[Health Checker] --> I
  HC --> R1
  C[Client Library] -->|watch| R2
  C --> LC[(Local Cache)]
  DNS[DNS Interface] --> R3`,
    deepDives: [
      { title: `Registry consistency model`, body: `Discovery is a classic case for AP over CP: a slightly stale list is fine, while refusing lookups during a partition is not. Use gossip or peer-to-peer replication with last-writer-wins on heartbeat timestamps, or a consensus store for registrations plus caching for reads. Stale endpoints are handled by client-side retries and failure ejection.` },
      { title: `Health and self-preservation`, body: `Combine TTL heartbeats with active probes, since a process can keep heartbeating while its dependencies are broken. When a large fraction of instances suddenly expire (a network partition cutting off the registry, not real failures), enter a self-preservation mode and stop evicting, otherwise you turn a partition into a total outage.` },
      { title: `Client behavior`, body: `Clients keep a local cache, subscribe to changes, and fall back to the last known list if the registry is unreachable. Add jittered refresh and subset the instance list for very large services so thousands of clients do not synchronize their calls and overload one backend.` },
    ],
    tradeoffs: [`Client-side discovery vs. server-side load balancer (smarter routing vs. library burden)`, `DNS-based (universal, TTL-cached) vs. API/stream-based (fast but needs a client)`, `Heartbeat TTL length: fast detection vs. false evictions under GC pauses`],
    followUps: [`How do you drain an instance gracefully during deploys?`, `How do you do discovery across regions with preference for local?`, `What happens when the registry cluster loses quorum?`],
  }),
  hld({
    category, slug: `config-management`, title: `Design a Distributed Configuration Management System`, difficulty: `Medium`, companies: [`Google`, `Facebook`, `Netflix`, `HashiCorp`], tags: [`configuration`, `feature-flags`, `versioning`, `rollout`],
    summary: `Deliver versioned, validated configuration and feature flags to a large fleet quickly and safely, with staged rollout, instant rollback and survival when the config service is down.`,
    functional: [`Create, validate and version configs per service and environment`, `Staged rollout by percentage, region or cohort`, `Rollback to any previous version`, `Clients fetch and subscribe to updates; audit every change`],
    nonFunctional: [`Propagation to 99% of hosts within 30 seconds`, `Read path available even if the write path is down (99.99%)`, `Every change is attributed, reviewed and reversible`, `Bad config must be blocked by validation or caught by canary`],
    estimation: [`100k hosts polling every 30 s = 3,333 requests/s; conditional requests (ETag) make ~99% of them 304 responses`, `A full push of a 50 KB config to 100k hosts = 5 GB; relay tiers and CDN fan-out keep origin egress to a few MB`, `10k configs x 100 versions x 50 KB = 50 GB of version history, trivial to retain`],
    api: [`PUT /v1/configs/{key} {value, schemaVersion, changeReason}`, `POST /v1/rollouts {configKey, version, stages[{percent, bakeMinutes}]}`, `GET /v1/configs/{key}?known=etag (long poll or stream)`],
    dataModel: [`config_versions(key, version, value, author, created_at, schema_id) immutable, append-only`, `rollouts(rollout_id, key, version, stage, status, target_selector)`, `host_state(host_id, key, applied_version, reported_at) for convergence tracking`],
    diagram: `flowchart LR
  ENG[Engineer] --> UI[Config API]
  UI --> VAL[Schema Validator]
  VAL --> DB[(Versioned Store)]
  DB --> RO[Rollout Controller]
  RO --> DIST[Distribution Tier]
  DIST --> AG[Host Agent]
  AG --> APP[Application]
  AG --> LF[(Local Disk Cache)]
  AG -->|applied version| RO`,
    deepDives: [
      { title: `Safe rollout`, body: `Treat config as code: schema validation, code review, then progressive delivery with automatic health gates tied to error rate and latency. Many large outages come from a config pushed everywhere at once, so the rollout controller promotes only if the canary cohort stays healthy, and rollback is just re-pointing to the previous immutable version.` },
      { title: `Distribution`, body: `Agents on each host pull from a tiered relay hierarchy using ETags and long polling, write results to a local file, and applications read the file or a local socket. The local copy means a control plane outage only freezes config, it never breaks hosts, and the tree prevents 100k hosts hitting the origin together.` },
      { title: `Dynamic vs static`, body: `Separate startup config (needs restart, validated at deploy) from dynamic flags (hot reloaded). Hot reload needs atomic swap of the whole config object and a per-key last-known-good fallback if parsing fails, to avoid partially applied state.` },
    ],
    tradeoffs: [`Push vs. pull distribution (latency vs. simplicity and backpressure)`, `Central config service vs. config in the deployment artifact (agility vs. auditability and atomicity with code)`, `Strong validation friction vs. speed of emergency changes`],
    followUps: [`How do you handle a config that must change atomically across five services?`, `How do you stop a bad config from being applied to the agent itself?`, `How do you handle per-request feature flag evaluation at 1M evaluations/s?`],
  }),
  hld({
    category, slug: `secrets-manager`, title: `Design a Secrets Manager`, difficulty: `Hard`, companies: [`HashiCorp`, `Amazon`, `Google`, `Microsoft`], tags: [`secrets`, `encryption`, `kms`, `access-control`],
    summary: `Store and hand out credentials to workloads with strong encryption, fine-grained policy, full audit and short-lived dynamic secrets, while the system itself must never leak or lose its root of trust.`,
    functional: [`Store versioned secrets with access policies`, `Authenticate workloads (cloud identity, Kubernetes token) without a bootstrap secret`, `Issue dynamic short-lived credentials (database users, cloud tokens) with leases`, `Rotate secrets automatically; audit every read`],
    nonFunctional: [`Read latency under 20 ms p99 and 99.99% availability for apps at startup`, `Secrets encrypted at rest and in transit; root key never stored in plaintext`, `Tamper-evident audit log retained 1+ year`, `Revocation effective within 60 seconds`],
    estimation: [`10k apps x 100 secrets = 1M secrets; 5 versions x 2 KB = 10 GB of ciphertext, small enough for a replicated store`, `20k reads/s peak at fleet restart; client-side caching with 5 minute TTL cuts steady state to ~1k/s`, `Dynamic credentials: 50k leases at 1 hour TTL = ~14 renewals/s, plus expiry sweeps`],
    api: [`GET /v1/secrets/{path}?version=`, `PUT /v1/secrets/{path} {value, rotationPolicy}`, `POST /v1/auth/login {method, identityToken} returns short-lived client token`, `POST /v1/leases/{id}/renew and /revoke`],
    dataModel: [`secrets(path, version, ciphertext, wrapped_data_key, created_at) in a replicated consistent store`, `policies(policy_id, path_pattern, capabilities[])`, `leases(lease_id, secret_path, identity, expires_at) indexed by expires_at`, `audit_log append-only with hash chaining`],
    diagram: `flowchart LR
  APP[Workload] -->|identity token| AUTH[Auth Service]
  AUTH --> POL[(Policy Store)]
  APP -->|client token| API[Secrets API]
  API --> ST[(Encrypted Store)]
  API --> KMS[KMS or HSM]
  API --> DYN[Dynamic Secret Engines]
  DYN --> DB[(Target Database)]
  API --> AUD[Audit Log Sink]`,
    deepDives: [
      { title: `Envelope encryption and root of trust`, body: `Each secret is encrypted with a data key, and data keys are wrapped by a master key held in an HSM or cloud KMS, so a database leak yields only ciphertext. Split the unseal key with Shamir sharing or auto-unseal through KMS so no single operator can reconstruct it. Rotating the master key only re-wraps data keys, not every secret.` },
      { title: `Solving secret zero`, body: `Workloads authenticate using platform-attested identity (instance metadata, signed service account token) rather than a stored password, so there is no bootstrap secret to leak. Bind the issued token to short TTL and to the caller identity, and renew it in the background.` },
      { title: `Dynamic secrets and revocation`, body: `Generating a unique database user per client with a lease means a leak is time boxed and every access is attributable. A lease table indexed by expiry drives revocation, and revoking a parent token revokes its children, which handles compromised-host response quickly.` },
    ],
    tradeoffs: [`Dynamic credentials (safer, more moving parts, DB load) vs. rotated static secrets`, `Client caching of secrets (availability) vs. revocation latency`, `Central service vs. cloud-native per-provider stores (portability vs. operational burden)`],
    followUps: [`What happens to running apps if the secrets service is fully down?`, `How do you recover if the master key is lost or compromised?`, `How do you prevent secrets leaking via logs or environment dumps?`],
  }),
  hld({
    category, slug: `container-orchestrator`, title: `Design a Container Orchestrator`, difficulty: `Hard`, companies: [`Google`, `Amazon`, `Microsoft`, `HashiCorp`], tags: [`orchestration`, `control-loop`, `etcd`, `scheduling`],
    summary: `Run a declared desired state of containers across thousands of machines, continuously reconciling reality toward it through level-triggered control loops on top of a consistent state store.`,
    functional: [`Declare workloads (replicas, resources, placement, update strategy)`, `Schedule and start containers on nodes, restart on failure`, `Rolling updates and rollbacks`, `Service networking, config and volume attachment`],
    nonFunctional: [`Control plane highly available (3-5 replicas); workloads keep running if it is down`, `Pod start within 10 seconds of scheduling on a warm node`, `Node failure detected and workloads rescheduled within 60 seconds`, `Strongly consistent state; watch events delivered in order`],
    estimation: [`5,000 nodes x 30 pods = 150k pods; 5 KB per object = 750 MB of core state, fits in memory of a consensus store`, `Node status every 10 s = 500 writes/s; pod churn of 100 changes/s adds fan-out to watchers`, `20k watchers x 100 events/s = 2M event deliveries/s, which requires a watch cache in front of the store`],
    api: [`POST /api/v1/deployments {replicas, template, strategy}`, `GET /api/v1/pods?watch=true&resourceVersion=`, `PATCH /api/v1/nodes/{id}/status {conditions, capacity}`],
    dataModel: [`Objects keyed /registry/{kind}/{ns}/{name} with resourceVersion for optimistic concurrency`, `Spec (desired) and status (observed) kept separate on every object`, `Node leases for cheap heartbeats`],
    diagram: `flowchart TB
  U[User or CI] --> API[API Server]
  API --> ET[(Consistent State Store)]
  SCH[Scheduler] --> API
  CM[Controller Manager] --> API
  API --> KL1[Node Agent 1]
  API --> KL2[Node Agent 2]
  KL1 --> RT1[Container Runtime]
  KL2 --> RT2[Container Runtime]`,
    deepDives: [
      { title: `Level-triggered reconciliation`, body: `Controllers compare desired and observed state and act on the difference rather than on events, so a missed event or crashed controller is repaired on the next loop. Idempotent actions and leader election per controller make the system self-healing, and this design is why the control plane can restart at any time.` },
      { title: `State store as the only source of truth`, body: `All components talk only to the API server, which serializes writes into a consensus store (Raft) and exposes versioned watches. A watch cache in the API server serves most reads and fan-out from memory, protecting the store from thousands of agents. Optimistic concurrency on resourceVersion prevents lost updates between controllers.` },
      { title: `Node failure and eviction`, body: `Nodes renew a lease; if it lapses, the node is marked unreachable and, after a grace period, pods are evicted and recreated elsewhere. Pick the grace period carefully, because evicting too eagerly during a network partition causes duplicate stateful workloads, which is why stateful sets need fencing or volume attach exclusivity.` },
    ],
    tradeoffs: [`Single consistent store (simple, bounded scale) vs. sharded control planes (scale, complexity)`, `Aggressive failure detection vs. avoiding split-brain duplicates`, `Declarative reconciliation (robust) vs. imperative workflows (predictable ordering)`],
    followUps: [`How would you scale beyond 5,000 nodes?`, `How do you do a safe rolling update with a failing readiness probe?`, `How do you recover when the state store loses quorum?`],
  }),
  hld({
    category, slug: `kubernetes-scheduler`, title: `Design a Cluster Scheduler (Kubernetes-style)`, difficulty: `Hard`, companies: [`Google`, `Microsoft`, `Uber`, `Twitter`], tags: [`scheduling`, `bin-packing`, `affinity`, `preemption`],
    summary: `Place a stream of pods with heterogeneous resource and constraint requirements onto thousands of nodes quickly and fairly, balancing packing efficiency, spreading, priorities and scheduling throughput.`,
    functional: [`Place pods respecting CPU, memory, GPU and storage requests`, `Support affinity, anti-affinity, taints, tolerations and topology spread`, `Priorities with preemption of lower-priority pods`, `Gang scheduling for batch jobs`],
    nonFunctional: [`Scheduling throughput of 100+ pods/s on a 5,000-node cluster`, `Decision latency under 100 ms per pod`, `Never oversubscribe a node beyond its allocatable resources`, `Scheduler crash must not lose pending pods`],
    estimation: [`Naive: 5,000 nodes x 10 filter checks = 50k checks per pod; at 100 pods/s = 5M checks/s`, `Scoring only a 10% sample of feasible nodes cuts this to ~500k checks/s with little quality loss`, `Per-node cached state 2 KB x 5,000 = 10 MB, easily held in scheduler memory`],
    api: [`Watch pending pods: GET /api/v1/pods?fieldSelector=spec.nodeName=`, `POST /api/v1/pods/{name}/binding {node}`, `POST /api/v1/pods/{name}/eviction (preemption)`],
    dataModel: [`Scheduler cache: node -> allocatable, requested, labels, taints, pod list`, `Scheduling queue: active, backoff and unschedulable sub-queues ordered by priority`, `Pod spec: requests, limits, affinity terms, priorityClass`],
    diagram: `flowchart LR
  API[API Server] -->|watch pending| Q[Scheduling Queue]
  Q --> F[Filter Predicates]
  F --> S[Score Plugins]
  S --> B[Binder]
  B -->|bind| API
  NC[(Node Cache)] --> F
  API -->|node and pod events| NC
  P[Preemption Logic] --> API
  F -->|no fit| P`,
    deepDives: [
      { title: `Filter then score`, body: `First filter nodes that cannot host the pod (resources, taints, volume zone), then score the survivors (least allocated, spread, affinity) and pick the best. Evaluate only a sample of feasible nodes for large clusters, since the marginal quality of the global optimum is not worth linear cost per pod.` },
      { title: `Optimistic binding and the cache`, body: `Schedule against an in-memory snapshot and assume the pod is placed immediately (assume step), then bind asynchronously; if the bind fails the assumption is rolled back. This pipelining keeps throughput high, and a single scheduler leader avoids two schedulers double booking one node, or multiple schedulers use optimistic transactions on node resource versions.` },
      { title: `Preemption and fairness`, body: `When no node fits a high-priority pod, find the node where evicting the fewest and lowest-priority victims makes it fit, respecting disruption budgets, then wait for the victims to terminate before binding. Add backoff queues so permanently unschedulable pods do not starve the head of the queue, and quotas per tenant for fairness.` },
    ],
    tradeoffs: [`Tight bin packing (cost) vs. spreading (resilience and burst headroom)`, `Centralized scheduler (global view) vs. parallel or sharded schedulers (throughput, conflicts)`, `Preemption (utilization) vs. disruption of running workloads`],
    followUps: [`How would you implement gang scheduling so a job never partially starts?`, `How do you schedule GPUs with topology awareness?`, `How would you reschedule to defragment a cluster without causing outages?`],
    twists: [{ text: `A batch job of 2,000 pods arrives and must start all at once or not at all, while latency-sensitive services keep scheduling.`, hint: `All-or-nothing reservation with a separate queue, and a timeout to avoid deadlock between competing gangs.` }],
  }),
  hld({
    category, slug: `serverless-platform`, title: `Design a Serverless Function Platform`, difficulty: `Hard`, companies: [`Amazon`, `Google`, `Microsoft`, `Cloudflare`], tags: [`serverless`, `cold-start`, `microvm`, `autoscaling`],
    summary: `Run untrusted customer code on demand with strong isolation, scale from zero to thousands of concurrent executions, and hide cold-start latency, billing only for actual use.`,
    functional: [`Deploy function code and configuration (memory, timeout, env)`, `Invoke synchronously via HTTP and asynchronously via queue/event triggers`, `Scale to zero and scale out automatically`, `Per-function concurrency limits, logs and metrics`],
    nonFunctional: [`Warm invocation overhead under 10 ms; cold start under 500 ms for common runtimes`, `Strong tenant isolation (hardware virtualization boundary)`, `99.95% availability of the invoke path`, `Billing accurate to 1 ms of execution`],
    estimation: [`10k invocations/s avg x 100 ms = 1,000 concurrent executions; 5x peak gives 5,000`, `Each microVM 256 MB x 5,000 = 1.25 TB RAM at peak; keep a warm pool of ~10% extra`, `If 5% of 10k/s are cold = 500 sandbox creations/s, which demands snapshot restore or pre-warmed pools`],
    api: [`PUT /v1/functions/{name} {codeUri, runtime, memoryMb, timeoutSec}`, `POST /v1/functions/{name}/invocations (sync) returns payload and requestId`, `POST /v1/functions/{name}/triggers {type, source}`],
    dataModel: [`functions(fn_id, tenant, version, code_ref, runtime, memory, concurrency_limit)`, `Worker state: sandbox_id -> (fn_id, version, state, last_used_at)`, `Invocation records (request_id, start, end, billed_ms, status) for billing and logs`],
    diagram: `flowchart LR
  C[Caller] --> FE[Invoke Frontend]
  FE --> PL[Placement Service]
  PL --> W1[Worker Host 1]
  PL --> W2[Worker Host 2]
  W1 --> MV[MicroVM Sandbox]
  FE --> Q[(Async Queue)]
  Q --> FE
  CS[(Code Store)] --> W1
  W1 --> MET[Metering and Logs]`,
    deepDives: [
      { title: `Isolation and cold starts`, body: `Run each tenant's code in a lightweight microVM, which gives a hardware boundary with much faster boot than a full VM. Cut cold starts with snapshot restore of an initialized runtime, pre-warmed pools for popular runtimes, and code layers cached on workers. The reason to invest here is that cold start dominates tail latency for spiky traffic.` },
      { title: `Placement and routing`, body: `Route an invocation to a worker that already holds a warm sandbox for that function version, using a sticky placement table, and fall back to creating one on a worker with free memory. Sandboxes serve one request at a time (or a bounded count) and are reused for minutes, then reaped, trading idle memory for fewer cold starts.` },
      { title: `Backpressure and fairness`, body: `Enforce per-function and per-account concurrency limits so a runaway function cannot consume the fleet, return fast throttle errors synchronously, and buffer async events in durable queues with retries and a dead-letter queue. Reserved concurrency gives critical functions guaranteed capacity.` },
    ],
    tradeoffs: [`Keeping warm sandboxes (low latency, idle cost) vs. aggressive scale to zero`, `Strong isolation (microVM) vs. density and speed (containers or isolates)`, `Snapshot restore speed vs. security concerns about shared state and randomness`],
    followUps: [`How do you prevent one function's sandbox reuse from leaking data to the next request?`, `How do you support functions that need a VPC network attachment without slow cold starts?`, `How do you handle at-least-once async delivery and idempotency for users?`],
  }),
  hld({
    category, slug: `cdn-design`, title: `Design a Content Delivery Network`, difficulty: `Medium`, companies: [`Cloudflare`, `Akamai`, `Fastly`, `Amazon`], tags: [`cdn`, `caching`, `anycast`, `origin-shield`],
    summary: `Serve static and cacheable content from edge locations close to users, maximizing cache hit ratio and protecting origins, while routing users to the nearest healthy edge and purging content quickly.`,
    functional: [`Cache and serve HTTP content by URL from edge PoPs`, `Honor cache-control, support TTLs, revalidation and stale-while-revalidate`, `Purge by URL, tag or prefix globally`, `TLS termination and optional edge compute or header rules`],
    nonFunctional: [`Cache hit ratio above 95% for static content`, `Time to first byte under 50 ms from the edge for hits`, `Global purge completes within 5 seconds`, `Survive loss of a PoP or an origin without user-visible errors where stale content is allowed`],
    estimation: [`20 Tbps peak = 2.5 TB/s; at 500 KB average object that is 5M requests/s across all PoPs`, `At 95% hit ratio, 5% misses = 250k req/s x 500 KB = 125 GB/s ≈ 1 Tbps toward origins; an origin shield tier cuts this several-fold`, `A PoP with 100 TB of SSD holds roughly 200M objects of 500 KB`],
    api: [`GET https://cdn.example.com/path (cache lookup then origin fetch)`, `POST /v1/purge {urls[], tags[], prefix}`, `PUT /v1/distributions/{id} {origin, cacheRules, tlsCert}`],
    dataModel: [`Edge cache: key (host, path, normalized query, vary headers) -> (object, ttl, etag, size) on SSD with an in-memory index`, `Distribution config: domain -> origin, cache rules, headers`, `Purge log with monotonic sequence number replicated to every PoP`],
    diagram: `flowchart LR
  U[User] --> DNS[DNS or Anycast Routing]
  DNS --> E[Edge PoP]
  E --> MC[(Memory and SSD Cache)]
  E -->|miss| SH[Regional Origin Shield]
  SH --> O[Customer Origin]
  CP[Control Plane] --> E
  PG[Purge Service] --> E
  E --> LG[Logs and Analytics]`,
    deepDives: [
      { title: `Request routing`, body: `Use anycast or DNS-based steering with latency and load measurements to send users to a nearby PoP with spare capacity, and shed load to neighbors when a PoP is hot. Within a PoP, consistent hashing of the URL across cache servers avoids duplicating hot objects on every node and raises the effective cache size.` },
      { title: `Protecting the origin`, body: `A tiered cache with a regional shield means thousands of edges collapse their misses into a few shield requests. Request coalescing makes concurrent misses for the same key wait for one origin fetch, and stale-if-error serves expired content when the origin is down, which prevents a thundering herd during origin trouble.` },
      { title: `Purging and freshness`, body: `Propagate purge commands through a pub/sub fan-out with sequence numbers so PoPs that were offline replay missed purges on reconnect. Surrogate keys (cache tags) let one purge invalidate thousands of related URLs, and soft purge marks content stale for revalidation instead of evicting it.` },
    ],
    tradeoffs: [`Long TTLs (hit ratio, origin protection) vs. freshness and purge cost`, `More PoPs (latency) vs. smaller caches per PoP (lower hit ratio)`, `Caching personalized content via vary keys vs. fragmentation of the cache`],
    followUps: [`How would you serve live video segments through the CDN?`, `How do you handle a cache stampede on a newly viral object?`, `How do you cache content that requires per-user authorization?`],
  }),
  hld({
    category, slug: `waf-reverse-proxy`, title: `Design a Web Application Firewall and Reverse Proxy`, difficulty: `Medium`, companies: [`Cloudflare`, `Akamai`, `Amazon`, `Imperva`], tags: [`waf`, `reverse-proxy`, `rules-engine`, `security`],
    summary: `Inspect every HTTP request at line rate to block attacks such as injection and bots, with a rule engine that is fast, safely updatable and tunable to keep false positives low.`,
    functional: [`Reverse proxy with TLS termination and routing to origins`, `Managed and custom rules (SQL injection, XSS, path traversal, geo, IP reputation)`, `Rate limiting and bot scoring`, `Detection (log) mode and blocking mode, with per-rule overrides`],
    nonFunctional: [`Under 2 ms added p99 latency for inspection`, `Rule updates deployed globally within 1 minute, with safe rollback`, `Fail-open or fail-closed configurable per customer`, `False positive rate monitored and below an agreed threshold`],
    estimation: [`500k RPS x about 1 ms CPU of inspection = 500 cores of WAF CPU`, `On 32-core nodes that is 500 / 32 ≈ 16 nodes; run 32 for 2x headroom and zone failure`, `Logging 10% of requests at 1 KB = 50k x 1 KB = 50 MB/s of security logs`],
    api: [`PUT /v1/sites/{id}/rulesets {ruleIds[], mode, overrides[]}`, `POST /v1/rules {expression, action, priority}`, `GET /v1/events?site=&action=block&from=`],
    dataModel: [`rules(rule_id, phase, expression, action, score, version)`, `sites(site_id, hostnames, origin, ruleset_ids, fail_mode)`, `IP reputation and rate counters in a sharded in-memory store with TTL`],
    diagram: `flowchart LR
  C[Client] --> TLS[TLS Termination]
  TLS --> RL[Rate Limiter]
  RL --> BOT[Bot Scoring]
  BOT --> WAF[Rule Engine]
  WAF -->|allow| O[Origin Servers]
  WAF -->|block| BL[Block Response]
  CP[Rule Control Plane] --> WAF
  WAF --> LOG[Security Event Pipeline]`,
    deepDives: [
      { title: `Fast rule evaluation`, body: `Compile rules into a single automaton or use a multi-pattern matcher (Aho-Corasick or a DFA-based regex engine with linear time guarantees) so cost does not scale with rule count. Avoid backtracking regex engines on the hot path because a crafted input can cause catastrophic backtracking and turn the WAF itself into a denial of service vector.` },
      { title: `Scoring and false positives`, body: `Instead of one rule blocking, accumulate an anomaly score across rules and block over a threshold, which lets many weak signals combine. New rules start in log-only mode with a measured hit rate on real traffic before enforcement, so a bad rule never blocks legitimate customers.` },
      { title: `Safe deployment`, body: `Roll rules out through a canary of PoPs with automatic rollback on error rate or a spike in blocks, since a faulty global rule is a self-inflicted outage. Keep emergency virtual patches for zero-day vulnerabilities on a fast path with the same safeguards.` },
    ],
    tradeoffs: [`Blocking mode (protection) vs. monitoring mode (no customer impact)`, `Deep body inspection (coverage) vs. latency and memory per request`, `Generic managed rules vs. per-customer tuned rules`],
    followUps: [`How do you inspect request bodies for large uploads without buffering everything?`, `How do you detect low and slow credential stuffing across many IPs?`, `What happens to traffic if the rule engine crashes on a malformed request?`],
  }),
  hld({
    category, slug: `ddos-protection`, title: `Design a DDoS Protection System`, difficulty: `Hard`, companies: [`Cloudflare`, `Akamai`, `Google`, `Amazon`], tags: [`ddos`, `anycast`, `scrubbing`, `rate-limiting`],
    summary: `Absorb and filter volumetric, protocol and application-layer attacks far larger than any origin can handle, while keeping legitimate traffic flowing with minimal added latency.`,
    functional: [`Detect attacks across L3/L4 (floods, SYN, amplification) and L7 (HTTP floods)`, `Mitigate automatically with scrubbing, rate limiting and challenges`, `Per-customer protected IP prefixes and policies`, `Real-time attack dashboards and alerts`],
    nonFunctional: [`Absorb 1+ Tbps volumetric attacks across the network`, `Detection to mitigation in under 10 seconds`, `Under 1% of legitimate traffic wrongly dropped (false positives)`, `Mitigation capacity must not depend on a single PoP`],
    estimation: [`1 Tbps attack spread over 100 PoPs = 10 Gbps per PoP, within a single PoP's capacity`, `With 512 byte packets, 1 Tbps = 1e12 / (512 x 8) ≈ 244 Mpps across the network, about 2.4 Mpps per PoP`, `Flow sampling at 1 in 1,000 packets gives ~244k samples/s for detection, which a streaming pipeline can process`],
    api: [`PUT /v1/protections/{prefix} {mode, thresholds, allowlist}`, `GET /v1/attacks?active=true`, `POST /v1/mitigations {target, rule, ttlSec} (manual override)`],
    dataModel: [`Flow samples: (src, dst, proto, ports, bytes, pkts, ts) in a time-series store`, `Baselines: per customer and per destination rolling traffic profile`, `Active mitigations(target, match, action, expires_at) distributed to all edges`],
    diagram: `flowchart LR
  ATK[Attack Traffic] --> ANY[Anycast Edge PoPs]
  LEG[Legit Traffic] --> ANY
  ANY --> FS[Flow Sampler]
  FS --> DET[Detection Engine]
  DET --> MIT[Mitigation Controller]
  MIT --> ANY
  ANY --> SCR[Scrubbing Filters]
  SCR --> ORG[Protected Origin]`,
    deepDives: [
      { title: `Absorb by distribution`, body: `Announce the protected prefixes by anycast from every PoP so attack traffic is split by BGP geography and each site only sees a fraction. Total network capacity must exceed the largest plausible attack, which is why this is an economy-of-scale business. Clean traffic is forwarded to the origin over private tunnels while the origin only accepts traffic from the scrubbing network.` },
      { title: `Detection and filtering`, body: `Compare sampled flow statistics against per-destination baselines and known attack signatures such as reflection from UDP source ports. Mitigate in the cheapest layer first: drop at the NIC or with XDP/eBPF filters before the kernel stack, then SYN cookies and rate limits, and only then L7 challenges, so cost per dropped packet stays tiny.` },
      { title: `Application layer attacks`, body: `HTTP floods look like valid requests, so use per-client rate limits keyed by IP, TLS fingerprint and session, reputation scores, and progressive challenges (JavaScript, proof of work) for suspicious clients. Cache aggressively and serve stale content to keep origins unloaded during the attack.` },
    ],
    tradeoffs: [`Always-on scrubbing (instant, constant latency) vs. on-demand diversion (cheaper, slower to react)`, `Aggressive thresholds (fast block) vs. false positives on flash crowds`, `Challenges to bots vs. harming accessibility and API clients`],
    followUps: [`How do you tell a flash crowd from an attack?`, `How do you defend against a reflection attack that uses your own DNS servers?`, `How do you keep mitigation rules consistent across 100 PoPs within seconds?`],
    twists: [{ text: `The attacker switches to a low-rate attack of 50k RPS with valid-looking, fully browser-like requests aimed at an expensive search endpoint.`, hint: `Cost-weighted rate limits per endpoint, behavioral fingerprinting and caching rather than volume thresholds.` }],
  }),
  hld({
    category, slug: `vpn-service`, title: `Design a VPN Service`, difficulty: `Medium`, companies: [`Cloudflare`, `Cisco`, `Tailscale`, `Google`], tags: [`vpn`, `wireguard`, `tunneling`, `key-management`],
    summary: `Provide encrypted tunnels for millions of users to a global network of gateways, balancing throughput per node, fast handshakes, key management and privacy without per-connection logging.`,
    functional: [`Authenticate users and register devices with public keys`, `Establish encrypted tunnels to a chosen or auto-selected gateway`, `Allocate tunnel IPs and route/NAT traffic`, `Server list with health and load, device and session revocation`],
    nonFunctional: [`Tunnel setup under 1 second; reconnect seamlessly on network change`, `99.9% gateway availability with automatic failover`, `No traffic content or browsing logs stored`, `Throughput close to line rate per gateway`],
    estimation: [`1M concurrent users x 2 Mbps average = 2 Tbps total`, `A gateway sustaining 10 Gbps needs 2 Tbps / 10 Gbps = 200 gateways; with 2x headroom, 400`, `WireGuard-style rekey every 2 minutes: 1M / 120 s ≈ 8.3k handshakes/s across the fleet`],
    api: [`POST /v1/devices {publicKey, platform} returns assigned address and config`, `GET /v1/servers?region= (list with load and health)`, `DELETE /v1/devices/{id} (revoke key from all gateways)`],
    dataModel: [`devices(device_id, user_id, public_key, assigned_ip, created_at, revoked)`, `gateways(gw_id, region, pubkey, endpoint, capacity, load, status)`, `Peer table on each gateway: public key -> allowed IPs, pushed by control plane`],
    diagram: `flowchart LR
  APP[VPN Client] --> AUTH[Auth and Device Service]
  AUTH --> DB[(Device Registry)]
  APP --> LBS[Server Selection]
  LBS --> GW1[Gateway Region A]
  LBS --> GW2[Gateway Region B]
  GW1 --> NAT[NAT and Egress]
  GW2 --> NAT
  NAT --> NET[Internet]
  CP[Control Plane] --> GW1
  CP --> GW2`,
    deepDives: [
      { title: `Data plane efficiency`, body: `Use a modern UDP-based protocol with a small, auditable codebase and in-kernel or eBPF-accelerated packet processing, with multiqueue NICs and receive-side scaling to spread flows across cores. Encryption with AEAD ciphers and hardware AES or ChaCha is cheap, so per-packet overhead and copies are the real bottleneck.` },
      { title: `Key and peer distribution`, body: `The control plane pushes peer entries (public key and allowed IP) to gateways, so gateways hold no user credentials. Adding a device means updating one or a few gateways, and revocation removes the key everywhere within seconds. Keep sessions stateless where possible so a gateway can be replaced and clients simply handshake with another.` },
      { title: `Server selection and failover`, body: `Pick gateways using measured RTT, health and current load reported to the control plane, and give clients a ranked list so they fail over on probe loss. Roaming works because identity is the key, not the source IP, so a phone changing from Wi-Fi to cellular keeps the tunnel after the next authenticated packet.` },
    ],
    tradeoffs: [`No-logs privacy vs. abuse handling and capacity debugging`, `UDP tunnel (fast) vs. TCP/443 fallback (works behind firewalls, slower)`, `Static IP per device (simple, linkable) vs. shared rotating egress IPs`],
    followUps: [`How would you support site-to-site VPN for enterprises with overlapping IP ranges?`, `How do you prevent DNS leaks and handle IPv6?`, `How do you detect and throttle abuse like spam while keeping no logs?`],
  }),
  hld({
    category, slug: `ssh-bastion-access`, title: `Design a Secure SSH Bastion and Access System`, difficulty: `Medium`, companies: [`Google`, `Netflix`, `Teleport`, `Meta`], tags: [`ssh`, `bastion`, `certificates`, `audit`],
    summary: `Give engineers short-lived, audited access to production machines without long-lived keys or open ports, with session recording and just-in-time approval for sensitive systems.`,
    functional: [`Authenticate engineers via SSO and MFA`, `Issue short-lived SSH certificates scoped by role and host group`, `Proxy sessions through a bastion with full session recording`, `Just-in-time elevated access with approval and automatic expiry`],
    nonFunctional: [`Certificate TTL 8 hours or less; no static keys on hosts`, `Session start under 2 seconds; bastion availability 99.9%`, `Immutable, searchable audit trail of commands and sessions`, `Revoke a user's access within 1 minute`],
    estimation: [`10k engineers, ~2,000 concurrent sessions at peak`, `Recording at about 1 KB/s per session = 2 MB/s ≈ 173 GB/day (2 MB x 86,400 s)`, `Cert issuance: 10k/day normally, bursty at start of day, peak maybe 50/s which a signing service handles easily`],
    api: [`POST /v1/certs {publicKey, ssoToken, requestedRoles} returns signed cert`, `POST /v1/access-requests {resource, reason, duration}`, `GET /v1/sessions/{id}/recording`],
    dataModel: [`roles(role_id, host_selector, principals, max_ttl, requires_approval)`, `access_requests(id, user, role, approver, status, expires_at)`, `sessions(session_id, user, host, start, end, recording_ref) with recordings in object storage`],
    diagram: `flowchart LR
  ENG[Engineer] --> SSO[SSO and MFA]
  SSO --> CA[SSH Certificate Authority]
  CA --> ENG
  ENG --> BAS[Bastion Proxy]
  BAS --> HOST[Production Host]
  BAS --> REC[(Session Recordings)]
  BAS --> AUD[Audit Log]
  AP[Approval Workflow] --> CA`,
    deepDives: [
      { title: `Certificates over keys`, body: `Hosts trust only the CA public key, and users get certificates with a few hours of validity and principals matching their role. There is nothing to rotate on hosts and revocation is by expiry, which makes offboarding safe even if a laptop key is stolen. Host certificates signed by the CA also remove trust-on-first-use warnings.` },
      { title: `Bastion and recording`, body: `The bastion terminates the client session, enforces policy, then opens a new session to the target using its own identity, so it can record the terminal stream and also block or flag specific commands. Ship recordings asynchronously to write-once storage; if recording storage is down for a high-sensitivity role, fail closed.` },
      { title: `Break-glass and just-in-time`, body: `Production access defaults to none. Engineers request a role for a limited window; an approver or on-call grants it and the CA issues a cert with that exact expiry, giving least privilege with a clear audit link between ticket, approver and session. A break-glass path with loud alerting covers incidents when the approval system is down.` },
    ],
    tradeoffs: [`Central bastion (audit, choke point) vs. direct access with host-side agents (resilience, no single funnel)`, `Session recording completeness vs. privacy of sensitive data typed into terminals`, `Short TTL (security) vs. friction for long-running sessions and tunnels`],
    followUps: [`What if the SSO or CA is down during a production incident?`, `How do you handle automated systems and CI that need SSH?`, `How would you extend this to database and Kubernetes access?`],
  }),
  hld({
    category, slug: `multi-tenant-saas`, title: `Design a Multi-Tenant SaaS Platform`, difficulty: `Hard`, companies: [`Salesforce`, `Atlassian`, `Slack`, `Shopify`], tags: [`multi-tenancy`, `sharding`, `onboarding`, `noisy-neighbor`],
    summary: `Serve tens of thousands of customers from shared infrastructure with a highly skewed size distribution, while keeping data separated, performance fair and operations such as migrations and tenant moves manageable.`,
    functional: [`Tenant onboarding, configuration and plan management`, `Tenant-scoped data access and per-tenant customization`, `Tenant routing: map every request to the right shard or cell`, `Move a tenant between shards with minimal downtime`],
    nonFunctional: [`99.95% availability; a single tenant cannot degrade others`, `Per-tenant data separation enforced at every layer`, `Onboard a new tenant in under 1 minute`, `Zero-downtime schema migrations across all tenants`],
    estimation: [`50k tenants, 20k RPS total; top 100 tenants generate about 50% of load (heavy skew)`, `Average 2 GB per tenant x 50k = 100 TB; at 500 tenants per shard that is 100 shards of about 1 TB`, `Routing table 50k x 200 B = 10 MB, cacheable at every edge node`],
    api: [`POST /v1/tenants {name, plan, region}`, `Every request carries tenant context via subdomain or token claim`, `POST /admin/v1/tenants/{id}/move {targetShard}`],
    dataModel: [`tenants(tenant_id, plan, region, shard_id, status, feature_flags)`, `Shared-schema tables with tenant_id as leading key column in every primary key and index`, `shard_directory(shard_id, db_endpoint, capacity, tenant_count)`],
    diagram: `flowchart LR
  U[Tenant Users] --> GW[Gateway]
  GW --> RT[Tenant Router]
  RT --> DIR[(Tenant Directory)]
  RT --> A1[App Cell 1]
  RT --> A2[App Cell 2]
  A1 --> S1[(Shard DB 1)]
  A2 --> S2[(Shard DB 2)]
  A1 --> Q[Per-Tenant Queues]
  OPS[Control Plane] --> DIR`,
    deepDives: [
      { title: `Tenancy model`, body: `Choose per tier: pooled shared schema for the long tail (cheapest), schema-per-tenant for mid-size, and dedicated cells for big or regulated customers. Putting tenant_id first in every key keeps each tenant's data contiguous, makes tenant export and delete simple, and lets you move whole tenants between shards.` },
      { title: `Noisy neighbors`, body: `Skew means one heavy tenant can starve others. Apply per-tenant rate limits and concurrency caps at the gateway, weighted fair queuing for background jobs, and per-tenant query budgets. Detect hot tenants from metrics and promote them to their own shard or cell before they hurt anyone.` },
      { title: `Operating at scale`, body: `Migrations run as expand-and-contract so old and new code coexist, applied shard by shard with canary tenants first. Tenant moves use snapshot, then change-data-capture catch-up, then a brief write freeze and directory flip, giving seconds of downtime for one tenant rather than a global maintenance window.` },
    ],
    tradeoffs: [`Pooled (efficient) vs. siloed (isolated) tenancy, usually a tiered mix`, `Shared schema (simple migrations) vs. per-tenant schema (isolation, harder migration fan-out)`, `Cells (limit blast radius) vs. cross-tenant features and analytics`],
    followUps: [`How do you give one enterprise tenant its own region for data residency?`, `How do you run analytics across all tenants without breaking isolation?`, `How do you handle a tenant that outgrows the largest shard?`],
  }),
  hld({
    category, slug: `tenant-isolation`, title: `Design Tenant Isolation for a Shared Platform`, difficulty: `Hard`, companies: [`Amazon`, `Microsoft`, `Salesforce`, `Google`], tags: [`isolation`, `security`, `encryption`, `rate-limiting`],
    summary: `Guarantee that one tenant can neither read another's data nor degrade its performance, using layered controls from identity and data access down to compute, network and per-tenant encryption keys.`,
    functional: [`Tenant identity propagated through every request and background job`, `Data isolation at storage level (row-level security, per-tenant keys)`, `Resource isolation: CPU, memory, I/O and rate quotas per tenant`, `Audit and detect cross-tenant access attempts`],
    nonFunctional: [`Zero cross-tenant data exposure, verified by automated tests and audits`, `One tenant's load spike changes others' p99 by less than 10%`, `Per-tenant key revocation (crypto-shredding) completes within minutes`, `Isolation overhead under 5% of request cost`],
    estimation: [`10k tenants x 10 GB = 100 TB of tenant data, each encrypted under its own data key`, `10k tenant keys x 32 B = 320 KB of key metadata, trivial; the KMS call rate is the real cost, so cache unwrapped keys: 50k reads/s / 100 cache hit factor = 500 KMS calls/s`, `Per-tenant quotas: 10k token buckets x 64 B = 640 KB in memory per gateway node`],
    api: [`Auth token claims: {tenantId, userId, roles}, verified at the edge and re-verified by services`, `POST /admin/v1/tenants/{id}/keys/rotate`, `POST /admin/v1/tenants/{id}/quotas {rps, storageGb, concurrency}`],
    dataModel: [`Every table: tenant_id NOT NULL as first column of the primary key, with database row-level security policy tenant_id = current_setting of session tenant`, `tenant_keys(tenant_id, wrapped_key, version, status)`, `quotas(tenant_id, resource, limit, burst)`],
    diagram: `flowchart LR
  REQ[Request with Token] --> EDGE[Edge Auth]
  EDGE --> CTX[Tenant Context Propagation]
  CTX --> RLM[Quota and Rate Limiter]
  RLM --> SVC[Service Layer]
  SVC --> RLS[(Database with Row Level Security)]
  SVC --> KMS[Per-Tenant Key Service]
  SVC --> JOB[Fair Job Scheduler]
  SVC --> AUD[Isolation Audit Log]`,
    deepDives: [
      { title: `Defense in depth for data`, body: `Do not rely on developers remembering a WHERE clause. Enforce tenant scoping in a data access layer that injects the tenant from the verified request context, and back it with database row-level security so a bug in application code still cannot return another tenant's rows. Add automated cross-tenant tests that run every endpoint as tenant A against tenant B ids.` },
      { title: `Compute and performance isolation`, body: `Use per-tenant token buckets and concurrency limits at the edge, bulkheads (separate pools) for expensive operations, and weighted fair queues for async work so a bulk import does not delay everyone. For high-risk or high-value tenants, offer dedicated pools or cells which removes shared-resource interference entirely.` },
      { title: `Encryption and deletion`, body: `Envelope encryption with a per-tenant key allows crypto-shredding: deleting the tenant key makes backups and replicas unreadable without hunting every copy. Customer-managed keys give enterprise tenants control, but then key unavailability becomes a tenant-specific outage that must be isolated from others.` },
    ],
    tradeoffs: [`Shared pool (cost) vs. dedicated resources (stronger isolation, lower utilization)`, `Per-tenant keys (strong control) vs. KMS cost, caching complexity and key-count scale`, `Strict quotas (fairness) vs. allowing bursts that use idle capacity`],
    followUps: [`How do you ensure background workers and caches do not leak tenant context?`, `How would you prove isolation to an auditor?`, `How do you handle a tenant legally required to be deleted from backups?`],
  }),
  hld({
    category, slug: `usage-metering-billing`, title: `Design a Usage Metering and Billing System`, difficulty: `Hard`, companies: [`Stripe`, `Amazon`, `Twilio`, `Snowflake`], tags: [`metering`, `billing`, `idempotency`, `aggregation`],
    summary: `Capture billions of usage events exactly once in effect, aggregate them into accurate per-customer invoices, and make every charge explainable and auditable.`,
    functional: [`Ingest usage events from services (API calls, GB stored, seats)`, `Aggregate by customer, meter and billing period`, `Apply pricing: tiers, volume discounts, commitments, credits`, `Generate invoices and expose real-time usage to customers`],
    nonFunctional: [`No lost and no double-counted events (idempotent by event id)`, `Usage visible to customers within 5 minutes`, `Invoice totals reproducible from raw events for audit`, `Ingest 1M events/s at peak`],
    estimation: [`Average 300k events/s x 86,400 s = ~25.9B events/day; at 200 B each = ~5.2 TB/day raw`, `Pre-aggregate to 1-minute buckets: 100k customers x 1,440 minutes = 144M rows/day x 100 B = 14.4 GB/day`, `Dedupe window of 24h on event ids: 25.9B x 16 B = ~415 GB, requiring a partitioned store or Bloom filter plus exact check`],
    api: [`POST /v1/usage-events {eventId, customerId, meter, quantity, timestamp}`, `GET /v1/customers/{id}/usage?meter=&from=&to=`, `POST /v1/invoices/{id}/finalize`],
    dataModel: [`raw_events(customer_id, ts, event_id, meter, qty) append-only in a log and columnar archive, partitioned by day`, `usage_agg(customer_id, meter, bucket_start, qty) upserted by stream aggregation`, `invoices(invoice_id, customer, period, lines[], status) plus price_plans(plan_id, version, tiers)`],
    diagram: `flowchart LR
  SVC[Product Services] --> ING[Ingestion API]
  ING --> K[[Durable Event Log]]
  K --> DD[Dedupe Stage]
  DD --> AGG[Stream Aggregator]
  AGG --> UA[(Usage Aggregates)]
  K --> ARC[(Raw Event Archive)]
  UA --> RATE[Rating Engine]
  RATE --> INV[Invoice Generator]
  PLAN[(Price Plans)] --> RATE`,
    deepDives: [
      { title: `Exactly-once in effect`, body: `Producers attach a unique event id and retry freely; the ingestion path is at-least-once and the dedupe stage drops repeats using a keyed state store (customer and id) with a retention window. Aggregates are idempotent upserts from the stream, and the archive plus replay lets you recompute any period, which is the ultimate correctness guarantee.` },
      { title: `Late and corrected data`, body: `Events arrive late, so aggregate by event time with watermarks, keep buckets open for a grace period, and allow late events to adjust closed buckets before invoice finalization. After finalization, corrections become explicit credit or debit adjustments rather than rewriting history, so invoices remain immutable.` },
      { title: `Rating and explainability`, body: `Rating applies versioned price plans to aggregates, handling tiering, proration and commit draw-down, and stores line-item derivations (inputs, plan version) so support can explain every charge. Run a shadow bill in parallel before changing pricing logic and compare totals.` },
    ],
    tradeoffs: [`Real-time aggregation (fresh usage) vs. batch recompute (simpler, cheaper, reproducible)`, `Exact dedupe (state cost) vs. probabilistic filters with exact fallback`, `Per-event pricing granularity vs. pre-aggregated buckets`],
    followUps: [`How do you re-bill a month after discovering a metering bug in one service?`, `How do you prevent a customer from running up a huge bill silently?`, `How do you support committed-use discounts shared across multiple accounts?`],
    twists: [{ text: `A producer bug sent every event twice for 3 hours with different event ids.`, hint: `Content-based fingerprints, anomaly detection on rates, archive replay and credits for the affected window.` }],
  }),
  hld({
    category, slug: `cloud-cost-allocation`, title: `Design a Cloud Cost Allocation and FinOps Platform`, difficulty: `Medium`, companies: [`Amazon`, `Google`, `Microsoft`, `Netflix`], tags: [`finops`, `cost-allocation`, `tagging`, `data-pipeline`],
    summary: `Ingest massive billing line items, attribute every dollar to teams and products (including shared and untagged costs), and surface anomalies and forecasts quickly enough to change behavior.`,
    functional: [`Ingest billing exports and resource inventories from multiple accounts and clouds`, `Allocate costs by tag, account, owner and product, including shared-cost splitting`, `Dashboards, budgets and alerts per team`, `Anomaly detection and forecasting`],
    nonFunctional: [`Cost data visible within 24 hours of the billing export (hourly where available)`, `Allocation totals reconcile with the invoice to the cent`, `Dashboard queries return in under 3 seconds over 12 months`, `Allocation rules versioned so history can be reproduced`],
    estimation: [`100M billing line items/day x 500 B = 50 GB/day raw`, `50 GB x 365 = 18.25 TB per year; columnar compression at about 5x leaves ~3.7 TB`, `Allocation output: 5k resources x 24 hours x 365 days = ~44M rows/year per cost dimension, trivial for an OLAP store`],
    api: [`GET /v1/costs?groupBy=team,service&from=&to=&granularity=day`, `PUT /v1/allocation-rules/{id} {match, split, effectiveFrom}`, `POST /v1/budgets {scope, amount, period, alertThresholds[]}`],
    dataModel: [`line_items(account, resource_id, usage_type, cost, usage_start, tags map) in columnar storage partitioned by day`, `ownership(resource_id or tag value, team, cost_center, valid_from, valid_to)`, `allocated_costs(date, team, product, service, amount, rule_version)`],
    diagram: `flowchart LR
  BILL[Billing Exports] --> ING[Ingestion and Normalization]
  INV[Resource Inventory and Tags] --> ING
  ING --> LAKE[(Cost Data Lake)]
  LAKE --> ALLOC[Allocation Engine]
  RULES[(Allocation Rules)] --> ALLOC
  ALLOC --> OLAP[(OLAP Store)]
  OLAP --> DASH[Dashboards and Budgets]
  OLAP --> ANOM[Anomaly Detection]
  ANOM --> ALR[Alerts]`,
    deepDives: [
      { title: `Allocation hierarchy`, body: `Apply allocation in ordered passes: direct attribution by tag or account first, then inferred ownership from the inventory (for example a resource's parent service), then proportional splitting of shared costs (networking, support, platform clusters) by usage metrics such as requests or CPU hours. Whatever is left is an explicit unallocated bucket, which creates pressure to improve tagging rather than hiding it.` },
      { title: `Data pipeline and reconciliation`, body: `Normalize provider-specific schemas into one model, load idempotently by partition so re-ingestion after late billing corrections replaces rather than duplicates data, and assert that allocated totals equal invoice totals per day. Billing data is restated for weeks, so design for rewriting recent partitions.` },
      { title: `Anomaly detection`, body: `Compare daily spend per team and service to a seasonal baseline (weekday pattern, trailing weeks) and alert on deviations that exceed both a percentage and an absolute dollar threshold, which cuts noise on small services. Join alerts to deployment and inventory changes so the alert says what changed.` },
    ],
    tradeoffs: [`Tag-based allocation (flexible, depends on discipline) vs. account-per-team (clean, rigid)`, `Amortizing reserved or committed discounts evenly vs. by actual usage`, `Showback (visibility) vs. chargeback (accountability, disputes)`],
    followUps: [`How do you allocate the cost of a shared Kubernetes cluster to teams?`, `How do you handle retroactive changes to ownership?`, `How would you recommend rightsizing without risking performance?`],
  }),
  hld({
    category, slug: `autoscaling-service`, title: `Design an Autoscaling Service`, difficulty: `Medium`, companies: [`Amazon`, `Google`, `Netflix`, `Microsoft`], tags: [`autoscaling`, `control-loop`, `metrics`, `capacity`],
    summary: `Continuously adjust instance counts for thousands of groups to match demand, reacting fast enough to protect latency while avoiding flapping, runaway cost and dependence on stale metrics.`,
    functional: [`Define scaling policies (target tracking, step, scheduled, predictive)`, `Evaluate metrics and compute desired capacity within min and max bounds`, `Launch and terminate instances with health checks and cooldowns`, `Audit scaling decisions and expose history`],
    nonFunctional: [`Decision latency under 60 seconds from metric spike to launch request`, `No flapping: scale-in must be conservative`, `Autoscaler outage must not terminate or alter running capacity`, `Handle 20k groups with 1M instances in total`],
    estimation: [`1M instances reporting every 15 s = 66.7k metric samples/s`, `20k groups evaluated every 30 s = ~667 policy evaluations/s, trivially parallel across shards of groups`, `Scaling actions: 1% of groups act per minute = 200 actions/min, about 3.3/s against the compute API`],
    api: [`PUT /v1/groups/{id}/policy {metric, target, min, max, cooldownSec}`, `POST /v1/groups/{id}/capacity {desired} (manual override)`, `GET /v1/groups/{id}/activity`],
    dataModel: [`groups(group_id, min, max, desired, launch_template, policy_ids)`, `policies(policy_id, type, metric, target, scale_out_cooldown, scale_in_cooldown)`, `Metric windows: per group rolling aggregates in a time-series store; activity log of decisions`],
    diagram: `flowchart LR
  I[Instances] --> M[Metrics Pipeline]
  M --> TS[(Time Series Store)]
  TS --> EV[Policy Evaluator]
  POL[(Groups and Policies)] --> EV
  EV --> DEC[Decision Engine]
  DEC --> ACT[Capacity Actuator]
  ACT --> CAPI[Compute API]
  CAPI --> I
  DEC --> LOG[(Activity Log)]`,
    deepDives: [
      { title: `Target tracking control`, body: `Compute desired = ceil(current x metric / target), for example scale to keep average CPU at 50%. Clamp to min and max, limit the step size per period, and make scale-out aggressive but scale-in slow (stabilization window over the max of recent recommendations). This asymmetry matters because under-provisioning hurts users immediately while over-provisioning only costs money for a few minutes.` },
      { title: `Metric quality and lag`, body: `Metrics are delayed and noisy, and new instances take minutes to warm up. Ignore instances still warming, use percentiles or aggregates over several samples, and treat missing data explicitly: a pipeline outage must hold capacity steady rather than read as zero load and scale everything in.` },
      { title: `Predictive and scheduled scaling`, body: `For traffic with daily patterns, forecast from previous weeks and pre-provision ahead of the ramp, using reactive scaling as a safety net on top. Scheduled actions handle known events like a launch, and all methods feed one decision engine taking the maximum desired capacity.` },
    ],
    tradeoffs: [`Reactive (simple) vs. predictive (smoother, wrong forecasts waste money)`, `Fast scale-in (cost) vs. slow scale-in (stability)`, `CPU metrics (easy) vs. request-queue or latency metrics (closer to user impact)`],
    followUps: [`How do you autoscale a service whose bottleneck is a downstream database?`, `How do you avoid every group scaling out at once and exhausting the instance pool?`, `How would you scale to zero and still meet latency targets on the first request?`],
  }),
  hld({
    category, slug: `blue-green-deploy`, title: `Design a Blue-Green Deployment System`, difficulty: `Medium`, companies: [`Amazon`, `Netflix`, `Etsy`, `Spotify`], tags: [`deployment`, `blue-green`, `rollback`, `traffic-switching`],
    summary: `Release new versions by standing up a full parallel environment and switching traffic atomically, so rollback is a routing change rather than a redeploy, while handling shared databases and in-flight requests.`,
    functional: [`Provision a green environment identical to the live blue one`, `Run smoke and verification tests against green before exposure`, `Switch traffic via load balancer or DNS with connection draining`, `Instant rollback and automated teardown of the idle environment`],
    nonFunctional: [`Switch completes in under 30 seconds with zero failed requests`, `Rollback in under 1 minute`, `Deployment pipeline is auditable and idempotent`, `Capacity cost of the temporary second environment is bounded`],
    estimation: [`500 deploys/day, each service averaging 100 pods, green running 15 minutes before teardown`, `Extra capacity = 500 x 100 x 15 min / 1,440 min per day ≈ 521 pods running on average`, `If the fleet averages 100,000 pods, blue-green overhead is about 0.5% of capacity`],
    api: [`POST /v1/deployments {service, version, strategy: blue-green}`, `POST /v1/deployments/{id}/promote`, `POST /v1/deployments/{id}/rollback`],
    dataModel: [`deployments(deploy_id, service, from_version, to_version, state, started_at)`, `environments(service, color, version, capacity, health, weight)`, `Routing rule: service -> active color (single atomic pointer) in the config store`],
    diagram: `flowchart LR
  CI[CI Pipeline] --> DC[Deploy Controller]
  DC --> G[Green Environment]
  DC --> TST[Smoke Tests]
  TST --> G
  LB[Load Balancer] -->|100 percent| B[Blue Environment]
  DC -->|switch| LB
  LB -.->|after switch| G
  G --> DB[(Shared Database)]
  B --> DB
  MON[Health Monitor] --> DC`,
    deepDives: [
      { title: `Atomic switch and draining`, body: `Flip a single routing pointer (load balancer target group weight or service mesh route) so there is no partial state, and keep blue running with connection draining so in-flight requests and long-lived connections finish. Keep blue warm for a bake period, because rollback is only instant while the old environment is still running.` },
      { title: `Database compatibility`, body: `Both colors share one database, so schema changes must follow expand-and-contract: add new columns or tables first in a backward compatible way, deploy code, then remove old structures in a later release. This is the real difficulty of blue-green, since routing is easy but irreversible migrations make rollback unsafe.` },
      { title: `Verification before cutover`, body: `Test green with synthetic traffic and replayed or shadowed production requests, and compare error rates and latency, before any user sees it. Warm caches and connection pools beforehand, otherwise the switch causes a latency spike that looks like a regression.` },
    ],
    tradeoffs: [`Blue-green (fast rollback, double capacity) vs. rolling update (cheaper, slower rollback, mixed versions)`, `Atomic switch (simple) vs. gradual shifting as in canary (safer for unknown regressions)`, `Long bake time (safety) vs. paying for two environments`],
    followUps: [`How do you handle a deployment that changes a message queue schema consumed by other services?`, `How do you deal with user sessions and caches tied to one color?`, `How would you blue-green a stateful service like a database?`],
  }),
  hld({
    category, slug: `canary-release-system`, title: `Design a Canary Release System`, difficulty: `Medium`, companies: [`Google`, `Netflix`, `Facebook`, `Uber`], tags: [`canary`, `progressive-delivery`, `metrics-analysis`, `rollback`],
    summary: `Expose a new version to a small slice of real traffic, compare it statistically to the baseline, and automatically promote or roll back, catching regressions with minimal user impact.`,
    functional: [`Deploy a canary alongside the stable version and route a configurable traffic share`, `Progressive stages (for example 1%, 5%, 25%, 100%) with bake times`, `Automated analysis of error rate, latency and business metrics versus baseline`, `Automatic rollback and manual pause or override`],
    nonFunctional: [`Detect a significant regression within 5 minutes at each stage`, `Rollback of the canary in under 60 seconds`, `Low false rollback rate (statistically sound comparisons)`, `Works for services with 100 RPS to 100k RPS`],
    estimation: [`100k RPS service, 1% canary = 1,000 RPS; a 5 minute window = 300k requests`, `To detect error rate rising from 0.1% to 0.2% with 300k requests, expected canary errors are 300 vs 600, a clear signal; at 100 RPS it needs 5 minutes x 60 x 100 = 30k requests, so bake time must grow for small services`, `Four stages x 10 minutes = 40 minutes total rollout time`],
    api: [`POST /v1/releases {service, version, stages[{percent, bakeMin}], analysisConfig}`, `POST /v1/releases/{id}/abort`, `GET /v1/releases/{id}/analysis (metrics, verdict, confidence)`],
    dataModel: [`releases(release_id, service, version, stage, status, started_at)`, `analysis_config(metric, direction, threshold, min_samples, weight)`, `Metrics series tagged with version label (canary vs baseline) in time-series store`],
    diagram: `flowchart LR
  CI[Pipeline] --> RC[Release Controller]
  RC --> CAN[Canary Instances]
  RC --> BASE[Baseline Instances]
  TR[Traffic Router] -->|small share| CAN
  TR -->|rest| BASE
  CAN --> MET[(Metrics Store)]
  BASE --> MET
  MET --> AN[Canary Analyzer]
  AN -->|promote or rollback| RC
  RC --> TR`,
    deepDives: [
      { title: `Fair comparison`, body: `Compare the canary against a freshly deployed baseline of the same size (not the long-running fleet) to remove noise from warm caches, uptime and instance age. Route by consistent hashing on user or request id so the same user stays on one version, and keep traffic mix comparable between the groups.` },
      { title: `Statistical analysis`, body: `Use tests such as Mann-Whitney or a sequential test on key metrics with a minimum sample size and an effect threshold, and combine several metrics into a verdict score. Pure fixed thresholds are brittle across services; relative comparison to baseline adapts to normal variation, while hard guardrails (error rate above an absolute ceiling) abort immediately.` },
      { title: `Beyond technical metrics`, body: `Include business signals such as checkout conversion or crash rate, as some regressions are functional and invisible in latency or 5xx. Feature flags complement canaries by decoupling code deployment from exposure, so risky features can be dark-launched and turned off without a redeploy.` },
    ],
    tradeoffs: [`Longer bake (more confidence) vs. release velocity`, `Per-user stickiness (consistent experience) vs. pure random request splitting (faster stats)`, `Automated rollback (speed) vs. human judgment for ambiguous signals`],
    followUps: [`How do you canary a change that is only exercised by rare requests?`, `How do you handle database migrations that are not backward compatible with a canary?`, `How do you canary across regions in sequence?`],
  }),
  hld({
    category, slug: `chaos-engineering-platform`, title: `Design a Chaos Engineering Platform`, difficulty: `Medium`, companies: [`Netflix`, `Amazon`, `Gremlin`, `Microsoft`], tags: [`chaos-engineering`, `fault-injection`, `resilience`, `safety`],
    summary: `Run controlled fault-injection experiments in production-like environments to validate resilience hypotheses, with strict blast-radius limits, automatic abort and clear evidence of what was learned.`,
    functional: [`Define experiments with hypothesis, steady-state metrics, target and fault type`, `Inject faults: latency, errors, instance kill, network partition, dependency failure`, `Automatic abort when guardrail metrics breach`, `Schedule, report and track findings and remediation`],
    nonFunctional: [`Abort and fault removal within 10 seconds of guardrail breach`, `Blast radius capped (for example 5% of traffic or one cell)`, `Fault injection control plane must itself be highly reliable and auditable`, `Experiments never run during incidents or freezes`],
    estimation: [`500 services; 100 experiments/day x 10 minutes = 1,000 experiment-minutes = ~16.7 hours of injection per day`, `Average concurrent experiments = 1,000 / 1,440 ≈ 0.7, so a small number of concurrency slots suffices`, `Guardrail evaluation every 5 s for 10 active metrics = 2 queries/s per experiment, negligible`],
    api: [`POST /v1/experiments {hypothesis, target, fault, durationSec, blastRadius, guardrails[]}`, `POST /v1/experiments/{id}/abort`, `GET /v1/experiments/{id}/report`],
    dataModel: [`experiments(id, owner, target_selector, fault_spec, schedule, status)`, `runs(run_id, experiment_id, start, end, outcome, abort_reason)`, `findings(run_id, observation, severity, ticket_ref)`],
    diagram: `flowchart LR
  ENG[Engineer] --> API[Experiment API]
  API --> POL[Safety Policy Check]
  POL --> ORCH[Orchestrator]
  ORCH --> AG[Fault Agents]
  AG --> SVC[Target Services]
  SVC --> MET[(Metrics Store)]
  MET --> GRD[Guardrail Monitor]
  GRD -->|breach| ORCH
  ORCH --> REP[Reports and Findings]`,
    deepDives: [
      { title: `Safety first`, body: `Every experiment declares a steady-state hypothesis, a limited target and abort conditions before running. A guardrail monitor watches customer-facing metrics independently of the orchestrator and triggers the kill switch; agents also auto-expire faults after a maximum duration, so a crash of the platform cannot leave a fault active forever.` },
      { title: `Fault injection mechanisms`, body: `Inject at the lowest practical layer: host agents for process kill, CPU and network faults using tc and iptables, and proxy or mesh-level faults for per-request latency and error injection, which allows precise percentage targeting. Request-level tagging lets only synthetic or opted-in traffic experience faults.` },
      { title: `Learning loop`, body: `Value comes from findings, not breakage. Record whether the hypothesis held, auto-open tickets for gaps (missing timeouts, no fallback), and rerun the experiment as a regression test in CI or on a schedule. Start in staging, then a canary slice of production, then wider, and use game days to practice human response.` },
    ],
    tradeoffs: [`Production experiments (realistic) vs. staging (safe, less representative)`, `Randomized continuous chaos vs. scheduled, reviewed experiments`, `Broad blast radius (more signal) vs. minimal customer risk`],
    followUps: [`How do you stop experiments from colliding with each other or with a deploy?`, `How would you test a regional failure without a real outage?`, `What guardrails would you pick for a payments service?`],
  }),
  hld({
    category, slug: `incident-paging-system`, title: `Design an Incident Alerting and Paging System`, difficulty: `Medium`, companies: [`PagerDuty`, `Atlassian`, `Google`, `Datadog`], tags: [`alerting`, `on-call`, `deduplication`, `notifications`],
    summary: `Turn a flood of monitoring alerts into a few actionable incidents and reliably wake the right on-call human through multiple channels, even when most of the infrastructure is on fire.`,
    functional: [`Ingest alerts via API and integrations from many monitoring tools`, `Deduplicate and group alerts into incidents`, `Route by service, schedule and escalation policy (with overrides)`, `Notify via push, SMS and phone call with acknowledgment, escalate on timeout`],
    nonFunctional: [`Alert accepted and durable within 1 second; page sent within 30 seconds`, `99.99% availability, independent of the customers' infrastructure and cloud region`, `No lost alerts even under 50x spikes`, `Notification providers are redundant with automatic failover`],
    estimation: [`Storm: 50k alerts/min = ~833/s ingested; grouping reduces ~50:1 to 1k incidents/min ≈ 17/s`, `Each incident notifies 2 people on average via 2 channels = ~68 notifications/s`, `Alert payload 2 KB x 50k/min = 100 MB/min ≈ 144 GB/day if sustained, retained for 90 days only in compressed form`],
    api: [`POST /v1/events {routingKey, dedupKey, severity, summary, payload}`, `POST /v1/incidents/{id}/acknowledge and /resolve`, `PUT /v1/schedules/{id} {layers[], overrides[]}`],
    dataModel: [`incidents(incident_id, service, dedup_key, state, assignee, created_at) partitioned by service`, `escalation_policies(policy_id, steps[{targets, delaySec}])`, `schedules(schedule_id, layers, overrides) resolved to a current on-call at query time`],
    diagram: `flowchart LR
  MON[Monitoring Tools] --> ING[Ingest API]
  ING --> K[[Durable Queue]]
  K --> DED[Dedup and Grouping]
  DED --> INC[(Incident Store)]
  DED --> RT[Routing and On-Call Resolver]
  RT --> ESC[Escalation Timers]
  ESC --> NOT[Notification Dispatcher]
  NOT --> SMS[SMS Provider]
  NOT --> VOICE[Voice Provider]
  NOT --> PUSH[Push Service]`,
    deepDives: [
      { title: `Reliability of the paging path`, body: `The tool must work when everything else is down, so run it across independent regions and cloud providers, accept events into a durable queue before any processing, and use at least two providers per channel with automatic failover and delivery receipts. Test paths continually with synthetic end-to-end pages, since a silent notification failure is the worst failure mode.` },
      { title: `Deduplication and grouping`, body: `Use the dedup key to merge repeated alerts into one incident, and time-window plus topology-based grouping (same service or host) to collapse storms. Keep alert fatigue low, but never suppress the first alert of a new problem; suppression rules should be explicit, expiring and visible.` },
      { title: `Escalation timers`, body: `Persist timers in a durable scheduler (delay queue keyed by incident and step) rather than in memory, so a node restart does not forget to escalate. Acknowledgment cancels the next step but unacknowledged pages escalate to the next person, then to the manager, and reacknowledge timeouts return the incident to triggered state.` },
    ],
    tradeoffs: [`Aggressive grouping (less noise) vs. risk of hiding a distinct failure`, `Many notification channels (reach) vs. cost and complexity`, `Self-hosted alerting (control) vs. dependence on the same infrastructure being monitored`],
    followUps: [`What if the SMS provider is delayed by 10 minutes during a major outage?`, `How do you handle on-call schedule changes while an incident is open?`, `How would you add automatic incident creation from SLO burn rate?`],
  }),
  hld({
    category, slug: `status-page-system`, title: `Design a Status Page System`, difficulty: `Easy`, companies: [`Atlassian`, `GitHub`, `Cloudflare`, `Stripe`], tags: [`status-page`, `static-hosting`, `notifications`, `availability`],
    summary: `Publish component health and incident updates to millions of anxious viewers during an outage, on infrastructure fully independent of the systems it reports on.`,
    functional: [`Components with status (operational, degraded, outage) and incident timelines`, `Operators post updates; automated monitors can update component status`, `Subscribers receive email, SMS and webhook notifications`, `Scheduled maintenance announcements and uptime history`],
    nonFunctional: [`Page stays available (99.99%) during a customer-side total outage`, `Updates visible to viewers within 30 seconds of publishing`, `Handle 100x traffic spikes during incidents`, `Notifications sent to all subscribers within 10 minutes`],
    estimation: [`Outage peak: 5M viewers/min = ~83k RPS; page of 50 KB x 83k = ~4.2 GB/s, served from CDN edges`, `With 2M email subscribers at 1k emails/s = 2,000 s ≈ 33 minutes; need ~4k/s throughput to meet the 10 minute target (2M / 600 s = 3.3k/s)`, `Origin load with 30 s CDN TTL: one regeneration per PoP per 30 s, a few hundred requests/s at most`],
    api: [`GET /api/v2/summary.json (public, cached)`, `POST /v1/incidents {title, status, components[], message}`, `POST /v1/subscribers {channel, target, components[]}`],
    dataModel: [`components(component_id, page_id, name, status, group)`, `incidents(incident_id, page_id, status, started_at) and incident_updates(update_id, incident_id, body, ts)`, `subscribers(subscriber_id, page_id, channel, target, confirmed, component_filter)`],
    diagram: `flowchart LR
  OP[Operator or Monitor] --> ADM[Admin API]
  ADM --> DB[(Primary Store)]
  DB --> GEN[Static Page Generator]
  GEN --> OBJ[(Object Storage)]
  OBJ --> CDN[CDN]
  V[Viewers] --> CDN
  DB --> FAN[Notification Fan-out]
  FAN --> Q[[Send Queue]]
  Q --> EM[Email SMS Webhook Senders]`,
    deepDives: [
      { title: `Static and independent`, body: `Pre-render the public page and JSON feed into static files on object storage behind a CDN, so viewers never touch a database and traffic spikes are absorbed by edges. Host it in a different provider, region and DNS from the main product, otherwise the page is down exactly when it is needed most.` },
      { title: `Notification fan-out`, body: `Writing one update fans out to millions of subscribers, so publish a message per batch of subscribers onto a queue and let a worker pool send with provider rate limits, retries and idempotency keys to avoid duplicate sends. Filter by subscribed components so people only hear about relevant incidents, and always include an unsubscribe token.` },
      { title: `Automation and trust`, body: `Automated monitors can flip components to degraded, but human-authored messages carry the narrative; require approval or a delay for automatic outage declarations to avoid false alarms. Keep an immutable history of updates, since customers rely on it for SLA claims.` },
    ],
    tradeoffs: [`Fully manual updates (accurate, slow) vs. automated status (fast, risk of false positives)`, `Static regeneration (robust) vs. dynamic rendering (real-time, fragile)`, `Hosting separately (independent) vs. same platform (simpler operations)`],
    followUps: [`How do you prevent the status page itself from being a DDoS target?`, `How do you let customers see per-region status for their own tenant?`, `How would you compute and display uptime percentages honestly?`],
  }),
  hld({
    category, slug: `backup-and-restore`, title: `Design a Backup and Restore System`, difficulty: `Medium`, companies: [`Amazon`, `Google`, `Veeam`, `Dropbox`], tags: [`backup`, `deduplication`, `snapshots`, `rpo-rto`],
    summary: `Protect petabytes of data with efficient incremental backups, long retention and verified restores that meet recovery time and point objectives, including protection against ransomware and operator error.`,
    functional: [`Scheduled full, incremental and continuous (log shipping) backups for databases and volumes`, `Retention policies with tiering and expiry`, `Point-in-time restore and cross-region copies`, `Automated restore verification and reporting`],
    nonFunctional: [`RPO of 15 minutes for databases; RTO of 1 hour for a 10 TB restore`, `Backups immutable for the retention window (ransomware-safe)`, `Durability of eleven nines for stored backups`, `Backup load must not degrade production`],
    estimation: [`5 PB protected; 2% daily change = 100 TB/day; dedup and compression at 3x leaves ~33 TB/day stored`, `100 TB in an 8 hour window = 100e12 / 28,800 s ≈ 3.5 GB/s aggregate backup throughput`, `Restoring 10 TB in 1 hour needs 10e12 / 3,600 ≈ 2.8 GB/s, which pushes parallel restore across many nodes`],
    api: [`POST /v1/policies {resource, schedule, retention, targetRegion, immutable}`, `POST /v1/restores {backupId or timestamp, target}`, `GET /v1/backups?resource=&from=`],
    dataModel: [`backup_catalog(backup_id, resource, type, start, end, base_id, manifest_ref, state)`, `chunks(chunk_hash, size, location, refcount) content-addressed for dedup`, `manifests(backup_id, ordered list of chunk hashes) per file or block range`],
    diagram: `flowchart LR
  SRC[Databases and Volumes] --> AG[Backup Agents]
  AG --> CH[Chunker and Dedup]
  CH --> IDX[(Chunk Index)]
  CH --> STG[(Object Storage Hot Tier)]
  STG --> COLD[(Archive Tier)]
  STG --> XR[(Cross-Region Copy)]
  CAT[(Backup Catalog)] --> RES[Restore Orchestrator]
  RES --> STG
  VER[Restore Verifier] --> RES`,
    deepDives: [
      { title: `Incremental and dedup`, body: `Take a snapshot, then ship only changed blocks using change tracking, split into content-defined chunks hashed for global dedup. A forever-incremental model with synthetic fulls (manifests that reference existing chunks) avoids ever re-reading the whole source, and reference counting with deferred garbage collection controls deletion.` },
      { title: `Ransomware and immutability`, body: `Write backups to object lock or WORM storage with a retention lock, in a separate account with separate credentials, so even a compromised admin cannot delete them. Add an offline or logically air-gapped copy and require multi-party approval for deletion or retention changes.` },
      { title: `Proving restores work`, body: `A backup that has not been restored is a hope, not a backup. Continuously run automated restore tests into a sandbox, verify checksums and application-level checks (database starts, row counts), and report the measured RTO. Parallelize restore by fetching chunks from many nodes and prioritizing hot data so the service can come up before everything is copied.` },
    ],
    tradeoffs: [`Frequent incrementals (low RPO, restore chain complexity) vs. periodic fulls (simple, heavy)`, `Deduplication (savings) vs. restore speed from fragmented chunks and encryption interplay`, `Hot storage (fast RTO) vs. archive tier (cheap, hours to retrieve)`],
    followUps: [`How do you back up a database consistently without long locks?`, `How do you handle GDPR deletion requests with immutable backups?`, `How would you restore a single table or file without restoring the whole volume?`],
  }),
  hld({
    category, slug: `multi-region-disaster-recovery`, title: `Design Multi-Region Disaster Recovery`, difficulty: `Hard`, companies: [`Amazon`, `Netflix`, `Google`, `Stripe`], tags: [`disaster-recovery`, `failover`, `replication`, `rpo-rto`],
    summary: `Keep a service running through the loss of an entire region by choosing the right replication and traffic strategy for the RPO, RTO and cost, and rehearsing failover so it works when needed.`,
    functional: [`Replicate data and configuration across regions`, `Detect regional failure and fail traffic over (automatic or operator-approved)`, `Failback safely after recovery with data reconciliation`, `Regular failover drills and runbooks`],
    nonFunctional: [`RTO of 5 minutes and RPO under 30 seconds for tier-1 services`, `No split-brain: only one region accepts writes for a given record unless designed for conflicts`, `Failover path must not depend on the failed region`, `Standby capacity sufficient to take 100% of traffic`],
    estimation: [`Cross-region RTT of ~70 ms: synchronous replication would add 70 ms to every write, so tier-1 uses async with seconds of lag`, `20k writes/s x 1 KB = 20 MB/s = 160 Mbps replication bandwidth, easily affordable`, `Active-active across 3 regions: if one fails, the other two each take 1/2 of traffic instead of 1/3, so each must run at under 67% utilization normally (headroom of 50% over current load)`],
    api: [`POST /v1/failover {fromRegion, toRegion, mode}`, `GET /v1/regions/health`, `PUT /v1/traffic-policy {weights by region}`],
    dataModel: [`Region state: (region, role primary or standby, replication_lag, health)`, `Data tier choices: single-leader with async replica, multi-leader with conflict resolution, or globally consistent store with consensus`, `Failover record: (id, trigger, started, completed, data_loss_estimate)`],
    diagram: `flowchart TB
  U[Users] --> GD[Global DNS or Anycast]
  GD --> RA[Region A Active]
  GD -.-> RB[Region B Standby or Active]
  RA --> DA[(Primary Database)]
  RB --> DB2[(Replica Database)]
  DA -->|async replication| DB2
  HC[Independent Health Checks] --> GD
  OPS[Failover Controller] --> GD
  OPS --> DB2`,
    deepDives: [
      { title: `Choosing a strategy by RPO and RTO`, body: `Backup and restore (hours of RTO, cheapest), pilot light (core data replicated, compute started on demand), warm standby (scaled-down copy running), and active-active (each region serves traffic) form a cost ladder. Pick per tier of service, since only the few revenue-critical paths justify the complexity and double capacity of active-active.` },
      { title: `Data and split brain`, body: `With asynchronous replication, promoting a replica loses the unreplicated tail, so measure replication lag and decide whether to accept it. Fence the old primary (revoke its write ability, change a lease) before promotion so a partitioned but alive region cannot continue accepting writes. For active-active, partition write ownership by user or tenant home region, or use CRDTs or a consensus database when conflicts are unacceptable.` },
      { title: `Failover execution`, body: `Control plane actions (DNS changes, promotion) must live outside the failing region and use health checks from multiple vantage points to avoid false positives. Lower DNS TTLs ahead of time, keep runbooks automated, and drill regularly with real traffic shifts, since untested failover plans commonly fail through stale configs, missing quotas or capacity in the target region.` },
    ],
    tradeoffs: [`Automatic failover (fast) vs. human approval (avoids false-positive flips and data loss)`, `Sync replication (zero RPO, latency and availability cost) vs. async (fast, bounded data loss)`, `Active-active (resilient, complex consistency) vs. active-passive (simple, idle spend)`],
    followUps: [`How do you fail back without losing writes that happened in the DR region?`, `How do you handle dependencies, such as third-party APIs, that exist in one region only?`, `How do you decide when a regional brownout justifies failing over?`],
    twists: [{ text: `The network link between regions is cut but both regions are healthy and serving users.`, hint: `Write ownership, fencing and a tie-breaker outside both regions; accept degraded cross-region features.` }],
  }),
  hld({
    category, slug: `load-shedding-degradation`, title: `Design Load Shedding and Graceful Degradation`, difficulty: `Medium`, companies: [`Google`, `Netflix`, `Amazon`, `Facebook`], tags: [`load-shedding`, `backpressure`, `priorities`, `resilience`],
    summary: `Keep a service useful under overload by rejecting or degrading low-value work early and cheaply, so goodput stays high instead of collapsing into timeouts and retry storms.`,
    functional: [`Detect overload from signals like queue time, concurrency and CPU`, `Classify requests by criticality and drop lowest priority first`, `Degrade features gracefully (cached data, simplified responses)`, `Propagate backpressure to clients with retry hints and budgets`],
    nonFunctional: [`Critical requests keep p99 latency under 500 ms even at 150% of capacity`, `Shedding decision costs under 50 microseconds per request`, `Recovery to normal within 30 seconds after load subsides`, `No metastable failure where retries sustain the overload`],
    estimation: [`Capacity 10k RPS; offered 15k RPS; at 50 ms service time concurrency = 10k x 0.05 = 500 in flight at capacity`, `Without shedding, queues grow by 5k requests/s; after 10 s there are 50k queued and 5 s of wait, so most responses exceed client timeouts and goodput drops toward zero`, `Shedding the lowest-priority 5k RPS keeps utilization at 100% and 10k RPS of useful work completing`],
    api: [`Response: HTTP 429 or 503 with Retry-After and a server-load hint header`, `Request header: x-criticality (critical, standard, batch) and propagated deadline`, `PUT /v1/shed-policy {service, thresholds, priorities}`],
    dataModel: [`Per-instance state: in-flight count, queue delay EWMA, CPU, admitted rate by class`, `Policy: criticality class -> shed threshold (batch first, critical last)`, `Client-side retry budget: tokens refilled as a fraction of successful calls`],
    diagram: `flowchart LR
  C[Clients] --> LB[Load Balancer]
  LB --> AD[Admission Controller]
  AD -->|admit| Q[Priority Queue]
  AD -->|shed| REJ[Fast Reject 503]
  Q --> W[Worker Pool]
  W --> DEP[Dependencies]
  W --> FB[Degraded Fallback]
  MON[Load Signals] --> AD`,
    deepDives: [
      { title: `Admit early, by priority`, body: `Reject at the edge of the service before spending CPU on parsing and downstream calls, because a fast 503 costs microseconds while a slow timeout costs resources and a retry. Use criticality tiers (user-facing checkout above background sync) and shed lowest tiers first as a function of queue delay, which is a more stable signal than CPU.` },
      { title: `Adaptive limits and queues`, body: `Use adaptive concurrency limiting (AIMD or gradient-based, as in TCP congestion control) to find the real capacity automatically, and keep queues short with LIFO or CoDel-style dropping so served requests are fresh and likely still wanted. Propagated deadlines let servers skip work whose caller already gave up.` },
      { title: `Avoiding retry storms`, body: `Overload is amplified when clients retry; use exponential backoff with jitter, per-client retry budgets (for example at most 10% extra requests), and circuit breakers. Degradation modes such as serving cached recommendations or disabling expensive features reduce work per request, which raises effective capacity during the incident.` },
    ],
    tradeoffs: [`Shedding (protects the core) vs. queueing (absorbs short bursts, adds latency)`, `Static limits (predictable, stale) vs. adaptive limits (self-tuning, harder to reason about)`, `Per-user fairness vs. strict priority between request classes`],
    followUps: [`How do you tell clients apart when criticality headers can be spoofed?`, `How would you implement load shedding across a fan-out of 100 backends?`, `How do you test overload behavior safely before it happens in production?`],
  }),
  hld({
    category, slug: `quota-management`, title: `Design a Quota Management System`, difficulty: `Medium`, companies: [`Google`, `Amazon`, `Stripe`, `Twilio`], tags: [`quotas`, `rate-limiting`, `counters`, `fairness`],
    summary: `Enforce per-customer limits on requests and resources (rate and total allocation) at very high check rates with low latency, while remaining accurate enough to bill and fair to everyone.`,
    functional: [`Define quotas per customer, resource and time window (rate and allocation quotas)`, `Check and consume quota on each request with sub-millisecond overhead`, `Quota increase requests, overrides and per-plan defaults`, `Usage reporting and alerts at thresholds (80%, 100%)`],
    nonFunctional: [`Check latency under 1 ms p99 added to the request path`, `Enforcement accuracy within 5% for rate quotas; exact for allocation quotas such as storage`, `Quota service outage must fail open for rate checks with local fallback limits`, `Global limits enforced across regions with bounded overshoot`],
    estimation: [`500k quota checks/s across 1M API keys; counter state 100 B x 1M = 100 MB, fits in a few memory nodes`, `Local token bucket per gateway node syncing with central every 1 s: 500k checks/s collapse to 1M keys / 1 s at most, in practice ~20k sync updates/s for active keys`, `Overshoot bound = nodes x tokens leased per sync; with 50 nodes each leasing 2 tokens per second against a 100 RPS limit, worst-case overshoot is about 50 x 2 = 100 requests for one interval, so size leases as a small fraction of the limit`],
    api: [`POST /v1/quota/check {customer, resource, cost} returns {allowed, remaining, resetAt}`, `PUT /v1/quotas/{customer}/{resource} {limit, window, burst}`, `GET /v1/usage/{customer}?resource=`],
    dataModel: [`limits(customer_id, resource, limit, window, burst, plan_id) in a replicated config store`, `Counters: key (customer, resource, window_start) -> count in sharded in-memory store with TTL`, `Allocation quotas: usage(customer, resource, current) in a transactional DB with reservations`],
    diagram: `flowchart LR
  REQ[Request] --> GW[Gateway Quota Client]
  GW --> LB[(Local Token Buckets)]
  GW -->|sync lease| QS[Quota Service]
  QS --> CNT[(Sharded Counter Store)]
  CFG[(Limit Config)] --> QS
  CFG --> GW
  QS --> USG[Usage Aggregation]
  USG --> ALR[Threshold Alerts]
  ADM[Admin API] --> CFG`,
    deepDives: [
      { title: `Algorithms`, body: `Token bucket allows bursts up to a capacity while enforcing an average rate and needs only two fields per key (tokens, last refill time), making updates cheap and atomic via a Lua script or compare-and-swap. Sliding window counters give smoother limits for strict windows, while fixed windows are cheapest but allow double bursts at window edges.` },
      { title: `Distributed enforcement`, body: `A central counter per request is too slow and a single point of failure. Gateways instead lease a slice of tokens from the central store for a short period and spend locally, replenishing asynchronously, which trades small overshoot for removing the network from the hot path. Shard counters by customer key so one customer maps to one shard, and handle hot keys by splitting into sub-counters.` },
      { title: `Allocation vs. rate quotas`, body: `Rate quotas are soft and self-healing, so approximations are fine. Allocation quotas (number of projects, GB stored) must be exact, so reserve before creating the resource in a transaction and release on failure or delete, with a reconciler correcting drift from crashes. Surface remaining quota in response headers so well-behaved clients self-throttle.` },
    ],
    tradeoffs: [`Central exact counting (accurate, slow) vs. local leases (fast, bounded overshoot)`, `Fail-open (availability) vs. fail-closed (protects backends and billing) when the quota store is down`, `Hard limits vs. soft limits with overage billing`],
    followUps: [`How do you enforce a global per-customer limit across three regions?`, `How do you reset thousands of daily quotas at midnight without a thundering herd?`, `How would you implement hierarchical quotas, for example org and project and user?`],
  }),
  hld({
    category, slug: `artifact-registry`, title: `Design an Artifact and Container Registry`, difficulty: `Medium`, companies: [`Docker`, `Google`, `Amazon`, `JFrog`], tags: [`registry`, `content-addressable`, `oci`, `caching`],
    summary: `Store and distribute immutable build artifacts and container images by content digest at high throughput, with deduplicated layers, access control, vulnerability scanning and garbage collection.`,
    functional: [`Push and pull images and packages with tags and digests`, `Layer deduplication across repositories`, `Access control per repository and token-based auth`, `Retention policies, garbage collection and vulnerability scanning`],
    nonFunctional: [`Pull availability 99.99%: deployments and autoscaling depend on it`, `Pull throughput sufficient for 1,000 nodes pulling a new image at once`, `Integrity: every blob verified by SHA-256 digest`, `Push visible to pulls immediately (read-after-write on manifests)`],
    estimation: [`100k builds/day x 200 MB = 20 TB/day pushed; with ~70% of layers already present, new stored data is ~6 TB/day`, `6 TB x 365 ≈ 2.2 PB per year before retention cleanup`, `10M pulls/day = ~116 pulls/s average, but a deploy burst of 1,000 nodes x 500 MB = 500 GB served in minutes, so pull-through caches and CDN matter`],
    api: [`PUT /v2/{repo}/blobs/uploads then PUT with digest (chunked upload)`, `PUT /v2/{repo}/manifests/{tag}`, `GET /v2/{repo}/blobs/{digest} (redirect to storage or CDN)`],
    dataModel: [`blobs(digest, size, storage_key, refcount) content-addressed in object storage`, `manifests(repo, digest, media_type, layer_digests[]) and tags(repo, tag -> manifest_digest)`, `repo_permissions(repo, principal, role); scan_results(digest, scanner, findings, ts)`],
    diagram: `flowchart LR
  CI[CI Build] -->|push| API[Registry API]
  API --> AUTH[Auth and Policy]
  API --> META[(Metadata DB)]
  API --> OBJ[(Blob Object Storage)]
  NODE[Cluster Nodes] --> PC[Pull-Through Cache]
  PC --> CDN[CDN or Edge]
  CDN --> OBJ
  API --> SCAN[Vulnerability Scanner]
  GC[Garbage Collector] --> META
  GC --> OBJ`,
    deepDives: [
      { title: `Content addressing`, body: `Blobs are named by SHA-256 of their content, which gives free deduplication across repositories, safe caching forever (a digest never changes meaning) and tamper detection on pull. Tags are mutable pointers to manifest digests, so deployments should pin digests to get reproducible, auditable releases.` },
      { title: `Pull scalability`, body: `Serve blob downloads via signed redirects to object storage or a CDN rather than proxying bytes through the API tier. Put pull-through caches in each cluster or zone, and use peer-to-peer distribution (nodes sharing layers) for large fleets, so a rollout of a 500 MB image to 1,000 nodes does not hammer one origin.` },
      { title: `Garbage collection`, body: `Deleting a tag orphans manifests and layers, but a layer may be shared by thousands of images, so use reference counting or mark-and-sweep. Run GC with a grace period and either a read-only window or a two-phase mark then delete, because racing a concurrent push that references an about-to-be-deleted blob would corrupt an image.` },
    ],
    tradeoffs: [`Mutable tags (convenient) vs. immutable tags and digest pinning (reproducible)`, `Proxying through the API (simple auth) vs. direct signed redirects (scalable)`, `Aggressive retention (cost) vs. ability to roll back to old images`],
    followUps: [`How do you replicate images across regions and keep tags consistent?`, `How do you block deployment of images with critical vulnerabilities?`, `How do you support signing and provenance verification (supply chain security)?`],
  }),
];
