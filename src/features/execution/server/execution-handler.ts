import { executionStreamType, type ExecutionEvent, type ExecutionPhase, type ExecutionProvider, type ExecutionResult } from '../contracts';
import { localAccess } from './local-access';
import { isExecutionId, readExecutionRequest } from './validate-request';

const responseHeaders = { 'Cache-Control': 'no-store' };
const providerFailure = 'The remote sandbox request failed.';
const jobHeaders = 'x-sessio-execution';

function reply(status: number, payload: unknown) {
  return Response.json(payload, { status, headers: responseHeaders });
}

export function denyExecution(status = 404) {
  return reply(status, { error: status === 401 ? 'Private sandbox authorization required.'
    : 'Remote execution is unavailable in this environment.' });
}

type Job = { id: string | null; controller: AbortController };

export function streamRun(run: (onPhase?: (phase: ExecutionPhase) => void) => Promise<ExecutionResult>, abort: AbortController) {
  const encoder = new TextEncoder();
  let disconnected = false;
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ExecutionEvent) => {
        if (!disconnected) controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
      };
      try {
        const result = await run((phase) => send({ type: 'phase', phase }));
        send({ type: 'result', result });
      } catch {
        send({ type: 'error' });
      } finally {
        if (!disconnected) controller.close();
      }
    },
    cancel() {
      disconnected = true;
      abort.abort();
    },
  });
  return new Response(body, {
    headers: { ...responseHeaders, 'Cache-Control': 'no-store, no-transform', 'Content-Type': executionStreamType },
  });
}

export function createExecutionHandler(
  loadProvider: () => Promise<ExecutionProvider>,
  env: Parameters<typeof localAccess>[1],
) {
  let active: Job | undefined;
  let lastFinished = 0;

  return {
    async POST(request: Request) {
      const access = localAccess(request.headers, env);
      if (access !== 200) return denyExecution(access);
      if (request.headers.get('x-sessio-probe') === '1') return reply(200, { authorized: true });
      if (active || Date.now() - lastFinished < 1000) return reply(429, { error: 'Wait for the current sandbox to finish.' });

      const id = request.headers.get(jobHeaders);
      if (id !== null && !isExecutionId(id)) return reply(400, { error: 'Invalid execution request.' });
      const job = { id, controller: new AbortController() };
      const signal = AbortSignal.any([job.controller.signal, request.signal]);
      active = job;
      let input;
      try {
        input = await readExecutionRequest(request, signal);
        signal.throwIfAborted();
      } catch (error) {
        active = undefined;
        if (error instanceof RangeError) return reply(413, { error: 'Execution payload exceeds the size limit.' });
        if (error instanceof DOMException && error.name === 'TimeoutError') return reply(408, { error: 'Execution payload timed out.' });
        if (signal.aborted) return reply(409, { error: 'Execution request cancelled.' });
        return reply(400, { error: 'Invalid execution request.' });
      }
      if (!input || (id && id !== input.id)) {
        active = undefined;
        return reply(400, { error: 'Invalid execution request.' });
      }
      const payload = input;
      job.id = payload.id;

      async function run(onPhase?: (phase: ExecutionPhase) => void) {
        try {
          const provider = await loadProvider();
          return await provider.execute(payload, signal, onPhase);
        } finally {
          active = undefined;
          lastFinished = Date.now();
        }
      }

      if (request.headers.get('accept') === executionStreamType) return streamRun(run, job.controller);
      try { return reply(200, await run()); }
      catch { return reply(502, { error: providerFailure }); }
    },
    DELETE(request: Request) {
      const access = localAccess(request.headers, env);
      if (access !== 200) return denyExecution(access);
      const id = request.headers.get(jobHeaders);
      if (!isExecutionId(id) || active?.id !== id) return reply(404, { error: 'No matching execution.' });
      active.controller.abort();
      return reply(202, { stopping: true });
    },
  };
}
