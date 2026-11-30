import { completeFromList, ifNotIn, snippetCompletion } from '@codemirror/autocomplete';
import { StreamLanguage } from '@codemirror/language';
import { Prec, type Extension } from '@codemirror/state';

function snippets(items: readonly (readonly [string, string, string])[]) {
  return ifNotIn(['LineComment', 'BlockComment', 'Comment', 'String'], completeFromList(
    items.map(([label, detail, template]) => snippetCompletion(template, { label, detail, type: 'snippet' })),
  ));
}

const jsSnippets = snippets([
  ['const', 'constant', 'const ${name} = ${value};'],
  ['async', 'async function', 'async function ${name}(${args}) {\n\t${}\n}'],
  ['console.log', 'print to output', 'console.log(${value});'],
]);
const pythonSnippets = snippets([['print', 'print to output', 'print(${value})']]);
const htmlSnippets = snippets([
  ['html5', 'HTML5 document', '<!doctype html>\n<html lang="en">\n\t<head>\n\t\t<meta charset="utf-8">\n\t\t<meta name="viewport" content="width=device-width, initial-scale=1">\n\t\t<title>${Title}</title>\n\t</head>\n\t<body>\n\t\t${}\n\t</body>\n</html>'],
  ['main', 'main landmark', '<main>\n\t${}\n</main>'],
  ['section', 'section element', '<section>\n\t<h2>${Heading}</h2>\n\t${}\n</section>'],
  ['button', 'button element', '<button type="button">${Label}</button>'],
]);
const cssSnippets = snippets([
  ['rule', 'CSS rule', '${selector} {\n\t${property}: ${value};\n}'],
  ['media', 'media query', '@media (${condition}) {\n\t${}\n}'],
]);

async function js(path: string, typescript: boolean) {
  const { javascript } = await import('@codemirror/lang-javascript');
  const support = javascript({ typescript, jsx: /\.[jt]sx$/i.test(path) });
  return [support, support.language.data.of({ autocomplete: jsSnippets })];
}

export const syntaxLoaders = {
  javascript: (path) => js(path, false),
  typescript: (path) => js(path, true),
  python: async () => {
    const { python } = await import('@codemirror/lang-python');
    const support = python();
    return [support, support.language.data.of({ autocomplete: pythonSnippets })];
  },
  java: async () => (await import('@codemirror/lang-java')).java(),
  cpp: async () => (await import('@codemirror/lang-cpp')).cpp(),
  csharp: async () => StreamLanguage.define((await import('@codemirror/legacy-modes/mode/clike')).csharp),
  html: async () => {
    const { html } = await import('@codemirror/lang-html');
    const support = html();
    return [Prec.high(support), support.language.data.of({ autocomplete: htmlSnippets })];
  },
  css: async () => {
    const { css } = await import('@codemirror/lang-css');
    const support = css();
    return [support, support.language.data.of({ autocomplete: cssSnippets })];
  },
  scss: async () => (await import('@codemirror/lang-sass')).sass(),
  sql: async () => (await import('@codemirror/lang-sql')).sql(),
  json: async () => (await import('@codemirror/lang-json')).json(),
  markdown: async () => (await import('@codemirror/lang-markdown')).markdown(),
  yaml: async () => (await import('@codemirror/lang-yaml')).yaml(),
  xml: async () => (await import('@codemirror/lang-xml')).xml(),
  php: async () => (await import('@codemirror/lang-php')).php(),
  go: async () => StreamLanguage.define((await import('@codemirror/legacy-modes/mode/go')).go),
  rust: async () => (await import('@codemirror/lang-rust')).rust(),
  ruby: async () => StreamLanguage.define((await import('@codemirror/legacy-modes/mode/ruby')).ruby),
  shell: async () => StreamLanguage.define((await import('@codemirror/legacy-modes/mode/shell')).shell),
  powershell: async () => StreamLanguage.define((await import('@codemirror/legacy-modes/mode/powershell')).powerShell),
  kotlin: async () => StreamLanguage.define((await import('@codemirror/legacy-modes/mode/clike')).kotlin),
  swift: async () => StreamLanguage.define((await import('@codemirror/legacy-modes/mode/swift')).swift),
  dart: async () => StreamLanguage.define((await import('@codemirror/legacy-modes/mode/clike')).dart),
  vue: async () => (await import('@codemirror/lang-vue')).vue(),
  svelte: async () => (await import('@replit/codemirror-lang-svelte')).svelte(),
  docker: async () => StreamLanguage.define((await import('@codemirror/legacy-modes/mode/dockerfile')).dockerFile),
} satisfies Record<string, (path: string) => Promise<Extension>>;
