import { parse, type DefaultTreeAdapterTypes } from 'parse5';
import { validatePath, parentPath, type WorkspaceFiles } from '@/lib/workspace-files';
import type { PreviewKind } from '@/features/editor/file-types';

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;

const htmlNamespace = 'http://www.w3.org/1999/xhtml';
const elements = new Set('a abbr address article aside b blockquote br button caption cite code col colgroup dd details div dl dt em figcaption figure footer h1 h2 h3 h4 h5 h6 header hr i kbd label li main mark nav ol p pre q s samp section small span strong sub summary sup table tbody td th thead time tr u ul var'.split(' '));
const voidElements = new Set(['br', 'col', 'hr']);
const globalAttributes = new Set(['id', 'class', 'title', 'lang', 'dir', 'role', 'aria-label', 'style']);
const elementAttributes = new Set(['colspan', 'rowspan', 'scope', 'start', 'open', 'datetime']);
const policy = "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
const styleLimit = 320_000;

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]!);
}

function isElement(node: Node): node is Element {
  return 'tagName' in node && node.namespaceURI === htmlNamespace;
}

function attributes(element: Element) {
  return element.attrs.filter(({ name, namespace }) => !namespace && (globalAttributes.has(name) || elementAttributes.has(name) ||
    /^data-[a-z0-9_-]+$/.test(name)))
    .map(({ name, value }) => ` ${name}="${escapeHtml(value)}"`).join('');
}

function localStylesheet(documentPath: string, href: string) {
  const url = href.trim();
  if (!url || url.startsWith('/') || /[:?%#\\]/.test(url)) return null;
  const parts = parentPath(documentPath).split('/').filter(Boolean);
  for (const part of url.split('/')) {
    if (part === '.') continue;
    if (part === '..') {
      if (!parts.length) return null;
      parts.pop();
    } else parts.push(part);
  }
  const path = parts.join('/');
  return !validatePath(path) && /\.css$/i.test(path) ? path : null;
}

function htmlBody(source: string, path: string, files: WorkspaceFiles, collectStyles: boolean) {
  const document = parse(source);
  const html = document.childNodes.find((node): node is Element => isElement(node) && node.tagName === 'html');
  const body = html?.childNodes.find((node): node is Element => isElement(node) && node.tagName === 'body');
  const styles: string[] = [];
  const included = new Set<string>();
  let styleSize = 0;

  function addStyle(css: string) {
    if (styleSize + css.length <= styleLimit && styles.length < 12) {
      styles.push(css);
      styleSize += css.length;
    }
  }

  function render(node: Node, depth: number): string {
    if (depth > 64) return '';
    if (node.nodeName === '#text' && 'value' in node) return escapeHtml(node.value);
    if (!isElement(node)) return '';
    const tag = node.tagName;
    if (collectStyles && tag === 'style') {
      addStyle(node.childNodes.map((child) => 'value' in child ? child.value : '').join(''));
      return '';
    }
    if (collectStyles && tag === 'link') {
      const rel = node.attrs.find((attribute) => attribute.name === 'rel')?.value;
      const href = node.attrs.find((attribute) => attribute.name === 'href')?.value;
      const cssPath = rel?.toLowerCase().split(/\s+/).includes('stylesheet') && href ? localStylesheet(path, href) : null;
      if (cssPath && !included.has(cssPath)) {
        const css = files.get(cssPath);
        if (css !== undefined) { included.add(cssPath); addStyle(css); }
      }
      return '';
    }
    if (!elements.has(tag) && tag !== 'html' && tag !== 'head' && tag !== 'body') return '';
    if (voidElements.has(tag)) return `<${tag}${attributes(node)}>`;
    const children = node.childNodes.map((child) => render(child, depth + 1)).join('');
    return tag === 'html' || tag === 'head' || tag === 'body' ? children : `<${tag}${attributes(node)}>${children}</${tag}>`;
  }

  const head = html?.childNodes.find((node): node is Element => isElement(node) && node.tagName === 'head');
  if (head) render(head, 0);
  const content = body ? render(body, 0) : '';
  return { content, styles, included, bodyAttributes: body ? attributes(body) : '', htmlAttributes: html ? attributes(html) : '' };
}

const sample = '<main><h1>Stylesheet preview</h1><p>Edit the stylesheet to see updates here.</p><p><button>Sample button</button></p><ul><li>Sample list item</li></ul></main>';
const markdownStyles = 'body{font:16px/1.6 system-ui,sans-serif;max-width:760px;margin:32px auto;padding:0 20px;color:#192132}pre,code{background:#edf0f6;border-radius:4px}pre{padding:12px;overflow:auto}blockquote{border-left:3px solid #a78bfa;margin-left:0;padding-left:14px}table{border-collapse:collapse}th,td{padding:6px;border:1px solid #c3c9d6}';

export async function renderPreview(path: string, kind: PreviewKind, files: WorkspaceFiles) {
  const text = files.get(path) ?? '';
  let documentPath = path;
  let source = text;
  if (kind === 'markdown') source = (await import('marked')).marked.parse(text, { async: false });
  if (kind === 'css') {
    const folder = parentPath(path);
    const candidate = [...files.keys()].find((key) => parentPath(key) === folder && /\.html?$/i.test(key))
      ?? (files.has('index.html') ? 'index.html' : undefined);
    if (candidate) documentPath = candidate;
    source = candidate ? files.get(candidate)! : sample;
  }
  const { content, styles, included, bodyAttributes, htmlAttributes } = htmlBody(source, documentPath, files, kind !== 'markdown');
  if (kind === 'markdown') styles.push(markdownStyles);
  if (kind === 'css' && !included.has(path)) {
    let remaining = styleLimit - text.length;
    const supportingStyles = styles.filter((css) => {
      if (css.length > remaining) return false;
      remaining -= css.length;
      return true;
    });
    styles.splice(0, styles.length, ...supportingStyles, text);
  }
  // Prevent user CSS from breaking out of the raw-text element.
  const style = styles.join('\n').replace(/<\/style/gi, '<\\/style');
  return `<!doctype html><html${htmlAttributes}><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${style}</style></head><body${bodyAttributes}>${content}</body></html>`;
}
