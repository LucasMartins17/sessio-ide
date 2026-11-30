import { createStore } from 'zustand/vanilla';
import { editorDefaults, type EditorSettings } from '@/features/editor/editor-settings';
import { identifyFile, type FileTypeId } from '@/features/editor/file-types';
import { demoFiles, initialFile } from '@/features/workspace/demo-files';
import { deadlineFrom, defaultSessionMinutes, extensionMinutes, maxSessionMinutes, recoveryMs, type SessionMinutes } from '@/features/session/session-clock';
import { editTree, inSubtree, initialTree, maxFileUnits, maxWorkspaceUnits, workspaceSize, type TreeChange, type WorkspaceTree } from '@/lib/workspace-files';

export type RevealRequest = { path: string; offset: number; length: number };

interface WorkspaceState extends WorkspaceTree {
  name: string;
  settings: EditorSettings;
  updateSettings: (patch: Partial<EditorSettings>) => void;
  fileIds: ReadonlyMap<string, number>;
  languageOverrides: ReadonlyMap<string, FileTypeId>;
  size: number;
  tabs: string[];
  activePath: string | null;
  dirty: ReadonlySet<string>;
  baseline: WorkspaceTree;
  expiredExport: WorkspaceTree | null;
  recoveryUntil: number | null;
  recoveryDirty: boolean;
  cursor: { line: number; column: number };
  reveal: RevealRequest | null;
  duration: SessionMinutes;
  expiresAt: number | null;
  openFile: (path: string, reveal?: RevealRequest) => void;
  closeFile: (path: string) => void;
  closeOtherFiles: (path: string) => void;
  createFile: (path: string) => string | undefined;
  changeTree: (change: TreeChange) => string | undefined;
  editFile: (path: string, content: string) => void;
  setLanguage: (path: string, mode: FileTypeId | null) => void;
  markFileExported: (path: string, content: string) => void;
  markExported: (snapshot: WorkspaceTree) => void;
  setCursor: (line: number, column: number) => void;
  startSession: (duration: SessionMinutes) => void;
  extendSession: () => void;
  expireSession: (deadline: number) => void;
  clearSession: () => void;
}

export function sessionIsActive(expiresAt: number | null) {
  return expiresAt !== null && expiresAt > Date.now();
}

function changesSince(tree: WorkspaceTree, baseline: WorkspaceTree) {
  const changes = new Set<string>();
  for (const [path, content] of tree.files) if (baseline.files.get(path) !== content) changes.add(path);
  for (const path of baseline.files.keys()) if (!tree.files.has(path)) changes.add(path);
  for (const path of tree.folders) if (!baseline.folders.has(path)) changes.add(path);
  for (const path of baseline.folders) if (!tree.folders.has(path)) changes.add(path);
  return changes;
}

export function hasUnexported(state: WorkspaceState) {
  return state.dirty.size > 0 || state.recoveryDirty;
}

function emptyWorkspace() {
  const tree = initialTree(new Map());
  return {
    ...tree, size: 0, fileIds: new Map(), languageOverrides: new Map(), tabs: [], activePath: null,
    dirty: new Set<string>(), baseline: tree, cursor: { line: 1, column: 1 }, reveal: null,
  };
}

export type WorkspaceSetup = { name: string; files: Record<string, string>; duration: SessionMinutes };
const demo: WorkspaceSetup = { name: 'demo-workspace', files: demoFiles, duration: defaultSessionMinutes };

