import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

const editor = (page: Page, path: string) => page.getByRole('textbox', { name: `Code editor: ${path}` });
const filePathField = (page: Page) => page.getByRole('textbox', { name: 'File path', exact: true });
const isMac = process.platform === 'darwin';
const documentEnd = isMac ? 'Meta+ArrowDown' : 'Control+End';
const undoKey = isMac ? 'Meta+z' : 'Control+z';
const redoKey = isMac ? 'Meta+Shift+z' : 'Control+y';

async function openWorkspace(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open Workspace' }).click();
  await page.getByRole('link', { name: 'Try the demo' }).click();
  await expect(page).toHaveURL(/\/workspace\/?$/);
  await expect(editor(page, 'src/index.js')).toBeVisible();
}

test('edits files, keeps history through switches, and creates and searches a file', async ({ page }) => {
  await openWorkspace(page);
  const sidebar = page.getByRole('complementary', { name: 'Workspace navigation' });
  const js = editor(page, 'src/index.js');
  await expect(js).toContainText('Welcome to Sessio IDE');
  await js.press(documentEnd);
  await page.keyboard.insertText('// local-change');
  await expect(js).toContainText('local-change');
  await expect(page.getByRole('group', { name: 'Open files' }).getByLabel('Unexported changes')).toBeVisible();

  await sidebar.getByRole('button', { name: 'src', exact: true }).click();
  await expect(sidebar.getByRole('button', { name: 'index.js' })).toHaveCount(0);
  await sidebar.getByRole('button', { name: 'src', exact: true }).click();
  await sidebar.getByRole('button', { name: 'package.json' }).click();
  await expect(editor(page, 'package.json')).toContainText('sessio-demo');
  await page.getByRole('group', { name: 'Open files' }).getByRole('button', { name: /index.js/ }).first().click();
  await expect(js).toContainText('local-change');
  await js.press(undoKey);
  await expect(js).not.toContainText('local-change');
  await js.press(redoKey);
  await expect(js).toContainText('local-change');

  await sidebar.getByRole('button', { name: 'New file' }).click();
  await filePathField(page).fill('src/index.js/helper.ts');
  await page.getByRole('button', { name: 'Create file' }).click();
  await expect(page.getByRole('dialog', { name: 'New file' }).getByRole('alert')).toContainText('conflicts');
  await filePathField(page).fill('src/utils/helper.ts');
  await page.getByRole('button', { name: 'Create file' }).click();
  const ts = editor(page, 'src/utils/helper.ts');
  await ts.click();
  await page.keyboard.insertText('const helper = "a+b";');
  await expect(page.getByRole('contentinfo', { name: 'Workspace status' })).toContainText('TypeScript');
  await page.getByRole('navigation', { name: 'Workspace activity' }).getByRole('button', { name: 'Search' }).click();
  await page.getByRole('searchbox').fill('a+b');
  await sidebar.getByRole('button', { name: /src\/utils\/helper.ts:1/ }).click();
  await expect(ts).toContainText('const helper');
  await expect(page.getByRole('contentinfo', { name: 'Workspace status' })).toContainText('Ln 1, Col 20');
});

test('loads languages and completes code locally', async ({ page }) => {
  await openWorkspace(page);
  const sidebar = page.getByRole('complementary', { name: 'Workspace navigation' });
  for (const [path, language] of [
    ['package.json', 'json'], ['README.md', 'markdown'], ['index.html', 'html'], ['styles.css', 'css'],
  ]) {
    await sidebar.getByRole('button', { name: path, exact: true }).click();
    await expect(editor(page, path)).toHaveAttribute('data-language', language);
  }

  const js = editor(page, 'src/index.js');
  await sidebar.getByRole('button', { name: 'index.js', exact: true }).click();
  await expect(js).toHaveAttribute('data-language', 'javascript');
  await js.press(documentEnd);
  await page.keyboard.insertText('gree');
  await js.press('Control+Space');
  await page.getByRole('listbox').getByRole('option', { name: 'greet', exact: true }).click();
  await expect(page.locator('.cm-line').last()).toHaveText('greet');
  await js.press('(');
  await expect(page.locator('.cm-line').last()).toHaveText('greet()');
  await expect(page.getByRole('contentinfo')).toContainText('Col 7');
});

