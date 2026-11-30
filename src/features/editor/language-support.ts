import type { Extension } from '@codemirror/state';
import { fileLanguage } from './file-language';

export async function loadLanguage(path: string): Promise<Extension> {
  const language = fileLanguage(path);
  switch (language) {
    case 'javascript':
    case 'typescript': {
      const { javascript } = await import('@codemirror/lang-javascript');
      return javascript({ typescript: language === 'typescript', jsx: /\.[jt]sx$/i.test(path) });
    }
    case 'json': return (await import('@codemirror/lang-json')).json();
    case 'html': return (await import('@codemirror/lang-html')).html();
    case 'css': return (await import('@codemirror/lang-css')).css();
    case 'markdown': return (await import('@codemirror/lang-markdown')).markdown();
    default: return [];
  }
}
