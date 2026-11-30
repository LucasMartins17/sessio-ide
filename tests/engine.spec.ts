import { setTimeout as delay } from 'node:timers/promises';
import { expect, test } from '@playwright/test';
import { canRunFile, fileTypes, identifyFile } from '../src/features/editor/file-types';
import { localAccess } from '../src/features/execution/server/local-access';
import { maxRequestBytes, readExecutionRequest, validExecutionRequest } from '../src/features/execution/server/validate-request';
import { vercelProvider } from '../src/features/execution/server/vercel-provider';
import { resolveExecution } from '../src/features/execution/runtimes';
import { createWorkspaceStore, hasUnexported } from '../src/stores/workspace-store';

const id = 'fef02f31-05c5-4f39-8ea6-bc94ad52826e';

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
  expect(validExecutionRequest({ id, path: 'code.py', source: 'print(2)' })).toBe(true);
  for (const path of ['../code.py', '/code.py', 'C:\\code.py', 'src/../code.py', 'a/\\code.py', 'src/.../code.py', 'src/AUX.js']) {
    expect(validExecutionRequest({ id, path, source: '' })).toBe(false);
  }
  expect(validExecutionRequest({ id, path: 'code.py', source: '', cmd: 'arbitrary' })).toBe(false);
  expect(validExecutionRequest({ id, path: 'code.js', source: 'a'.repeat(160_001) })).toBe(false);
});

test('requires an explicit flag, loopback origin and operator authorization', () => {
  const token = 'controlled-test-operator-key-32chars';
  const env = { NODE_ENV: 'development', SESSIO_SANDBOX_DEV: '1', SESSIO_SANDBOX_DEV_TOKEN: token, VERCEL_OIDC_TOKEN: 'test-fixture' };
  const headers = new Headers({ host: '127.0.0.1:3000', origin: 'http://127.0.0.1:3000', 'sec-fetch-site': 'same-origin' });
  expect(localAccess(headers, {})).toBe(404);
  expect(localAccess(headers, { ...env, NODE_ENV: 'production' })).toBe(404);
  expect(localAccess(headers, { ...env, VERCEL: '1' })).toBe(404);
  expect(localAccess(headers, env)).toBe(401);
  headers.set('authorization', `Bearer ${token}`);
  expect(localAccess(headers, env)).toBe(200);
  headers.set('origin', 'https://example.test');
  expect(localAccess(headers, env)).toBe(403);
  headers.set('host', 'example.test:3000');
  headers.set('origin', 'http://example.test:3000');
  expect(localAccess(headers, env)).toBe(403);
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
      return { exitCode: 0 };
    },
    async stop() { actions.push('stop'); },
    async delete() { actions.push('delete'); },
  }));

  const result = await provider.execute({ id, path: 'src/MAIN.JS', source: 'console.log("test")' }, new AbortController().signal);
  expect(result).toMatchObject({ path: 'src/MAIN.JS', exitCode: 0, status: 'succeeded', cleanupConfirmed: true, outputTruncated: true });
  expect(result.stdout).toHaveLength(16_384);
  expect(result.stderr).toBe('warning from fixture');
  expect(actions).toEqual(['write', 'node --check ./entry.js', 'node ./entry.js', 'stop', 'delete']);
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