test('describes unavailable integrations and responds to panel controls', async ({ page }) => {
  await openWorkspace(page);
  const activity = page.getByRole('navigation', { name: 'Workspace activity' });
  const assistant = page.getByRole('complementary', { name: 'AI Assistant' });
  await expect(assistant).toContainText('GPT');
  await expect(assistant).toContainText('Claude');
  await expect(assistant).toContainText('Gemini');
  await assistant.getByRole('button', { name: 'Collapse AI panel' }).click();
  await expect(assistant).toHaveCount(0);
  await activity.getByRole('button', { name: 'AI Assistant' }).click();
  await expect(assistant).toBeVisible();
  await activity.getByRole('button', { name: 'MCP', exact: true }).click();
  await expect(page.getByText('MCP registry planned')).toBeVisible();
  await activity.getByRole('button', { name: 'Source Control' }).click();
  await expect(page.getByText('GitHub integration planned')).toBeVisible();
  await expect(page.getByText('Terminal unavailable')).toBeVisible();
  await page.getByRole('button', { name: 'Run', exact: true }).click();
  await expect(page.getByText('No execution output')).toBeVisible();
  await page.getByRole('button', { name: 'Problems' }).click();
  await expect(page.getByText('Diagnostics unavailable')).toBeVisible();
});

