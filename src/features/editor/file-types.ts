import type { Extension } from '@codemirror/state';

export type RuntimeId = 'node' | 'python';
export type PreviewKind = 'html' | 'css' | 'markdown';
type FileKind = 'interpreted' | 'compiled' | 'preview' | 'configuration' | 'text';
type CommentTokens = { line?: string; block?: { open: string; close: string } };
type Syntax = keyof typeof import('./language-support').syntaxLoaders;

interface Options {
  extensions?: readonly string[];
  names?: Readonly<Record<string, string>>;
  syntax?: Syntax;
  comments?: CommentTokens;
  indent?: number;
  autocomplete?: 'language' | 'words';
  kind?: FileKind;
  runtime?: RuntimeId;
  runnable?: readonly string[];
  compiler?: string;
  preview?: PreviewKind;
  validation?: 'json';
}

const slash = { line: '//', block: { open: '/*', close: '*/' } };
const hash = { line: '#' };
const markup = { block: { open: '<!--', close: '-->' } };
const sql = { line: '--', block: slash.block };

function define<Id extends string>(id: Id, title: string, glyph: string, color: string, options: Options = {}) {
  const syntax = options.syntax;
  return {
    id, title, glyph, color,
    extensions: options.extensions ?? [],
    names: options.names ?? {},
    load: syntax ? async (path: string): Promise<Extension> => (await import('./language-support')).syntaxLoaders[syntax](path) : undefined,
    comments: options.comments,
    indent: options.indent ?? 2,
    autocomplete: options.autocomplete ?? 'words',
    kind: options.kind ?? 'text',
    runtime: options.runtime,
    runnable: options.runnable ?? [],
    compiler: options.compiler,
    preview: options.preview,
    validation: options.validation,
  };
}

