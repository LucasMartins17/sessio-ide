import { Braces, FileCode2, FileText, Hash } from 'lucide-react';
import { fileLanguage } from '@/features/editor/file-language';

export function FileIcon({ path, size = 15 }: { path: string; size?: number }) {
  const language = fileLanguage(path);
  const Icon = {
    javascript: FileCode2, typescript: FileCode2, json: Braces, html: FileCode2,
    css: Hash, markdown: FileText, text: FileText,
  }[language];

  return <Icon size={size} aria-hidden="true" className={`file-icon file-icon-${language}`} />;
}
