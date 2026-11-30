import { useEffect, useRef, useState } from 'react';
import { useWorkspaceStore } from '@/stores/workspace-context';
import { sessionIsActive } from '@/stores/workspace-store';
import { executionStreamType, type ExecutionPhase, type ExecutionResult } from './contracts';
import { readExecutionStream } from './read-execution-stream';

export type OutputEntry = { kind: 'notice'; title: string; detail: string; tone: 'info' | 'success' | 'warning' | 'error' }
  | { kind: 'execution'; result: ExecutionResult };

type Job = { id: string; controller: AbortController; token: string; stopping: boolean };

async function requestStop(job: Job) {
  if (!job.token) return false;
  try {
    const response = await fetch('/api/execution', {
      method: 'DELETE', keepalive: true, redirect: 'error',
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
  const sessionStop = useRef<Promise<boolean>>(null);
  const [phase, setPhase] = useState<ExecutionPhase | 'checking' | null>(null);
  const [stopping, setStopping] = useState(false);
  const [authorizationPath, setAuthorizationPath] = useState<string>();
  const [entry, setEntry] = useState<OutputEntry | null>(null);

  useEffect(() => {
    function discard() {
      const job = current.current;
      current.current = null;
      token.current = '';
      if (job) {
        sessionStop.current = requestStop(job).finally(() => job.controller.abort());
      }
    }
    const unsubscribe = store.subscribe((next) => {
      if (sessionIsActive(next.expiresAt)) return;
      discard();
      setPhase(null);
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
    const job: Job = { id: crypto.randomUUID(), controller: new AbortController(), token: providedToken, stopping: false };
    current.current = job;
    setEntry(null);
    setPhase('checking');
    setAuthorizationPath(undefined);
    try {
      const response = await fetch('/api/execution', {
        method: 'POST', signal: AbortSignal.any([job.controller.signal, AbortSignal.timeout(60_000)]),
        redirect: 'error',
        headers: providedToken ? {
          Authorization: `Bearer ${providedToken}`, 'Content-Type': 'application/json',
          'X-Sessio-Execution': job.id, Accept: executionStreamType,
        } : { 'X-Sessio-Probe': '1' },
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
        notice('Execution unavailable', response.status === 429 ? 'Wait for the current sandbox to finish and try again.'
          : response.status === 400 || response.status === 413 ? 'The selected file could not be accepted.'
          : 'The sandbox request failed.', 'error');
      } else {
        const result = await readExecutionStream(response, job.id, (nextPhase) => {
          if (current.current === job && sessionIsActive(store.getState().expiresAt)) setPhase(nextPhase);
        });
        if (current.current !== job || !sessionIsActive(store.getState().expiresAt)) return;
        token.current = providedToken;
        setEntry({ kind: 'execution', result });
      }
    } catch {
      if (current.current === job && sessionIsActive(store.getState().expiresAt)) {
        void requestStop(job);
        notice('Execution unavailable', 'Unable to complete the sandbox request.', 'error');
      }
    } finally {
      if (current.current === job) {
        current.current = null;
        setPhase(null);
        setStopping(false);
      }
    }
  }

  async function stop() {
    const job = current.current;
    if (!job || job.stopping || phase === 'cleaning-up') return;
    job.stopping = true;
    setStopping(true);
    if (await requestStop(job) || current.current !== job) return;
    current.current = null;
    job.controller.abort();
    setPhase(null);
    setStopping(false);
    if (job.token) notice('Stop requested', 'The connection was closed. A sandbox that was started has a service-side deadline.', 'warning');
    else notice('Request cancelled', 'The sandbox availability check was cancelled.');
  }

  return {
    entry, phase, running: phase !== null, stopping, authorizationPath, run, stop, notice,
    waitForSessionStop: () => sessionStop.current,
    clear: () => setEntry(null), dismissAuthorization: () => setAuthorizationPath(undefined),
  };
}
