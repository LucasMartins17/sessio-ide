import { ChevronDown, ChevronRight, FilePlus2, Folder, FolderOpen, Plug, Search } from 'lucide-react';
import { useMemo, useState, type CSSProperties } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Dialog } from '@/components/ui/dialog';
import { useWorkspace, useWorkspaceStore } from '@/stores/workspace-context';
import { FileIcon } from './file-icon';
import { buildFileTree, type TreeNode } from './file-tree';

export function ExplorerPanel({ onEdit, onSearch, onMcp }: { onEdit: () => void; onSearch: () => void; onMcp: () => void }) {
  const paths = useWorkspace(useShallow((state) => Array.from(state.files.keys())));
  const active = useWorkspace((state) => state.activePath);
  const dirty = useWorkspace((state) => state.dirty);
  const openFile = useWorkspace((state) => state.openFile);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [creating, setCreating] = useState(false);
  const tree = useMemo(() => buildFileTree(paths), [paths]);

  function renderTree(nodes: TreeNode[], depth = 0) {
    return (
      <ul className="file-tree">
        {nodes.map((node) => {
          const style = { '--tree-depth': depth } as CSSProperties;
          if (node.kind === 'folder') {
            const open = !collapsed.has(node.path);
            const FolderIcon = open ? FolderOpen : Folder;
            const Chevron = open ? ChevronDown : ChevronRight;
            return (
              <li key={node.path}>
                <button className="tree-row" type="button" aria-expanded={open} style={style} onClick={() => {
                  const next = new Set(collapsed);
                  if (open) next.add(node.path);
                  else next.delete(node.path);
                  setCollapsed(next);
                }}>
                  <Chevron className="tree-chevron" size={13} /><FolderIcon size={15} className="folder-icon" /><span>{node.name}</span>
                </button>
                {open && renderTree(node.children, depth + 1)}
              </li>
            );
          }
          return (
            <li key={node.path}>
              <button
                className="tree-row tree-file" type="button" style={style} title={node.path}
                aria-current={active === node.path ? 'true' : undefined}
                onClick={() => { openFile(node.path); onEdit(); }}
              >
                <FileIcon path={node.path} /><span>{node.name}</span>
                {dirty.has(node.path) && <i className="dirty-dot" aria-label="Unexported changes" />}
              </button>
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
        <div className="flex items-center">
          <button type="button" className="icon-button explorer-mobile-action" aria-label="Search files" title="Search files" onClick={onSearch}><Search size={17} /></button>
          <button type="button" className="icon-button explorer-mobile-action" aria-label="MCP registry" title="MCP registry" onClick={onMcp}><Plug size={17} /></button>
          <button type="button" className="icon-button" aria-label="New file" title="New file" onClick={() => setCreating(true)}><FilePlus2 size={17} /></button>
        </div>
      </div>
      <div className="explorer-root"><FolderOpen size={14} /> demo-workspace</div>
      <div className="side-scroll">{renderTree(tree)}</div>
      {creating && <CreateFileDialog
        onClose={() => setCreating(false)}
        onCreate={(path) => {
          setCollapsed(new Set([...collapsed].filter((folder) => !path.startsWith(folder + '/'))));
          setCreating(false);
          onEdit();
        }}
      />}
    </section>
  );
}

function CreateFileDialog({ onCreate, onClose }: { onCreate: (path: string) => void; onClose: () => void }) {
  const store = useWorkspaceStore();
  const [path, setPath] = useState('');
  const [error, setError] = useState<string>();
  return (
    <Dialog title="New file" onClose={onClose}>
      <form onSubmit={(event) => {
        event.preventDefault();
        const result = store.getState().createFile(path);
        if (result) setError(result);
        else onCreate(path.trim());
      }}>
        <label className="form-label" htmlFor="new-file-path">File path</label>
        <input id="new-file-path" autoComplete="off" spellCheck={false} placeholder="src/utils.ts" value={path} onChange={(event) => {
          setPath(event.target.value);
          setError(undefined);
        }} aria-invalid={Boolean(error)} aria-describedby={error ? 'file-path-error' : undefined} />
        {error && <p className="form-error" id="file-path-error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button className="button" type="button" onClick={onClose}>Cancel</button>
          <button className="button button-primary" type="submit">Create file</button>
        </div>
      </form>
    </Dialog>
  );
}
