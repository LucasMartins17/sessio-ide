import { executionStreamType, type ExecutionEvent, type ExecutionPhase, type ExecutionResult } from './contracts';

const maxEventUnits = 256 * 1024;

export async function readExecutionStream(response: Response, id: string, onPhase: (phase: ExecutionPhase) => void) {
  if (response.headers.get('content-type')?.split(';')[0] !== executionStreamType || !response.body) {
    throw new Error('Invalid execution response.');
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = '';
  let result: ExecutionResult | undefined;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) {
        if (result && !pending) return result;
        throw new Error('Incomplete execution response.');
      }
      pending += value;
      let end: number;
      while ((end = pending.indexOf('\n')) !== -1) {
        if (end > maxEventUnits) throw new Error('Execution response exceeded its limit.');
        if (result) throw new Error('Unexpected event after execution result.');
        const event = JSON.parse(pending.slice(0, end)) as ExecutionEvent;
        pending = pending.slice(end + 1);
        if (event.type === 'phase' && ['provisioning', 'running', 'cleaning-up'].includes(event.phase)) onPhase(event.phase);
        else if (event.type === 'result' && event.result.id === id) result = event.result;
        else throw new Error('Invalid execution response.');
      }
      if (pending.length > maxEventUnits) throw new Error('Execution response exceeded its limit.');
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
