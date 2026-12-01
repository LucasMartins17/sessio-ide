import { expect, test } from '@playwright/test';
import { createProductionHandler } from '@/features/execution/server/production-handler';
import type { Admission, AdmissionState } from '@/features/execution/server/admission';
import { executionStreamType, type ExecutionResult } from '@/features/execution/contracts';
import { createOAuthHandlers, githubAuthorizationUrl } from '@/features/auth/server/oauth';
import { authFetch, type Identity, type IdentityResult } from '@/features/auth/server/supabase';
import { sandboxOidcContext } from '@/features/execution/server/oidc-context';

const origin = 'https://sessio.example';
const workspace = '40000000-0000-4000-8000-000000000001';
const job = '40000000-0000-4000-8000-000000000002';
const id = '40000000-0000-4000-8000-000000000003';
const input = { id, path: 'main.py', source: 'print(42)' };
const verified: Identity = {
  userId: '40000000-0000-4000-8000-000000000004',
  authSession: '40000000-0000-4000-8000-000000000005',
  expiresAt: 0,
  account: { id: '40000000-0000-4000-8000-000000000004', name: 'Fixture', avatar: null },
};
const env = {
  NODE_ENV: 'production', VERCEL: '1', VERCEL_ENV: 'production',
  SESSIO_APP_ORIGIN: origin, SESSIO_REMOTE_EXECUTION_ENABLED: '1',
};

function makeRequest(options: { method?: string; headers?: Record<string, string>; input?: unknown } = {}) {
  return new Request(`${origin}/api/execution`, {
    method: options.method ?? 'POST',
    headers: {
      Host: 'sessio.example', Origin: origin, 'Sec-Fetch-Site': 'same-origin',
      'Content-Type': 'application/json', 'X-Sessio-Workspace': workspace, 'X-Sessio-Execution': id,
      ...options.headers,
    },
    body: options.method === 'DELETE' ? undefined : JSON.stringify(options.input ?? input),
  });
}

function fixture(options: { identity?: IdentityResult; admission?: Partial<Admission>; env?: Partial<typeof env>; runUntilCancelled?: boolean } = {}) {
  let loads = 0;
  let executions = 0;
  let checked = 0;
  let cancelled = false;
  const finished: [string, string, boolean][] = [];
  const identity = { ...verified, expiresAt: Date.now() + 120_000 };
  const db: Admission = {
    access: async () => ({ state: 'ready' }),
    open: async () => ({ state: 'ready' }),
    check: async () => { checked++; return 'ready'; },
    reserve: async () => ({ state: 'ready', job }),
    dispatch: async () => ({ dispatchUntil: new Date(Date.now() + 12_000).toISOString(), expiresAt: new Date(Date.now() + 60_000).toISOString() }),
    active: async () => !cancelled,
    cancel: async (actor, tab, key) => {
      cancelled = actor.userId === identity.userId && tab === workspace && key === id;
      return cancelled;
    },
    close: async () => {},
    revoke: async () => {},
    finish: async (...args) => { finished.push(args); },
    reconcile: async () => [],
    confirm: async () => {},
    ...options.admission,
  };
  const handler = createProductionHandler({
    env: { ...env, ...options.env },
    identify: async () => options.identity ?? { state: 'signed-in', identity },
    admission: db,
    loadProvider: async () => {
      loads++;
      return {
        id: 'controlled', capabilities: { cancellation: true, compilation: true },
        async execute(payload, signal, phase) {
          executions++;
          phase?.('running');
          if (options.runUntilCancelled && !signal.aborted) await new Promise<void>((resolve) =>
            signal.addEventListener('abort', () => resolve(), { once: true }));
          phase?.('cleaning-up');
          return {
            id: payload.id, path: payload.path, language: 'python', runtime: 'python', status: signal.aborted ? 'cancelled' : 'succeeded',
            stdout: '', stderr: '', exitCode: signal.aborted ? null : 0, durationMs: 1, commandDurationMs: 1,
            outputTruncated: false, cleanupConfirmed: true,
          } satisfies ExecutionResult;
        },
      };
    },
  });
  return { handler, finished, counts: () => ({ checked, loads, executions }) };
}

test('production rejects disabled, preview, guest, failed identity and CSRF before touching admission', async () => {
  for (const [config, status] of [
    [{ env: { SESSIO_REMOTE_EXECUTION_ENABLED: '0' } }, 404],
    [{ env: { VERCEL_ENV: 'preview' } }, 404],
    [{ identity: { state: 'guest' } }, 401],
    [{ identity: { state: 'unavailable' } }, 503],
  ] as const) {
    const { handler, counts } = fixture(config);
    const request = makeRequest({ input: 'invalid' });
    expect((await handler.POST(request)).status).toBe(status);
    expect(request.bodyUsed).toBe(false);
    expect(counts()).toEqual({ checked: 0, loads: 0, executions: 0 });
  }
  const { handler, counts } = fixture();
  expect((await handler.POST(makeRequest({ headers: { Origin: 'https://external.example' } }))).status).toBe(403);
  expect(counts()).toEqual({ checked: 0, loads: 0, executions: 0 });
  const token = (environment: string) => `header.${Buffer.from(JSON.stringify({
    owner_id: 'team_fixture', project_id: 'project_fixture', exp: Date.now() / 1000 + 60,
    sub: `owner:fixture:project:fixture:environment:${environment}`,
  })).toString('base64url')}.signature`;
  expect(sandboxOidcContext(token('preview'), 'production')).toBeNull();
  expect(sandboxOidcContext(token('development'), 'production')).toBeNull();
  expect(sandboxOidcContext(token('production'), 'production')).toMatchObject({ teamId: 'team_fixture', projectId: 'project_fixture' });
});

