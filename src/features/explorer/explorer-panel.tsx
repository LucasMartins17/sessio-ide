import { ChevronDown, ChevronRight, Ellipsis, FilePlus2, Folder, FolderOpen, FolderPlus, Plug, Search, Upload } from 'lucide-react';
import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { readLocalFiles } from '@/lib/workspace-files';
import { useWorkspace, useWorkspaceStore } from '@/stores/workspace-context';
import { FileIcon } from './file-icon';
import { FileActions, onContextKey } from './file-actions';
import { buildFileTree, type TreeNode } from './file-tree';

export function ExplorerPanel({ onEdit, onSearch, onMcp }: { onEdit: () => void; onSearch: () => void; onMcp: () => void }) {
  const fileIds = useWorkspace((state) => state.fileIds);
  const store = useWorkspaceStore();
  const folders = useWorkspace((state) => state.folders);
  const active = useWorkspace((state) => state.activePath);
  const workspaceName = useWorkspace((state) => state.name);
  const dirty = useWorkspace((state) => state.dirty);
  const openFile = useWorkspace((state) => state.openFile);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [creating, setCreating] = useState<'file' | 'folder'>();
  const [context, setContext] = useState<{ path: string; folder: boolean }>();
  const [importError, setImportError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const tree = useMemo(() => buildFileTree([...fileIds.keys()], folders), [fileIds, folders]);

  function expandTo(path: string) {
    setCollapsed((previous) => new Set([...previous].filter((folder) => !path.startsWith(folder + '/'))));
  }

  function renderTree(nodes: TreeNode[], depth = 0) {
    return (
      <ul className="file-tree">
        {nodes.map((node) => {
          const style = { '--tree-depth': depth } as CSSProperties;
          const showActions = () => setContext({ path: node.path, folder: node.kind === 'folder' });
          const actions = <button type="button" className="icon-button tree-actions" aria-label="Item actions" title={node.path} onClick={showActions}><Ellipsis size={15} /></button>;
          if (node.kind === 'folder') {
            const open = !collapsed.has(node.path);
            const FolderIcon = open ? FolderOpen : Folder;
            const Chevron = open ? ChevronDown : ChevronRight;
            return (
              <li key={node.path}>
                <div className="tree-entry" onContextMenu={(event) => { event.preventDefault(); showActions(); }}>
                  <button className="tree-row" type="button" aria-expanded={open} style={style} onKeyDown={(event) => onContextKey(event, showActions)} onClick={() => {
                    const next = new Set(collapsed);
                    if (open) next.add(node.path);
                    else next.delete(node.path);
                    setCollapsed(next);
                  }}>
                    <Chevron className="tree-chevron" size={13} /><FolderIcon size={15} className="folder-icon" /><span>{node.name}</span>
                  </button>
                  {actions}
                </div>
                {open && renderTree(node.children, depth + 1)}
              </li>
            );
          }
          const changeId = `tree-changes-${fileIds.get(node.path)}`;
          return (
            <li key={node.path}>
              <div className="tree-entry" onContextMenu={(event) => { event.preventDefault(); showActions(); }}>
                <button
                  className="tree-row tree-file" type="button" style={style} title={node.path}
                  aria-label={node.name} aria-describedby={dirty.has(node.path) ? changeId : undefined}
                  aria-current={active === node.path ? 'true' : undefined}
                  onKeyDown={(event) => onContextKey(event, showActions)}
                  onClick={() => { openFile(node.path); onEdit(); }}
                >
                  <FileIcon path={node.path} /><span>{node.name}</span>
                  {dirty.has(node.path) && <i className="dirty-dot"><span className="sr-only" id={changeId}>Unexported changes</span></i>}
                </button>
                {actions}
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <section className="side-content" aria-labelledby="explorer-heading">
      <div className="side-header">
        <h2 id="explorer-heading">Explorer</h2>
        <div className="explorer-actions">
          <button type="button" className="icon-button explorer-mobile-action" aria-label="Search files" title="Search files" onClick={onSearch}><Search size={17} /></button>
          <button type="button" className="icon-button explorer-mobile-action" aria-label="MCP registry" title="MCP registry" onClick={onMcp}><Plug size={17} /></button>
          <button type="button" className="icon-button" aria-label="New file" title="New file" onClick={() => setCreating('file')}><FilePlus2 size={17} /></button>
          <button type="button" className="icon-button" aria-label="New folder" title="New folder" onClick={() => setCreating('folder')}><FolderPlus size={17} /></button>
          <button type="button" className="icon-button" aria-label="Import files" title="Import files" onClick={() => fileInput.current?.click()}><Upload size={16} /></button>
        </div>
      </div>
      <div className="explorer-root"><FolderOpen size={14} /><span title={workspaceName}>{workspaceName}</span></div>
      <input type="file" multiple hidden ref={fileInput} aria-label="Select local files" onChange={async (event) => {
        const files = Array.from(event.target.files ?? []);
        event.target.value = '';
        if (!files.length) return;
        setImportError('');
        try {
          const entries = await readLocalFiles(files);
          const error = store.getState().changeTree({ type: 'files', entries });
          if (error) setImportError(error);
          else onEdit();
        } catch (error) {
          setImportError(error instanceof Error ? error.message : 'Unable to import the selected files.');
        }
      }} />
      {importError && <p className="explorer-error" role="alert">{importError}</p>}
      <div className="side-scroll">{tree.length ? renderTree(tree) : <p className="explorer-empty">Create a file or import text files to get started.</p>}</div>
      {context && <FileActions {...context} onClose={() => setContext(undefined)} onChange={(path, openEditor) => {
        if (path) expandTo(path);
        if (openEditor) onEdit();
      }} />}
      {creating && <CreateEntryDialog
        kind={creating}
        onClose={() => setCreating(undefined)}
        onCreate={(path) => {
          expandTo(path);
          if (creating === 'file') onEdit();
          setCreating(undefined);
        }}
      />}
    </section>
  );
}

function CreateEntryDialog({ kind, onCreate, onClose }: { kind: 'file' | 'folder'; onCreate: (path: string) => void; onClose: () => void }) {
  const store = useWorkspaceStore();
  const [path, setPath] = useState('');
  const [error, setError] = useState<string>();
  return (
    <Dialog title={`New ${kind}`} onClose={onClose}>
      <form onSubmit={(event) => {
        event.preventDefault();
        const state = store.getState();
        const result = kind === 'file' ? state.createFile(path) : state.changeTree({ type: 'folder', path: path.trim() });
        if (result) setError(result);
        else onCreate(path.trim());
      }}>
        <label className="form-label" htmlFor="new-file-path">{kind === 'file' ? 'File path' : 'Folder path'}</label>
        <input id="new-file-path" data-initial-focus autoComplete="off" spellCheck={false} placeholder={kind === 'file' ? 'src/utils.ts' : 'src/utils'} value={path} onChange={(event) => {
          setPath(event.target.value);
          setError(undefined);
        }} aria-invalid={Boolean(error)} aria-describedby={error ? 'file-path-error' : undefined} />
        {error && <p className="form-error" id="file-path-error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button className="button" type="button" onClick={onClose}>Cancel</button>
          <button className="button button-primary" type="submit">Create {kind}</button>
        </div>
      </form>
    </Dialog>
  );
}
