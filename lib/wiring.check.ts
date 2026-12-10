import { CATALOG } from './builder';
import { laneOf, wireVerdict } from './wiring';

const fail = (msg: string): never => {
  console.error(msg);
  process.exit(1);
};

const missing = CATALOG.map(k => k.id).filter(id => !laneOf(id));
if (missing.length) fail('unclassified kinds: ' + missing.join(','));

function expectOk(from: string, to: string) {
  const v = wireVerdict(from, to);
  if (!v.ok) fail(`${from} → ${to} should be allowed, got: ${v.why}`);
}

function expectBad(from: string, to: string, needle: string) {
  const v = wireVerdict(from, to);
  if (v.ok) fail(`${from} → ${to} should be flagged`);
  else if (!v.why.includes(needle)) fail(`${from} → ${to} why missing "${needle}": ${v.why}`);
}

expectBad('api', 'lb', 'Load balancer → App server');
expectOk('lb', 'api');
expectBad('auth', 'lb', 'Load balancer → Auth service');
expectBad('worker', 'lb', 'Load balancer → Worker');
expectBad('sql', 'lb', 'Load balancer');
expectBad('queue', 'lb', 'Load balancer');
expectBad('lb', 'sql', 'app in between');
expectBad('lb', 'queue', 'app in between');
expectBad('lb', 'worker', 'not a user-facing service');
expectOk('client', 'lb');
expectOk('dns', 'lb');
expectOk('cdn', 'lb');
expectOk('gateway', 'api');
expectBad('api', 'gateway', 'API gateway → App server');
expectOk('api', 'sql');
expectBad('sql', 'api', 'reverse this wire');
expectOk('api', 'queue');
expectOk('queue', 'worker');
expectOk('api', 'cache');
expectBad('cache', 'api', 'reverse this wire');
expectOk('client', 'cdn');
expectOk('client', 'api');
expectOk('client', 'object');
expectBad('client', 'sql', 'directly');
expectBad('client', 'worker', 'Worker');
expectBad('api', 'client', 'client starts');
expectOk('cdn', 'object');
expectOk('ratelimit', 'cache');
expectOk('ratelimit', 'api');
expectBad('api', 'ratelimit', 'Rate limiter → App server');
expectOk('dns', 'cdn');
expectBad('lb', 'dns', 'DNS → Load balancer');
expectBad('api', 'dns', 'should not sit behind');
expectOk('gateway', 'queue');
expectOk('stream', 'analytics');
expectOk('sql', 'stream');
expectOk('api', 'auth');
expectOk('unknown', 'lb');

const v = wireVerdict('api', 'lb');
if (v.ok) fail('flagship api → lb vanished');
else if (v.why !== 'A load balancer receives traffic and forwards it to services. Wire Load balancer → App server.') {
  fail('flagship copy drifted: ' + v.why);
}

console.log('wiring checks passed');
console.log('flagship', wireVerdict('api', 'lb'));