test('production checks allowlist, ownership and expiry before reading source or loading the Sandbox', async () => {
  for (const [state, status] of [['disabled', 404], ['denied', 403], ['missing', 404], ['expired', 410]] as const) {
    const { handler, counts } = fixture({ admission: { check: async () => state } });
    const request = makeRequest();
    expect((await handler.POST(request)).status).toBe(status);
    expect(request.bodyUsed).toBe(false);
    expect(counts().loads).toBe(0);
  }
  const { handler, counts } = fixture({ admission: { check: async () => { throw new Error('database unreachable'); } } });
  expect((await handler.POST(makeRequest())).status).toBe(503);
  expect(counts().loads).toBe(0);
});

test('rejected payloads, quota, idempotency, concurrency, and lost leases allocate zero Sandboxes', async () => {
  const invalid = fixture({ admission: { reserve: async () => { throw new Error('Unexpected reservation'); } } });
  for (const payload of [{ ...input, path: '../main.py' }, { ...input, path: 'main.java' }, { ...input, id: job }]) {
    expect((await invalid.handler.POST(makeRequest({ input: payload }))).status).toBe(400);
  }
  const blocked: AdmissionState[] = ['user-quota', 'global-quota', 'monthly-quota', 'busy', 'duplicate', 'rate'];
  for (const state of blocked) {
    const { handler, counts } = fixture({ admission: { reserve: async () => ({ state }) } });
    expect(await (await handler.POST(makeRequest())).json()).toMatchObject({ code: state });
    expect(counts().loads).toBe(0);
  }
  const lost = fixture({ admission: { dispatch: async () => null } });
  expect((await lost.handler.POST(makeRequest())).status).toBe(502);
  expect(lost.counts().loads).toBe(0);
  expect(lost.finished).toEqual([[job, 'cancelled', true]]);
});

test('streams an admitted run and observes cancellation via the shared database', async () => {
  const { handler, counts, finished } = fixture({ runUntilCancelled: true });
  const response = await handler.POST(makeRequest({ headers: { Accept: executionStreamType } }));
  const reader = response.body!.getReader();
  const first = await reader.read();
  expect(new TextDecoder().decode(first.value)).toContain('running');
  expect((await handler.DELETE(makeRequest({ method: 'DELETE', headers: { 'X-Sessio-Workspace': job } }))).status).toBe(404);
  expect((await handler.DELETE(makeRequest({ method: 'DELETE' }))).status).toBe(202);
  let stream = '';
  for (;;) {
    const next = await reader.read();
    if (next.done) break;
    stream += new TextDecoder().decode(next.value);
  }
  expect(stream).toContain('cleaning-up');
  expect(stream).toContain('"status":"cancelled"');
  expect(finished).toEqual([[job, 'cancelled', true]]);
  expect(counts()).toEqual({ checked: 1, loads: 1, executions: 1 });
});

test('OAuth callback and initiation use fixed redirects and strip provider tokens from the exchange', async () => {
  const project = 'https://auth.example';
  const link = `${project}/auth/v1/authorize?provider=github`;
  const callbacks: string[] = [];
  const stub = {
    project, hasSession: false, clear: () => {},
    client: { auth: {
      signInWithOAuth: async ({ options }: { options: { redirectTo: string } }) => {
        callbacks.push(options.redirectTo);
        return { data: { url: link }, error: null };
      },
      exchangeCodeForSession: async (code: string) => {
        callbacks.push(code);
        return code === 'valid-code' ? { data: { session: {} }, error: null } : { data: {}, error: 'rejected' };
      },
    } },
  };
  const oauth = createOAuthHandlers(async () => stub as never, env);
  expect((await oauth.begin(makeRequest())).headers.get('location')).toBe(link);
  expect((await oauth.begin(makeRequest({ headers: { Origin: 'https://external.example' } }))).status).toBe(403);
  const callback = (query: string) => oauth.callback(new Request(`${origin}/auth/callback?${query}`, { headers: { Host: 'sessio.example' } }));
  expect((await callback('code=valid-code&next=https://external.example')).headers.get('location')).toBe(`${origin}/auth/complete?status=signed-in`);
  expect((await callback('code=replayed')).headers.get('location')).toBe(`${origin}/auth/complete?status=error`);
  expect((await callback('code=x&code=y')).headers.get('location')).toBe(`${origin}/auth/complete?status=error`);
  expect(callbacks).toEqual([`${origin}/auth/callback`, 'valid-code', 'replayed']);
  expect(githubAuthorizationUrl('https://external.example/auth/v1/authorize?provider=github', project)).toBeNull();
  const exchange = authFetch(project, async () => Response.json({
    access_token: 'app-jwt', refresh_token: 'app-refresh', provider_token: 'github-token', provider_refresh_token: 'github-refresh',
  }));
  const response = await exchange(`${project}/auth/v1/token?grant_type=pkce`);
  expect(await response.json()).toEqual({ access_token: 'app-jwt', refresh_token: 'app-refresh' });
});
