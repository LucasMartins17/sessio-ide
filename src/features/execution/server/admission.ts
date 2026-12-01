import { boundedFetch, supabaseConfig } from '@/features/auth/server/supabase';
import type { Identity } from '@/features/auth/server/supabase';
import type { RuntimeDefinition } from '../contracts';

export type AdmissionState = 'ready' | 'disabled' | 'sign-in' | 'denied' | 'missing' | 'expired' |
  'invalid' | 'duplicate' | 'user-quota' | 'global-quota' | 'monthly-quota' | 'rate' | 'busy' | 'unavailable';
type Access = { state: AdmissionState; remaining?: number };
type Reservation = { state: AdmissionState; job?: string };
type Dispatch = { dispatchUntil: string; expiresAt: string };

export interface Admission {
  access(identity: Identity): Promise<Access>;
  open(identity: Identity, workspace: string, seconds: number): Promise<{ state: AdmissionState; expiresAt?: string }>;
  check(identity: Identity, workspace: string): Promise<AdmissionState>;
  reserve(identity: Identity, workspace: string, request: string, runtime: RuntimeDefinition['id']): Promise<Reservation>;
  dispatch(job: string): Promise<Dispatch | null>;
  active(job: string): Promise<boolean>;
  cancel(identity: Identity, workspace: string, request: string): Promise<boolean>;
  close(identity: Identity, workspace: string): Promise<void>;
  revoke(identity: Identity): Promise<void>;
  finish(job: string, outcome: string, clean: boolean): Promise<void>;
  reconcile(): Promise<string[]>;
  confirm(job: string): Promise<void>;
}

export function databaseAdmission(): Admission {
  const config = supabaseConfig();
  const secret = process.env.SUPABASE_SECRET_KEY;
  async function rpc<T>(method: string, body: Record<string, string | number | boolean | null> = {}): Promise<T> {
    if (!config || !secret?.startsWith('sb_secret_')) throw new Error('Execution database unavailable.');
    const response = await boundedFetch(`${config.url}/rest/v1/rpc/sessio_${method}`, {
      method: 'POST', headers: { apikey: secret, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }, 2500);
    if (!response.ok) throw new Error('Execution database unavailable.');
    return (response.status === 204 ? undefined : await response.json()) as T;
  }
  const owner = (identity: Identity) => ({ p_user: identity.userId, p_auth: identity.authSession });
  return {
    access: (identity) => rpc('execution_access', owner(identity)),
    open: (identity, p_workspace, p_seconds) => rpc('open_workspace', { ...owner(identity), p_workspace, p_seconds }),
    check: (identity, p_workspace) => rpc('check_workspace', { ...owner(identity), p_workspace }),
    reserve: (identity, p_workspace, p_request, p_runtime) =>
      rpc('reserve_execution', { ...owner(identity), p_workspace, p_request, p_runtime }),
    dispatch: (p_job) => rpc('dispatch_execution', { p_job }),
    active: (p_job) => rpc('execution_active', { p_job }),
    cancel: (identity, p_workspace, p_request) => rpc('cancel_execution', { ...owner(identity), p_workspace, p_request }),
    close: (identity, p_workspace) => rpc('close_workspace', { ...owner(identity), p_workspace }),
    revoke: (identity) => rpc('revoke_auth_session', owner(identity)),
    finish: (p_job, p_outcome, p_clean) => rpc('finish_execution', { p_job, p_outcome, p_clean }),
    reconcile: () => rpc('reconcile_executions'),
    confirm: (p_job) => rpc('confirm_cleanup', { p_job }),
  };
}
