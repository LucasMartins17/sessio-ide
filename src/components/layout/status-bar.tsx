import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { fileTypes, identifyFile, type FileTypeId } from '@/features/editor/file-types';
import { useWorkspace } from '@/stores/workspace-context';

export function StatusBar({ expired }: { expired: boolean }) {
  const path = useWorkspace((state) => state.activePath);
  const mode = useWorkspace((state) => state.activePath ? state.languageOverrides.get(state.activePath) : undefined);
  const setLanguage = useWorkspace((state) => state.setLanguage);
  const { line, column } = useWorkspace((state) => state.cursor);
  const [languagePath, setLanguagePath] = useState<string>();
  const detected = identifyFile(path ?? '').type;
  const language = mode ? fileTypes[mode].title : detected.title;

  return (
    <footer className="status-bar" aria-label="Workspace status">
      <div><span className="status-local"><i className={expired ? 'status-dot expired-dot' : 'status-dot'} />{expired ? 'Expired' : 'Local session'}</span></div>
      <div className="status-file-details">
        {path && <>
          <span aria-label={`Line ${line}, Column ${column}`}>Ln {line}, Col {column}</span>
          <span className="status-encoding">UTF-8</span>
          <button type="button" className="status-language" title="Change editor language" onClick={() => setLanguagePath(path)}>
            {language}<span className="sr-only"> · Change editor language</span>
          </button>
        </>}
      </div>
      {path && path === languagePath && !expired && <Dialog title="Editor language" onClose={() => setLanguagePath(undefined)}>
        <p className="dialog-copy">Choose a language for editing this file. Run and Preview still use its file type.</p>
        <label className="form-label" htmlFor="editor-language">Language mode</label>
        <div className="select-field">
          <select id="editor-language" value={mode ?? ''} onChange={(event) => {
            const value = event.target.value as FileTypeId | '';
            setLanguage(path, value || null);
          }}>
            <option value="">Automatic ({detected.title})</option>
            {Object.values(fileTypes).map((type) => <option key={type.id} value={type.id}>{type.title}</option>)}
          </select>
          <ChevronDown size={17} />
        </div>
        <div className="dialog-actions"><button type="button" className="button button-primary" onClick={() => setLanguagePath(undefined)}>Done</button></div>
      </Dialog>}
    </footer>
  );
}
