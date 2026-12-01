import { useEffect, useRef, useState } from 'react';
import type { WorkspaceAccount } from '@/features/auth/use-account';
import { useWorkspaceStore } from '@/stores/workspace-context';
import { sessionIsActive } from '@/stores/workspace-store';
import { executionStreamType, type ExecutionPhase, type ExecutionResult } from './contracts';
import { readExecutionStream } from './read-execution-stream';

export type OutputEntry = { kind: 'notice'; title: string; detail: string; tone: 'info' | 'success' | 'warning' | 'error' }
  | { kind: 'execution'; result: ExecutionResult };

type Job = { id: string; controller: AbortController; token: string; workspace?: string; sent: boolean; stopping: boolean };
type RemoteWorkspace = { id: string; owner: string; registered: boolean };

async function requestStop(job: Job) {
  if (!job.sent) return false;
  try {
    const response = await fetch('/api/execution', {
      method: 'DELETE', keepalive: true, redirect: 'error',
      signal: AbortSignal.timeout(3000),
      headers: {
        'X-Sessio-Execution': job.id,
        ...(job.workspace ? { 'X-Sessio-Workspace': job.workspace } : { Authorization: `Bearer ${job.token}` }),
      },
    });
    return response.ok;
  } catch { return false; }
}

async function closeRemoteWorkspace(workspace: string) {
  try {
    const response = await fetch('/api/execution/workspace', {
      method: 'DELETE', keepalive: true, redirect: 'error', signal: AbortSignal.timeout(3000),
      headers: { 'X-Sessio-Workspace': workspace },
    });
    return response.ok;
  } catch { return false; }
}

