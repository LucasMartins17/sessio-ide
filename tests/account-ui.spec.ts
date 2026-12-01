import { expect, test } from '@playwright/test';
import type { AccountStatus } from '@/features/auth/contracts';

const account: AccountStatus = {
  state: 'signed-in', remote: 'ready', remaining: 20,
  user: { id: '2d278b3b-b465-44d3-b956-0588045ec351', name: 'Fixture owner', avatar: null },
};

test('without Supabase the account explains the outage and leaves the guest editor usable', async ({ page, request }) => {
  const status = await request.get('/api/auth/session');
  expect(await status.json()).toEqual({ state: 'unavailable', remote: 'disabled' });
  expect(status.headers()['cache-control']).toContain('no-store');
  await page.goto('/workspace');
  await page.getByRole('button', { name: 'Workspace account' }).click();
  await expect(page.getByText('GitHub sign-in is unavailable.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Close dialog' }).click();
  const editor = page.locator('.cm-content[contenteditable="true"]');
  await editor.press('End');
  await editor.press('Enter');
  await editor.pressSequentially('guest edit');
  await expect(editor).toContainText('guest edit');
});

test('controlled GitHub sign-in and sign-out keep an edited workspace open', async ({ page, context }) => {
  let state: AccountStatus = { state: 'guest', remote: 'disabled' };
  await context.route('**/api/auth/session', (route) => route.fulfill({ json: state }));
  await context.route('**/api/auth/github', async (route) => {
    expect(route.request().method()).toBe('POST');
    state = account;
    await route.fulfill({ status: 303, headers: { Location: '/auth/complete?status=signed-in' } });
  });
  await context.route('**/api/auth/logout', async (route) => {
    expect(route.request().method()).toBe('POST');
    state = { state: 'guest', remote: 'disabled' };
    await route.fulfill({ json: { state: 'guest', revoked: true } });
  });
  await page.goto('/workspace');
  const editor = page.locator('.cm-content[contenteditable="true"]');
  await editor.press('End');
  await editor.press('Enter');
  await editor.pressSequentially('keep this file');
  await page.getByRole('button', { name: 'Workspace account' }).click();
  const popup = context.waitForEvent('page');
  await page.getByRole('button', { name: 'Sign in with GitHub' }).click();
  const completed = await popup;
  await expect(completed.getByRole('heading', { name: 'Signed in to Sessio' })).toBeVisible();
  await expect(page.getByText('Fixture owner', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in with GitHub' })).toBeVisible();
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await expect(editor).toContainText('keep this file');
  await completed.close();
});

test('discards remote output when the account signs out, including after signing back in', async ({ page }) => {
  let state: AccountStatus = account;
  await page.route('**/api/auth/session', (route) => route.fulfill({ json: state }));
  await page.route('**/api/auth/logout', (route) => {
    state = { state: 'guest', remote: 'disabled' };
    return route.fulfill({ json: { state: 'guest', revoked: true } });
  });
  await page.route('**/api/execution/workspace', (route) => route.fulfill({
    status: 201, json: { expiresAt: new Date(Date.now() + 60_000).toISOString() },
  }));
  await page.route('**/api/execution', (route) => {
    const { id, path } = route.request().postDataJSON();
    return route.fulfill({ contentType: 'application/x-ndjson', body: JSON.stringify({ type: 'result', result: {
      id, path, language: 'javascript', runtime: 'node', status: 'succeeded', exitCode: 0,
      durationMs: 125, commandDurationMs: 17, stdout: 'prior account output', stderr: '',
      outputTruncated: false, cleanupConfirmed: true,
    } }) + '\n' });
  });
  await page.goto('/workspace');
  await expect(page.getByRole('button', { name: 'Workspace account' })).toHaveAttribute('data-remote', 'ready');
  await page.getByRole('button', { name: 'Run', exact: true }).click();
  const output = page.getByText('prior account output', { exact: true });
  await expect(output).toBeVisible();
  await page.getByRole('button', { name: 'Workspace account' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in with GitHub' })).toBeVisible();
  state = account;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByText('Fixture owner', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await expect(output).toHaveCount(0);
});

test.describe('controlled remote touch run', () => {
  test.use({ viewport: { width: 320, height: 740 }, hasTouch: true });

  test('shows available quota, sends cookie-authenticated execution, and closes the remote workspace @cross-browser', async ({ page }) => {
    let tab: string | undefined;
    let remaining = 20;
    await page.route('**/api/auth/session', (route) => route.fulfill({ json: { ...account, remaining } }));
    await page.route('**/api/execution/workspace', (route) => {
      const request = route.request();
      if (request.method() === 'POST') {
        tab = request.headers()['x-sessio-workspace'];
        expect(tab).toMatch(/^[\da-f-]{36}$/);
        expect(Number(request.headers()['x-sessio-workspace-seconds'])).toBeGreaterThan(0);
        return route.fulfill({ status: 201, json: { expiresAt: new Date(Date.now() + 60_000).toISOString() } });
      }
      expect(request.headers()['x-sessio-workspace']).toBe(tab);
      return route.fulfill({ json: { closed: true } });
    });
    await page.route('**/api/execution', (route) => {
      const request = route.request();
      const { id, path } = request.postDataJSON();
      expect(request.headers()['x-sessio-workspace']).toBe(tab);
      expect(request.headers()['authorization']).toBeUndefined();
      remaining--;
      return route.fulfill({ contentType: 'application/x-ndjson', body: [
        { type: 'phase', phase: 'running' },
        { type: 'result', result: {
          id, path, language: 'javascript', runtime: 'node', status: 'succeeded', exitCode: 0,
          durationMs: 125, commandDurationMs: 17, stdout: 'fixture result', stderr: '', outputTruncated: false, cleanupConfirmed: true,
        } },
      ].map((event) => JSON.stringify(event) + '\n').join('') });
    });
    await page.goto('/workspace');
    await page.getByRole('button', { name: 'Workspace account' }).tap();
    await expect(page.getByText('20 executions remaining today (UTC).')).toBeVisible();
    await page.getByRole('button', { name: 'Close dialog' }).tap();
    await page.getByRole('button', { name: 'Run', exact: true }).tap();
    await expect(page.getByText('fixture result', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Workspace account' }).tap();
    await expect(page.getByText('19 executions remaining today (UTC).')).toBeVisible();
    await page.getByRole('button', { name: 'Close dialog' }).tap();
    await page.setViewportSize({ width: 740, height: 320 });
    await expect(page.getByRole('button', { name: 'Workspace account' })).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Run', exact: true })).toBeInViewport();
    await page.getByRole('button', { name: 'End local session' }).tap();
    const closed = page.waitForRequest((request) => request.url().endsWith('/api/execution/workspace') && request.method() === 'DELETE');
    await page.getByRole('button', { name: 'End session', exact: true }).tap();
    await closed;
    await expect(page).toHaveURL(/\/$/);
  });
});
