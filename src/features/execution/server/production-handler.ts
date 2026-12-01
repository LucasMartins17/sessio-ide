import { setTimeout as delay } from 'node:timers/promises';
import { appOrigin, privateJson, productionDeployment, remoteExecutionEnabled, sameOrigin } from '@/features/auth/server/origin';
import { authClient, verifyIdentity, type IdentityResult } from '@/features/auth/server/supabase';
import { executionStreamType, type ExecutionPhase, type ExecutionProvider } from '../contracts';
import { resolveExecution } from '../runtimes';
import { databaseAdmission, type Admission, type AdmissionState } from './admission';
import { denyExecution, streamRun } from './execution-handler';
import { isExecutionId, readExecutionRequest } from './validate-request';

const errors = {
  disabled: [404, 'Remote execution is disabled.'],
  'sign-in': [401, 'Sign in with GitHub to use remote execution.'],
  denied: [403, 'This account is outside the private execution beta.'],
  missing: [404, 'No matching remote workspace or execution.'],
  expired: [410, 'This remote session has ended. Start a new workspace to run code.'],
  invalid: [400, 'The selected file or execution request could not be accepted.'],
  duplicate: [409, 'This execution was already submitted.'],
  'user-quota': [429, 'Your daily execution limit has been reached.'],
  'global-quota': [429, 'The shared daily execution limit has been reached.'],
  'monthly-quota': [429, 'The shared monthly execution budget has been reached.'],
  rate: [429, 'Too many requests. Wait a minute and try again.'],
  busy: [429, 'All available execution slots are busy. Try again shortly.'],
  unavailable: [503, 'Remote execution is temporarily unavailable.'],
} as const;

function rejection(state: AdmissionState) {
  const code = state !== 'ready' && Object.hasOwn(errors, state) ? state : 'unavailable';
  const [status, error] = errors[code];
  return privateJson({ code, error }, status);
}

type Dependencies = {
  env: Parameters<typeof appOrigin>[1];
  identify: (origin: string) => Promise<IdentityResult>;
  admission: Admission;
  loadProvider: (job: string, dispatchUntil: number) => Promise<ExecutionProvider>;
};

