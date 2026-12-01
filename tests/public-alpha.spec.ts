import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';

const editor = (page: Page, path: string) => page.getByRole('textbox', { name: `Code editor: ${path}` });
const selectAll = process.platform === 'darwin' ? 'Meta+a' : 'Control+a';

async function setup(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open Workspace' }).click();
  await expect(page.getByRole('heading', { name: 'Create a workspace' })).toBeVisible();
}

test('onboarding validates the name and starts an empty workspace @cross-browser', async ({ page }) => {
  await setup(page);
  const name = page.getByLabel('Workspace name');
  await name.fill('     ');
  await page.getByRole('button', { name: 'Create workspace' }).click();
  await expect(name).toHaveAccessibleDescription('Enter a workspace name between 1 and 48 characters.');
  await expect(name).toBeFocused();
  await name.fill('Notebook');
  await page.getByRole('radio', { name: /Empty Workspace/ }).check();
  await expect(page.getByLabel('Session duration').getByRole('option')).toHaveCount(6);
  await page.getByLabel('Session duration').selectOption('480');
  await page.getByRole('button', { name: 'Create workspace' }).click();
  await expect(page.getByRole('banner')).toContainText('Notebook');
  await expect(page.getByRole('timer', { name: 'Time remaining' })).toHaveText(/^(8:00:00|7:59:5\d)$/);
  await expect(page.getByRole('group', { name: 'Open files' }).getByRole('button')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show files' }).click();
  await page.getByRole('button', { name: 'New file', exact: true }).click();
  await page.getByLabel('File path').fill('notes.txt');
  await page.getByRole('button', { name: 'Create file' }).click();
  await expect(editor(page, 'notes.txt')).toBeVisible();
  expect(page.url()).not.toContain('Notebook');
});

test('onboarding keeps a name entered before the client scripts load @cross-browser', async ({ page }) => {
  const scripts = Promise.withResolvers<void>();
  await page.route('**/_next/static/chunks/*.js', async (route) => {
    await scripts.promise;
    await route.continue();
  });
  const create = page.getByRole('button', { name: 'Create workspace' });
  try {
    await page.goto('/workspace/new', { waitUntil: 'commit' });
    await page.getByLabel('Workspace name').fill('Slow connection');
    await expect(create).toBeDisabled();
  } finally {
    scripts.resolve();
  }
  await create.click();
  await expect(page.getByRole('banner')).toContainText('Slow connection');
  await expect(page.getByRole('complementary', { name: 'AI Assistant' })).toBeHidden();
  await expect(page.getByRole('region', { name: 'Workspace tools' })).toBeHidden();
});

const starters = [
  { name: 'JavaScript Starter', path: 'src/index.js', sample: 'function greet(name)' },
  { name: 'TypeScript Starter', path: 'src/index.ts', sample: 'name: string' },
  { name: 'Python Starter', path: 'main.py', sample: 'def greet' },
  { name: 'HTML & CSS Starter', path: 'index.html', sample: 'styles.css' },
];

for (const { name, path, sample } of starters) {
  test(`${name} creates editable files @cross-browser`, async ({ page }) => {
    await page.goto('/workspace/new');
    await page.getByRole('radio', { name: new RegExp(name) }).check();
    await page.getByRole('button', { name: 'Create workspace' }).click();
    const file = editor(page, path);
    await expect(file).toContainText(sample);
    if (path === 'index.html') {
      await page.getByRole('button', { name: 'Open Preview' }).click();
      await expect(page.getByTitle('Static preview: index.html').contentFrame().getByRole('heading', { name: 'Hello, Sessio!' })).toBeVisible();
      await page.getByRole('button', { name: 'Editor', exact: true }).click();
      await expect(page.getByRole('button', { name: 'styles.css', exact: true })).toBeVisible();
    }
    await file.press(selectAll);
    await page.keyboard.insertText('editable');
    await expect(file).toHaveText('editable');
  });
}

test('settings change CodeMirror behavior and restore defaults @cross-browser', async ({ page }) => {
  await page.goto('/workspace');
  const js = editor(page, 'src/index.js');
  await expect(js).toHaveAttribute('data-language', 'javascript');
  const settings = page.getByRole('button', { name: 'Workspace settings' });
  await settings.click();
  const dialog = page.getByRole('dialog', { name: 'Workspace settings' });
  await dialog.getByLabel('Editor font size').selectOption('20');
  await dialog.getByLabel('Tab size').selectOption('8');
  await dialog.getByLabel('Word wrap').check();
  await dialog.getByLabel('Line numbers').uncheck();
  await dialog.getByLabel('Auto-close brackets').uncheck();
  await dialog.getByLabel('Autocomplete').uncheck();
  await dialog.getByLabel('Automatic indentation').uncheck();
  await dialog.getByLabel('Reduce motion').check();
  await dialog.getByRole('button', { name: 'Close dialog' }).click();
  await expect(page.locator('.cm-scroller')).toHaveCSS('font-size', '20px');
  await expect(js).toHaveClass(/\bcm-lineWrapping\b/);
  await expect(js).toHaveCSS('tab-size', '8');
  await expect(page.locator('.cm-lineNumbers')).toHaveCount(0);
  await expect(page.locator('.workspace')).toHaveAttribute('data-reduced-motion', 'true');
  await js.press(selectAll);
  await page.keyboard.insertText('if (value) {');
  await js.press('Enter');
  await js.press('(');
  await expect(page.locator('.cm-line').last()).toHaveJSProperty('textContent', '(');
  await js.press('Control+Space');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await settings.click();
  await dialog.getByRole('button', { name: 'Restore defaults' }).click();
  await dialog.getByRole('button', { name: 'Close dialog' }).click();
  await expect(page.locator('.cm-lineNumbers')).toBeVisible();
  await expect(page.locator('.cm-line').last()).toHaveText('(');
  await expect(page.locator('.cm-scroller')).toHaveCSS('font-size', '14px');
});

test('desktop panels respond to drag, keyboard, collapse, and Focus @cross-browser', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 820 });
  await page.goto('/workspace');
  const sidebar = page.getByRole('complementary', { name: 'Workspace navigation' });
  const sidebarHandle = page.getByRole('separator', { name: 'Resize sidebar' });
  const initialWidth = (await sidebar.boundingBox())!.width;
  const grip = (await sidebarHandle.boundingBox())!;
  await page.mouse.move(grip.x + grip.width / 2, grip.y + 60);
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2 + 54, grip.y + 60, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await sidebar.boundingBox())!.width).toBeGreaterThan(initialWidth + 40);
  const bottom = page.getByRole('region', { name: 'Workspace tools' });
  const initialHeight = (await bottom.boundingBox())!.height;
  await page.getByRole('separator', { name: 'Resize bottom panel' }).press('Shift+ArrowUp');
  await expect.poll(async () => (await bottom.boundingBox())!.height).toBe(initialHeight + 40);
  await page.getByRole('separator', { name: 'Resize AI panel' }).press('ArrowLeft');
  await expect(page.getByRole('separator', { name: 'Resize AI panel' })).toHaveAttribute('aria-valuenow', '252');

  const explorer = page.getByRole('button', { name: 'Explorer', exact: true });
  await explorer.click();
  await expect(sidebar).toBeHidden();
  await explorer.click();
  await expect(sidebar).toBeVisible();
  await page.getByRole('button', { name: 'Enter focus mode' }).click();
  await expect(sidebar).toBeHidden();
  await expect(bottom).toBeHidden();
  await expect(page.getByRole('complementary', { name: 'AI Assistant' })).toBeHidden();
  await expect(editor(page, 'src/index.js')).toBeVisible();
  await page.getByRole('button', { name: 'Exit focus mode' }).click();
  await expect(bottom).toBeVisible();
  await expect(sidebarHandle).toHaveAttribute('aria-valuenow', String(initialWidth + 54));
});