export function useWorkspaceExecution(account: WorkspaceAccount, onAccountRequired: () => void) {
  const store = useWorkspaceStore();
  const current = useRef<Job>(null);
  const token = useRef('');
  const remote = useRef<RemoteWorkspace>(null);
  const sessionStop = useRef<Promise<unknown>>(null);
  const [phase, setPhase] = useState<ExecutionPhase | 'checking' | null>(null);
  const [stopping, setStopping] = useState(false);
  const [authorizationPath, setAuthorizationPath] = useState<string>();
  const [entry, setEntry] = useState<OutputEntry | null>(null);
  const [outputOwner, setOutputOwner] = useState<string>();
  const [remoteExpiry, setRemoteExpiry] = useState<{ owner: string; date: string }>();

  useEffect(() => {
    function discard() {
      const job = current.current;
      current.current = null;
      token.current = '';
      const workspace = remote.current;
      remote.current = null;
      if (workspace) sessionStop.current = closeRemoteWorkspace(workspace.id);
      if (job?.workspace) job.controller.abort();
      else if (job) sessionStop.current = requestStop(job).finally(() => job.controller.abort());
    }
    const unsubscribe = store.subscribe((next) => {
      if (sessionIsActive(next.expiresAt)) return;
      discard();
      setPhase(null);
      setStopping(false);
      setAuthorizationPath(undefined);
      setEntry(null);
      setRemoteExpiry(undefined);
    });
    return () => { unsubscribe(); discard(); };
  }, [store]);

  function notice(title: string, detail: string, tone: 'info' | 'success' | 'warning' | 'error' = 'info') {
    setOutputOwner(undefined);
    setEntry({ kind: 'notice', title, detail, tone });
  }

  const owner = account.status?.user?.id;
  const signedOut = account.status?.state === 'guest';
  if (signedOut || owner) {
    if (outputOwner && outputOwner !== owner) {
      setEntry(null);
      setOutputOwner(undefined);
    }
    if (remoteExpiry && remoteExpiry.owner !== owner) setRemoteExpiry(undefined);
  }
  useEffect(() => {
    const workspace = remote.current;
    if (!workspace || (!signedOut && (!owner || owner === workspace.owner))) return;
    remote.current = null;
    const job = current.current;
    if (job?.workspace === workspace.id) job.controller.abort();
  }, [owner, signedOut]);

  async function run(path: string, providedToken = token.current) {
    const { expiresAt, files } = store.getState();
    const source = files.get(path);
    if (current.current || !sessionIsActive(expiresAt) || source === undefined) return;
    const local = account.status?.remote !== 'ready' && location.protocol === 'http:' &&
      ['localhost', '127.0.0.1'].includes(location.hostname);
    let authorized: RemoteWorkspace | undefined;
    if (!local) {
      if (account.status?.state !== 'signed-in' || !owner) {
        onAccountRequired();
        void account.refresh();
        return;
      }
      if (account.status.remote !== 'ready') {
        onAccountRequired();
        void account.refresh();
        return;
      }
      if (remote.current?.owner !== owner) remote.current = { id: crypto.randomUUID(), owner, registered: false };
      authorized = remote.current;
    }
    const job: Job = {
      id: crypto.randomUUID(), controller: new AbortController(), token: providedToken,
      workspace: authorized?.id, sent: false, stopping: false,
    };
    current.current = job;
    setEntry(null);
    setPhase('checking');
    setAuthorizationPath(undefined);
    try {
      const signal = AbortSignal.any([job.controller.signal, AbortSignal.timeout(60_000)]);
      const upload = authorized || providedToken;
      const headers = new Headers({ Accept: executionStreamType });
      if (authorized) {
        headers.set('X-Sessio-Workspace', authorized.id);
        if (!authorized.registered) {
          const seconds = Math.max(1, Math.min(28_800, Math.floor(((expiresAt ?? 0) - Date.now()) / 1000)));
          const opened = await fetch('/api/execution/workspace', {
            method: 'POST', redirect: 'error', signal,
            headers: { 'X-Sessio-Workspace': authorized.id, 'X-Sessio-Workspace-Seconds': String(seconds) },
          });
          if (!opened.ok) {
            if (opened.status === 401) onAccountRequired();
            const data = await opened.json().catch(() => ({}));
            signal.throwIfAborted();
            notice('Execution unavailable', data.error ?? 'The remote workspace could not be opened.', 'warning');
            return;
          }
          const openedSession: { expiresAt?: string } = await opened.json();
          if (!openedSession.expiresAt || !Number.isFinite(Date.parse(openedSession.expiresAt))) throw new Error();
          signal.throwIfAborted();
          remote.current = { ...authorized, registered: true };
          setRemoteExpiry({ owner: authorized.owner, date: openedSession.expiresAt });
        }
      } else if (providedToken) headers.set('Authorization', `Bearer ${providedToken}`);
      if (upload) {
        headers.set('Content-Type', 'application/json');
        headers.set('X-Sessio-Execution', job.id);
      } else headers.set('X-Sessio-Probe', '1');
      job.sent = Boolean(upload);
      const response = await fetch('/api/execution', {
        method: 'POST', signal, redirect: 'error', headers,
        body: upload ? JSON.stringify({ id: job.id, path, source }) : undefined,
      });
      if (current.current !== job || !sessionIsActive(store.getState().expiresAt)) return;
      if (authorized && !response.ok) {
        const data = await response.json().catch(() => ({}));
        if (current.current !== job || !sessionIsActive(store.getState().expiresAt)) return;
        notice('Execution unavailable', data.error ?? 'The remote sandbox request failed.', 'warning');
        if (response.status === 401) onAccountRequired();
      } else if (response.status === 401) {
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
        setOutputOwner(authorized?.owner);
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
        if (authorized) void account.refresh();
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
    if (job.sent) notice('Stop requested', 'The connection was closed. A sandbox that was started has a service-side deadline.', 'warning');
    else notice('Request cancelled', 'The sandbox availability check was cancelled.');
  }

  return {
    entry: outputOwner && outputOwner !== owner ? null : entry, phase, running: phase !== null, stopping, authorizationPath, run, stop, notice,
    remoteExpiresAt: remoteExpiry?.owner === owner ? remoteExpiry?.date : undefined,
    waitForSessionStop: () => sessionStop.current,
    clear: () => setEntry(null), dismissAuthorization: () => setAuthorizationPath(undefined),
  };
}
