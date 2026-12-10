import { kindById } from './builder';

export type WireVerdict = { ok: true } | { ok: false; why: string };

type Lane = 'client' | 'front' | 'compute' | 'data' | 'async';

const LANE: Record<string, Lane> = {
  client: 'client',
  dns: 'front',
  cdn: 'front',
  lb: 'front',
  gateway: 'front',
  ws: 'front',
  ratelimit: 'front',
  api: 'compute',
  worker: 'compute',
  auth: 'compute',
  scheduler: 'compute',
  notify: 'compute',
  idgen: 'compute',
  ml: 'compute',
  config: 'compute',
  cache: 'data',
  sql: 'data',
  nosql: 'data',
  object: 'data',
  search: 'data',
  tsdb: 'data',
  graph: 'data',
  vector: 'data',
  analytics: 'data',
  queue: 'async',
  stream: 'async',
};

const OK: WireVerdict = { ok: true };

export function laneOf(kind: string): Lane | undefined {
  return LANE[kind];
}

function named(kind: string): string {
  return kindById[kind]?.name ?? kind;
}

function frontAsTargetWhy(fromKind: string, toKind: string): string {
  const from = named(fromKind);
  switch (toKind) {
    case 'lb':
      return `A load balancer receives traffic and forwards it to services. Wire Load balancer → ${from}.`;
    case 'gateway':
      return `An API gateway sits in front of services. Wire API gateway → ${from}.`;
    case 'dns':
      return `DNS sits at the edge and points at a front door. It should not sit behind ${from}.`;
    case 'cdn':
      return `A CDN sits in front of origin. Wire CDN → ${from}, not the reverse.`;
    case 'ratelimit':
      return `A rate limiter sits in front of the thing it protects. Wire Rate limiter → ${from}.`;
    case 'ws':
      return `A WebSocket gateway holds client connections in front of services. Wire WebSocket gateway → ${from}.`;
    default:
      return `${named(toKind)} sits in front of services. Reverse this wire.`;
  }
}

/** Request-path direction: flag, do not block. Unknown kinds stay unflagged. */
export function wireVerdict(fromKind: string, toKind: string): WireVerdict {
  const from = LANE[fromKind];
  const to = LANE[toKind];
  if (!from || !to) return OK;

  if (to === 'client') {
    return {
      ok: false,
      why: `The client starts the request path. Reverse this wire so ${named(fromKind)} is not pointing at the client.`,
    };
  }

  if (to === 'front' && (from === 'compute' || from === 'data' || from === 'async')) {
    return { ok: false, why: frontAsTargetWhy(fromKind, toKind) };
  }

  if (from === 'client') {
    if (to === 'front') return OK;
    if (to === 'compute' && toKind !== 'worker' && toKind !== 'scheduler') return OK;
    if (toKind === 'object') return OK;
    if (toKind === 'worker' || toKind === 'scheduler') {
      return { ok: false, why: `Clients should not reach ${named(toKind)}. Put an app or queue in front.` };
    }
    return {
      ok: false,
      why: `Clients should not talk to ${named(toKind)} directly. Put an app or CDN in front.`,
    };
  }

  if (from === 'front') {
    if (toKind === 'dns') {
      return { ok: false, why: `DNS points at a front door. Wire DNS → ${named(fromKind)}, not the reverse.` };
    }
    if (toKind === 'cdn' && fromKind !== 'dns') {
      return { ok: false, why: `A CDN sits in front of origin. Wire CDN → ${named(fromKind)}.` };
    }
    if (to === 'front') return OK;
    if (to === 'compute') {
      if (toKind === 'worker' || toKind === 'scheduler') {
        return {
          ok: false,
          why: `${named(toKind)} is not a user-facing service. It should not sit behind ${named(fromKind)}.`,
        };
      }
      return OK;
    }
    if (to === 'data') {
      if (fromKind === 'cdn' && toKind === 'object') return OK;
      if ((fromKind === 'ratelimit' || fromKind === 'gateway' || fromKind === 'ws') && toKind === 'cache') return OK;
      return {
        ok: false,
        why: `${named(fromKind)} fronts app servers, not ${named(toKind)}. Put the app in between.`,
      };
    }
    if (to === 'async') {
      if (fromKind === 'gateway') return OK;
      return {
        ok: false,
        why: `${named(fromKind)} fronts app servers, not ${named(toKind)}. Put the app in between.`,
      };
    }
  }

  if (from === 'compute' && (to === 'compute' || to === 'data' || to === 'async')) return OK;

  if (from === 'data') {
    if (to === 'compute') {
      return {
        ok: false,
        why: `${named(fromKind)} does not call ${named(toKind)}. The app talks to the store — reverse this wire.`,
      };
    }
    if (to === 'data' || to === 'async') return OK;
  }

  if (from === 'async' && (to === 'compute' || to === 'data' || to === 'async')) return OK;

  return {
    ok: false,
    why: `Traffic does not flow from ${named(fromKind)} to ${named(toKind)}. Reverse the wire or put the right hop in between.`,
  };
}
