import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { parseEnv } from 'node:util';
import { chromium } from '@playwright/test';

const origin = 'http://127.0.0.1:3000';
const endpoint = origin + '/api/execution';
const sleeper = 'setTimeout(() => {}, 60_000);';
const fixtures = [
  { path: 'valid.py', source: 'print("valid-py")', stdout: 'valid-py' },
  { path: 'valid.js', source: 'if (process.env.VERCEL_OIDC_TOKEN || process.env.SESSIO_SANDBOX_DEV_TOKEN) throw new Error("Unexpected guest credential"); console.log("valid-js");', stdout: 'valid-js' },
  { path: 'valid.mjs', source: 'export const label = "valid-mjs"; console.log(label);', stdout: 'valid-mjs' },
  { path: 'valid.cjs', source: 'module.exports = "valid-cjs"; console.log(module.exports);', stdout: 'valid-cjs' },
  { path: 'valid.ts', source: 'const label: string = "valid-ts"; console.log(label);', stdout: 'valid-ts' },
  { path: 'valid.mts', source: 'export const label: string = "valid-mts"; console.log(label);', stdout: 'valid-mts' },
  { path: 'valid.cts', source: 'const label: string = "valid-cts"; module.exports = label; console.log(label);', stdout: 'valid-cts' },
  { path: 'syntax.py', source: 'print(', status: 'compile-error' },
  { path: 'failure.py', source: 'raise RuntimeError("smoke fixture")', status: 'failed' },
  { path: 'syntax.js', source: 'const label = ;', status: 'compile-error' },
  { path: 'unsupported.ts', source: 'enum Mode { Example }; console.log(Mode.Example);', status: 'failed', stderr: 'ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX' },
  { path: 'timeout.js', source: sleeper, status: 'timeout' },
  { path: 'cancel.js', source: sleeper, status: 'cancelled', cancel: true },
  { path: 'bounded.js', source: 'console.log("x".repeat(20_000)); console.error("bounded-stderr");', truncated: true, stderr: 'bounded-stderr' },
  { path: 'egress.js', source: 'fetch("https://example.com", { signal: AbortSignal.timeout(3000) }).then(() => { process.exitCode = 2; }, () => console.log("egress denied"));', stdout: 'egress denied' },
  { path: 'end-session.js', source: sleeper, closeSession: true },
];

const headings = {
  succeeded: 'Execution succeeded', 'compile-error': 'Syntax check failed', failed: 'Execution failed',
  timeout: 'Execution timed out', cancelled: 'Execution cancelled',
};

async function operatorToken() {
  const env = parseEnv(await readFile('.env.local', 'utf8'));
  const link = JSON.parse(await readFile('.vercel/project.json', 'utf8'));
  const token = env.SESSIO_SANDBOX_DEV_TOKEN;
  const claims = JSON.parse(Buffer.from(env.VERCEL_OIDC_TOKEN.split('.')[1], 'base64url').toString('utf8'));
  if (env.SESSIO_SANDBOX_DEV !== '1' || !token || token.length < 32 || token.length > 128 ||
    !link.projectId || claims.project_id !== link.projectId || claims.owner_id !== link.orgId ||
    typeof claims.exp !== 'number' || claims.exp <= Date.now() / 1000) throw new Error();
  return token;
}

class SmokeCheckError extends Error {}

function requireCheck(ok, message) {
  if (!ok) throw new SmokeCheckError(message);
}

function checkResult(result, fixture, id) {
  const status = fixture.status ?? 'succeeded';
  requireCheck(result?.id === id && result.path === fixture.path && result.status === status, 'unexpected result status');
  requireCheck(result.cleanupConfirmed, 'sandbox deletion was not confirmed');
  requireCheck(Number.isFinite(result.durationMs) && result.durationMs >= 0, 'missing elapsed time');
  const finished = status === 'succeeded' || status === 'failed' || status === 'compile-error';
  const validExit = status === 'succeeded' ? result.exitCode === 0 : Number.isInteger(result.exitCode) && result.exitCode !== 0;
  requireCheck(finished ? validExit : result.exitCode === null, 'unexpected exit code');
  if (fixture.stdout) requireCheck(result.stdout.trim() === fixture.stdout, 'unexpected stdout');
  if (fixture.stderr) requireCheck(result.stderr.includes(fixture.stderr), 'unexpected stderr');
  if (status === 'compile-error' || status === 'failed') requireCheck(result.stderr.length > 0, 'missing diagnostic');
  if (fixture.truncated) {
    requireCheck(result.outputTruncated && Buffer.byteLength(result.stdout) === 16_384, 'stdout cap was not applied');
  }
}

