import { Writable } from 'node:stream';
import { setTimeout as delay } from 'node:timers/promises';
import { expect, test } from '@playwright/test';
import { canRunFile, fileTypes, identifyFile } from '../src/features/editor/file-types';
import { executionStreamType, type ExecutionPhase } from '../src/features/execution/contracts';
import { readExecutionStream } from '../src/features/execution/read-execution-stream';
import { createExecutionHandler } from '../src/features/execution/server/execution-handler';
import { localAccess } from '../src/features/execution/server/local-access';
import { sandboxOidcContext } from '../src/features/execution/server/oidc-context';
import { maxRequestBytes, readExecutionRequest, validExecutionRequest } from '../src/features/execution/server/validate-request';
import { collectCommandLogs, vercelProvider } from '../src/features/execution/server/vercel-provider';
import { resolveExecution } from '../src/features/execution/runtimes';
import { createWorkspaceStore, hasUnexported } from '../src/stores/workspace-store';

const id = 'fef02f31-05c5-4f39-8ea6-bc94ad52826e';
const operatorKey = 'controlled-test-operator-key-32chars';
const enabled = { NODE_ENV: 'development', SESSIO_SANDBOX_DEV: '1', SESSIO_SANDBOX_DEV_TOKEN: operatorKey, VERCEL_OIDC_TOKEN: 'test-fixture' };
const endpoint = 'http://127.0.0.1:3000/api/execution';
const runHeaders = {
  Host: '127.0.0.1:3000', Origin: 'http://127.0.0.1:3000', Authorization: `Bearer ${operatorKey}`,
  'X-Sessio-Execution': id, 'Content-Type': 'application/json',
};
const input = { id, path: 'sample.js', source: 'console.log("fixture")' };

test('stops consuming Sandbox logs after the per-command budget', async () => {
  let read = 0;
  let closed = false;
  const output: string[] = [];
  async function* logs() {
    try {
      for (let index = 0; index < 20; index++) {
        read++;
        yield { stream: 'stdout' as const, data: 'x'.repeat(64 * 1024) };
      }
    } finally {
      closed = true;
    }
  }
  const stdout = new Writable({ write(chunk, _encoding, done) { output.push(chunk.toString()); done(); } });
  await collectCommandLogs(logs(), stdout, stdout);
  expect(read).toBe(2);
  expect(closed).toBe(true);
  expect(output.map((chunk) => chunk.length)).toEqual([16 * 1024 + 1, 16 * 1024 + 1]);
});

test('recognizes every extension, special name, and unknown files', () => {
  for (const type of Object.values(fileTypes)) {
    for (const extension of type.extensions) {
      expect(identifyFile(`deep/FILE.${extension.toUpperCase()}`).type.id).toBe(type.id);
    }
    for (const [name, glyph] of Object.entries(type.names)) {
      expect(identifyFile(`deep/${name.toUpperCase()}`)).toMatchObject({ type: { id: type.id }, glyph });
    }
  }
  expect(identifyFile('file.unrecognized')).toMatchObject({ type: { id: 'text', title: 'Plain text' }, glyph: '' });
  expect(identifyFile('config/package.json').glyph).not.toBe(identifyFile('config/custom.json').glyph);
  expect(identifyFile('package-lock.json').glyph).not.toBe(identifyFile('package.json').glyph);
});

