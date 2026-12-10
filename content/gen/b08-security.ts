import { hld } from '../helpers';
const category = `Security and Trust`;
export const batch8 = [
  hld({ category, slug: `authentication-service`, title: `Design an Authentication Service`, difficulty: `Medium`, companies: [`Google`, `Auth0`, `Microsoft`, `Amazon`], tags: [`authentication`, `password-hashing`, `jwt`, `rate-limiting`], summary: `Verify who a caller is for millions of users: store credentials safely, resist credential stuffing and issue tokens that downstream services can verify without calling back every time.`,
    functional: [`Register and log in with email and password`, `Issue short-lived access tokens and rotating refresh tokens`, `Password reset via emailed one-time link`, `Logout and revoke tokens`, `Expose public keys so services verify tokens locally`],
    nonFunctional: [`Login p99 under 400 ms including password hashing`, `99.99 percent availability for login and token refresh`, `Credentials never stored or logged in plain text`, `Token verification adds under 1 ms and needs no network call`],
    estimation: [`50M users, 10M DAU, 2 logins per DAU per day = 20M logins/day, about 230/s average and 2,500/s at 10x peak`, `Argon2id at about 100 ms CPU per hash: 2,500/s x 0.1 s = 250 busy cores at peak, so about 500 cores with 50 percent headroom`, `Credential row about 300 B x 50M users = 15 GB, tiny; the hard part is CPU cost and abuse, not storage`],
    api: [`POST /v1/login {email, password, deviceId} -> {accessToken, refreshToken}`, `POST /v1/token/refresh {refreshToken} -> new pair, old refresh token invalidated`, `POST /v1/password/reset-request and POST /v1/password/reset {token, newPassword}`, `GET /.well-known/jwks.json -> public signing keys`],
    dataModel: [`users(user_id PK, email unique, password_hash, hash_params, status, created_at) partitioned by user_id with a secondary lookup by email`, `refresh_tokens(token_hash PK, user_id, family_id, expires_at, used) with TTL`, `login_attempts counters keyed by ip and by account in Redis with sliding window`],
    diagram: `flowchart LR
  C[Client] --> GW[API Gateway]
  GW --> RL[Rate Limiter]
  RL --> AUTH[Auth Service]
  AUTH --> HP[Hashing Workers]
  AUTH --> UDB[(User Credential Store)]
  AUTH --> RT[(Refresh Token Store)]
  AUTH --> KMS[Signing Key Service]
  AUTH --> Q[[Email Queue]]
  SVC[Downstream Services] -.->|fetch JWKS| AUTH`,
    deepDives: [{ title: `Password storage`, body: `Hash with a memory-hard algorithm such as Argon2id or bcrypt with a per-user salt and tunable cost, so offline cracking of a leaked table is expensive. Store the parameters with the hash so you can raise cost and rehash transparently on the next successful login. Optionally add a server-side pepper held in an HSM so a database-only leak is not enough.` },
      { title: `Token design`, body: `Access tokens are short-lived signed JWTs (5 to 15 minutes) so services verify them locally with cached public keys, which removes the auth service from the hot path. Refresh tokens are opaque, stored hashed and rotated on every use in a token family; reuse of an old token signals theft and revokes the whole family.` },
      { title: `Credential stuffing defense`, body: `Rate limit per IP and per account, add progressive delays and CAPTCHA after failures, and check passwords against breached-password lists. Return identical responses for unknown email and wrong password to avoid account enumeration, and keep timing similar by hashing a dummy value.` }],
    tradeoffs: [`Stateless JWT (fast, hard to revoke) vs. opaque tokens (instant revoke, lookup cost)`, `Higher hash cost (safer) vs. login latency and CPU spend`, `Lockout after failures (stops guessing) vs. letting attackers lock out real users`],
    followUps: [`How do you rotate signing keys without invalidating live tokens?`, `How do you migrate from an old weak hash to Argon2id?`, `How do you revoke all sessions of a compromised user quickly?`],
    twists: [{ text: `A breach at another site leaks 100M email and password pairs and attackers replay them against you at 200k attempts per second.`, hint: `Think edge rate limiting, device reputation, breached-password checks and cheap rejection before the expensive hash.` }] }),

  hld({ category, slug: `oauth-openid-provider`, title: `Design an OAuth 2.0 and OpenID Connect Provider`, difficulty: `Hard`, companies: [`Google`, `Okta`, `Microsoft`, `GitHub`], tags: [`oauth`, `openid-connect`, `pkce`, `delegation`], summary: `Let third-party apps act on behalf of users without ever seeing passwords, via standard grant flows, scoped consent and verifiable identity tokens.`,
    functional: [`Register client applications with redirect URIs and secrets`, `Authorization code flow with PKCE and user consent screen`, `Token endpoint for access, refresh and ID tokens`, `Token introspection and revocation`, `UserInfo and discovery endpoints`],
    nonFunctional: [`Token endpoint p99 under 100 ms`, `99.99 percent availability since every partner app depends on it`, `Strict redirect URI matching and single-use authorization codes`, `Full audit of consents and grants`],
    estimation: [`10k registered clients, 100M active grants, 5k token requests/s peak`, `Grant record about 500 B x 100M = 50 GB, fits one sharded store`, `Authorization codes live 60 s: 5k/s x 60 s = 300k live codes, about 150 MB in memory`],
    api: [`GET /authorize?response_type=code&client_id&redirect_uri&scope&code_challenge&state`, `POST /token {grant_type, code, code_verifier, client_id} -> {access_token, id_token, refresh_token}`, `POST /introspect and POST /revoke`, `GET /.well-known/openid-configuration and GET /userinfo`],
    dataModel: [`clients(client_id PK, secret_hash, redirect_uris, allowed_grants, scopes)`, `grants(user_id, client_id, scopes, created_at) keyed by user_id with index on client_id`, `auth_codes(code_hash PK, client_id, user_id, challenge, expires_at) in a TTL store`, `tokens(token_hash PK, grant_id, expires_at, revoked)`],
    diagram: `flowchart LR
  APP[Client App] -->|redirect| AZ[Authorize Endpoint]
  U[User Browser] --> AZ
  AZ --> LOGIN[Login and Consent UI]
  LOGIN --> IDP[Authentication Service]
  AZ --> CODES[(Auth Code Store)]
  APP --> TOK[Token Endpoint]
  TOK --> CODES
  TOK --> GR[(Grants and Tokens DB)]
  TOK --> SIGN[Signing Keys]
  RS[Resource Server] --> INT[Introspection]
  INT --> GR`,
    deepDives: [{ title: `PKCE and code security`, body: `The client sends a hash of a random verifier with the authorize request and proves possession of the verifier at the token endpoint, so a stolen authorization code is useless to an interceptor. Codes are single-use, short-lived and bound to client and redirect URI, which defeats replay and open-redirect attacks.` },
      { title: `Scopes and consent`, body: `Scopes are the unit of delegation: the consent screen lists them in plain language and grants store exactly what was approved. Later requests for more scope trigger incremental consent, and the resource server checks token scope on every call to enforce least privilege.` },
      { title: `Token validation at scale`, body: `JWT access tokens let resource servers validate by signature with cached JWKS, while revocation relies on short lifetimes plus a revocation list for high-risk cases. Opaque tokens go through introspection with a cache of a few seconds, trading freshness for load on the provider.` }],
    tradeoffs: [`JWT access tokens vs. opaque tokens with introspection`, `Long-lived refresh tokens (convenience) vs. rotation and sender-constraining (safety)`, `Per-client consent skipping for first-party apps vs. uniform consent`],
    followUps: [`Why is the implicit flow deprecated?`, `How do you support machine-to-machine clients?`, `How do you let a user see and revoke all apps with access?`] }),

  hld({ category, slug: `sso-system`, title: `Design a Single Sign-On System`, difficulty: `Medium`, companies: [`Okta`, `Microsoft`, `Google`, `Ping Identity`], tags: [`sso`, `saml`, `federation`, `sessions`], summary: `Let employees sign in once and reach many applications, using federation protocols while keeping central control of sessions, policy and logout.`,
    functional: [`Central login with an identity provider session`, `SAML and OIDC federation to many service providers`, `Per-app assignment and attribute mapping`, `Single logout across applications`, `Federate with external directories such as LDAP or a corporate IdP`],
    nonFunctional: [`Login redirect round trip under 300 ms`, `99.99 percent availability since an outage locks out every app`, `Assertions signed and audience-restricted with replay protection`, `Session policy enforced centrally (timeouts, device, network)`],
    estimation: [`2M employees across 500 tenants, 1M logins in the 1-hour morning peak is about 280/s`, `Each login triggers about 5 app assertions on average so 1,400 signed assertions/s`, `Session record 1 KB x 2M concurrent = 2 GB, fits a replicated cache`],
    api: [`GET /sso/saml/{tenant}/{app} (SP-initiated request)`, `POST /sso/saml/acs on the service provider with signed assertion`, `GET /oidc/authorize and POST /oidc/token per tenant`, `POST /v1/apps {tenant, protocol, metadata, attributeMap}`],
    dataModel: [`idp_sessions(session_id PK, user_id, tenant_id, auth_time, mfa_level, apps_visited) in a replicated cache with TTL`, `app_connections(tenant_id, app_id) PK with protocol, certificates and attribute mapping`, `assignments(app_id, user_or_group) for access policy`],
    diagram: `flowchart LR
  U[User] --> APP[Service Provider App]
  APP -->|redirect| IDP[SSO Login Service]
  IDP --> SESS[(IdP Session Store)]
  IDP --> POL[Policy Engine]
  IDP --> DIR[(Directory)]
  IDP --> EXT[External IdP Federation]
  IDP --> SIGN[Assertion Signer]
  SIGN -->|signed assertion| APP
  IDP --> AUD[[Audit Stream]]`,
    deepDives: [{ title: `Trust and assertions`, body: `Trust is established by exchanging metadata and certificates; the IdP signs assertions that carry audience, expiry and a unique ID. Service providers verify the signature, audience and time window and reject reused IDs, which blocks replay and token forwarding to other apps.` },
      { title: `Session and logout`, body: `One IdP session fronts many app sessions, so the IdP records which apps were visited. Single logout fans out front-channel redirects or back-channel calls, and because some apps will fail, security-critical apps keep short session lifetimes rather than depending on logout alone.` },
      { title: `Availability`, body: `The login path is read-heavy and cacheable, so replicate directory and session data across regions and keep certificates and policy in local memory. Signing keys sit in an HSM or KMS with a local signing proxy so a KMS blip does not stop logins.` }],
    tradeoffs: [`SAML (mature, XML heavy) vs. OIDC (simpler, JSON and JWT)`, `Long IdP sessions (convenience) vs. step-up and re-auth for sensitive apps`, `Back-channel logout (reliable) vs. front-channel (simple, browser-dependent)`],
    followUps: [`How do you do just-in-time provisioning of users in an app?`, `How would you add step-up MFA for one sensitive app?`, `What happens if the corporate directory is unreachable?`] }),

  hld({ category, slug: `rbac-authorization-service`, title: `Design an RBAC Authorization Service`, difficulty: `Medium`, companies: [`Google`, `Amazon`, `Airbnb`, `Auth0`], tags: [`authorization`, `rbac`, `policy`, `caching`], summary: `Answer can user X do action Y on resource Z in a few milliseconds for every API call in the company, while roles, groups and hierarchies change constantly.`,
    functional: [`Define roles as sets of permissions and assign roles to users and groups`, `Check permission for subject, action and resource`, `Hierarchical resources with inheritance such as org, project, item`, `List which resources a subject can access`, `Audit who granted what and when`],
    nonFunctional: [`Check latency p99 under 5 ms`, `99.999 percent availability on the check path`, `Grant or revoke visible within 5 seconds`, `Deny by default when data is missing`],
    estimation: [`200 services, 300k checks/s peak, 100M role bindings`, `Binding row 100 B x 100M = 10 GB, replicable in memory on each regional cluster`, `If 90 percent of checks hit a local cache, only 30k/s reach the service, easy for a few nodes`],
    api: [`POST /v1/check {subject, action, resource} -> {allowed, reason}`, `POST /v1/bindings {subject, role, scope} and DELETE /v1/bindings/{id}`, `GET /v1/subjects/{id}/accessible?type=project&action=read`, `PUT /v1/roles/{role} {permissions}`],
    dataModel: [`roles(role_id PK, permissions set)`, `bindings(scope, subject, role) PK on scope with index on subject`, `group_membership(group_id, user_id) with reverse index by user`, `resource_tree(resource_id, parent_id) for inheritance walks`],
    diagram: `flowchart LR
  SVC[Service] --> SDK[Local Authz SDK Cache]
  SDK --> CHK[Check Service]
  CHK --> IDX[(In-memory Policy Index)]
  ADMIN[Admin API] --> STORE[(Policy Store)]
  STORE --> CDC[[Change Stream]]
  CDC --> IDX
  CDC --> SDK
  ADMIN --> AUD[[Audit Log]]`,
    deepDives: [{ title: `Fast check path`, body: `Keep bindings, role definitions and group membership in memory on check nodes, loaded from a durable store and kept fresh by a change stream. A check expands the subject groups, walks resource ancestors and tests role permissions, all in memory, which avoids a database call per request.` },
      { title: `Consistency of revocation`, body: `Caches in SDKs are bounded by short TTLs and invalidated by the change stream so a revoke lands within seconds. For sensitive actions a caller can pass a consistency token from the write so the check waits until that version is applied, similar to the new enemy problem solutions in Zanzibar-style systems.` },
      { title: `Role explosion`, body: `Pure RBAC grows unmanageable as exceptions appear. Add scoped bindings, groups and optionally attribute conditions for the few cases that need them, and review unused roles periodically.` }],
    tradeoffs: [`Central check service vs. embedded library with local policy`, `RBAC simplicity vs. ABAC or relationship-based flexibility`, `Aggressive caching (speed) vs. instant revocation`],
    followUps: [`How do you list all documents a user can read without checking each one?`, `How do you roll out a policy change safely?`, `How do you handle a policy store outage on the check path?`] }),

  hld({ category, slug: `api-key-management`, title: `Design an API Key Management System`, difficulty: `Easy`, companies: [`Stripe`, `Twilio`, `Google`, `Amazon`], tags: [`api-keys`, `hashing`, `rotation`, `rate-limiting`], summary: `Issue, validate and revoke API keys for developers at gateway speed without ever being able to show a key again or leak it from a database dump.`,
    functional: [`Create keys with name, scopes and optional expiry`, `Validate a key on every API request`, `Rotate keys with an overlap window`, `Revoke instantly and list keys with last-used time`, `Per-key quotas and usage metering`],
    nonFunctional: [`Validation adds under 2 ms at p99`, `99.99 percent availability on validation`, `Revocation effective in under 10 seconds`, `Keys stored only as hashes`],
    estimation: [`1M keys, 100k validations/s peak`, `Key record 200 B x 1M = 200 MB, fits fully in a gateway cache`, `Usage events: 100k/s x 100 B = 10 MB/s, about 860 GB/day raw, so aggregate per minute before storing`],
    api: [`POST /v1/keys {name, scopes, expiresAt} -> {keyId, secret shown once}`, `DELETE /v1/keys/{keyId}`, `POST /v1/keys/{keyId}/rotate`, `GET /v1/keys and GET /v1/keys/{keyId}/usage?from=&to=`],
    dataModel: [`api_keys(key_id PK, owner_id, prefix, secret_hash, scopes, status, expires_at, last_used_at)`, `key lookup by prefix plus key_id embedded in the token so the right row is found without scanning`, `usage_minute(key_id, minute, count) time-series aggregates`],
    diagram: `flowchart LR
  DEV[Developer] --> PORTAL[Key Portal API]
  PORTAL --> DB[(Key Store)]
  CLIENT[API Client] --> GW[API Gateway]
  GW --> CACHE[(Key Cache)]
  CACHE --> DB
  DB --> BUS[[Revocation Events]]
  BUS --> CACHE
  GW --> MET[[Usage Events]]
  MET --> AGG[Aggregator]`,
    deepDives: [{ title: `Key format and storage`, body: `Generate at least 128 bits from a CSPRNG and format it as a readable prefix, a key id and a secret part, so leaks are greppable by scanners. Store a SHA-256 hash of the secret since high-entropy keys do not need a slow hash, and compare in constant time.` },
      { title: `Fast validation with revocation`, body: `Gateways cache key records for a few seconds and subscribe to revocation events so a delete propagates quickly. A negative cache with short TTL protects the store from floods of invalid keys.` },
      { title: `Rotation and leak response`, body: `Allow two active secrets per key during rotation so clients migrate with no downtime. Register the key prefix with public secret scanning programs so leaked keys are reported and auto-revoked.` }],
    tradeoffs: [`Opaque random keys (revocable) vs. signed self-contained keys (no lookup)`, `Cache TTL length vs. revocation speed`, `Per-key quotas at the gateway (fast, approximate) vs. central counters (exact, slower)`],
    followUps: [`How do you enforce rate limits per key across many gateway nodes?`, `How do you detect a key being used from suspicious locations?`, `How would you support scoped, short-lived keys for browsers?`] }),

  hld({ category, slug: `password-manager`, title: `Design a Password Manager`, difficulty: `Hard`, companies: [`1Password`, `Bitwarden`, `LastPass`, `Apple`], tags: [`zero-knowledge`, `encryption`, `sync`, `sharing`], summary: `Sync and share secrets across devices where the server can never read them, so all encryption, key derivation and sharing must work client-side.`,
    functional: [`Store encrypted vault items and sync them across devices`, `Master password unlock with optional biometrics`, `Share items or vaults with other users or a family`, `Account recovery without server access to data`, `Autofill and breach monitoring`],
    nonFunctional: [`Zero knowledge: server holds only ciphertext`, `Sync of a changed item within 2 seconds`, `99.95 percent availability with full offline read access`, `Durable storage with versioned history`],
    estimation: [`20M users, 200 items each of 2 KB ciphertext = 400 KB per vault, 8 TB total`, `5 device syncs per user per day = 100M/day, about 1,160/s average, around 5k/s at peak`, `Delta sync sends only changed items so a typical sync is under 10 KB`],
    api: [`POST /v1/auth/prelogin {email} -> {kdfType, kdfIterations, salt}`, `POST /v1/auth/login {email, authKeyHash}`, `GET /v1/sync?since=revision -> changed encrypted items`, `PUT /v1/items/{id} {encryptedBlob, baseRevision}`, `POST /v1/shares {vaultId, recipientId, wrappedVaultKey}`],
    dataModel: [`accounts(account_id PK, email, auth_hash, kdf_params, encrypted_private_key, public_key)`, `vault_items(vault_id, item_id) partitioned by vault_id with ciphertext, revision and updated_at`, `vault_keys(vault_id, member_id, wrapped_key) for sharing`],
    diagram: `flowchart LR
  DEV1[Device A] --> API[Sync API]
  DEV2[Device B] --> API
  API --> AUTH[Auth Service]
  API --> VDB[(Encrypted Vault Store)]
  API --> NOTIF[Push Notifier]
  NOTIF --> DEV2
  API --> SHARE[Sharing Service]
  SHARE --> KEYDB[(Wrapped Key Store)]
  API --> AUD[[Security Events]]`,
    deepDives: [{ title: `Key hierarchy`, body: `The client derives a key from the master password with a slow KDF such as Argon2id and a salt, then splits it: one part becomes a login proof sent to the server, the other unwraps a random vault key that never leaves the device unencrypted. Changing the master password only rewraps the vault key rather than re-encrypting every item.` },
      { title: `Sharing`, body: `Each user has a public and private key pair, with the private key wrapped by the account key. To share, the owner wraps the vault key with the recipient public key, so the server relays keys it cannot read. Removing a member requires rotating the vault key and re-encrypting for remaining members.` },
      { title: `Sync and conflicts`, body: `Items carry revisions and clients send the base revision they edited; on conflict the server rejects and the client merges per item, keeping history of older versions. Because items are independent, conflicts stay rare and last-write-wins per item with history is acceptable.` }],
    tradeoffs: [`Zero knowledge (privacy) vs. easy account recovery`, `Server-side breach checks vs. k-anonymity hash prefix lookups`, `Full vault re-encryption on member removal vs. accepting that removed members saw old data`],
    followUps: [`What if a user forgets the master password?`, `How would you implement emergency access for a family member?`, `What happens to security if the server is fully compromised?`] }),

  hld({ category, slug: `mfa-service`, title: `Design a Multi-Factor Authentication Service`, difficulty: `Medium`, companies: [`Google`, `Duo`, `Microsoft`, `Okta`], tags: [`mfa`, `totp`, `webauthn`, `risk-based`], summary: `Add a second proof of identity at login with TOTP, push and passkeys, without making recovery or SMS fallbacks the weakest link.`,
    functional: [`Enroll factors: TOTP app, WebAuthn passkey, SMS or push`, `Challenge and verify at login or step-up`, `Backup recovery codes`, `Remember trusted devices for a period`, `Admin policy for who must use MFA`],
    nonFunctional: [`Verification p99 under 150 ms`, `99.99 percent availability, with defined fail-closed behavior`, `Codes single-use and brute-force resistant`, `Push or SMS delivery within 5 seconds`],
    estimation: [`10M users with MFA, 5M challenges/day is about 58/s average and about 600/s at peak`, `TOTP secret 32 B encrypted x 10M = 320 MB, trivial`, `SMS at 20 percent of challenges = 1M messages/day; at a few cents each that is the main cost driver, a reason to push users to apps and passkeys`],
    api: [`POST /v1/mfa/enroll {type} -> {secretUri or challenge}`, `POST /v1/mfa/challenge {userId, factorId} -> {challengeId}`, `POST /v1/mfa/verify {challengeId, response} -> {mfaToken}`, `POST /v1/mfa/recovery-codes/regenerate`],
    dataModel: [`factors(user_id, factor_id) PK with type, encrypted_secret or public_key, sign_count, status`, `challenges(challenge_id PK, user_id, nonce, expires_at, attempts) in a TTL store`, `trusted_devices(user_id, device_hash, expires_at)`, `recovery_codes(user_id, code_hash, used)`],
    diagram: `flowchart LR
  LOGIN[Auth Service] --> MFA[MFA Service]
  MFA --> POLICY[Risk and Policy Engine]
  MFA --> FACT[(Factor Store)]
  MFA --> CH[(Challenge Store)]
  MFA --> TOTP[TOTP Verifier]
  MFA --> WA[WebAuthn Verifier]
  MFA --> PUSH[Push and SMS Gateway]
  PUSH --> PHONE[User Device]
  MFA --> HSM[Secret Encryption Key]`,
    deepDives: [{ title: `Verifying factors`, body: `TOTP derives a code from a shared secret and the 30 second time step, so verify a window of plus or minus one step and record the last accepted step to stop replay. WebAuthn verifies a signature over a server nonce with the stored public key, bound to the origin, which makes it phishing resistant.` },
      { title: `Brute force and fatigue`, body: `Six digit codes need strict attempt limits per user and per challenge with lockouts that back off. For push, number matching or a displayed code prevents approval fatigue attacks where users tap approve on unsolicited prompts.` },
      { title: `Recovery`, body: `Recovery is the real attack surface: issue one-time backup codes at enrollment, store them hashed, and require extra waiting periods and notifications for any factor reset. SMS is a fallback with SIM swap risk, so policy can disallow it for admins.` }],
    tradeoffs: [`Security of passkeys vs. user device and recovery friction`, `Risk-based skipping of MFA vs. consistent prompts`, `Fail-closed (secure) vs. fail-open (available) when the MFA service is down`],
    followUps: [`How do you prevent a stolen session after MFA is completed?`, `How do you handle a user who lost their only phone?`, `How would you stop SMS pumping fraud?`] }),

  hld({ category, slug: `session-management`, title: `Design a Session Management Service`, difficulty: `Medium`, companies: [`Amazon`, `Google`, `Facebook`, `Shopify`], tags: [`sessions`, `cookies`, `redis`, `revocation`], summary: `Keep millions of users logged in across devices with fast lookups, sliding expiry and the ability to list and kill sessions instantly.`,
    functional: [`Create a session after authentication and set a secure cookie`, `Validate and refresh on each request with idle and absolute timeouts`, `List a user's active sessions with device and location`, `Revoke one or all sessions`, `Bind sessions to context for anomaly detection`],
    nonFunctional: [`Lookup p99 under 3 ms`, `99.99 percent availability across regions`, `Revocation effective in under 5 seconds`, `Session IDs unguessable with at least 128 bits of entropy`],
    estimation: [`50M concurrent sessions x 500 B = 25 GB, fits a sharded in-memory cluster`, `Each active user makes 1 request per 10 s on average; 10M active users gives 1M validations/s`, `Write only on refresh, throttled to once per minute per session: about 170k writes/s at most`],
    api: [`POST /v1/sessions {userId, device, ip} -> {sessionId}`, `GET /v1/sessions/{id} (internal validate, returns user, expiry, flags)`, `GET /v1/users/{id}/sessions`, `DELETE /v1/sessions/{id} and DELETE /v1/users/{id}/sessions`],
    dataModel: [`session:{sid} -> {user_id, created, last_seen, device, ip, ua_hash, mfa_level} in Redis with TTL`, `user_sessions:{user_id} -> set of sid for listing and mass revoke`, `durable copy in a SQL or wide-column store for audit and cold recovery`],
    diagram: `flowchart LR
  B[Browser] --> EDGE[Edge and Load Balancer]
  EDGE --> APP[App Servers]
  APP --> SC[Session Client Cache]
  SC --> RED[(Session Store Cluster)]
  RED --> REPL[(Replica Region)]
  AUTH[Auth Service] --> RED
  RED --> DUR[(Durable Session Log)]
  SEC[Anomaly Detector] --> RED`,
    deepDives: [{ title: `Server-side vs. token sessions`, body: `A random session ID in an HttpOnly, Secure, SameSite cookie pointing at server state gives instant revocation and small cookies. Signed stateless tokens avoid lookups but cannot be killed before expiry, so many systems use stateless access tokens plus a stateful session for refresh.` },
      { title: `Expiry and write load`, body: `Use an idle timeout that slides and an absolute lifetime that does not. Updating last_seen on every request would swamp the store, so refresh it at most once per minute and rely on the TTL being renewed at that point.` },
      { title: `Fixation and hijack`, body: `Always issue a new session ID at login and privilege change to stop fixation. Bind loosely to signals like user agent hash and coarse IP region, and demand re-authentication when they change sharply.` }],
    tradeoffs: [`Sticky in-memory sessions vs. a shared store`, `Strict IP binding vs. mobile users changing networks`, `Long remember-me sessions vs. exposure window`],
    followUps: [`How do you survive a Redis node loss without logging users out?`, `How do you implement log out everywhere after a password change?`, `How do you share sessions across subdomains safely?`] }),

  hld({ category, slug: `audit-log-service`, title: `Design an Audit Log Service`, difficulty: `Medium`, companies: [`Amazon`, `Google`, `Microsoft`, `Splunk`], tags: [`audit`, `immutability`, `append-only`, `compliance`], summary: `Record who did what, when and from where across every service in a tamper-evident, queryable store that auditors can trust years later.`,
    functional: [`Ingest structured events from all services`, `Search by actor, resource, action and time range`, `Export for compliance and SIEM tools`, `Retention policies per tenant`, `Verify integrity of stored logs`],
    nonFunctional: [`No accepted event is ever lost: at-least-once with dedupe`, `Ingestion to searchable under 30 seconds`, `Tamper evidence: modifications detectable`, `Retention up to 7 years at low cost`],
    estimation: [`500k events/s peak, 1 KB each = 500 MB/s`, `Average 100k/s x 1 KB x 86,400 s = about 8.6 TB/day`, `At 7 years with 5x compression: 8.6 TB x 365 x 7 / 5 = about 4.4 PB, which demands tiering to object storage`],
    api: [`POST /v1/events (batch) {events[{actor, action, resource, ts, ip, requestId}]}`, `GET /v1/events?actor=&resource=&from=&to=&cursor=`, `POST /v1/exports {filter, format}`, `GET /v1/integrity/proof?from=&to=`],
    dataModel: [`events in a log by tenant and day: event_id, tenant, actor, action, resource, ts, payload`, `search index on tenant, actor, resource and time`, `hash chain: block(n) = hash(block(n-1) + events digest) with periodic signed checkpoints`],
    diagram: `flowchart LR
  SVC[Services] --> SDK[Audit Client SDK]
  SDK --> ING[Ingest API]
  ING --> K[[Durable Log]]
  K --> HASH[Hash Chain Sealer]
  K --> IDX[Search Indexer]
  K --> ARC[Archiver]
  IDX --> ES[(Search Index)]
  ARC --> S3[(WORM Object Store)]
  HASH --> CP[(Signed Checkpoints)]
  Q[Query API] --> ES`,
    deepDives: [{ title: `Durability on the write path`, body: `Services write audit events to a local durable buffer and the ingest API acknowledges only after the log replicates, so a crash cannot drop an action that already succeeded. For critical actions, the audit write is part of the operation, failing the action if it cannot be recorded.` },
      { title: `Tamper evidence`, body: `Chain events into batches where each block hash includes the previous hash, and sign periodic checkpoints held by a separate trust domain. Archives land in write-once object storage with legal hold, so even admins cannot rewrite history unnoticed.` },
      { title: `Tiered storage and search`, body: `Keep 30 to 90 days in a search index for fast queries and push older data to compressed columnar files in object storage queried on demand. Partition by tenant and day so retention deletes are whole-partition drops.` }],
    tradeoffs: [`Synchronous audit write (never lose) vs. async buffer (lower latency)`, `Full payloads (forensics) vs. redacted minimal fields (privacy)`, `Per-tenant isolation vs. shared indexes for cost`],
    followUps: [`How do you handle GDPR erasure with immutable logs?`, `How do you detect a missing range of events?`, `How do you stop an admin from silencing their own audit trail?`] }),

  hld({ category, slug: `spam-detection`, title: `Design a Spam Detection System`, difficulty: `Medium`, companies: [`Google`, `Facebook`, `Microsoft`, `Twitter`], tags: [`spam`, `classification`, `feature-store`, `feedback-loop`], summary: `Classify messages or posts as spam in real time with high precision, adapting as spammers change tactics.`,
    functional: [`Score each incoming message or post synchronously`, `Combine rules, reputation and ML model signals`, `Actions: allow, quarantine, block, or rate-limit sender`, `User reports and reviewer labels feed back into training`, `Rule authoring for analysts with safe rollout`],
    nonFunctional: [`Inline scoring p99 under 50 ms`, `False positive rate under 0.1 percent`, `New rule live in under 5 minutes`, `Degrade gracefully to rules if the model service fails`],
    estimation: [`100k messages/s peak with 5 percent spam`, `Model inference at 0.5 ms CPU: 100k x 0.0005 = 50 cores, plus headroom for about 100 cores`, `Features 1 KB per message logged = 100 MB/s, about 8.6 TB/day, sampled or compacted for training`],
    api: [`POST /v1/score {senderId, content, context} -> {score, decision, reasons}`, `POST /v1/reports {contentId, reporterId}`, `POST /v1/rules (analyst) and POST /v1/labels`, `GET /v1/senders/{id}/reputation`],
    dataModel: [`sender_features(sender_id) PK with rolling counts, age, report rate in a low-latency store`, `content hashes seen(hash, first_seen, count) for near-duplicate bursts`, `labels(content_id, label, source, ts)`, `model registry with version and shadow metrics`],
    diagram: `flowchart LR
  IN[Message Ingest] --> SC[Scoring Service]
  SC --> RUL[Rule Engine]
  SC --> FS[(Feature Store)]
  SC --> ML[Model Server]
  SC --> ACT[Action Router]
  ACT --> Q[Quarantine Queue]
  ACT --> RL[Sender Rate Limiter]
  REP[User Reports] --> LAB[Labeling and Review]
  LAB --> TR[Training Pipeline]
  TR --> ML`,
    deepDives: [{ title: `Layered detection`, body: `Cheap checks run first: blocklists, known-bad URL and content hashes, and sender velocity. Only ambiguous traffic reaches the ML model, which cuts cost and keeps latency low. Text features, link reputation and sender history are combined by gradient boosted trees or a small neural model.` },
      { title: `Adversarial adaptation`, body: `Spammers probe and mutate, so normalize text (unicode tricks, zero-width characters), cluster near-duplicates with shingling or locality-sensitive hashing and score campaigns rather than single messages. Retrain frequently and shadow-test new models before promoting.` },
      { title: `Feedback loop`, body: `User reports are noisy and can be abused, so weight by reporter reputation and use reviewer samples for ground truth, including a random sample of allowed traffic to measure missed spam rather than only learning from what was caught.` }],
    tradeoffs: [`Precision (do not block good mail) vs. recall (catch more spam)`, `Inline blocking vs. async scoring with later removal`, `Explainable rules vs. higher-accuracy opaque models`],
    followUps: [`How do you roll out a new model without a false positive spike?`, `How do you detect a new spam campaign within minutes?`, `How would you handle spam in image-only messages?`] }),

  hld({ category, slug: `bot-detection`, title: `Design a Bot Detection System`, difficulty: `Hard`, companies: [`Cloudflare`, `Akamai`, `Google`, `DataDome`], tags: [`bots`, `fingerprinting`, `behavioral-analysis`, `edge`], summary: `Tell humans from automated clients at the edge in milliseconds using signals that attackers can fake only at a cost, without blocking legitimate crawlers and users behind shared IPs.`,
    functional: [`Score every request at the edge as human, good bot or bad bot`, `Collect client signals via JavaScript and TLS or HTTP fingerprints`, `Per-route policies: allow, challenge, rate-limit, block`, `Verified good-bot allowlist such as search crawlers`, `Dashboards and rule tuning per customer`],
    nonFunctional: [`Added edge latency under 5 ms at p99`, `Decision from cached signals, availability 99.99 percent`, `Block rate of obvious bots above 95 percent with false positives below 0.05 percent`, `Fail open when scoring is unavailable`],
    estimation: [`2M requests/s across the edge, 30 percent bot traffic`, `Edge scoring 20 microseconds CPU: 2M x 0.00002 = 40 cores in total`, `Telemetry sampled at 5 percent: 100k events/s x 500 B = 50 MB/s, about 4.3 TB/day to central analytics`],
    api: [`Edge module: score(request) -> {score, class, reasons}`, `POST /v1/signals (JS beacon) {sessionToken, signals}`, `PUT /v1/policies/{route} {conditions, action}`, `GET /v1/verified-bots (reverse DNS and IP range lists)`],
    dataModel: [`ip_reputation(ip_prefix) -> score, ttl at the edge cache`, `client_fingerprint(hash) -> request counts, distinct IPs, accounts`, `session_tokens(token) -> signal summary signed by the edge`, `policies(customer, route) PK`],
    diagram: `flowchart LR
  REQ[Client Request] --> EDGE[Edge Proxy]
  EDGE --> FP[Fingerprint Extractor]
  EDGE --> RS[Rule and Score Engine]
  RS --> LOCAL[(Local Reputation Cache)]
  EDGE -->|challenge| JS[JS Challenge]
  JS --> SIG[Signal Collector]
  SIG --> K[[Telemetry Stream]]
  K --> ML[Offline Model Training]
  ML --> LOCAL
  EDGE --> ORIGIN[Origin Server]`,
    deepDives: [{ title: `Signals`, body: `Combine network signals (TLS client hello fingerprint, HTTP header order, IP and ASN reputation), client signals (JS environment checks, timing, input events) and behavior (request rate, path sequences, credential attempts across accounts). No single signal is reliable, so a model weighs them and attackers must beat all at once.` },
      { title: `Edge architecture`, body: `Scoring runs in the request path using locally cached reputation and compiled rules, while heavy model training happens centrally and ships small model artifacts to the edge. This keeps decisions in microseconds and lets the system fail open if central services go away.` },
      { title: `Cost and arms race`, body: `Escalate gradually: silent scoring, then invisible JS challenges, then interactive challenges only for high risk. Rotating challenge code and tying tokens to the fingerprint raises the cost of replay, since the goal is to make abuse uneconomical, not impossible.` }],
    tradeoffs: [`Aggressive blocking vs. false positives on shared corporate or mobile carrier IPs`, `Client-side signals (rich, spoofable) vs. server-side only (robust, limited)`, `Privacy of fingerprinting vs. detection accuracy`],
    followUps: [`How do you distinguish a headless browser driven by a real browser engine?`, `How do you let a customer API be called by legitimate scripts?`, `How do you detect residential proxy botnets that use real home IPs?`] }),

  hld({ category, slug: `fake-account-detection`, title: `Design a Fake Account Detection System`, difficulty: `Hard`, companies: [`Facebook`, `LinkedIn`, `Twitter`, `Snap`], tags: [`fake-accounts`, `graph-analysis`, `risk-scoring`, `signup-abuse`], summary: `Stop mass-registered and compromised accounts at signup and afterward by combining behavior, device and social-graph signals while keeping onboarding friction low for real users.`,
    functional: [`Risk-score every signup in real time`, `Continuously re-score accounts from behavior and network signals`, `Actions: allow, add friction like phone verification, restrict, disable`, `Appeals and reinstatement flow`, `Cluster accounts into coordinated networks for bulk takedown`],
    nonFunctional: [`Signup score under 100 ms p99`, `Catch most fake accounts within 24 hours of creation`, `False disable rate under 0.01 percent of real users`, `Decisions explainable for appeals and audit`],
    estimation: [`1M signups/day is about 12/s average, around 100/s in bursts; attack waves can reach 10k/s`, `Behavior events: 200M active accounts x 20 events/day = 4B/day, about 46k/s average`, `Per-account feature vector 2 KB x 500M accounts = 1 TB in the feature store`],
    api: [`POST /v1/signup-risk {email, phone, deviceId, ip, ua} -> {score, action}`, `POST /v1/accounts/{id}/rescore`, `POST /v1/accounts/{id}/action {restrict or disable, reason}`, `GET /v1/clusters/{id}/members`],
    dataModel: [`account_features(account_id) PK with age, friend request accept rate, content velocity`, `shared_attributes edges: (account, device or ip or phone hash) in a graph store`, `decisions(account_id, ts, action, reasons, model_version)`, `clusters(cluster_id, members, evidence)`],
    diagram: `flowchart LR
  SU[Signup Flow] --> RS[Risk Scoring API]
  RS --> FS[(Feature Store)]
  RS --> MODEL[Online Model]
  RS --> FRIC[Friction Engine]
  EV[[Behavior Events]] --> STR[Stream Features]
  STR --> FS
  EV --> GR[(Account Graph)]
  GR --> CL[Cluster Detection Batch]
  CL --> ENF[Enforcement Queue]
  ENF --> REV[Human Review]`,
    deepDives: [{ title: `Signup-time signals`, body: `Score device fingerprint reuse, IP and ASN reputation, disposable email and phone domains, name and email pattern similarity and signup velocity per subnet. Instead of hard rejection, add friction for medium risk, such as phone verification, which raises attacker cost while leaving most real users untouched.` },
      { title: `Graph clustering`, body: `Fake accounts are rarely independent: they share devices, IPs, payment instruments and behavior timing. Build a graph with shared attributes as edges and run connected components or label propagation weighted by edge rarity, so a shared corporate NAT does not link unrelated users but a rare shared device does.` },
      { title: `Rescoring and enforcement`, body: `Many bad accounts sleep then activate, so stream features update on activity and trigger rescoring. Enforcement tiers from restricting reach to disabling, with human review sampled to measure precision and to produce labels for retraining.` }],
    tradeoffs: [`Strict signup checks (fewer fakes) vs. conversion loss`, `Real-time scoring vs. batch graph analysis that finds more but later`, `Automated bulk bans vs. human review for borderline clusters`],
    followUps: [`How do you tell a compromised real account from a fake one?`, `How do you measure recall when you only see the fakes you caught?`, `How do you avoid punishing users in countries with shared carrier NAT?`] }),

  hld({ category, slug: `content-fingerprinting`, title: `Design a Content Fingerprinting System`, difficulty: `Hard`, companies: [`YouTube`, `Shazam`, `Facebook`, `Spotify`], tags: [`fingerprinting`, `perceptual-hash`, `lsh`, `similarity-search`], summary: `Generate compact fingerprints that survive re-encoding, cropping and noise, and match them against a huge reference index in near real time.`,
    functional: [`Extract fingerprints from audio, image and video`, `Index reference works with metadata`, `Query a clip and return matches with confidence and offsets`, `Incrementally add and remove references`, `Exact-duplicate fast path using cryptographic hashes`],
    nonFunctional: [`Match query p99 under 500 ms for short clips`, `Recall above 95 percent for moderately transformed content`, `Index scales to 100M reference items`, `Precision high enough to limit manual review`],
    estimation: [`10M reference hours of audio; audio fingerprints at about 100 hashes per second of audio = 36 billion hashes`, `Each hash entry 8 B = about 288 GB, sharded over 10 nodes at 30 GB each`, `Upload scanning of 1,000 clips/s x 20 s x 100 hashes/s = 2M hash lookups/s, so batch lookups per shard`],
    api: [`POST /v1/references {assetId, mediaUrl, metadata}`, `POST /v1/match {mediaUrl or fingerprint} -> [{assetId, confidence, refOffset, queryOffset}]`, `DELETE /v1/references/{assetId}`, `GET /v1/assets/{id}/fingerprint`],
    dataModel: [`inverted index: hash -> list of (asset_id, time_offset) sharded by hash prefix`, `assets(asset_id PK, owner, duration, fingerprint_version, metadata)`, `exact_hash(sha256) -> asset_id for byte-identical fast path`, `match_results(query_id, asset_id, score) for audit`],
    diagram: `flowchart LR
  UP[Upload or Query] --> EXT[Fingerprint Extractor]
  EXT --> EX[Exact Hash Check]
  EXT --> LK[Index Lookup Router]
  LK --> S1[(Index Shard 1)]
  LK --> S2[(Index Shard 2)]
  LK --> S3[(Index Shard 3)]
  LK --> VER[Alignment and Verification]
  VER --> RES[Match Result]
  REF[Reference Ingest] --> EXT
  REF --> S1`,
    deepDives: [{ title: `Robust fingerprints`, body: `For audio, take spectrogram peaks and hash pairs of nearby peaks with their time delta, which survives noise and compression because peaks persist. For images and video frames, perceptual hashes or learned embeddings tolerate resizing and re-encoding, unlike SHA-256 which changes on any bit flip.` },
      { title: `Matching and verification`, body: `Look up each query hash in the inverted index and vote on (asset, offset difference) pairs; a true match produces many hashes agreeing on one consistent time offset, while random collisions scatter. This alignment step makes recall high and false positives rare.` },
      { title: `Scaling the index`, body: `Shard by hash so each lookup fans out to few shards, keep hot postings in memory and compress offsets with delta encoding. For embedding-based similarity use approximate nearest neighbor indexes such as LSH or HNSW, trading a little recall for orders of magnitude lower cost.` }],
    tradeoffs: [`Fingerprint density (recall) vs. index size`, `Exact hash fast path (cheap) vs. perceptual matching (robust)`, `ANN approximate search vs. exhaustive verification`],
    followUps: [`How do you handle a clip sped up by 10 percent?`, `How do you update fingerprints when you change the algorithm version?`, `How do you match a short sample within a long video?`] }),

  hld({ category, slug: `copyright-detection`, title: `Design a Copyright Detection and Claims System`, difficulty: `Hard`, companies: [`YouTube`, `Facebook`, `SoundCloud`, `TikTok`], tags: [`copyright`, `content-id`, `policy`, `disputes`], summary: `On upload, match user content against rights-holder reference files and apply their chosen policy (block, monetize, track), including disputes and repeat-infringer handling.`,
    functional: [`Rights holders register reference works and ownership territories`, `Scan every upload against references and report matches`, `Apply policy: block, monetize, track or allow per territory`, `Claim dispute and counter-notice workflow`, `Repeat-infringer strikes and manual DMCA takedown intake`],
    nonFunctional: [`Scan completes within minutes of upload, before wide distribution`, `Claims auditable with evidence retained`, `Match precision high enough that wrong claims are rare`, `Policy changes re-evaluated on existing catalog`],
    estimation: [`500 hours of video uploaded per minute = 30,000 hours/hour`, `Fingerprinting at 20x realtime on one core: 30,000 / 20 = 1,500 cores continuous`, `100M claims stored x 1 KB = 100 GB; match evidence clips kept separately in object storage`],
    api: [`POST /v1/reference-works {ownerId, media, policy, territories}`, `POST /v1/scan {videoId} (internal on upload)`, `GET /v1/videos/{id}/claims`, `POST /v1/claims/{id}/dispute {reason}`, `POST /v1/takedown-notices`],
    dataModel: [`reference_works(work_id PK, owner_id, policy, territories, fingerprint_ref)`, `claims(claim_id PK, video_id, work_id, match_segments, status, policy_applied) index by video_id and by owner_id`, `disputes(claim_id, state, evidence, reviewer)`, `strikes(user_id, count, window)`],
    diagram: `flowchart LR
  UP[Upload Pipeline] --> SC[Scan Orchestrator]
  SC --> FPS[Fingerprint Matcher]
  FPS --> IDX[(Reference Index)]
  SC --> POL[Policy Engine]
  POL --> ACT[Block Monetize Track Actions]
  POL --> CL[(Claims Store)]
  OWN[Rights Holder Portal] --> IDX
  OWN --> POL
  UPL[Uploader] --> DIS[Dispute Service]
  DIS --> REV[Human Review Queue]
  DIS --> CL`,
    deepDives: [{ title: `Scan pipeline`, body: `Uploads publish an event; workers fingerprint the media and query the reference index, returning matched segments with confidence. Videos with high-confidence matches are held or restricted before going viral, while borderline matches go to human review to protect fair-use and original content.` },
      { title: `Policy and territories`, body: `The same match may be blocked in one country and monetized in another, so the policy engine resolves among multiple owners and rules by territory, time and ownership share. When references change or new works are added, a back-scan job re-evaluates existing videos prioritized by view count.` },
      { title: `Disputes`, body: `Claim state machines enforce deadlines: dispute, owner response, release or escalation. Keep evidence (matched segments, fingerprints, versions) so decisions are reproducible, and track false claims to reduce a rights holder's automated authority if abused.` }],
    tradeoffs: [`Block before publish (protects owners) vs. publish then claim (better creator experience)`, `Automated claims at scale vs. fair-use judgments needing humans`, `Rescanning the full catalog on updates vs. prioritized sampling`],
    followUps: [`How do you handle a cover song or a short sample?`, `How do you resolve two companies claiming the same work?`, `How do you prevent abusive mass claims?`] }),

  hld({ category, slug: `abuse-reporting-pipeline`, title: `Design an Abuse Reporting Pipeline`, difficulty: `Medium`, companies: [`Facebook`, `YouTube`, `Reddit`, `Discord`], tags: [`moderation`, `queues`, `prioritization`, `human-in-the-loop`], summary: `Turn user reports and automated flags into prioritized, deduplicated review tasks so the most harmful content is actioned fastest and decisions are consistent and auditable.`,
    functional: [`Users submit reports with category and context`, `Deduplicate reports on the same content and aggregate signals`, `Prioritize by severity, reach and reporter reliability`, `Route to the right reviewer queue by language and policy`, `Apply action, notify reporter and author, support appeals`],
    nonFunctional: [`Severe harm reviewed within 15 minutes, normal within 24 hours`, `No report lost: durable queueing`, `Reviewer decisions auditable with policy version`, `Reviewer wellness: exposure limits and blurred previews`],
    estimation: [`5M reports/day is about 58/s average, 500/s at peak`, `Dedup to 1.5M unique items; at 60 s of review each = 25,000 reviewer-hours/day, about 3,125 reviewers per 8 hour shift`, `So automation must auto-action or auto-dismiss most of the volume, leaving humans the ambiguous ones`],
    api: [`POST /v1/reports {contentId, category, reporterId, note}`, `GET /v1/queues/{queue}/next (reviewer claims a task with lease)`, `POST /v1/tasks/{id}/decision {action, policyRef, notes}`, `POST /v1/appeals {decisionId, reason}`],
    dataModel: [`reports(report_id PK, content_id, reporter_id, category, ts) index by content_id`, `review_items(content_id PK, priority, state, assignee, lease_until, queue) in a priority store`, `decisions(content_id, action, policy_version, reviewer, ts)`, `reporter_reputation(reporter_id, accuracy)`],
    diagram: `flowchart LR
  U[Users] --> RAPI[Report API]
  AUTO[Classifiers] --> RAPI
  RAPI --> DD[Dedup and Aggregate]
  DD --> PRI[Priority Scorer]
  PRI --> Q[[Queues by Policy and Language]]
  Q --> REV[Reviewer Tool]
  REV --> DEC[(Decision Store)]
  DEC --> ENF[Enforcement Service]
  ENF --> NOTIF[Notifications]
  DEC --> TRAIN[Classifier Training]`,
    deepDives: [{ title: `Dedup and prioritization`, body: `Key tasks by content ID so 10,000 reports on one post create one review item whose priority rises with report count. Priority combines predicted severity (child safety, violence above spam), potential reach and reporter reputation, so brigading by low-trust reporters does not jump the queue.` },
      { title: `Task assignment`, body: `Reviewers claim tasks through a lease that expires if they walk away, avoiding both double review and stuck items. Queues are split by language, policy specialty and escalation level, with a percentage double-reviewed to measure agreement and calibrate quality.` },
      { title: `Closing the loop`, body: `Decisions trigger enforcement, notify both parties with the specific policy, and feed training data back to classifiers. Appeals go to a different reviewer, and overturn rates per policy reveal confusing rules or weak models.` }],
    tradeoffs: [`Auto-action on high confidence vs. human review for all removals`, `Speed on severe harm vs. thorough context review`, `Transparency to reporters vs. giving abusers a map of detection`],
    followUps: [`How do you handle a coordinated mass-reporting attack on a creator?`, `How do you prioritize a live stream in progress?`, `How do you handle legal takedown requests that arrive by email?`] }),

  hld({ category, slug: `fraud-ring-detection`, title: `Design a Fraud Ring Detection System`, difficulty: `Hard`, companies: [`PayPal`, `Stripe`, `Uber`, `Airbnb`], tags: [`fraud`, `graph-database`, `community-detection`, `link-analysis`], summary: `Detect coordinated fraud, where many accounts share hidden links, by building an entity graph and finding suspicious dense clusters that individual transaction rules miss.`,
    functional: [`Ingest accounts, devices, cards, addresses, IPs and transactions as graph entities`, `Real-time link queries such as what else shares this device`, `Batch community detection to find rings`, `Risk propagation from confirmed fraud to neighbors`, `Case management for investigators with graph visualization`],
    nonFunctional: [`Real-time neighborhood lookups under 50 ms p99 for 2 hops`, `New links reflected in under 1 minute`, `Batch ring detection completes nightly`, `Explainable evidence for each flagged cluster`],
    estimation: [`500M entity nodes and 5B edges; edge 40 B = 200 GB, so it fits memory of a small cluster`, `Transaction event stream 20k/s, each adding about 3 edges = 60k edge writes/s`, `Nightly connected components on 5B edges in a distributed engine finishes in about an hour on a few hundred cores`],
    api: [`POST /v1/events {txn, accountId, deviceId, cardHash, ip}`, `GET /v1/entities/{id}/neighbors?hops=2&types=`, `GET /v1/rings?minScore=&since=`, `POST /v1/entities/{id}/label {fraud or legit}`],
    dataModel: [`graph nodes (type, id, first_seen, risk) and edges (type, ts, weight) partitioned by node id`, `entity_features(entity_id) with degree, age, chargeback rate`, `rings(ring_id, members, density, evidence, status)`, `labels(entity_id, label, source, ts)`],
    diagram: `flowchart LR
  EV[[Transaction and Login Events]] --> ING[Graph Ingestor]
  ING --> GDB[(Graph Store)]
  ING --> RT[Realtime Rules]
  API[Risk API] --> GDB
  GDB --> BATCH[Batch Community Detection]
  BATCH --> RINGS[(Ring Store)]
  RINGS --> CASE[Case Management]
  CASE --> LAB[(Labels)]
  LAB --> PROP[Risk Propagation]
  PROP --> GDB`,
    deepDives: [{ title: `Graph construction`, body: `Model shared attributes as edges between accounts and attribute nodes, weighting rare attributes more (a shared device is strong, a shared coffee shop IP is weak). Cap supernodes such as a university network, or the graph becomes one giant meaningless component.` },
      { title: `Detecting rings`, body: `Run connected components for coarse grouping and community detection such as Louvain or label propagation for tighter clusters, then score by density, account age uniformity, shared payouts and timing. Guilt by association is propagated with decay so neighbors of confirmed fraud get elevated, not automatically banned.` },
      { title: `Online and offline split`, body: `Real-time checks read precomputed ring membership and run bounded two-hop traversals, while heavy global analytics run in batch on snapshots. Features from the graph, such as ring size and distance to known fraud, feed the per-transaction model.` }],
    tradeoffs: [`Native graph database (traversal speed) vs. relational tables with batch graph jobs`, `Aggressive propagation (recall) vs. punishing innocent neighbors`, `Real-time updates vs. cost of constant recomputation`],
    followUps: [`How do you handle a hub node like a shared family device?`, `How do you detect rings that deliberately avoid sharing attributes?`, `How would you evaluate ring detection without ground truth?`] }),

  hld({ category, slug: `data-loss-prevention`, title: `Design a Data Loss Prevention System`, difficulty: `Hard`, companies: [`Microsoft`, `Google`, `Symantec`, `Palo Alto Networks`], tags: [`dlp`, `classification`, `inspection`, `policy`], summary: `Detect and stop sensitive data (cards, secrets, health records) leaving the organization through email, uploads and endpoints, with minimal false positives and acceptable latency.`,
    functional: [`Define policies with detectors and actions per channel and group`, `Inspect content in email, web uploads, cloud storage and endpoints`, `Classify sensitive data via patterns, checksums, dictionaries and ML`, `Actions: allow, warn, quarantine, block, encrypt`, `Incident queue with evidence and user justification`],
    nonFunctional: [`Inline inspection adds under 200 ms p99 for typical files`, `False positive rate low enough for analysts to trust alerts`, `Process uploads up to 100 MB with streaming and size limits`, `Evidence stored securely with limited access`],
    estimation: [`50k employees x 100 inspected items/day = 5M items/day, about 58/s average and 300/s at peak`, `Average 500 KB x 300/s = 150 MB/s to inspect at peak`, `Regex and checksum scanning at 100 MB/s per core needs about 2 cores, but text extraction and ML dominate, around 100 cores`],
    api: [`POST /v1/inspect {channel, user, contentRef or stream} -> {verdict, findings}`, `PUT /v1/policies/{id} {detectors, thresholds, actions}`, `GET /v1/incidents?status=&user=`, `POST /v1/incidents/{id}/resolve`],
    dataModel: [`policies(policy_id PK, scope, detectors, threshold, action, mode monitor or enforce)`, `detectors(detector_id, type regex or ml or fingerprint, params)`, `incidents(incident_id PK, user, channel, findings summary, evidence_ref, status)`, `document fingerprints for exact data match`],
    diagram: `flowchart LR
  MAIL[Email Gateway] --> INS[Inspection API]
  WEB[Web Proxy] --> INS
  EP[Endpoint Agent] --> INS
  CLOUD[Cloud Connectors] --> INS
  INS --> EXT[Text Extraction]
  EXT --> DET[Detector Engine]
  DET --> POL[Policy Decision]
  POL --> ACT[Action Enforcer]
  POL --> INC[(Incident Store)]
  INC --> SOC[Analyst Console]`,
    deepDives: [{ title: `Detection`, body: `Layer detectors: regexes with validation such as Luhn checks for card numbers, keyword proximity, exact data match using hashed fingerprints of real records, and ML classifiers for unstructured content like source code or contracts. Validation and context cut false positives far more than tuning the regex alone.` },
      { title: `Inline vs. async`, body: `Block-capable channels need an inline verdict, so extract text with size and time budgets and fall back to a configured default (allow with alert or block) on timeout. Cloud storage and bulk scans run asynchronously with remediation like removing a public share link.` },
      { title: `Deployment safety`, body: `New policies start in monitor mode to measure hits before enforcement. Evidence snippets are masked and encrypted, and analysts need audited access, because the DLP store itself concentrates the most sensitive data in the company.` }],
    tradeoffs: [`Inline blocking (prevents loss) vs. monitoring (no user disruption)`, `Strict detectors (misses) vs. broad detectors (alert fatigue)`, `Decrypting TLS traffic to inspect vs. privacy and operational risk`],
    followUps: [`How do you inspect content inside nested zip files and images?`, `How do you handle encrypted attachments?`, `How do you tune a policy that is generating 10,000 alerts a day?`] }),

  hld({ category, slug: `certificate-authority-pki`, title: `Design a Certificate Authority and PKI`, difficulty: `Hard`, companies: [`Let's Encrypt`, `DigiCert`, `Google`, `Cloudflare`], tags: [`pki`, `x509`, `hsm`, `revocation`], summary: `Issue, renew and revoke X.509 certificates at scale where the root key is the crown jewel, so validation must be automated and key material must be protected by hardware and ceremony.`,
    functional: [`Validate domain or identity control and issue certificates from CSRs`, `Automated issuance and renewal via an ACME-style protocol`, `Revocation with CRL and OCSP responders`, `Certificate transparency logging of every issued certificate`, `Hierarchy of offline root and online intermediate CAs`],
    nonFunctional: [`Issuance in under 10 seconds after validation`, `Revocation status always available: 99.99 percent for OCSP`, `Private keys never leave HSMs`, `Every issuance auditable and policy-compliant`],
    estimation: [`200M active certificates with 90 day lifetime need 200M / 90 = 2.2M issuances/day, about 26/s average, 300/s bursts`, `Signing with ECDSA on HSM at about 1,000 signatures/s per device: a few HSMs suffice`, `OCSP: 10B checks/day is about 115k/s, served from CDN-cached pre-signed responses`],
    api: [`POST /acme/new-order {identifiers}`, `POST /acme/challenge/{id} (HTTP-01 or DNS-01 validation)`, `POST /acme/finalize/{order} {csr} -> certificate`, `POST /acme/revoke-cert {cert, reason}`, `GET /ocsp/{serial}`],
    dataModel: [`orders(order_id PK, account, identifiers, status, expires)`, `certificates(serial PK, subject, not_before, not_after, issuer, status, revoked_at, reason)`, `challenges(authz_id, type, token, validated_at)`, `ct_log_receipts(serial, sct)`],
    diagram: `flowchart LR
  CL[ACME Client] --> RA[Registration Authority]
  RA --> VAL[Domain Validation]
  VAL --> DNS[Target DNS or Web]
  RA --> POL[Policy and Lint Checks]
  POL --> CA[Signing Service]
  CA --> HSM[HSM Cluster Intermediate Keys]
  CA --> CT[Transparency Logs]
  CA --> DB[(Certificate DB)]
  DB --> OCSP[OCSP and CRL Publisher]
  OCSP --> CDN[CDN]`,
    deepDives: [{ title: `Key protection`, body: `The root key lives offline in an HSM used only in witnessed ceremonies to sign intermediates. Online intermediates sign leaf certificates inside HSMs with rate limits and quorum-controlled admin, so a compromised application server cannot extract keys, only request signatures that still pass policy.` },
      { title: `Validation and misissuance`, body: `Validate control from multiple network vantage points to resist BGP and DNS hijacks, and lint every certificate against baseline requirements before signing. Publish to transparency logs so domain owners and monitors can detect misissuance quickly.` },
      { title: `Revocation`, body: `Revocation checks are unreliable on clients, so short lifetimes (days to 90 days) and automated renewal reduce the need for revocation. Where used, OCSP responses are pre-signed periodically and stapled by servers, avoiding per-request signing and privacy leaks.` }],
    tradeoffs: [`Short-lived certs (limit exposure) vs. renewal automation burden and CA load`, `Multiple CA tiers (blast radius) vs. operational complexity`, `OCSP stapling (fast) vs. must-staple fragility`],
    followUps: [`How do you respond if an intermediate key is suspected compromised?`, `How would you issue certificates to millions of IoT devices?`, `How do you rotate a root that is embedded in client trust stores?`] }),

  hld({ category, slug: `key-management-service`, title: `Design a Key Management Service`, difficulty: `Hard`, companies: [`Amazon`, `Google`, `Microsoft`, `HashiCorp`], tags: [`kms`, `envelope-encryption`, `hsm`, `key-rotation`], summary: `Provide encrypt, decrypt and sign operations on keys that never leave a protected boundary, with strict access policy, rotation and audit at very high request rates.`,
    functional: [`Create, enable, disable and schedule deletion of keys`, `Encrypt and decrypt small payloads and generate data keys for envelope encryption`, `Sign and verify with asymmetric keys`, `Automatic and manual rotation with version history`, `Per-key policy and full audit of every use`],
    nonFunctional: [`Crypto operation p99 under 10 ms`, `99.999 percent availability since data across the company depends on it`, `Key material never exposed in plaintext outside HSM or memory-protected enclave`, `Durable keys: loss means permanent data loss`],
    estimation: [`500k crypto operations/s globally; AES-GCM wrapping at 50k ops/s per node needs 10 nodes, 30 with headroom and zones`, `100M keys x 1 KB wrapped metadata and versions = 100 GB`, `Envelope encryption cuts load: one data key per object batch instead of per byte so only small data keys hit the service`],
    api: [`POST /v1/keys {type, policy} -> keyId`, `POST /v1/keys/{id}/encrypt {plaintext, context}`, `POST /v1/keys/{id}/decrypt {ciphertext, context}`, `POST /v1/keys/{id}/generate-data-key -> {plaintextKey, wrappedKey}`, `POST /v1/keys/{id}/rotate`],
    dataModel: [`keys(key_id PK, tenant, state, policy, current_version, created) replicated`, `key_versions(key_id, version) with key material wrapped by a regional root key`, `grants and policies(key_id, principal, operations)`, `audit events for every call`],
    diagram: `flowchart LR
  APP[Client Service] --> FE[KMS Front End]
  FE --> AUTHZ[Authn and Policy Check]
  FE --> AUD[[Audit Stream]]
  FE --> CRYPTO[Crypto Nodes]
  CRYPTO --> HSM[HSM or Enclave Root Keys]
  CRYPTO --> MS[(Wrapped Key Metadata Store)]
  MS --> REP[(Replica Zones)]
  ADMIN[Admin API] --> MS
  ADMIN --> QUO[Quorum Approval]`,
    deepDives: [{ title: `Envelope encryption`, body: `Applications ask KMS for a data key, encrypt data locally with it and store only the wrapped data key beside the ciphertext. Decrypting needs one KMS call per wrapped key, which keeps bulk data off the service and makes key rotation cheap, since only wrappers change.` },
      { title: `Key hierarchy and protection`, body: `Customer keys are stored encrypted under a regional root key held in HSMs, and crypto nodes unwrap into memory only inside protected processes with no export API. Operators need quorum approval for root operations, and every use is logged with caller identity and encryption context.` },
      { title: `Rotation and deletion`, body: `Rotation adds a new key version for new encryptions while old versions remain for decrypting old data, so no re-encryption is forced. Deletion is scheduled with a mandatory waiting period because destroying a key irreversibly destroys all data wrapped by it.` }],
    tradeoffs: [`Central KMS call per operation vs. caching data keys in app memory`, `HSM-backed (strong assurance, throughput limits) vs. software keys in enclaves`, `Customer-managed keys (control) vs. provider-managed (simplicity)`],
    followUps: [`How do you replicate keys across regions safely?`, `What happens to data if a region loses its HSMs?`, `How do you prevent a rogue admin from exfiltrating keys?`] }),

  hld({ category, slug: `zero-trust-network`, title: `Design a Zero Trust Network Access System`, difficulty: `Hard`, companies: [`Google`, `Cloudflare`, `Zscaler`, `Microsoft`], tags: [`zero-trust`, `mtls`, `device-posture`, `access-proxy`], summary: `Replace the trusted internal network with per-request decisions based on user identity, device health and context, enforced at an access proxy in front of every application.`,
    functional: [`Authenticate users with SSO and MFA and devices with certificates`, `Evaluate device posture such as OS patch level and disk encryption`, `Per-application access policy with context conditions`, `Access proxy for web, SSH and internal services`, `Continuous re-evaluation and session termination on risk change`],
    nonFunctional: [`Proxy adds under 20 ms p99`, `99.99 percent availability, with redundant regional proxies`, `Default deny; every request authorized`, `Policy updates effective within 1 minute`],
    estimation: [`100k employees, 30k concurrent, 10 requests/s each at peak = 300k requests/s through proxies`, `Each proxy node handles 20k requests/s so 15 nodes, 45 with zone and redundancy margin`, `Device posture report 2 KB every 5 minutes x 100k devices = 200 MB per 5 minutes, about 0.7 MB/s`],
    api: [`POST /v1/authorize {user, device, resource, context} -> {allow, ttl, obligations}`, `POST /v1/devices/{id}/posture {signals}`, `PUT /v1/policies/{app} {rules}`, `POST /v1/sessions/{id}/terminate`],
    dataModel: [`devices(device_id PK, cert_fingerprint, owner, posture, last_seen, trust_level)`, `policies(app_id, rule_id) with groups, device conditions, geo, time`, `access_sessions(session_id, user, device, app, risk, expires)`, `decision logs for every allow and deny`],
    diagram: `flowchart LR
  U[User Device] --> AGENT[Device Agent]
  AGENT --> POST[Posture Service]
  U -->|mTLS| PROXY[Access Proxy]
  PROXY --> PDP[Policy Decision Point]
  PDP --> IDP[Identity Provider]
  PDP --> DEVDB[(Device Inventory)]
  PDP --> POLDB[(Policy Store)]
  PROXY --> APP[Internal App]
  PROXY --> LOG[[Decision Logs]]
  LOG --> RISK[Risk Engine]
  RISK --> PDP`,
    deepDives: [{ title: `Identity and device trust`, body: `Every request carries a user identity from SSO and a device identity from a hardware-backed client certificate over mutual TLS. Policy combines both, so a stolen password on an unmanaged laptop is denied even though the credentials are valid.` },
      { title: `Policy enforcement`, body: `Proxies sit in front of each app and call a policy decision point that caches short-lived decisions. Apps trust only the proxy, enforced by network rules and signed identity headers, so a lateral-moving attacker inside the data center cannot reach services directly.` },
      { title: `Continuous evaluation`, body: `Trust is not granted once per session: posture changes, impossible travel or EDR alerts feed a risk engine that can step up authentication or terminate sessions. Short decision TTLs bound the window before a change takes effect.` }],
    tradeoffs: [`Proxy for all traffic (control) vs. latency and a critical dependency`, `Strict posture rules vs. productivity for contractors and BYOD`, `Fine-grained app policy vs. policy management complexity`],
    followUps: [`How do you migrate off a VPN without a flag day?`, `How do you secure service-to-service traffic inside the cluster?`, `What is the break-glass access when the policy service is down?`] }),

  hld({ category, slug: `intrusion-detection`, title: `Design an Intrusion Detection System`, difficulty: `Hard`, companies: [`CrowdStrike`, `Palo Alto Networks`, `Cisco`, `Google`], tags: [`ids`, `siem`, `stream-processing`, `anomaly-detection`], summary: `Collect telemetry from hosts and networks, detect attacks with signatures and behavioral analytics in near real time, and deliver prioritized, low-noise alerts to analysts.`,
    functional: [`Collect host events, network flows and cloud audit logs`, `Signature and rule matching, including threat intelligence indicators`, `Behavioral and anomaly detection per entity`, `Correlate alerts into incidents with an attack timeline`, `Response actions such as isolate host or disable account`],
    nonFunctional: [`Detection latency under 1 minute for rule-based alerts`, `Ingest 1M events/s without loss`, `Alert precision high enough to avoid fatigue`, `Retain raw events 90 days hot and 1 year cold`],
    estimation: [`100k hosts x 50 events/s = 5M events/s raw, filtered at the agent to 1M/s`, `1M/s x 500 B = 500 MB/s, about 43 TB/day before compression and about 9 TB/day at 5x`, `Rule engine at 100k events/s per core needs 10 cores of pure matching, but stateful correlation drives it to about 100 cores`],
    api: [`Agent: POST /v1/ingest (batched, compressed events)`, `POST /v1/rules {query, severity, window}`, `GET /v1/alerts?severity=&status=`, `POST /v1/hosts/{id}/isolate`],
    dataModel: [`events in a columnar store partitioned by day and host with fields timestamp, host, process, parent, command line, network`, `entity profiles(entity_id) PK with baseline of normal behavior`, `alerts(alert_id, rule, entity, evidence refs, incident_id)`, `ioc(type, value, source, expiry) threat intel table`],
    diagram: `flowchart LR
  AG[Host Agents] --> GW[Ingest Gateway]
  NET[Network Sensors] --> GW
  CLD[Cloud Audit Logs] --> GW
  GW --> K[[Event Stream]]
  K --> RULE[Stream Rule Engine]
  K --> ANOM[Behavior Analytics]
  K --> LAKE[(Event Lake)]
  TI[(Threat Intel)] --> RULE
  RULE --> CORR[Alert Correlation]
  ANOM --> CORR
  CORR --> SOC[Analyst Console and Response]`,
    deepDives: [{ title: `Detection layers`, body: `Signatures catch known indicators cheaply, rules express attack patterns such as a document spawning a shell that makes network calls, and baselines flag deviations like a service account logging in from a new country. Layering lets cheap detectors handle volume while expensive analytics run on narrowed data.` },
      { title: `Streaming at scale`, body: `Partition the event stream by host so per-host state (process trees, recent logins) stays local to one worker, enabling sequence rules over sliding windows without cross-node joins. Agents pre-filter noisy benign events to cut volume at the source.` },
      { title: `Reducing noise`, body: `Correlate many weak alerts into one incident per entity and time window, enrich with asset criticality and threat intel, and score by risk. Analyst dispositions feed rule tuning, and suppressions are time-limited so they do not become blind spots.` }],
    tradeoffs: [`Agent-side detection (fast, tamperable) vs. central detection (flexible, delayed)`, `Collect everything (forensics) vs. filter early (cost)`, `Automated response (speed) vs. risk of disrupting production`],
    followUps: [`How do you detect an attacker who disabled the agent?`, `How do you hunt retroactively when a new indicator is published?`, `How do you test detection rules before production?`] }),

  hld({ category, slug: `vulnerability-scanner`, title: `Design a Vulnerability Scanner`, difficulty: `Medium`, companies: [`Tenable`, `Qualys`, `Snyk`, `GitHub`], tags: [`vulnerability-scanning`, `sbom`, `scheduling`, `prioritization`], summary: `Continuously discover assets and dependencies, match them against a vulnerability database and prioritize findings by real risk without overwhelming targets or teams.`,
    functional: [`Asset discovery and inventory across hosts, containers and repositories`, `Network scans and software bill of materials matching`, `CVE database ingestion and matching by package and version`, `Prioritize by severity, exploitability and exposure`, `Ticketing integration and rescan to verify fixes`],
    nonFunctional: [`Full scan of 100k assets within 24 hours`, `New critical CVE matched against inventory within 15 minutes`, `Scans never take down targets: rate limited and safe`, `Findings history retained for compliance`],
    estimation: [`100k assets x 300 packages = 30M package records`, `Full scan in 24 hours needs 100,000 / 86,400 = about 1.2 assets/s on average; at 30 s per asset that is about 35 concurrent scan slots, so a pool of 50 workers has headroom`, `Findings: 1 percent affected = 300k findings x 1 KB = 300 MB`],
    api: [`POST /v1/scans {targets, profile, schedule}`, `POST /v1/sbom {assetId, components}`, `GET /v1/findings?severity=&asset=&status=`, `POST /v1/findings/{id}/accept-risk {reason, expires}`],
    dataModel: [`assets(asset_id PK, type, owner, exposure, criticality)`, `installed_components(asset_id, package, version) index by package`, `vulns(cve_id PK, affected ranges, cvss, exploited flag, fix version)`, `findings(asset_id, cve_id) PK with first_seen, status`],
    diagram: `flowchart LR
  SCHED[Scan Scheduler] --> Q[[Scan Job Queue]]
  Q --> W[Scanner Workers]
  W --> TGT[Target Assets]
  AGENT[Agents and SBOM Uploads] --> INV[(Inventory Store)]
  W --> INV
  FEED[CVE and Advisory Feeds] --> VDB[(Vulnerability DB)]
  INV --> MATCH[Matching Engine]
  VDB --> MATCH
  MATCH --> FND[(Findings)]
  FND --> TKT[Prioritizer and Ticketing]`,
    deepDives: [{ title: `Matching by inventory`, body: `Rather than rescanning everything when a CVE appears, keep an inventory index by package and version and match new advisories against it. This turns a 24 hour scan problem into a query that finds affected assets in minutes, with active scans used to verify and discover new assets.` },
      { title: `Safe distributed scanning`, body: `A scheduler leases targets to workers, enforces per-network and per-target rate limits and honors maintenance windows. Credentialed scans read installed packages accurately, whereas unauthenticated probes guess from banners and produce more false positives.` },
      { title: `Prioritization`, body: `CVSS alone floods teams, so combine it with known-exploited flags, exploit prediction scores, internet exposure and asset criticality. Findings carry an owner and SLA, deduplicate across scans, and auto-close when a rescan shows the fixed version.` }],
    tradeoffs: [`Agent-based (accurate, deployment burden) vs. agentless network scan`, `Frequent scanning (fresh) vs. load and noise on targets`, `Strict SLAs by severity vs. engineering capacity`],
    followUps: [`How do you scan container images in a registry continuously?`, `How do you handle a vulnerable transitive dependency?`, `How do you track a vulnerability with no available fix?`] }),

  hld({ category, slug: `captcha-service`, title: `Design a CAPTCHA Service`, difficulty: `Easy`, companies: [`Google`, `Cloudflare`, `hCaptcha`, `Arkose Labs`], tags: [`captcha`, `challenge-response`, `risk-score`, `tokens`], summary: `Issue challenges that are easy for humans and costly for bots, verify answers statelessly at scale, and prefer invisible risk-based checks to reduce friction.`,
    functional: [`Embed a widget on customer sites with a site key`, `Issue a challenge or passive risk check`, `Verify responses and return a signed token`, `Customer backend validates token with a secret key`, `Adaptive difficulty based on risk`],
    nonFunctional: [`Challenge issue p99 under 100 ms`, `Token verification p99 under 20 ms and 99.99 percent availability`, `Tokens single-use and expire within 2 minutes`, `Challenge generation resistant to solver reuse`],
    estimation: [`100k challenge loads/s at peak across all customers`, `Challenge state 200 B x 100k/s x 120 s TTL = 2.4 GB in memory`, `Verification calls 50k/s x 300 B = 15 MB/s, trivial; cost is dominated by challenge generation and risk models`],
    api: [`GET /api.js?sitekey= (widget loader)`, `POST /v1/challenge {sitekey, signals} -> {challengeId, payload}`, `POST /v1/solve {challengeId, answer, signals} -> {token}`, `POST /siteverify {secret, token, remoteIp} -> {success, score}`],
    dataModel: [`sites(site_key PK, secret_hash, owner, allowed_domains, difficulty_policy)`, `challenges(challenge_id PK, answer_hash, issued_ip, expires_at) in a TTL cache`, `tokens(token_id PK, site_key, used, expires_at)`, `risk features by ip and fingerprint`],
    diagram: `flowchart LR
  B[Browser Widget] --> CH[Challenge Service]
  CH --> RISK[Risk Scorer]
  CH --> STORE[(Challenge Cache)]
  CH --> GEN[Challenge Generator]
  B --> SOLVE[Solve Endpoint]
  SOLVE --> STORE
  SOLVE --> TOK[Token Signer]
  CUST[Customer Backend] --> VER[Siteverify API]
  VER --> TOK
  RISK --> FEED[[Abuse Signals]]`,
    deepDives: [{ title: `Risk-first design`, body: `Run a passive risk score from browser signals, IP reputation and interaction patterns first, and show no puzzle when confidence of human is high. Only suspicious sessions get an interactive challenge, which cuts friction for most users and avoids burning generator capacity.` },
      { title: `Stateless verification`, body: `The solve endpoint issues a token signed with a service key containing site key, timestamp, score and a unique ID. Customers verify through siteverify, which checks the signature, expiry and a single-use marker in a fast store, preventing replay of one solved token for many requests.` },
      { title: `Solver farms and cost`, body: `Human click farms and ML solvers defeat static puzzles, so vary challenge types, bind tokens to the session fingerprint and IP range, and rate limit solves per fingerprint. The aim is to raise attacker cost per solve above the value of the abuse.` }],
    tradeoffs: [`Invisible scoring (low friction) vs. explicit puzzle (clear signal)`, `Accessibility alternatives (audio) vs. giving bots an easier path`, `Collecting fingerprint signals vs. user privacy`],
    followUps: [`How do you stop token replay across different pages?`, `How would you make the challenge accessible to blind users?`, `How do you detect that a third-party solving service is being used?`] }),

  hld({ category, slug: `consent-management`, title: `Design a Consent Management Platform`, difficulty: `Medium`, companies: [`OneTrust`, `Google`, `Meta`, `Spotify`], tags: [`privacy`, `gdpr`, `consent`, `data-governance`], summary: `Capture, store and enforce user consent and privacy preferences so that every downstream system honors them, with proof for regulators.`,
    functional: [`Present consent banners and preference centers by region and language`, `Record consent decisions per purpose with version and timestamp`, `Propagate preference changes to downstream systems`, `Handle data subject requests: access, export, deletion`, `Provide evidence of consent for audits`],
    nonFunctional: [`Consent lookup p99 under 10 ms because it gates data processing`, `Withdrawal enforced across systems within 24 hours or sooner`, `Immutable history of every consent change`, `99.99 percent availability, with safe defaults when unavailable`],
    estimation: [`200M users x 10 purposes x 20 B = 40 GB current consent state`, `Consent change events 2M/day is about 23/s average; lookups from ad and analytics pipelines at 200k/s`, `History: 2M/day x 300 B = 600 MB/day, about 220 GB/year, cheap to keep for the legal retention period`],
    api: [`POST /v1/consents {userId, purposes[{id, granted}], policyVersion, source}`, `GET /v1/consents/{userId}`, `POST /v1/dsr {userId, type export or delete}`, `GET /v1/consents/{userId}/proof`],
    dataModel: [`consent_state(user_id, purpose_id) PK with granted, version, updated_at`, `consent_events(user_id, ts) append-only with policy text hash, ip, source, banner version`, `purposes(purpose_id, description, legal_basis, version)`, `dsr_requests(request_id, user_id, type, status, systems_pending)`],
    diagram: `flowchart LR
  UI[Banner and Preference Center] --> API[Consent API]
  API --> ST[(Consent State Store)]
  API --> EV[(Append-only Event Log)]
  API --> BUS[[Preference Change Stream]]
  BUS --> ADS[Ads and Analytics Pipelines]
  BUS --> EMAIL[Marketing Systems]
  BUS --> DS[Downstream Data Stores]
  DSR[DSR Orchestrator] --> DS
  ADS --> LOOK[Consent Lookup Cache]
  LOOK --> ST`,
    deepDives: [{ title: `Enforcement at the edge of processing`, body: `Recording consent is easy; honoring it is hard. Expose a low-latency lookup and a change stream so ad, analytics and email systems filter data by purpose at collection and processing time. Missing or unknown consent defaults to the most restrictive treatment.` },
      { title: `Proof and versioning`, body: `Store each decision as an immutable event with the exact policy and banner version shown, timestamp and source, so you can prove what the user agreed to. When purposes or wording change materially, state is marked stale and users are re-prompted.` },
      { title: `Data subject requests`, body: `A deletion or export request fans out through a catalog of systems holding the user data, tracked per system with retries and completion status. Backups and logs are handled by retention expiry and suppression lists, with a documented deadline such as 30 days.` }],
    tradeoffs: [`Central consent service vs. cookies and local storage for anonymous users`, `Fail closed (compliant, loses revenue) vs. fail open when the service is unreachable`, `Fine-grained purposes (control) vs. consent fatigue`],
    followUps: [`How do you apply consent to anonymous visitors who later log in?`, `How do you handle a child user who needs parental consent?`, `How do you delete a user from data already used to train a model?`] }),
];