async function smoke(token) {
  const headers = { Origin: origin, Authorization: `Bearer ${token}` };
  let browser;
  let pendingId;
  let current = 'loopback preflight';

  async function stopPending() {
    if (!pendingId) return;
    await fetch(endpoint, {
      method: 'DELETE', redirect: 'error', signal: AbortSignal.timeout(3000),
      headers: { ...headers, 'X-Sessio-Execution': pendingId },
    }).catch(() => {});
  }

  const interrupt = () => {
    process.exitCode = 1;
    void stopPending().finally(() => browser?.close().catch(() => {}));
  };
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', interrupt);
  try {
    const ready = await fetch(endpoint, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
      headers: { ...headers, 'X-Sessio-Probe': '1' },
    });
    requireCheck(ready.ok && (await ready.json()).authorized === true, 'private authorization was rejected');

    current = 'opening the local workspace';
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(VERCEL_|SESSIO_SANDBOX_)/i.test(name)));
    browser = await chromium.launch({ env });
    const context = await browser.newContext({ serviceWorkers: 'block' });
    await context.route('**/*', (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(55_000);
    page.on('request', (request) => {
      if (request.url() === endpoint && request.method() === 'POST') {
        pendingId = request.headers()['x-sessio-execution'] ?? pendingId;
      }
    });
    await page.goto(origin + '/workspace');
    const output = page.getByLabel('Execution output', { exact: true });

    for (const [index, fixture] of fixtures.entries()) {
      if (process.exitCode) throw new Error();
      current = fixture.path;
      await page.getByRole('button', { name: 'New file', exact: true }).click();
      await page.getByLabel('File path').fill(fixture.path);
      await page.getByRole('button', { name: 'Create file', exact: true }).click();
      await page.getByRole('textbox', { name: `Code editor: ${fixture.path}` }).click();
      await page.keyboard.insertText(fixture.source);
      const run = page.getByRole('banner').getByRole('button', { name: /^Run(?: |$)/ });
      if (index === 0) {
        await run.click();
        await page.getByLabel('Local development token').fill(token);
      }
      const pendingResponse = page.waitForResponse((response) => response.url() === endpoint &&
        response.request().method() === 'POST' && Boolean(response.request().headers()['x-sessio-execution']));
      await (index === 0 ? page.getByRole('button', { name: 'Authorize and run' }) : run).click();
      const response = await pendingResponse;
      const id = response.request().headers()['x-sessio-execution'];
      requireCheck(response.ok() && response.headers()['content-type']?.startsWith('application/x-ndjson'), 'the live execution stream was rejected');

      if (fixture.cancel || fixture.closeSession) {
        await output.getByText('Running in the sandbox…', { exact: true }).waitFor({ timeout: 30_000 });
        if (fixture.closeSession) {
          await page.getByRole('button', { name: 'End local session' }).click();
          const stopping = page.waitForResponse((event) => event.url() === endpoint &&
            event.request().method() === 'DELETE' && event.request().headers()['x-sessio-execution'] === id);
          await page.getByRole('button', { name: 'Discard and end' }).click();
          requireCheck((await stopping).status() === 202, 'session stop was not acknowledged');
          await page.waitForURL(origin + '/');
          console.log('PASS end-session.js · stop acknowledged. Confirm deletion in the Sandbox dashboard.');
          break;
        }
        await output.getByRole('button', { name: 'Stop execution', exact: true }).click();
      }

      const events = (await response.text()).trim().split('\n').map((line) => JSON.parse(line));
      const phases = events.filter(({ type }) => type === 'phase').map(({ phase }) => phase);
      requireCheck(phases.join(',') === 'provisioning,running,cleaning-up', 'unexpected execution phases');
      const { result } = events.at(-1);
      checkResult(result, fixture, id);
      await output.getByRole('heading', { name: headings[result.status], exact: true }).waitFor();
      if (fixture.stdout) await output.getByText(fixture.stdout, { exact: true }).waitFor();
      if (fixture.truncated) await output.getByText('Output exceeded the capture limit.', { exact: true }).waitFor();
      pendingId = undefined;
      console.log(`PASS ${fixture.path} · ${result.status} · ${result.durationMs} ms · deletion confirmed`);
      await delay(1100);
    }
  } catch (error) {
    process.exitCode = 1;
    const reason = error instanceof SmokeCheckError ? ` (${error.message})` : '';
    console.error(`Smoke check failed at ${current}${reason}. Review Output locally and verify Sandbox cleanup in the dashboard.`);
  } finally {
    await stopPending();
    await browser?.close().catch(() => {});
    process.removeListener('SIGINT', interrupt);
    process.removeListener('SIGTERM', interrupt);
  }
}

if (process.argv.slice(2).join(' ') !== '--live') {
  console.error(`Live smoke tests require npm run sandbox:smoke -- --live (${fixtures.length} sequential runs). See docs/SANDBOX-INTEGRATION.md.`);
  process.exitCode = 1;
} else if (process.env.DEBUG || process.env.PWDEBUG || process.env.NODE_DEBUG) {
  console.error('Disable debug tracing before running the private smoke tests.');
  process.exitCode = 1;
} else {
  const token = await operatorToken().catch(() => null);
  if (token) await smoke(token);
  else {
    console.error('The ignored local files need a current Development OIDC token for the linked project and a separate operator token.');
    process.exitCode = 1;
  }
}