test('resolves allowlisted runtimes and rejects traversal, extra arguments and unsupported files', () => {
  expect(resolveExecution('src/Script.CJS')).toMatchObject({
    runtime: { id: 'node' }, entry: 'entry.cjs', check: { args: ['--check', './entry.cjs'] }, run: { cmd: 'node', args: ['./entry.cjs'] },
  });
  expect(resolveExecution('src/test.ts')).toMatchObject({ runtime: { id: 'node' }, check: null, run: { args: ['./entry.ts'] } });
  expect(resolveExecution('script.py')).toMatchObject({ runtime: { id: 'python' }, run: { cmd: 'python3', args: ['-I', '-B', './entry.py'] } });
  for (const path of ['view.tsx', 'view.jsx', 'script.sh', 'Main.java', 'README.md', 'package.json', '.env']) expect(canRunFile(path)).toBeUndefined();
  for (const path of ['a.c', 'a.cpp', 'a.cs', 'a.go', 'a.rs', 'a.php', 'a.rb', 'a.kt']) expect(resolveExecution(path)).toBeNull();
  for (const extension of ['js', 'mjs', 'cjs', 'ts', 'mts', 'cts']) {
    expect(resolveExecution(`code.${extension}`)).toMatchObject({ runtime: { id: 'node' }, entry: `entry.${extension}` });
  }
  expect(validExecutionRequest({ id, path: 'code.py', source: 'print(2)' })).toBe(true);
  for (const path of ['../code.py', '/code.py', 'C:\\code.py', 'src/../code.py', 'a/\\code.py', 'src/.../code.py', 'src/AUX.js']) {
    expect(validExecutionRequest({ id, path, source: '' })).toBe(false);
  }
  expect(validExecutionRequest({ id, path: 'code.py', source: '', cmd: 'arbitrary' })).toBe(false);
  expect(validExecutionRequest({ id, path: 'code.js', source: 'a'.repeat(160_001) })).toBe(false);
});

test('requires an explicit flag, loopback origin and operator authorization', () => {
  const env = enabled;
  const headers = new Headers({ host: '127.0.0.1:3000', origin: 'http://127.0.0.1:3000', 'sec-fetch-site': 'same-origin' });
  expect(localAccess(headers, {})).toBe(404);
  expect(localAccess(headers, { ...env, NODE_ENV: 'production' })).toBe(404);
  expect(localAccess(headers, { ...env, VERCEL: '1' })).toBe(404);
  expect(localAccess(headers, env)).toBe(401);
  headers.set('authorization', `Bearer ${operatorKey}`);
  expect(localAccess(headers, env)).toBe(200);
  headers.set('origin', 'https://example.test');
  expect(localAccess(headers, env)).toBe(403);
  headers.set('host', 'example.test:3000');
  headers.set('origin', 'http://example.test:3000');
  expect(localAccess(headers, env)).toBe(403);
});

test('scopes SDK authentication to an unexpired explicit OIDC token', () => {
  const createToken = (exp: number) => {
    const payload = Buffer.from(JSON.stringify({ owner_id: 'team_fixture', project_id: 'prj_fixture', exp })).toString('base64url');
    return `fixture.${payload}.fixture`;
  };
  const future = createToken(Date.now() / 1000 + 60);
  expect(sandboxOidcContext(future)).toEqual({ teamId: 'team_fixture', projectId: 'prj_fixture', token: future });
  expect(sandboxOidcContext(createToken(Date.now() / 1000 - 1))).toBeNull();
  expect(sandboxOidcContext(undefined)).toBeNull();
  expect(sandboxOidcContext('invalid.token')).toBeNull();
});

test('production rejects unauthenticated execution before parsing the body', async ({ request }) => {
  const response = await request.post('/api/execution', { data: 'broken JSON', headers: { 'Content-Type': 'application/json' } });
  expect(response.status()).toBe(404);
  expect(response.headers()['cache-control']).toBe('no-store');
  const stop = await request.delete('/api/execution', { headers: { 'X-Sessio-Execution': id } });
  expect(stop.status()).toBe(404);
});

test('rejects oversized streams and cancels an interrupted execution request body', async () => {
  const requestOptions = { method: 'POST', headers: { 'Content-Type': 'application/json' }, duplex: 'half' } as const;
  const oversized = new Request('http://localhost', {
    ...requestOptions, body: new ReadableStream({
      start(controller) { controller.enqueue(new Uint8Array(maxRequestBytes + 1)); },
    }),
  });
  await expect(readExecutionRequest(oversized)).rejects.toBeInstanceOf(RangeError);

  const signal = new AbortController();
  let cancelled = false;
  const interrupted = new Request('http://localhost', {
    ...requestOptions, signal: signal.signal, body: new ReadableStream({
      cancel() { cancelled = true; },
    }),
  });
  const reading = readExecutionRequest(interrupted);
  signal.abort();
  await expect(reading).rejects.toMatchObject({ name: 'AbortError' });
  expect(cancelled).toBe(true);
});