test('starts a configurable session, warns at expiration, and exports before ending', async ({ page }) => {
  await page.clock.install();
  await openWorkspace(page);
  await expect(page.getByRole('timer')).toHaveText(/^(30:00|29:5\d)$/);
  await page.getByRole('button', { name: 'Session settings' }).click();
  await expect(page.getByLabel('Session duration').getByRole('option')).toHaveCount(6);
  await page.getByLabel('Session duration').selectOption('15');
  await page.getByRole('button', { name: 'Apply duration' }).click();
  await expect(page.getByRole('timer')).toHaveText(/^(15:00|14:5\d)$/);

  const js = editor(page, 'src/index.js');
  await js.press(documentEnd);
  await page.keyboard.insertText('// exported-change');
  await expect(js).toContainText('exported-change');
  await page.clock.fastForward(11 * 60_000);
  await expect(page.getByText('Expires soon', { exact: true })).toBeVisible();
  await page.clock.fastForward(4 * 60_000);
  const expired = page.getByRole('alertdialog', { name: 'Session expired' });
  await expect(expired).toContainText('changes that have not been exported');
  await expect(js).toHaveCount(0);
  const downloaded = page.waitForEvent('download');
  await expired.getByRole('button', { name: 'Export workspace' }).click();
  const download = await downloaded;
  expect(download.suggestedFilename()).toBe('sessio-workspace.json');
  const snapshot = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(snapshot.files).toHaveLength(5);
  expect(snapshot.files.find(({ path }: { path: string }) => path === 'src/index.js').content).toContain('exported-change');
  await expired.getByRole('button', { name: 'End session', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await openWorkspace(page);
  await expect(js).not.toContainText('exported-change');
});

test('warns before manual discard and a browser reload', async ({ page }) => {
  await openWorkspace(page);
  const js = editor(page, 'src/index.js');
  await js.press(documentEnd);
  await page.keyboard.insertText('// draft');
  await expect(js).toContainText('// draft');
  await page.getByRole('button', { name: 'End local session' }).click();
  const confirmation = page.getByRole('alertdialog', { name: 'End local session?' });
  await expect(confirmation).toContainText('changes that have not been exported');
  await confirmation.getByRole('button', { name: 'Keep editing' }).click();

  const reloadWarning = page.waitForEvent('dialog').then(async (dialog) => {
    expect(dialog.type()).toBe('beforeunload');
    await dialog.dismiss();
  });
  await page.evaluate(() => window.location.reload());
  await reloadWarning;
  await expect(js).toContainText('// draft');
  await page.getByRole('button', { name: 'End local session' }).click();
  await confirmation.getByRole('button', { name: 'Discard and end' }).click();
  await expect(page).toHaveURL(/\/$/);
  await openWorkspace(page);
  await expect(js).not.toContainText('// draft');
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
});

test.describe('touch editing', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('inserts paired symbols and moves, indents, undoes, and redoes using toolbar keys', async ({ page }) => {
    await openWorkspace(page);
    const nav = page.getByRole('navigation', { name: 'Mobile workspace navigation' });
    await nav.getByRole('button', { name: 'Files' }).tap();
    await page.getByRole('button', { name: 'New file' }).tap();
    await filePathField(page).fill('touch.js');
    await page.getByRole('button', { name: 'Create file' }).tap();
    const js = editor(page, 'touch.js');
    const tools = page.getByRole('group', { name: 'Programming toolbar' });
    expect(await tools.getByRole('button', { name: /^Insert / }).count()).toBe(15);
    await tools.getByRole('button', { name: 'Insert {', exact: true }).tap();
    await expect(js).toHaveText('{}');
    await expect(page.getByRole('contentinfo')).toContainText('Ln 1, Col 2');
    await tools.getByRole('button', { name: 'Insert }', exact: true }).tap();
    await expect(js).toHaveText('{}');
    await expect(page.getByRole('contentinfo')).toContainText('Ln 1, Col 3');
    await tools.getByRole('button', { name: 'Move cursor left' }).tap();
    await tools.getByRole('button', { name: 'Insert "', exact: true }).tap();
    await expect(js).toHaveText('{""}');
    await tools.getByRole('button', { name: 'Undo', exact: true }).tap();
    await expect(js).toHaveText('{}');
    await tools.getByRole('button', { name: 'Redo', exact: true }).tap();
    await expect(js).toHaveText('{""}');
    await tools.getByRole('button', { name: 'Increase indentation' }).tap();
    await expect(page.locator('.cm-line')).toHaveJSProperty('textContent', '  {""}');
    await tools.getByRole('button', { name: 'Decrease indentation' }).tap();
    await expect(page.locator('.cm-line')).toHaveJSProperty('textContent', '{""}');
    await tools.getByRole('button', { name: 'Move cursor left' }).tap();
    await tools.getByRole('button', { name: 'Tab', exact: true }).tap();
    await expect(page.locator('.cm-line')).toHaveJSProperty('textContent', '{"\t"}');
    await page.setViewportSize({ width: 390, height: 500 });
    await expect(page.locator('.workspace')).toHaveAttribute('data-keyboard', '');
    await expect(tools).toBeInViewport();
    await expect(nav).toBeHidden();
  });
});

for (const width of [320, 360, 390, 768, 1024, 1440]) {
  test(`home and workspace fit a ${width}px viewport`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openWorkspace(page);
    async function expectNoPageOverflow() {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    await expectNoPageOverflow();
    const mobileNav = page.getByRole('navigation', { name: 'Mobile workspace navigation' });
    const desktopNav = page.getByRole('navigation', { name: 'Workspace activity' });
    const toolbar = page.getByRole('group', { name: 'Programming toolbar' });
    if (width <= 820) {
      await expect(mobileNav).toBeVisible();
      await expect(desktopNav).toBeHidden();
      await expect(toolbar).toBeInViewport();
      await mobileNav.getByRole('button', { name: 'Files' }).click();
      await expect(page.getByRole('heading', { name: 'Explorer' })).toBeVisible();
      await mobileNav.getByRole('button', { name: 'Terminal' }).click();
      await expect(page.getByText('Terminal unavailable')).toBeVisible();
      await mobileNav.getByRole('button', { name: 'Git' }).click();
      await expect(page.getByText('GitHub integration planned')).toBeVisible();
      await mobileNav.getByRole('button', { name: 'AI', exact: true }).click();
      await expect(page.getByText('Provider integrations')).toBeVisible();
      await mobileNav.getByRole('button', { name: 'Editor' }).click();
      await expect(editor(page, 'src/index.js')).toBeVisible();
    } else {
      await expect(desktopNav).toBeVisible();
      await expect(mobileNav).toBeHidden();
      await expect(toolbar).toBeHidden();
    }
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoPageOverflow();
  });
}
