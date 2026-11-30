import { GitBranch } from 'lucide-react';
import { fileLanguage, languageNames } from '@/features/editor/file-language';
import { useWorkspace } from '@/stores/workspace-context';

export function StatusBar({ expired }: { expired: boolean }) {
  const path = useWorkspace((state) => state.activePath);
  const { line, column } = useWorkspace((state) => state.cursor);

  return (
    <footer className="status-bar" aria-label="Workspace status">
      <div><span className="status-branch"><GitBranch size={14} /> main <small>demo</small></span></div>
      <div className="status-file-details">
        {path && <>
          <span aria-label={`Line ${line}, Column ${column}`}>Ln {line}, Col {column}</span>
          <span>UTF-8</span>
          <span>{languageNames[fileLanguage(path)]}</span>
        </>}
        <span className="status-local"><i className={expired ? 'status-dot expired-dot' : 'status-dot'} />{expired ? 'Expired' : 'Local demo'}</span>
      </div>
    </footer>
  );
}
