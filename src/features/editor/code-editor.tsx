'use client';

import { Compartment, EditorSelection, EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { useLayoutEffect, useRef } from 'react';
import { useWorkspace, useWorkspaceStore } from '@/stores/workspace-context';
import { editorExtensions } from './editor-extensions';
import { loadLanguage } from './language-support';
import { MobileToolbar } from './mobile-toolbar';

interface CachedEditor {
  state: EditorState;
  scrollTop: number;
  scrollLeft: number;
  configured: boolean;
}

export default function CodeEditor() {
  const store = useWorkspaceStore();
  const path = useWorkspace((state) => state.activePath);
  const reveal = useWorkspace((state) => state.reveal);
  const host = useRef<HTMLDivElement>(null);
  const current = useRef<EditorView>(null);
  const cache = useRef(new Map<string, CachedEditor>());
  const language = useRef(new Compartment());

  useLayoutEffect(() => {
    if (!path || !host.current) return;
    const filepath = path;
    const fileStates = cache.current;
    const saved = fileStates.get(filepath);
    let configured = saved?.configured ?? false;
    let disposed = false;

    function updateCursor(state: EditorState) {
      const position = state.selection.main.head;
      const line = state.doc.lineAt(position);
      store.getState().setCursor(line.number, position - line.from + 1);
    }

    const compartment = language.current;
    const state = saved?.state ?? EditorState.create({
      doc: store.getState().files.get(filepath) ?? '',
      extensions: [
        ...editorExtensions(filepath), compartment.of([]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) store.getState().editFile(filepath, update.state.doc.toString());
          if (update.docChanged || update.selectionSet) updateCursor(update.state);
        }),
      ],
    });
    const view = new EditorView({ state, parent: host.current });
    current.current = view;
    updateCursor(state);
    if (saved) {
      view.scrollDOM.scrollTop = saved.scrollTop;
      view.scrollDOM.scrollLeft = saved.scrollLeft;
    }
    if (!configured) {
      loadLanguage(filepath).then((extension) => {
        if (disposed) return;
        view.dispatch({ effects: compartment.reconfigure(extension) });
        configured = true;
      }).catch((error: unknown) => {
        if (!disposed) console.error('Unable to load language support.', error);
      });
    }

    return () => {
      disposed = true;
      fileStates.set(filepath, {
        state: view.state,
        configured,
        scrollLeft: view.scrollDOM.scrollLeft,
        scrollTop: view.scrollDOM.scrollTop,
      });
      view.destroy();
      current.current = null;
    };
  }, [path, store]);

  useLayoutEffect(() => {
    const view = current.current;
    if (!view || !reveal || reveal.path !== path) return;
    const from = Math.min(reveal.offset, view.state.doc.length);
    const to = Math.min(from + reveal.length, view.state.doc.length);
    view.dispatch({ selection: EditorSelection.range(from, to), scrollIntoView: true });
  }, [path, reveal]);

  return (
    <>
      <div className="editor-host" ref={host} hidden={!path} />
      {path && <MobileToolbar getEditor={() => current.current} />}
    </>
  );
}
