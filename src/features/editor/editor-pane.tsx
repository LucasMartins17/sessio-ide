'use client';

import dynamic from 'next/dynamic';
import { ChevronRight, FileCode2, X } from 'lucide-react';
import { useWorkspace } from '@/stores/workspace-context';
import { FileIcon } from '@/features/explorer/file-icon';

const CodeEditor = dynamic(() => import('./code-editor'), {
  ssr: false,
  loading: () => <p className="editor-loading" role="status">Loading editor…</p>,
});

export const fileName = (path: string) => path.split('/').pop() ?? path;

export function EditorPane({ expired }: { expired: boolean }) {
  const active = useWorkspace((state) => state.activePath);
  const tabs = useWorkspace((state) => state.tabs);
  const dirty = useWorkspace((state) => state.dirty);
  const open = useWorkspace((state) => state.openFile);
  const close = useWorkspace((state) => state.closeFile);

  return (
    <section className="editor-pane" aria-label="Editor">
      <div className="editor-tabs" role="group" aria-label="Open files">
        {tabs.map((path) => {
          const name = fileName(path);
          return (
            <div className="editor-tab" key={path} data-active={active === path}>
              <button className="editor-tab-open" type="button" title={path} aria-pressed={active === path} onClick={() => open(path)}>
                <FileIcon path={path} /><span>{name}</span>{dirty.has(path) && <i className="dirty-dot" aria-label="Unexported changes" />}
              </button>
              <button className="tab-close" type="button" aria-label={`Close ${path}`} onClick={() => close(path)}><X size={14} /></button>
            </div>
          );
        })}
      </div>
      {active && <div className="editor-breadcrumb" aria-label="Active file path">
        {active.split('/').map((part, index, parts) => (
          <span key={index}>{index > 0 && <ChevronRight size={13} />}{index === parts.length - 1 && <FileIcon path={active} size={13} />}<span>{part}</span></span>
        ))}
      </div>}
      {expired ? <p className="editor-loading">Editing paused</p> : <CodeEditor />}
      {!active && !expired && <div className="editor-empty"><FileCode2 size={25} /><p>Open a file from the Explorer to start editing.</p></div>}
    </section>
  );
}