export const fileTypes = {
  javascript: define('javascript', 'JavaScript', 'JS', '#fbbf24', { extensions: ['js', 'mjs', 'cjs', 'jsx'], syntax: 'javascript', comments: slash, autocomplete: 'language', kind: 'interpreted', runtime: 'node', runnable: ['js', 'mjs', 'cjs'] }),
  typescript: define('typescript', 'TypeScript', 'TS', '#83baff', { extensions: ['ts', 'tsx', 'mts', 'cts'], syntax: 'typescript', comments: slash, autocomplete: 'language', kind: 'interpreted', runtime: 'node', runnable: ['ts', 'mts', 'cts'] }),
  python: define('python', 'Python', 'PY', '#8dcfff', { extensions: ['py'], syntax: 'python', comments: hash, indent: 4, kind: 'interpreted', runtime: 'python', runnable: ['py'], compiler: 'Python syntax check' }),
  java: define('java', 'Java', 'JV', '#f4a884', { extensions: ['java'], syntax: 'java', comments: slash, indent: 4, kind: 'compiled', compiler: 'JDK' }),
  c: define('c', 'C', 'C', '#93bafa', { extensions: ['c', 'h'], syntax: 'cpp', comments: slash, kind: 'compiled', compiler: 'GCC' }),
  cpp: define('cpp', 'C++', 'C+', '#c3a8ff', { extensions: ['cpp', 'hpp', 'cc'], syntax: 'cpp', comments: slash, kind: 'compiled', compiler: 'G++' }),
  csharp: define('csharp', 'C#', 'C#', '#c5a9fc', { extensions: ['cs'], syntax: 'csharp', comments: slash, indent: 4, kind: 'compiled', compiler: 'the .NET SDK' }),
  html: define('html', 'HTML', '<>', '#ffa989', { extensions: ['html', 'htm'], syntax: 'html', comments: markup, autocomplete: 'language', kind: 'preview', preview: 'html' }),
  css: define('css', 'CSS', '#', '#b4a0fc', { extensions: ['css'], syntax: 'css', comments: { block: slash.block }, autocomplete: 'language', kind: 'preview', preview: 'css' }),
  scss: define('scss', 'SCSS', 'SC', '#eba6cf', { extensions: ['scss'], syntax: 'scss', comments: slash, kind: 'compiled', compiler: 'Sass' }),
  sql: define('sql', 'SQL', 'DB', '#91c9f7', { extensions: ['sql'], syntax: 'sql', comments: sql, autocomplete: 'language', kind: 'interpreted' }),
  json: define('json', 'JSON', '{}', '#f9cc77', { extensions: ['json'], names: { 'package.json': 'PK', 'package-lock.json': 'LK', 'tsconfig.json': 'TS' }, syntax: 'json', kind: 'configuration', validation: 'json' }),
  markdown: define('markdown', 'Markdown', 'MD', '#a6c7ff', { extensions: ['md', 'markdown'], names: { 'readme.md': 'MD' }, syntax: 'markdown', comments: markup, kind: 'preview', preview: 'markdown' }),
  yaml: define('yaml', 'YAML', 'YM', '#f3a4a4', { extensions: ['yaml', 'yml'], syntax: 'yaml', comments: hash, kind: 'configuration' }),
  xml: define('xml', 'XML', 'XM', '#f1bd85', { extensions: ['xml'], syntax: 'xml', comments: markup, kind: 'configuration' }),
  php: define('php', 'PHP', 'PH', '#b4b4ff', { extensions: ['php'], syntax: 'php', comments: slash, indent: 4, kind: 'interpreted', compiler: 'the PHP CLI' }),
  go: define('go', 'Go', 'GO', '#86ddef', { extensions: ['go'], syntax: 'go', comments: slash, kind: 'compiled', compiler: 'Go' }),
  rust: define('rust', 'Rust', 'RS', '#f8aa83', { extensions: ['rs'], syntax: 'rust', comments: slash, indent: 4, kind: 'compiled', compiler: 'Rust' }),
  ruby: define('ruby', 'Ruby', 'RB', '#f993a1', { extensions: ['rb'], syntax: 'ruby', comments: hash, kind: 'interpreted', compiler: 'Ruby' }),
  shell: define('shell', 'Shell', '>_', '#92dbad', { extensions: ['sh'], syntax: 'shell', comments: hash, kind: 'interpreted' }),
  powershell: define('powershell', 'PowerShell', 'PS', '#90b9ff', { extensions: ['ps1'], syntax: 'powershell', comments: { line: '#', block: { open: '<#', close: '#>' } }, indent: 4, kind: 'interpreted' }),
  kotlin: define('kotlin', 'Kotlin', 'KT', '#c7a0fc', { extensions: ['kt'], syntax: 'kotlin', comments: slash, indent: 4, kind: 'compiled', compiler: 'Kotlin' }),
  swift: define('swift', 'Swift', 'SW', '#fba787', { extensions: ['swift'], syntax: 'swift', comments: slash, indent: 4, kind: 'compiled', compiler: 'Swift' }),
  dart: define('dart', 'Dart', 'DT', '#86ccff', { extensions: ['dart'], syntax: 'dart', comments: slash, kind: 'compiled', compiler: 'Dart' }),
  vue: define('vue', 'Vue', 'V', '#8bddb6', { extensions: ['vue'], syntax: 'vue', comments: markup, kind: 'compiled', compiler: 'Vue' }),
  svelte: define('svelte', 'Svelte', 'SV', '#ffa181', { extensions: ['svelte'], syntax: 'svelte', comments: markup, kind: 'compiled', compiler: 'Svelte' }),
  csv: define('csv', 'CSV', 'CSV', '#9bdfad', { extensions: ['csv'] }),
  docker: define('docker', 'Dockerfile', 'DK', '#89caff', { names: { dockerfile: 'DK' }, syntax: 'docker', comments: hash, kind: 'configuration' }),
  make: define('make', 'Makefile', 'MK', '#e2c294', { names: { makefile: 'MK' }, comments: hash, kind: 'configuration' }),
  config: define('config', 'Configuration', 'CFG', '#b4b9df', { names: { '.gitignore': 'GT', '.dockerignore': 'DK', '.env': 'ENV', '.env.example': 'ENV', '.editorconfig': 'EC' }, comments: hash, kind: 'configuration' }),
  text: define('text', 'Plain text', '', '#94a3b8', { extensions: ['txt'], names: { license: 'LIC' } }),
};

export type FileTypeId = keyof typeof fileTypes;
export type FileType = (typeof fileTypes)[FileTypeId];
const types = Object.values(fileTypes);
const byExtension = new Map(types.flatMap((type) => type.extensions.map((extension) => [extension, type] as const)));
const byName = new Map(types.flatMap((type) => Object.entries(type.names).map(([name, glyph]) => [name, { type, glyph }] as const)));

export function fileName(path: string) {
  return path.slice(path.lastIndexOf('/') + 1);
}

export function fileExtension(path: string) {
  const name = fileName(path);
  return name.lastIndexOf('.') > 0 ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : '';
}

export function identifyFile(path: string) {
  const special = byName.get(fileName(path).toLowerCase());
  if (special) return special;
  const type = byExtension.get(fileExtension(path)) ?? fileTypes.text;
  return { type, glyph: type.glyph };
}

export function canRunFile(path: string) {
  const type = identifyFile(path).type;
  return type.runnable.includes(fileExtension(path)) ? type.runtime : undefined;
}