test('provider transfers only the selected file, captures bounded streams and cleans up', async () => {
  const actions: string[] = [];
  const phases: ExecutionPhase[] = [];
  const provider = vercelProvider(async (_name, runtime) => ({
    async writeFiles(files) {
      expect(runtime.id).toBe('node');
      expect(files.map(({ path }) => path)).toEqual(['/tmp/entry.js']);
      expect(Buffer.from(files[0].content).toString()).toBe('console.log("test")');
      actions.push('write');
    },
    async runCommand({ cmd, args, stdout, stderr }) {
      actions.push([cmd, ...args].join(' '));
      if (!args.includes('--check')) {
        stdout.write('x'.repeat(20_000));
        stderr.write('warning from fixture');
      }
      return { exitCode: 0, durationMs: 7 };
    },
    async stop() { actions.push('stop'); },
    async delete() { actions.push('delete'); },
  }));

  const result = await provider.execute({ id, path: 'src/MAIN.JS', source: 'console.log("test")' }, new AbortController().signal, (phase) => phases.push(phase));
  expect(result).toMatchObject({ path: 'src/MAIN.JS', exitCode: 0, status: 'succeeded', commandDurationMs: 7, cleanupConfirmed: true, outputTruncated: true });
  expect(result.stdout).toHaveLength(16_384);
  expect(result.stderr).toBe('warning from fixture');
  expect(actions).toEqual(['write', 'node --check ./entry.js', 'node ./entry.js', 'stop', 'delete']);
  expect(phases).toEqual(['provisioning', 'running', 'cleaning-up']);
});

test('provider cancels a stalled provisioning attempt without uploading source', async () => {
  const begin = Promise.withResolvers<void>();
  const controller = new AbortController();
  const provider = vercelProvider(async (_name, _runtime, signal) => {
    begin.resolve();
    await delay(1000, undefined, { signal });
    throw new Error('Unexpected provisioning completion.');
  });
  const result = provider.execute(input, controller.signal);
  await begin.promise;
  controller.abort();
  await expect(result).resolves.toMatchObject({ status: 'cancelled', cleanupConfirmed: false, commandDurationMs: null });
});

test('authorized cancellation can interrupt the body read before provisioning', async () => {
  const handler = createExecutionHandler(async () => { throw new Error('Provider must stay unloaded.'); }, enabled);
  const options = { method: 'POST', headers: runHeaders, duplex: 'half' } as const;
  const response = handler.POST(new Request(endpoint, { ...options, body: new ReadableStream() }));
  expect(handler.DELETE(new Request(endpoint, { method: 'DELETE', headers: runHeaders })).status).toBe(202);
  expect((await response).status).toBe(409);
  const mismatched = { ...input, id: crypto.randomUUID() };
  expect((await handler.POST(new Request(endpoint, { ...options, body: JSON.stringify(mismatched) }))).status).toBe(400);
});

