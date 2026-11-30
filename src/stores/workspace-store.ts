import { createStore } from 'zustand/vanilla';
import { demoFiles, initialFile } from '@/features/workspace/demo-files';
import { deadlineFrom, defaultSessionMinutes, type SessionMinutes } from '@/features/session/session-clock';
import { validateFilePath, writeFile, type WorkspaceFiles } from '@/lib/workspace-files';

export type RevealRequest = { path: string; offset: number; length: number };

interface WorkspaceState {
  files: WorkspaceFiles;
  tabs: string[];
  activePath: string | null;
  dirty: ReadonlySet<string>;
  baseline: WorkspaceFiles;
  cursor: { line: number; column: number };
  reveal: RevealRequest | null;
  duration: SessionMinutes;
  expiresAt: number | null;
  openFile: (path: string, reveal?: RevealRequest) => void;
  closeFile: (path: string) => void;
  createFile: (path: string) => string | undefined;
  editFile: (path: string, content: string) => void;
  markExported: () => void;
  setCursor: (line: number, column: number) => void;
  startSession: (duration: SessionMinutes) => void;
  clearSession: () => void;
}

function sessionIsActive(expiresAt: number | null) {
  return expiresAt !== null && expiresAt > Date.now();
}

export function createWorkspaceStore() {
  const files = new Map(Object.entries(demoFiles));
  return createStore<WorkspaceState>((set, get) => ({
    files,
    tabs: [initialFile],
    activePath: initialFile,
    dirty: new Set(),
    baseline: files,
    cursor: { line: 1, column: 1 },
    reveal: null,
    duration: defaultSessionMinutes,
    expiresAt: null,
    openFile: (path, reveal) => set((state) => {
      if (!state.files.has(path)) return state;
      return {
        activePath: path,
        tabs: state.tabs.includes(path) ? state.tabs : [...state.tabs, path],
        reveal: reveal ?? null,
      };
    }),
    closeFile: (path) => set((state) => {
      const index = state.tabs.indexOf(path);
      if (index < 0) return state;
      const tabs = state.tabs.filter((tab) => tab !== path);
      return {
        tabs,
        activePath: state.activePath === path ? (tabs[Math.max(0, index - 1)] ?? null) : state.activePath,
        reveal: state.reveal?.path === path ? null : state.reveal,
      };
    }),
    createFile: (input) => {
      const state = get();
      if (!sessionIsActive(state.expiresAt)) return 'The local session has ended.';
      const path = input.trim();
      const error = validateFilePath(path, state.files);
      if (error) return error;
      set({
        files: writeFile(state.files, path, ''),
        activePath: path,
        tabs: [...state.tabs, path],
        dirty: new Set(state.dirty).add(path),
        reveal: null,
      });
    },
    editFile: (path, content) => set((state) => {
      if (!sessionIsActive(state.expiresAt) || !state.files.has(path) || state.files.get(path) === content) return state;
      const isDirty = content !== state.baseline.get(path);
      let dirty = state.dirty;
      if (isDirty !== state.dirty.has(path)) {
        const updated = new Set(state.dirty);
        if (isDirty) updated.add(path);
        else updated.delete(path);
        dirty = updated;
      }
      return { files: writeFile(state.files, path, content), dirty };
    }),
    markExported: () => set((state) => ({ baseline: state.files, dirty: new Set() })),
    setCursor: (line, column) => set((state) =>
      state.cursor.line === line && state.cursor.column === column ? state : { cursor: { line, column } },
    ),
    startSession: (duration) => set({ duration, expiresAt: deadlineFrom(Date.now(), duration) }),
    clearSession: () => set({
      files: new Map(),
      tabs: [],
      activePath: null,
      dirty: new Set(),
      baseline: new Map(),
      cursor: { line: 1, column: 1 },
      reveal: null,
      expiresAt: null,
    }),
  }));
}

export type WorkspaceStore = ReturnType<typeof createWorkspaceStore>;