export function createWorkspaceStore(setup: WorkspaceSetup = demo) {
  const tree = initialTree(new Map(Object.entries(setup.files)));
  const first = tree.files.has(initialFile) ? initialFile : tree.files.keys().next().value ?? null;
  let nextFileId = 0;
  return createStore<WorkspaceState>((set, get) => ({
    ...tree,
    name: setup.name,
    settings: editorDefaults,
    updateSettings: (patch) => set((state) => ({ settings: { ...state.settings, ...patch } })),
    size: workspaceSize(tree.files),
    fileIds: new Map([...tree.files.keys()].map((path) => [path, nextFileId++])),
    languageOverrides: new Map(),
    tabs: first ? [first] : [],
    activePath: first,
    dirty: new Set(),
    baseline: tree,
    expiredExport: null,
    recoveryUntil: null,
    recoveryDirty: false,
    cursor: { line: 1, column: 1 },
    reveal: null,
    duration: setup.duration,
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
    closeOtherFiles: (path) => set((state) => state.tabs.includes(path)
      ? { tabs: [path], activePath: path, reveal: null } : state),
    createFile: (path) => get().changeTree({ type: 'files', entries: [[path.trim(), '']] }),
    changeTree: (change) => {
      const state = get();
      if (!sessionIsActive(state.expiresAt)) return 'The local session has ended.';
      const updated = editTree(state, change);
      if (typeof updated === 'string') return updated;
      if (updated === state) return;
      const fileIds = new Map<string, number>();
      const languageOverrides = new Map<string, FileTypeId>();
      const relocate = (path: string) => change.type === 'move' && inSubtree(path, change.path)
        ? change.destination + path.slice(change.path.length) : path;
      for (const [oldPath, id] of state.fileIds) {
        const newPath = relocate(oldPath);
        if (!updated.files.has(newPath)) continue;
        fileIds.set(newPath, id);
        const mode = state.languageOverrides.get(oldPath);
        if (mode && identifyFile(oldPath).type.id === identifyFile(newPath).type.id) languageOverrides.set(newPath, mode);
      }
      for (const path of updated.files.keys()) if (!fileIds.has(path)) fileIds.set(path, nextFileId++);
      const tabs = state.tabs.map(relocate).filter((path) => updated.files.has(path));
      const added = change.type === 'files' ? change.entries[0]?.[0] : change.type === 'duplicate' ? change.destination : undefined;
      const prior = state.activePath ? relocate(state.activePath) : null;
      const activePath = added && updated.files.has(added) ? added
        : prior && updated.files.has(prior) ? prior : tabs.at(-1) ?? null;
      if (activePath && !tabs.includes(activePath)) tabs.push(activePath);
      set({
        ...updated,
        size: workspaceSize(updated.files),
        fileIds, languageOverrides, activePath, tabs,
        dirty: changesSince(updated, state.baseline),
        reveal: null,
      });
    },
    editFile: (path, content) => set((state) => {
      if (!sessionIsActive(state.expiresAt) || !state.files.has(path) || state.files.get(path) === content || content.includes('\0')) return state;
      const size = state.size + content.length - (state.files.get(path)?.length ?? 0);
      if (content.length > maxFileUnits || size > maxWorkspaceUnits) return state;
      const isDirty = content !== state.baseline.files.get(path);
      let dirty = state.dirty;
      if (isDirty !== state.dirty.has(path)) {
        const updated = new Set(state.dirty);
        if (isDirty) updated.add(path);
        else updated.delete(path);
        dirty = updated;
      }
      return { files: new Map(state.files).set(path, content), size, dirty };
    }),
    setLanguage: (path, mode) => set((state) => {
      if (!sessionIsActive(state.expiresAt) || !state.files.has(path)) return state;
      const languageOverrides = new Map(state.languageOverrides);
      if (mode) languageOverrides.set(path, mode);
      else languageOverrides.delete(path);
      return { languageOverrides };
    }),
    markFileExported: (path, content) => set((state) => {
      if (!sessionIsActive(state.expiresAt) || state.files.get(path) !== content) return state;
      const baseline = { ...state.baseline, files: new Map(state.baseline.files).set(path, content) };
      const dirty = new Set(state.dirty);
      dirty.delete(path);
      return { baseline, dirty };
    }),
    markExported: (snapshot) => set((state) => {
      if (state.expiredExport) return state.expiredExport === snapshot ? { expiredExport: null, recoveryDirty: false } : state;
      return sessionIsActive(state.expiresAt) ? { baseline: snapshot, dirty: changesSince(state, snapshot) } : state;
    }),
    setCursor: (line, column) => set((state) =>
      state.cursor.line === line && state.cursor.column === column ? state : { cursor: { line, column } },
    ),
    startSession: (duration) => set((state) => state.expiresAt === null || sessionIsActive(state.expiresAt)
      ? { duration, expiresAt: deadlineFrom(Date.now(), duration) } : state),
    extendSession: () => set((state) => {
      const now = Date.now();
      if (state.expiresAt === null || state.expiresAt <= now) return state;
      return { expiresAt: Math.max(state.expiresAt, Math.min(state.expiresAt + extensionMinutes * 60_000, deadlineFrom(now, maxSessionMinutes))) };
    }),
    expireSession: (deadline) => set((state) => {
      const now = Date.now();
      if (state.expiresAt !== deadline || now < deadline || state.recoveryUntil !== null) return state;
      const recoveryUntil = deadline + recoveryMs;
      const recoverable = now < recoveryUntil && (state.files.size > 0 || state.folders.size > 0);
      return {
        ...emptyWorkspace(), recoveryUntil,
        expiredExport: recoverable ? { files: state.files, folders: state.folders } : null,
        recoveryDirty: recoverable && state.dirty.size > 0,
      };
    }),
    clearSession: () => set({ ...emptyWorkspace(), name: '', settings: editorDefaults, duration: defaultSessionMinutes, expiresAt: null, expiredExport: null, recoveryUntil: null, recoveryDirty: false }),
  }));
}

export type WorkspaceStore = ReturnType<typeof createWorkspaceStore>;
