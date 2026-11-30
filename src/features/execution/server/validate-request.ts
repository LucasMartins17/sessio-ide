import { maxFileUnits, validatePath } from '@/lib/workspace-files';
import type { ExecutionRequest } from '../contracts';
import { resolveExecution } from '../runtimes';

export const maxRequestBytes = 1_100_000;
const bodyTimeoutMs = 5000;
export const isExecutionId = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

export function validExecutionRequest(payload: unknown): payload is ExecutionRequest {
  if (!payload || typeof payload !== 'object') return false;
  const { id, path, source } = payload as Record<string, unknown>;
  return Object.keys(payload).length === 3 && isExecutionId(id) &&
    typeof path === 'string' && !validatePath(path) && resolveExecution(path) !== null &&
    typeof source === 'string' && source.length <= maxFileUnits &&
    !source.includes('\0') && Buffer.byteLength(source) <= 512_000;
}

export async function readExecutionRequest(request: Request, requestSignal = request.signal) {
  const declared = request.headers.get('content-length');
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > maxRequestBytes)) throw new RangeError();
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json' || !request.body) return null;
  const reader = request.body.getReader();
  const signal = AbortSignal.any([requestSignal, AbortSignal.timeout(bodyTimeoutMs)]);
  const cancel = () => { void reader.cancel().catch(() => {}); };
  if (signal.aborted) cancel();
  signal.addEventListener('abort', cancel, { once: true });
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    signal.throwIfAborted();
    for (;;) {
      const { value, done } = await reader.read();
      signal.throwIfAborted();
      if (done) break;
      length += value.byteLength;
      if (length > maxRequestBytes) {
        cancel();
        throw new RangeError();
      }
      chunks.push(value);
    }
  } finally {
    signal.removeEventListener('abort', cancel);
    reader.releaseLock();
  }
  const payload: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks, length)));
  return validExecutionRequest(payload) ? payload : null;
}
