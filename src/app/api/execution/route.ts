import { localAccess } from '@/features/execution/server/local-access';
import { isExecutionId, readExecutionRequest } from '@/features/execution/server/validate-request';

export const runtime = 'nodejs';

let running: { id: string; controller: AbortController } | undefined;
let reading = false;
let lastFinished = 0;

function reply(status: number, payload: unknown) {
  return Response.json(payload, { status, headers: { 'Cache-Control': 'no-store' } });
}

function reject(status: number) {
  return reply(status, { error: status === 401 ? 'Private sandbox authorization required.'
    : 'Remote execution is unavailable in this environment.' });
}

export function GET() {
  return reject(404);
}

export function OPTIONS() {
  return reject(404);
}

export async function POST(request: Request) {
  const access = localAccess(request.headers, process.env);
  if (access !== 200) return reject(access);
  if (request.headers.get('x-sessio-probe') === '1') return reply(200, { authorized: true });
  if (reading || running || Date.now() - lastFinished < 1000) return reply(429, { error: 'Wait for the current sandbox to finish.' });

  try {
    reading = true;
    const input = await readExecutionRequest(request).finally(() => { reading = false; });
    if (!input) return reply(400, { error: 'Invalid execution request.' });
    if (running || Date.now() - lastFinished < 1000) return reply(429, { error: 'Wait for the current sandbox to finish.' });
    const controller = new AbortController();
    running = { id: input.id, controller };
    try {
      const { vercelProvider } = await import('@/features/execution/server/vercel-provider');
      const result = await vercelProvider().execute(input, AbortSignal.any([controller.signal, request.signal]));
      return reply(200, result);
    } finally {
      running = undefined;
      lastFinished = Date.now();
    }
  } catch (error) {
    return error instanceof RangeError ? reply(413, { error: 'Execution payload exceeds the size limit.' })
      : error instanceof DOMException && error.name === 'TimeoutError' ? reply(408, { error: 'Execution payload timed out.' })
      : error instanceof SyntaxError || error instanceof TypeError ? reply(400, { error: 'Invalid execution request.' })
        : reply(502, { error: 'The remote sandbox request failed.' });
  }
}

export async function DELETE(request: Request) {
  const access = localAccess(request.headers, process.env);
  if (access !== 200) return reject(access);
  const id = request.headers.get('x-sessio-execution');
  if (!isExecutionId(id) || running?.id !== id) return reply(404, { error: 'No matching execution.' });
  running.controller.abort();
  return reply(202, { stopping: true });
}
