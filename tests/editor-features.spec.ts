import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';

const selectAll = process.platform === 'darwin' ? 'Meta+a' : 'Control+a';
const undo = process.platform === 'darwin' ? 'Meta+z' : 'Control+z';
const editor = (page: Page, path: string) => page.getByRole('textbox', { name: `Code editor: ${path}` });
const explorer = (page: Page) => page.getByRole('complementary', { name: 'Workspace navigation' });
const row = (page: Page, name: string) => explorer(page).getByRole('button', { name, exact: true });

async function open(page: Page) {
  await page.goto('/workspace');
  await expect(editor(page, 'src/index.js')).toBeVisible();
}

async function create(page: Page, path: string) {
  await page.getByRole('button', { name: 'New file', exact: true }).click();
  await page.getByRole('textbox', { name: 'File path', exact: true }).fill(path);
  await page.getByRole('button', { name: 'Create file', exact: true }).click();
  await expect(editor(page, path)).toBeVisible();
}

async function write(page: Page, path: string, content: string) {
  const file = editor(page, path);
  await file.press(selectAll);
  await page.keyboard.insertText(content);
  await expect(file).toContainText(content.split('\n')[0]);
}

async function fileAction(page: Page, name: string, action: string) {
  await row(page, name).click({ button: 'right' });
  await page.getByRole('button', { name: action, exact: true }).click();
}

test('rename updates syntax, icons and Run while retaining the editor history', async ({ page }) => {
  await open(page);
  await create(page, 'main.txt');
  await expect(editor(page, 'main.txt')).toHaveAttribute('data-file-type', 'text');
  await expect(row(page, 'main.txt').locator('[data-file-icon="text"]')).toBeVisible();
  await write(page, 'main.txt', 'print(42)');
  await row(page, 'main.txt').press('Shift+F10');
  await page.getByRole('button', { name: 'Rename', exact: true }).click();
  await page.getByLabel('New name').fill('main.PY');
  await page.getByRole('dialog', { name: 'Rename file' }).getByRole('button', { name: 'Rename' }).click();

  const python = editor(page, 'main.PY');
  await expect(python).toHaveAttribute('data-language', 'python');
  await expect(python).toContainText('print(42)');
  await expect(row(page, 'main.PY').locator('[data-file-icon="python"]')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Open files' }).locator('[data-file-icon="python"]')).toBeVisible();
  await expect(page.getByLabel('Active file path').locator('[data-file-icon="python"]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Run Python' })).toBeVisible();
  await python.press(undo);
  await expect(python).not.toContainText('print(42)');
  await page.getByRole('button', { name: 'Change editor language' }).click();
  await page.getByLabel('Language mode').selectOption('javascript');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(python).toHaveAttribute('data-language', 'javascript');
  await expect(page.getByRole('button', { name: 'Run Python' })).toBeVisible();
});

