export const languageNames = {
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  json: 'JSON',
  html: 'HTML',
  css: 'CSS',
  markdown: 'Markdown',
  text: 'Plain text',
} as const;

export type FileLanguage = keyof typeof languageNames;

const languages: Record<string, FileLanguage> = {
  js: 'javascript', mjs: 'javascript', cjs: 'javascript', jsx: 'javascript',
  ts: 'typescript', mts: 'typescript', cts: 'typescript', tsx: 'typescript',
  json: 'json', html: 'html', htm: 'html', css: 'css', md: 'markdown', markdown: 'markdown',
};

export function fileLanguage(path: string): FileLanguage {
  const name = path.split('/').pop() ?? '';
  const extension = name.includes('.') ? name.split('.').pop()!.toLowerCase() : '';
  return Object.hasOwn(languages, extension) ? languages[extension] : 'text';
}
