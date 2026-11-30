import { useEffect, useRef, useState } from 'react';
import { useWorkspaceStore } from '@/stores/workspace-context';
import { sessionIsActive } from '@/stores/workspace-store';
import type { ExecutionResult } from './contracts';

export type OutputEntry = { kind: 'notice'; title: string; detail: string; tone: 'info' | 'success' | 'warning' | 'error' }
  | { kind: 'execution'; result: ExecutionResult };

type Job = { id: string; controller: AbortController; token: string; submitted: boolean };

async function requestStop(job: Job) {
  if (!job.submitted) return false;
  try {
    const response = await fetch('/api/execution', {
      method: 'DELETE', keepalive: true,
      signal: AbortSignal.timeout(3000),
      headers: { Authorization: `Bearer ${job.token}`, 'X-Sessio-Execution': job.id },
    });
    return response.ok;
  } catch { return false; }
}

export function useWorkspaceExecution() {
  const store = useWorkspaceStore();
  const current = useRef<Job>(null);
  const token = useRef('');
  const [running, setRunning] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [authorizationPath, setAuthorizationPath] = useState<string>();
  const [entry, setEntry] = useState<OutputEntry | null>(null);

  useEffect(() => {
    function discard() {
      const job = current.current;
      current.current = null;
      token.current = '';
      if (job) {
        void requestStop(job);
        job.controller.abort();
      }
    }
    const unsubscribe = store.subscribe((next) => {
      if (sessionIsActive(next.expiresAt)) return;
      discard();
      setRunning(false);
      setStopping(false);
      setAuthorizationPath(undefined);
      setEntry(null);
    });
    return () => { unsubscribe(); discard(); };
  }, [store]);

  function notice(title: string, detail: string, tone: 'info' | 'success' | 'warning' | 'error' = 'info') {
    setEntry({ kind: 'notice', title, detail, tone });
  }

  async function run(path: string, providedToken = token.current) {
    const { expiresAt, files } = store.getState();
    const source = files.get(path);
    if (current.current || !sessionIsActive(expiresAt) || source === undefined) return;
    if (location.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(location.hostname)) {
      notice('No execution output', 'Remote execution is disabled here. An authorized local sandbox is required.', 'warning');
      return;
    }
    const job: Job = { id: crypto.randomUUID(), controller: new AbortController(), token: providedToken, submitted: Boolean(providedToken) };
    current.current = job;
    setEntry(null);
    setRunning(true);
    setAuthorizationPath(undefined);
    try {
      const headers = { Authorization: `Bearer ${providedToken}` };
      const response = await fetch('/api/execution', {
        method: 'POST', signal: job.controller.signal,
        headers: providedToken ? { ...headers, 'Content-Type': 'application/json' } : { 'X-Sessio-Probe': '1' },
        body: providedToken ? JSON.stringify({ id: job.id, path, source }) : undefined,
      });
      if (current.current !== job || !sessionIsActive(store.getState().expiresAt)) return;
      if (response.status === 401) {
        token.current = '';
        setAuthorizationPath(path);
        notice('Private sandbox access', 'Enter the local development token to authorize this run.');
      } else if (response.status === 404 || response.status === 403) {
        notice('No execution output', 'Remote execution is disabled here. An authorized local sandbox is required.', 'warning');
      } else if (!response.ok) {
        const data = await response.json() as { error?: string };
        if (current.current === job && sessionIsActive(store.getState().expiresAt)) notice('Execution unavailable', data.error ?? 'The sandbox request failed.', 'error');
      } else {
        const result = await response.json() as ExecutionResult;
        if (current.current !== job || !sessionIsActive(store.getState().expiresAt)) return;
        token.current = providedToken;
        setEntry({ kind: 'execution', result });
      }
    } catch {
      if (current.current === job && sessionIsActive(store.getState().expiresAt)) notice('Execution unavailable', 'Unable to complete the sandbox request.', 'error');
    } finally {
      if (current.current === job) {
        current.current = null;
        setRunning(false);
        setStopping(false);
      }
    }
  }

  async function stop() {
    const job = current.current;
    if (!job || stopping) return;
    setStopping(true);
    if (await requestStop(job) || current.current !== job) return;
    current.current = null;
    job.controller.abort();
    setRunning(false);
    setStopping(false);
    notice('Stop requested', 'The connection was closed. A sandbox that was started has a service-side deadline.', 'warning');
  }

  return {
    entry, running, stopping, authorizationPath, run, stop, notice,
    clear: () => setEntry(null), dismissAuthorization: () => setAuthorizationPath(undefined),
  };
}
