import { FileText } from 'lucide-react';
import { identifyFile } from '@/features/editor/file-types';

export function FileIcon({ path, size = 15 }: { path: string; size?: number }) {
  const { type, glyph } = identifyFile(path);
  if (!glyph) return <FileText size={size} aria-hidden="true" data-file-icon="text" className="file-icon" />;
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" data-file-icon={type.id} className="file-type-icon" style={{ color: type.color }}>
      <rect x="1" y="2.5" width="18" height="15" rx="3" stroke="currentColor" strokeOpacity=".65" strokeWidth="1.15" fill="currentColor" fillOpacity=".12" />
      <text x="10" y="13" textAnchor="middle" fill="currentColor" fontSize={glyph.length > 2 ? 6.8 : 8.5}>{glyph}</text>
    </svg>
  );
}