test('manages folders, imports text, moves and duplicates files, exports and confirms deletion', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  await page.getByRole('button', { name: 'New folder' }).click();
  await page.getByLabel('Folder path').fill('assets/empty');
  await page.getByRole('button', { name: 'Create folder' }).click();
  await expect(row(page, 'empty')).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles({
    name: 'imported.ts', mimeType: 'text/plain', buffer: Buffer.from('export const label = "imported";\r\n'),
  });
  await expect(editor(page, 'imported.ts')).toContainText('export const');

  await fileAction(page, 'imported.ts', 'Move');
  await page.getByLabel('Destination path').fill('../escape.ts');
  const move = page.getByRole('dialog', { name: 'Move file' });
  await move.getByRole('button', { name: 'Move' }).click();
  await expect(move.getByRole('alert')).toContainText('relative path');
  await page.getByLabel('Destination path').fill('assets/imported.ts');
  await move.getByRole('button', { name: 'Move' }).click();
  await expect(editor(page, 'assets/imported.ts')).toBeVisible();

  await fileAction(page, 'imported.ts', 'Duplicate');
  await page.getByRole('dialog', { name: 'Duplicate file' }).getByRole('button', { name: 'Duplicate' }).click();
  await expect(editor(page, 'assets/imported-copy.ts')).toContainText('imported');
  await fileAction(page, 'imported-copy.ts', 'Copy path');
  await expect(page.getByRole('status').filter({ hasText: 'Path copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('assets/imported-copy.ts');
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await fileAction(page, 'imported-copy.ts', 'Close other tabs');
  const tabs = page.getByRole('group', { name: 'Open files' });
  await expect(tabs.getByRole('button', { name: /index.js/ })).toHaveCount(0);
  await expect(tabs.getByRole('button', { name: 'imported-copy.ts', exact: true })).toBeVisible();

  const fileEvent = page.waitForEvent('download');
  await fileAction(page, 'imported-copy.ts', 'Export file');
  const file = await fileEvent;
  expect(file.suggestedFilename()).toBe('imported-copy.ts');
  expect(await readFile(await file.path(), 'utf8')).toBe('export const label = "imported";\n');
  await expect(row(page, 'imported-copy.ts')).not.toHaveAccessibleDescription('Unexported changes');

  await page.getByRole('button', { name: 'Workspace settings' }).click();
  const zipEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export ZIP' }).click();
  const zip = await zipEvent;
  expect(zip.suggestedFilename()).toBe('sessio-workspace.zip');
  const entries = unzipSync(await readFile(await zip.path()));
  expect(entries['assets/empty/']).toHaveLength(0);
  expect(strFromU8(entries['assets/imported-copy.ts'])).toBe('export const label = "imported";\n');

  await fileAction(page, 'assets', 'Delete');
  const deletion = page.getByRole('dialog', { name: 'Delete folder' });
  await expect(deletion).toContainText('everything inside');
  await deletion.getByRole('button', { name: 'Cancel' }).click();
  await expect(row(page, 'assets')).toBeVisible();
  await fileAction(page, 'assets', 'Delete');
  await deletion.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(row(page, 'assets')).toHaveCount(0);
  await expect(tabs.getByRole('button', { name: 'imported-copy.ts', exact: true })).toHaveCount(0);
});

test('provides Python, JavaScript and HTML snippets and closes HTML tags', async ({ page }) => {
  await open(page);
  await create(page, 'snippet.py');
  const python = editor(page, 'snippet.py');
  await expect(python).toHaveAttribute('data-language', 'python');
  await write(page, 'snippet.py', 'de');
  await python.press('Control+Space');
  await page.getByRole('listbox').getByRole('option', { name: /^def/ }).first().click();
  await expect(python).toContainText('def name(params):');

  await create(page, 'snippet.js');
  const javascript = editor(page, 'snippet.js');
  await expect(javascript).toHaveAttribute('data-language', 'javascript');
  await write(page, 'snippet.js', 'asyn');
  await javascript.press('Control+Space');
  await page.getByRole('listbox').getByText('async function', { exact: true }).click();
  await expect(javascript).toContainText('async function name(args)');

  await create(page, 'snippet.html');
  const html = editor(page, 'snippet.html');
  await expect(html).toHaveAttribute('data-language', 'html');
  await write(page, 'snippet.html', 'html5');
  await html.press('Control+Space');
  await page.getByRole('listbox').getByRole('option', { name: /^html5/ }).click();
  await expect(html).toContainText('<!doctype html>');
  await html.press(selectAll);
  await page.keyboard.press('Backspace');
  await page.keyboard.type('<article>');
  await expect(html).toContainText('<article></article>');
});

test('renders isolated HTML and CSS with live split updates and no external requests', async ({ page }) => {
  const blocked: string[] = [];
  const networkAttempts: string[] = [];
  await page.route('https://asset.example.test/**', async (route) => {
    networkAttempts.push(route.request().url());
    await route.abort();
  });
  page.on('requestfailed', (request) => {
    if (request.url().includes('asset.example.test')) blocked.push(request.failure()?.errorText ?? '');
  });
  await open(page);
  await row(page, 'index.html').click();
  await write(page, 'index.html', '<html><head><link rel="stylesheet" href="./styles.css"><link rel="stylesheet" href="https://asset.example.test/theme.css"></head><body><h1>Isolated heading</h1><script>document.body.textContent = "Unexpected script"</script><img src="https://asset.example.test/img.png"></body></html>');
  await page.getByRole('button', { name: 'Open Preview', exact: true }).click();
  const frame = page.getByTitle('Static preview: index.html');
  await expect(frame).toHaveAttribute('sandbox', '');
  await expect(frame.contentFrame().getByRole('heading', { name: 'Isolated heading' })).toBeVisible();
  expect(await frame.evaluate((element) => (element as HTMLIFrameElement).contentDocument)).toBeNull();
  await expect(frame.contentFrame().locator('script, img, link')).toHaveCount(0);

  await row(page, 'styles.css').click();
  await write(page, 'styles.css', 'h1 { color: rgb(21, 85, 190); }');
  await page.getByRole('button', { name: 'Split View', exact: true }).click();
  const heading = page.getByTitle('Static preview: styles.css').contentFrame().getByRole('heading', { name: 'Isolated heading' });
  await expect(heading).toHaveCSS('color', 'rgb(21, 85, 190)');
  await write(page, 'styles.css', '@import url("https://asset.example.test/import.css"); h1 { color: rgb(190, 45, 30); }');
  await expect(heading).toHaveCSS('color', 'rgb(190, 45, 30)');
  expect(networkAttempts).toEqual([]);
  expect(blocked.every((error) => error.toLowerCase().includes('csp'))).toBe(true);
});

test('renders sanitized Markdown and displays valid and invalid JSON results', async ({ page }) => {
  await open(page);
  await row(page, 'README.md').click();
  await write(page, 'README.md', '# Safe Markdown\n\n**Strong text**\n\n[Unsafe link](javascript:alert(1))\n\n<script>bad()</script>');
  await page.getByRole('button', { name: 'Open Preview', exact: true }).click();
  const markdown = page.getByTitle('Static preview: README.md').contentFrame();
  await expect(markdown.getByRole('heading', { name: 'Safe Markdown' })).toBeVisible();
  await expect(markdown.locator('strong')).toHaveText('Strong text');
  await expect(markdown.locator('script, [href]')).toHaveCount(0);
  await row(page, 'package.json').click();
  await page.getByRole('button', { name: 'Validate JSON' }).click();
  await expect(page.getByRole('heading', { name: 'Valid JSON' })).toBeVisible();
  await write(page, 'package.json', '{"broken":}');
  await page.getByRole('button', { name: 'Validate JSON' }).click();
  await expect(page.getByRole('heading', { name: 'Invalid JSON' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear output' }).click();
  await expect(page.getByRole('heading', { name: 'No execution output' })).toBeVisible();
});

test.describe('contextual touch controls', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('prioritizes Python symbols and exposes expandable keys, output and split preview', async ({ page }) => {
    await open(page);
    const nav = page.getByRole('navigation', { name: 'Mobile workspace navigation' });
    await nav.getByRole('button', { name: 'Files' }).tap();
    await create(page, 'touch.py');
    const toolbar = page.getByRole('group', { name: 'Programming toolbar' });
    await expect(toolbar.getByRole('button', { name: /^Insert / }).first()).toHaveText(':');
    await toolbar.getByRole('button', { name: 'Insert :', exact: true }).tap();
    await toolbar.getByRole('button', { name: 'Insert _', exact: true }).tap();
    await toolbar.getByRole('button', { name: 'Additional symbols' }).tap();
    await toolbar.getByRole('button', { name: 'Insert @', exact: true }).tap();
    await expect(editor(page, 'touch.py')).toHaveText(':_@');
    await page.getByRole('button', { name: 'Run Python' }).tap();
    await expect(page.getByText('Remote execution is disabled here.', { exact: false })).toBeVisible();

    await nav.getByRole('button', { name: 'Files' }).tap();
    const html = row(page, 'index.html');
    await html.tap();
    await expect(toolbar.getByRole('button', { name: /^Insert / }).first()).toHaveText('<');
    await page.getByRole('button', { name: 'Split View', exact: true }).tap();
    await page.getByRole('button', { name: 'Show preview', exact: true }).tap();
    await expect(page.getByTitle('Static preview: index.html').contentFrame().getByRole('heading', { name: 'Hello from Sessio' })).toBeVisible();
    await page.getByRole('button', { name: 'Show editor', exact: true }).tap();
    await expect(editor(page, 'index.html')).toBeVisible();
  });
});