test('streams actual provider stages and holds the slot through cancellation cleanup', async () => {
  const entered = Promise.withResolvers<void>();
  const started = Promise.withResolvers<void>();
  const cleaning = Promise.withResolvers<void>();
  const finish = Promise.withResolvers<void>();
  const handler = createExecutionHandler(async () => vercelProvider(async () => ({
    async writeFiles() {},
    async runCommand({ args, signal }) {
      if (args.includes('--check')) return { exitCode: 0 };
      started.resolve();
      return delay(1000, { exitCode: 0 }, { signal });
    },
    async stop() { await finish.promise; },
    async delete() {},
  })), enabled);
  const submit = () => handler.POST(new Request(endpoint, {
    method: 'POST', headers: { ...runHeaders, Accept: executionStreamType }, body: JSON.stringify(input),
  }));
  const response = await submit();
  const phases: ExecutionPhase[] = [];
  const reading = readExecutionStream(response, id, (phase) => {
    phases.push(phase);
    if (phase === 'provisioning') entered.resolve();
    if (phase === 'cleaning-up') cleaning.resolve();
  });
  try {
    await entered.promise;
    await started.promise;
    expect(handler.DELETE(new Request(endpoint, { method: 'DELETE', headers: runHeaders })).status).toBe(202);
    await cleaning.promise;
    expect((await submit()).status).toBe(429);
  } finally {
    finish.resolve();
  }
  await expect(reading).resolves.toMatchObject({ id, status: 'cancelled', cleanupConfirmed: true });
  expect(phases).toEqual(['provisioning', 'running', 'cleaning-up']);
  expect((await submit()).status).toBe(429);
});

test('provider distinguishes syntax failure, runtime exit, timeout and cancellation', async () => {
  for (const variant of ['compile-error', 'failed', 'timeout', 'cancelled'] as const) {
    const actions: string[] = [];
    const controller = new AbortController();
    const provider = vercelProvider(async () => ({
      async writeFiles() {},
      async runCommand({ args, signal, stderr }) {
        if (variant === 'compile-error') {
          stderr.write('SyntaxError from fixture');
          return { exitCode: 1 };
        }
        if (args.includes('py_compile')) return { exitCode: 0 };
        if (variant === 'failed') return { exitCode: 3 };
        if (variant === 'cancelled') controller.abort();
        return delay(200, { exitCode: 0 }, { signal });
      },
      async stop({ signal }) {
        expect(signal.aborted).toBe(false);
        actions.push('stop');
      },
      async delete() { actions.push('delete'); },
    }), { provisionMs: 1000, commandMs: 30 });
    const result = await provider.execute({ id, path: 'main.py', source: 'print(' }, controller.signal);
    expect(result.status).toBe(variant);
    expect(result.exitCode).toBe(variant === 'compile-error' ? 1 : variant === 'failed' ? 3 : null);
    expect(result.cleanupConfirmed).toBe(true);
    expect(actions).toEqual(['stop', 'delete']);
  }
});

test('provider cleans up after transfer error and reports unconfirmed cleanup', async () => {
  const actions: string[] = [];
  const provider = vercelProvider(async () => ({
    async writeFiles() { throw new Error('internal fixture detail'); },
    async runCommand() { throw new Error('unexpected command'); },
    async stop() { actions.push('stop'); throw new Error('stop failed'); },
    async delete() { actions.push('delete'); throw new Error('delete failed'); },
  }));
  const result = await provider.execute({ id, path: 'a.ts', source: 'const x: number = 1' }, new AbortController().signal);
  expect(result).toMatchObject({ status: 'provider-error', cleanupConfirmed: false });
  expect(result.executionError).not.toContain('internal fixture detail');
  expect(actions).toEqual(['stop', 'delete']);
});

test('expiration discards the live workspace and retains only the dirty export snapshot', () => {
  const store = createWorkspaceStore();
  store.getState().startSession(15);
  expect(store.getState().createFile('private.py')).toBeUndefined();
  store.getState().setLanguage('private.py', 'javascript');
  store.getState().editFile('private.py', 'print(1)');
  const deadline = Date.now() - 1;
  store.setState({ expiresAt: deadline });
  store.getState().expireSession(deadline);
  const expired = store.getState();
  expect(expired.files.size).toBe(0);
  expect(expired.fileIds.size).toBe(0);
  expect(expired.languageOverrides.size).toBe(0);
  expect(expired.expiredExport?.files.get('private.py')).toBe('print(1)');
  expect(hasUnexported(expired)).toBe(true);
  expect(expired.createFile('invalid.ts')).toBe('The local session has ended.');
  expired.markExported(expired.expiredExport!);
  expect(hasUnexported(store.getState())).toBe(false);
});
