'use client';

import { createContext, useContext } from 'react';
import { useStore } from 'zustand';
import type { WorkspaceStore } from './workspace-store';

export const WorkspaceContext = createContext<WorkspaceStore | null>(null);

export function useWorkspaceStore() {
  const store = useContext(WorkspaceContext);
  if (!store) throw new Error('Workspace store is unavailable.');
  return store;
}

export function useWorkspace<T>(selector: (state: ReturnType<WorkspaceStore['getState']>) => T) {
  return useStore(useWorkspaceStore(), selector);
}
