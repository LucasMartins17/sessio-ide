import { expect, test, type Page } from '@playwright/test';

const operatorKey = 'controlled-test-operator-key-32chars';

async function authorizeRun(page: Page) {
  await page.goto('/workspace');
  await page.getByRole('button', { name: 'Run', exact: true }).click();
  await page.getByLabel('Local development token').fill(operatorKey);
  await page.getByRole('button', { name: 'Authorize and run' }).click();
}

test('controlled desktop run renders, copies and clears a completed stream', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.route('**/api/execution', async (route) => {
    const request = route.request();
    if (request.headers()['x-sessio-probe']) {
      expect(request.postData()).toBeNull();
      await route.fulfill({ status: 401 });
      return;
    }
    const { id, path } = request.postDataJSON();
    expect(request.headers()['x-sessio-execution']).toBe(id);
    expect(path).toBe('src/index.js');
    const body = [
      { type: 'phase', phase: 'provisioning' },
      { type: 'phase', phase: 'running' },
      { type: 'phase', phase: 'cleaning-up' },
      { type: 'result', result: {
        id, path, language: 'javascript', runtime: 'node', status: 'succeeded', exitCode: 0, durationMs: 125,
        commandDurationMs: 17, stdout: 'fixture stdout', stderr: 'fixture stderr', outputTruncated: false, cleanupConfirmed: true,
      } },
    ].map((event) => JSON.stringify(event) + '\n').join('');
    await route.fulfill({ status: 200, contentType: 'application/x-ndjson', body });
  });
  await authorizeRun(page);
  const output = page.getByLabel('Execution output', { exact: true });
  await expect(output.getByRole('heading', { name: 'Execution succeeded' })).toBeVisible();
  for (const text of ['Node.js 24', 'JavaScript', 'Elapsed 125 ms', 'Command 17 ms', 'Exit 0', 'fixture stdout', 'fixture stderr']) {
    await expect(output).toContainText(text);
  }
  await output.getByRole('button', { name: 'Copy output' }).click();
  await expect(output.getByText('Output copied.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('fixture stderr');
  await output.getByRole('button', { name: 'Clear output' }).click();
  await expect(output.getByRole('heading', { name: 'No execution output' })).toBeVisible();
});

test.describe('controlled touch execution', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  for (const action of ['cancel', 'end session'] as const) {
    test(`shows preparation and running phases, then can ${action} @cross-browser`, async ({ page }) => {
      await page.addInitScript(() => {
        const fetchOriginal = window.fetch.bind(window);
        window.fetch = async (input, init) => {
          if (input !== '/api/execution' || init?.method !== 'POST') return fetchOriginal(input, init);
          const id = new Headers(init.headers).get('x-sessio-execution');
          if (!id) return new Response(null, { status: 401 });
          const encoder = new TextEncoder();
          const body = new ReadableStream<Uint8Array>({
            start(controller) {
              const send = (event: unknown) => controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
              send({ type: 'phase', phase: 'provisioning' });
              window.addEventListener('fixture-run-ready', () => send({ type: 'phase', phase: 'running' }), { once: true });
              window.addEventListener('fixture-run-stopped', () => {
                send({ type: 'phase', phase: 'cleaning-up' });
                send({ type: 'result', result: {
                  id, path: 'src/index.js', language: 'javascript', runtime: 'node', status: 'cancelled', exitCode: null,
                  durationMs: 100, commandDurationMs: null, stdout: '', stderr: '', outputTruncated: false, cleanupConfirmed: true,
                } });
                controller.close();
              }, { once: true });
            },
          });
          return new Response(body, { headers: { 'Content-Type': 'application/x-ndjson' } });
        };
      });
      await page.route('**/api/execution', (route) => route.fulfill({ status: 202 }));
      await authorizeRun(page);
      const output = page.getByLabel('Execution output', { exact: true });
      await expect(output.getByText('Provisioning the sandbox…', { exact: true })).toBeVisible();
      await page.evaluate(() => window.dispatchEvent(new Event('fixture-run-ready')));
      await expect(output.getByText('Running in the sandbox…', { exact: true })).toBeVisible();
      if (action === 'end session') await page.getByRole('button', { name: 'End local session' }).tap();
      const stop = page.waitForRequest((request) => request.url().endsWith('/api/execution') && request.method() === 'DELETE');
      if (action === 'cancel') {
        await output.getByRole('button', { name: 'Stop execution', exact: true }).tap();
        expect((await stop).headers()['x-sessio-execution']).toMatch(/^[\da-f-]{36}$/);
        await page.evaluate(() => window.dispatchEvent(new Event('fixture-run-stopped')));
        await expect(output.getByRole('heading', { name: 'Execution cancelled' })).toBeVisible();
      } else {
        await page.getByRole('button', { name: 'End session', exact: true }).tap();
        expect((await stop).headers()['x-sessio-execution']).toMatch(/^[\da-f-]{36}$/);
        await expect(page).toHaveURL(/\/$/);
      }
    });
  }
});