test('extends a session and exports ZIP during the two-minute recovery window', async ({ page }) => {
  await page.clock.install();
  await page.goto('/workspace');
  const js = editor(page, 'src/index.js');
  await js.press(selectAll);
  await page.keyboard.insertText('const privateDraft = true;');
  await page.clock.fastForward(29 * 60_000);
  await page.getByRole('button', { name: 'Session settings' }).click();
  await page.getByRole('button', { name: 'Extend 15 min' }).click();
  await expect(page.getByRole('timer', { name: 'Time remaining' })).toHaveText(/^(16:00|15:5\d)$/);
  await page.clock.fastForward(16 * 60_000);
  const recovery = page.getByRole('alertdialog', { name: 'Session expired' });
  await expect(recovery.getByRole('timer')).toHaveText(/^(2:00|1:5\d) left to export$/);
  await expect(js).toHaveCount(0);
  const download = page.waitForEvent('download');
  await recovery.getByRole('button', { name: 'Export ZIP' }).click();
  const entries = unzipSync(await readFile(await (await download).path()));
  expect(strFromU8(entries['src/index.js'])).toContain('const privateDraft = true;');
  await recovery.getByRole('button', { name: 'End session' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('a sleeping tab clears the snapshot when its recovery deadline has passed', async ({ page }) => {
  await page.clock.install();
  await page.goto('/workspace');
  const js = editor(page, 'src/index.js');
  await js.press(selectAll);
  await page.keyboard.insertText('discard this draft after timeout');
  const time = await page.evaluate(() => Date.now());
  await page.clock.setSystemTime(time + 33 * 60_000);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/workspace');
  await expect(js).not.toContainText('discard this draft after timeout');
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
});

test.describe('mobile alpha', () => {
  test.use({ viewport: { width: 320, height: 720 }, hasTouch: true });

  test('Focus preserves editing and symbols can collapse on a narrow touch viewport @cross-browser', async ({ page }) => {
    await page.goto('/workspace');
    const js = editor(page, 'src/index.js');
    await js.press(selectAll);
    const content = await js.textContent();
    const nav = page.getByRole('navigation', { name: 'Mobile workspace navigation' });
    await page.getByRole('button', { name: 'Enter focus mode' }).tap();
    await expect(nav).toBeHidden();
    await expect(js).toHaveText(content!);
    const toolbar = page.getByRole('group', { name: 'Programming toolbar' });
    await toolbar.getByRole('button', { name: 'Hide symbols' }).tap();
    await expect(toolbar.getByRole('button', { name: /^Insert / })).toHaveCount(0);
    await toolbar.getByRole('button', { name: 'Show symbols' }).tap();
    await toolbar.getByRole('button', { name: 'Insert {', exact: true }).tap();
    await expect(page.locator('.cm-line').first()).toHaveText(/^\{/);
    await page.getByRole('button', { name: 'Exit focus mode' }).tap();
    await nav.getByRole('button', { name: 'Output' }).tap();
    await expect(page.getByRole('region', { name: 'Workspace tools' })).toBeVisible();
    await nav.getByRole('button', { name: 'Editor', exact: true }).tap();
    await page.getByRole('button', { name: 'Workspace settings' }).tap();
    const settings = page.getByRole('dialog', { name: 'Workspace settings' });
    await settings.getByLabel('Mobile toolbar').selectOption('hidden');
    await settings.getByRole('button', { name: 'Close dialog' }).tap();
    await expect(toolbar).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.setViewportSize({ width: 720, height: 320 });
    await expect(js).toBeInViewport();
  });
});

test('publishes metadata and an actionable 404 without exposing execution @cross-browser', async ({ page, request }) => {
  const home = await page.goto('/');
  expect(home?.headers()['content-security-policy']).toBe("base-uri 'none'; object-src 'none'; frame-ancestors 'none'");
  await expect(page.getByText('Public Alpha', { exact: false })).toBeVisible();
  await expect(page.getByRole('link', { name: 'View on GitHub' })).toHaveAttribute('href', 'https://github.com/LucasMartins17/sessio-ide');
  const imagePath = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect(imagePath).toBeTruthy();
  const image = await request.get(new URL(imagePath!, page.url()).pathname);
  expect(image.ok()).toBe(true);
  expect(image.headers()['content-type']).toContain('image/png');
  const missing = await page.goto('/missing-alpha-page');
  expect(missing?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  const denied = await request.post('/api/execution', {
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer fictional-release-test-token-only' },
    data: { path: 'demo.js', source: 'console.log("release smoke")' },
  });
  expect(denied.status()).toBe(404);
  expect(denied.headers()['cache-control']).toBe('no-store');
  expect((await request.get('/api/execution')).status()).toBe(404);
});
