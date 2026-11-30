import { ClipboardCopy, Copy, Download, FilePenLine, Folder, FolderInput, Trash2, X } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { fileName } from '@/features/editor/file-types';
import { downloadFile, parentPath } from '@/lib/workspace-files';
import { useWorkspace, useWorkspaceStore } from '@/stores/workspace-context';
import { FileIcon } from './file-icon';

export function onContextKey(event: KeyboardEvent, open: () => void) {
  if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
    event.preventDefault();
    open();
  }
}

type FileAction = 'Rename' | 'Move' | 'Duplicate' | 'Delete';

export function FileActions({ path, folder = false, onClose, onChange }: {
  path: string;
  folder?: boolean;
  onClose: () => void;
  onChange?: (destination: string, openEditor: boolean) => void;
}) {
  const store = useWorkspaceStore();
  const isOpen = useWorkspace((state) => state.tabs.includes(path));
  const [action, setAction] = useState<FileAction>();
  const [input, setInput] = useState('');
  const [message, setMessage] = useState('');
  const name = fileName(path);
  const parent = parentPath(path);
  const dot = folder ? -1 : name.lastIndexOf('.');
  const duplicate = dot > 0 ? `${name.slice(0, dot)}-copy${name.slice(dot)}` : `${name}-copy`;

  function choose(next: FileAction, value = '') {
    setMessage('');
    setInput(value);
    setAction(next);
  }

  function submit() {
    const changeTree = store.getState().changeTree;
    const destination = action === 'Rename' && parent ? parent + '/' + input.trim() : input.trim();
    if (action === 'Rename' && input.includes('/')) {
      setMessage('Enter a name without a folder separator.');
      return;
    }
    const result = action === 'Delete'
      ? changeTree({ type: 'delete', path })
      : changeTree({ type: action === 'Duplicate' ? 'duplicate' : 'move', path, destination });
    if (result) {
      setMessage(result);
      return;
    }
    onChange?.(destination, action === 'Duplicate' && !folder);
    onClose();
  }

  if (action) return (
    <Dialog key={action} title={`${action} ${folder ? 'folder' : 'file'}`} onClose={onClose}>
      <form onSubmit={(event) => { event.preventDefault(); submit(); }}>
        <p className="file-action-path" title={path}>{folder ? <Folder size={17} /> : <FileIcon path={path} size={17} />}{path}</p>
        {action === 'Delete'
          ? <p className="dialog-copy">{folder ? 'This deletes the folder and everything inside it from this session.' : 'This deletes the file and closes its editor tab.'} Export any work you want to keep first.</p>
          : <>
            <label className="form-label" htmlFor="file-action-path">{action === 'Rename' ? 'New name' : 'Destination path'}</label>
            <input id="file-action-path" data-initial-focus value={input} onChange={(event) => { setInput(event.target.value); setMessage(''); }} autoComplete="off" spellCheck={false} />
          </>}
        {message && <p className="form-error" role="alert">{message}</p>}
        <div className="dialog-actions">
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button type="submit" className={`button button-${action === 'Delete' ? 'danger' : 'primary'}`}>{action}</button>
        </div>
      </form>
    </Dialog>
  );

  return (
    <Dialog key="actions" title={folder ? 'Folder actions' : 'File actions'} onClose={onClose}>
      <p className="file-action-path" title={path}>{folder ? <Folder size={17} /> : <FileIcon path={path} size={17} />}{path}</p>
      <div className="file-actions">
        <button type="button" onClick={() => choose('Rename', name)}><FilePenLine size={16} /> Rename</button>
        <button type="button" onClick={() => choose('Move', path)}><FolderInput size={16} /> Move</button>
        <button type="button" onClick={() => choose('Duplicate', parent ? `${parent}/${duplicate}` : duplicate)}><Copy size={16} /> Duplicate</button>
        <button type="button" onClick={async () => {
          try { await navigator.clipboard.writeText(path); setMessage('Path copied.'); }
          catch { setMessage('Clipboard unavailable. You can select the path above.'); }
        }}><ClipboardCopy size={16} /> Copy path</button>
        {!folder && <button type="button" onClick={() => {
          const { files, markFileExported } = store.getState();
          const content = files.get(path);
          if (content !== undefined) {
            downloadFile(content, name);
            markFileExported(path, content);
          }
          onClose();
        }}><Download size={16} /> Export file</button>}
        {isOpen && <>
          <button type="button" onClick={() => { store.getState().closeFile(path); onClose(); }}><X size={16} /> Close tab</button>
          <button type="button" onClick={() => { store.getState().closeOtherFiles(path); onClose(); }}><X size={16} /> Close other tabs</button>
        </>}
        <button type="button" className="file-danger" onClick={() => choose('Delete')}><Trash2 size={16} /> Delete</button>
      </div>
      {message && <p className="dialog-feedback" role="status">{message}</p>}
    </Dialog>
  );
}