export function createProductionHandler({ env, identify, admission, loadProvider }: Dependencies) {
  function guarded(handler: (request: Request, identity: Extract<IdentityResult, { state: 'signed-in' }>['identity']) => Promise<Response>,
    requiresFlag = true) {
    return async (request: Request) => {
      if (!productionDeployment(env) || (requiresFlag && !remoteExecutionEnabled(env))) return denyExecution();
      const origin = appOrigin(request, env);
      if (!origin || !sameOrigin(request, origin)) return privateJson({ error: 'Invalid request origin.' }, 403);
      try {
        const verified = await identify(origin);
        if (verified.state !== 'signed-in') return rejection(verified.state === 'guest' ? 'sign-in' : 'unavailable');
        return await handler(request, verified.identity);
      } catch {
        return rejection('unavailable');
      }
    };
  }

  return {
    POST: guarded(async (request, identity) => {
      const workspace = request.headers.get('x-sessio-workspace');
      const requestId = request.headers.get('x-sessio-execution');
      if (!isExecutionId(workspace) || !isExecutionId(requestId)) return rejection('invalid');
      const access = await admission.check(identity, workspace);
      if (access !== 'ready') return rejection(access);
      let payload;
      try {
        payload = await readExecutionRequest(request);
      } catch (error) {
        if (error instanceof RangeError) return privateJson({ error: 'Execution payload exceeds the size limit.' }, 413);
        if (error instanceof DOMException && error.name === 'TimeoutError') return privateJson({ error: 'Execution payload timed out.' }, 408);
        return rejection('invalid');
      }
      if (!payload || payload.id !== requestId || request.signal.aborted) return rejection('invalid');
      const plan = resolveExecution(payload.path);
      if (!plan) return rejection('invalid');
      const reservation = await admission.reserve(identity, workspace, requestId, plan.runtime.id);
      if (reservation.state !== 'ready') return rejection(reservation.state);
      if (!isExecutionId(reservation.job)) return rejection('unavailable');
      const job = reservation.job;
      const controller = new AbortController();
      const input = payload;

      async function run(onPhase?: (phase: ExecutionPhase) => void) {
        const watcher = new AbortController();
        let watch: Promise<void> | undefined;
        let attempted = false;
        let clean = true;
        let outcome = 'provider-error';
        try {
          const connected = AbortSignal.any([request.signal, controller.signal]);
          connected.throwIfAborted();
          const dispatch = await admission.dispatch(job);
          if (!dispatch) { outcome = 'cancelled'; throw new Error('Dispatch denied.'); }
          const dispatchUntil = Date.parse(dispatch.dispatchUntil);
          const expiresAt = Math.min(identity.expiresAt, Date.parse(dispatch.expiresAt));
          if (!(dispatchUntil > Date.now() && expiresAt > Date.now()) || await admission.active(job) !== true) {
            outcome = 'cancelled';
            throw new Error('Dispatch expired.');
          }
          const signal = AbortSignal.any([connected, AbortSignal.timeout(Math.max(0, expiresAt - Date.now()))]);
          watch = (async () => {
            while (!watcher.signal.aborted && !signal.aborted) {
              try {
                await delay(1000, undefined, { signal: watcher.signal });
                if (await admission.active(job) !== true) controller.abort();
              } catch {
                if (!watcher.signal.aborted) controller.abort();
              }
            }
          })();
          const provider = await loadProvider(job, dispatchUntil);
          signal.throwIfAborted();
          attempted = true;
          const result = await provider.execute(input, signal, onPhase);
          clean = result.cleanupConfirmed;
          outcome = result.status;
          return result;
        } catch (error) {
          if (request.signal.aborted || controller.signal.aborted) outcome = 'cancelled';
          if (attempted) clean = false;
          throw error;
        } finally {
          watcher.abort();
          await Promise.all([watch, admission.finish(job, outcome, clean).catch(() => {})]);
        }
      }

      if (request.headers.get('accept') === executionStreamType) return streamRun(run, controller);
      try { return privateJson(await run()); }
      catch { return privateJson({ error: 'The remote sandbox request failed.' }, 502); }
    }),
    DELETE: guarded(async (request, identity) => {
      const workspace = request.headers.get('x-sessio-workspace');
      const job = request.headers.get('x-sessio-execution');
      if (!isExecutionId(workspace) || !isExecutionId(job)) return rejection('invalid');
      return await admission.cancel(identity, workspace, job) ? privateJson({ stopping: true }, 202) : rejection('missing');
    }, false),
    openWorkspace: guarded(async (request, identity) => {
      const workspace = request.headers.get('x-sessio-workspace');
      const seconds = request.headers.get('x-sessio-workspace-seconds');
      if (!isExecutionId(workspace) || !seconds || !/^\d{1,5}$/.test(seconds) || Number(seconds) < 1 ||
        Number(seconds) > 28_800) return rejection('invalid');
      const opened = await admission.open(identity, workspace, Number(seconds));
      return opened.state === 'ready' ? privateJson({ expiresAt: opened.expiresAt }, 201) : rejection(opened.state);
    }),
    closeWorkspace: guarded(async (request, identity) => {
      const workspace = request.headers.get('x-sessio-workspace');
      if (!isExecutionId(workspace)) return rejection('invalid');
      await admission.close(identity, workspace);
      return privateJson({ closed: true });
    }, false),
  };
}

export const productionHandler = createProductionHandler({
  env: process.env,
  identify: async (origin) => verifyIdentity(await authClient(origin)),
  admission: databaseAdmission(),
  loadProvider: async (job, dispatchUntil) => {
    const { productionVercelProvider } = await import('./vercel-provider');
    return productionVercelProvider(job, dispatchUntil);
  },
});
