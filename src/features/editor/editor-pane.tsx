'use client';

import dynamic from 'next/dynamic';
import { ChevronRight, Ellipsis, FileCode2, X } from 'lucide-react';
import { useState } from 'react';
import { useWorkspace } from '@/stores/workspace-context';
import { FileActions, onContextKey } from '@/features/explorer/file-actions';
import { FileIcon } from '@/features/explorer/file-icon';
import { fileName, identifyFile } from './file-types';

const CodeEditor = dynamic(() => import('./code-editor'), {
  ssr: false,
  loading: () => <p className="editor-loading" role="status">Loading editor…</p>,
});

const PreviewPane = dynamic(() => import('@/features/preview/preview-pane'), {
  ssr: false,
  loading: () => <p className="editor-loading" role="status">Loading preview…</p>,
});

export type EditorMode = 'Editor' | 'Preview' | 'Split View';

export function EditorPane({ expired, mode, onMode, onFiles }: {
  expired: boolean;
  mode: EditorMode;
  onMode: (mode: EditorMode) => void;
  onFiles: () => void;
}) {
  const active = useWorkspace((state) => state.activePath);
  const hasFiles = useWorkspace((state) => state.fileIds.size > 0);
  const tabs = useWorkspace((state) => state.tabs);
  const dirty = useWorkspace((state) => state.dirty);
  const open = useWorkspace((state) => state.openFile);
  const close = useWorkspace((state) => state.closeFile);
  const preview = active ? identifyFile(active).type.preview : undefined;
  const [context, setContext] = useState<string>();
  const [mobileSide, setMobileSide] = useState<'Editor' | 'Preview'>('Editor');

  return (
    <section className="editor-pane" aria-label="Editor">
      <div className="editor-tabs" role="group" aria-label="Open files">
        {tabs.map((path) => {
          const name = fileName(path);
          const changeId = `tab-changes-${encodeURIComponent(path)}`;
          return (
            <div className="editor-tab" key={path} data-active={active === path} onContextMenu={(event) => {
              event.preventDefault();
              setContext(path);
            }}>
              <button className="editor-tab-open" type="button" title={path} aria-pressed={active === path}
                aria-describedby={dirty.has(path) ? changeId : undefined}
                onKeyDown={(event) => onContextKey(event, () => setContext(path))} onClick={() => open(path)}>
                <FileIcon path={path} /><span>{name}</span>{dirty.has(path) && <i className="dirty-dot" aria-label="Unexported changes" aria-hidden="true" />}
              </button>
              {dirty.has(path) && <span id={changeId} className="sr-only">Unexported changes</span>}
              <button className="tab-close" type="button" aria-label={`Close ${path}`} onClick={() => close(path)}><X size={14} /></button>
            </div>
          );
        })}
      </div>
      {active && <div className="editor-navigation">
        <div className="editor-breadcrumb" aria-label="Active file path">
          {active.split('/').map((part, index, parts) => (
            <span key={index}>{index > 0 && <ChevronRight size={13} />}{index === parts.length - 1 && <FileIcon path={active} size={13} />}<span>{part}</span></span>
          ))}
        </div>
        <button type="button" className="icon-button breadcrumb-actions" aria-label="Active file actions" onClick={() => setContext(active)}><Ellipsis size={17} /></button>
      </div>}
      {preview && <div className="view-modes" role="group" aria-label="Editor view mode">
        {(['Editor', 'Preview', 'Split View'] as const).map((item) => (
          <button type="button" key={item} aria-pressed={mode === item} onClick={() => { onMode(item); setMobileSide('Editor'); }}>{item}</button>
        ))}
        {mode === 'Split View' && <button type="button" className="mobile-split-toggle" onClick={() => setMobileSide(mobileSide === 'Editor' ? 'Preview' : 'Editor')}>Show {mobileSide === 'Editor' ? 'preview' : 'editor'}</button>}
      </div>}
      <div className="editor-views" data-mode={mode} data-mobile-side={mobileSide}>
        <div className="editor-source" aria-label="Source code">
          {expired ? <p className="editor-loading">Editing paused</p> : hasFiles && <CodeEditor />}
          {!active && !expired && <div className="editor-empty">
            <FileCode2 size={25} />
            <p>Open or create a file to start editing.</p>
            <button className="button" type="button" onClick={onFiles}>Show files</button>
          </div>}
        </div>
        {active && preview && mode !== 'Editor' && !expired && <PreviewPane key={active} path={active} kind={preview} />}
      </div>
      {context && !expired && <FileActions key={context} path={context} onClose={() => setContext(undefined)} />}
    </section>
  );
}
