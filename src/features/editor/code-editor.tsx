'use client';

import { Compartment, EditorSelection, EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { maxFileUnits, maxWorkspaceUnits } from '@/lib/workspace-files';
import { useWorkspace, useWorkspaceStore } from '@/stores/workspace-context';
import { documentExtensions, editorExtensions } from './editor-extensions';
import { fileTypes, identifyFile } from './file-types';
import { MobileToolbar } from './mobile-toolbar';

interface CachedEditor {
  state: EditorState;
  scrollTop: number;
  scrollLeft: number;
  syntax: string | null;
}

export default function CodeEditor() {
  const store = useWorkspaceStore();
  const path = useWorkspace((state) => state.activePath);
  const mode = useWorkspace((state) => state.activePath ? state.languageOverrides.get(state.activePath) : undefined);
  const reveal = useWorkspace((state) => state.reveal);
  const host = useRef<HTMLDivElement>(null);
  const current = useRef<EditorView>(null);
  const cache = useRef(new Map<number, CachedEditor>());
  const language = useRef(new Compartment());
  const context = useRef(new Compartment());
  const [limitReached, setLimitReached] = useState<string>();
  const type = mode ? fileTypes[mode] : identifyFile(path ?? '').type;

  useEffect(() => store.subscribe((next, previous) => {
    if (next.fileIds === previous.fileIds) return;
    const ids = new Set(next.fileIds.values());
    for (const id of cache.current.keys()) if (!ids.has(id)) cache.current.delete(id);
  }), [store]);

  useLayoutEffect(() => {
    if (!path || !host.current) return;
    const filepath = path;
    const id = store.getState().fileIds.get(filepath);
    if (id === undefined) return;
    const fileStates = cache.current;
    const saved = fileStates.get(id);
    const syntaxKey = `${type.id}:${/\.[jt]sx$/i.test(filepath)}`;
    let syntax = saved?.syntax === syntaxKey ? syntaxKey : null;
    let disposed = false;

    function updateCursor(state: EditorState) {
      const position = state.selection.main.head;
      const line = state.doc.lineAt(position);
      store.getState().setCursor(line.number, position - line.from + 1);
    }

    const compartment = language.current;
    const documentContext = context.current;
    const extensions = [
      ...documentExtensions(filepath, type),
      EditorState.changeFilter.of((transaction) => {
        if (!transaction.docChanged) return true;
        const length = transaction.newDoc.length;
        const { size, files } = store.getState();
        const allowed = length <= maxFileUnits && size + length - (files.get(filepath)?.length ?? 0) <= maxWorkspaceUnits;
        setLimitReached(allowed ? undefined : filepath);
        return allowed;
      }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) store.getState().editFile(filepath, update.state.doc.toString());
        if (update.docChanged || update.selectionSet) updateCursor(update.state);
      }),
    ];
    const state = saved ? saved.state.update({
      effects: [
        documentContext.reconfigure(extensions),
        ...(syntax ? [] : [compartment.reconfigure([])]),
      ],
    }).state : EditorState.create({
      doc: store.getState().files.get(filepath) ?? '',
      extensions: [...editorExtensions, documentContext.of(extensions), compartment.of([])],
    });
    const view = new EditorView({ state, parent: host.current });
    current.current = view;
    updateCursor(state);
    if (saved) {
      view.scrollDOM.scrollTop = saved.scrollTop;
      view.scrollDOM.scrollLeft = saved.scrollLeft;
    }
    if (!syntax && type.load) {
      type.load(filepath).then((extension) => {
        if (disposed) return;
        view.dispatch({ effects: compartment.reconfigure(extension) });
        syntax = syntaxKey;
      }).catch((error: unknown) => {
        if (!disposed) console.error('Unable to load language support.', error);
      });
    }

    return () => {
      disposed = true;
      if ([...store.getState().fileIds.values()].includes(id)) fileStates.set(id, {
        state: view.state,
        syntax,
        scrollLeft: view.scrollDOM.scrollLeft,
        scrollTop: view.scrollDOM.scrollTop,
      });
      view.destroy();
      current.current = null;
    };
  }, [path, store, type]);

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
      {path && limitReached === path && <p className="editor-limit" role="status">Edit exceeds the file or workspace size limit.</p>}
      {path && <MobileToolbar key={path} getEditor={() => current.current} language={type.id} />}
    </>
  );
}
