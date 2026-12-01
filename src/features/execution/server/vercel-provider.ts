import { Writable } from 'node:stream';
import { getContext } from '@vercel/oidc';
import type { ExecutionPhase, ExecutionProvider, ExecutionResult, RuntimeDefinition } from '../contracts';
import { resolveExecution } from '../runtimes';
import { sandboxOidcContext } from './oidc-context';
import { validExecutionRequest } from './validate-request';

const sandboxLifetimeMs = 45_000;
const provisionTimeoutMs = 18_000;
const commandTimeoutMs = 10_000;
const cleanupTimeoutMs = 4_000;
const maxOutputBytes = 16 * 1024;
const maxCommandLogBytes = 128 * 1024;
const cwd = '/tmp';

type CommandInput = {
  cmd: string;
  args: string[];
  cwd: string;
  timeoutMs: number;
  signal: AbortSignal;
  stdout: Writable;
  stderr: Writable;
};

interface SandboxHandle {
  writeFiles(files: { path: string; content: Uint8Array }[], options: { signal: AbortSignal }): Promise<void>;
  runCommand(command: CommandInput): Promise<{ exitCode: number; durationMs?: number }>;
  stop(options: { signal: AbortSignal }): Promise<unknown>;
  delete(options: { signal: AbortSignal }): Promise<void>;
}

type SandboxFactory = (name: string, runtime: RuntimeDefinition, signal: AbortSignal) => Promise<SandboxHandle>;

class ProvisionError extends Error {
  constructor(readonly cleanupConfirmed: boolean) {
    super('Sandbox provisioning failed.');
  }
}

class BoundedOutput extends Writable {
  private chunks: Buffer[] = [];
  private size = 0;
  truncated = false;

  _write(chunk: Buffer, _encoding: BufferEncoding, done: (error?: Error | null) => void) {
    const remaining = maxOutputBytes - this.size;
    if (chunk.length > remaining) this.truncated = true;
    if (remaining > 0) {
      const bounded = Buffer.from(chunk.subarray(0, remaining));
      this.chunks.push(bounded);
      this.size += bounded.length;
    }
    done();
  }

  text() {
    return new TextDecoder().decode(Buffer.concat(this.chunks, this.size), { stream: this.truncated });
  }
}

async function dispose(sandbox: SandboxHandle) {
  try { await sandbox.stop({ signal: AbortSignal.timeout(cleanupTimeoutMs) }); }
  catch { /* Deletion remains possible if the stop request failed. */ }
  try {
    await sandbox.delete({ signal: AbortSignal.timeout(cleanupTimeoutMs) });
    return true;
  } catch {
    return false;
  }
}

export async function collectCommandLogs(
  entries: AsyncIterable<{ stream: 'stdout' | 'stderr'; data: string }>,
  stdout: Writable,
  stderr: Writable,
) {
  let received = 0;
  for await (const { stream, data } of entries) {
    received += Buffer.byteLength(data);
    (stream === 'stdout' ? stdout : stderr).write(data.slice(0, maxOutputBytes + 1));
    if (received >= maxCommandLogBytes) return;
  }
}

async function sandboxClient(mode: 'local' | 'production') {
  const auth = mode === 'production'
    ? sandboxOidcContext(getContext().headers?.['x-vercel-oidc-token'], 'production')
    : sandboxOidcContext(process.env.VERCEL_OIDC_TOKEN);
  if (!auth) throw new ProvisionError(true);
  const { Sandbox, APIError } = await import('@vercel/sandbox').catch(() => { throw new ProvisionError(true); });
  const handle = (sandbox: InstanceType<typeof Sandbox>): SandboxHandle => ({
    writeFiles: (files, options) => sandbox.writeFiles(files, options),
    stop: (options) => sandbox.stop(options),
    async delete(options) {
      try { await sandbox.delete(options); }
      catch (error) {
        if (!(error instanceof APIError) || error.response.status !== 404) throw error;
      }
    },
    async runCommand({ stdout, stderr, ...params }) {
      const command = await sandbox.runCommand({ ...params, sudo: false, detached: true });
      const logs = new AbortController();
      const logSignal = AbortSignal.any([params.signal, logs.signal]);
      const reading = collectCommandLogs(command.logs({ signal: logSignal }), stdout, stderr)
        .finally(() => logs.abort());
      try {
        const [result] = await Promise.all([command.wait({ signal: params.signal }), reading]);
        return result;
      } finally {
        logs.abort();
        await reading.catch(() => {});
      }
    },
  });
  return {
    async create(name: string, runtime: RuntimeDefinition, signal: AbortSignal) {
      return handle(await Sandbox.create({
        ...auth,
        name, image: runtime.image, persistent: false, networkPolicy: 'deny-all',
        ports: [], resources: { vcpus: 1 }, timeout: sandboxLifetimeMs, signal,
      }));
    },
    async remove(name: string) {
      try {
        const allocated = await Sandbox.get({ ...auth, name, resume: false, signal: AbortSignal.timeout(cleanupTimeoutMs) });
        return await dispose(handle(allocated)) ? 'deleted' : 'unknown';
      } catch (error) {
        return error instanceof APIError && error.response.status === 404 ? 'missing' : 'unknown';
      }
    },
  };
}

function sandboxFactory(mode: 'local' | 'production', dispatchUntil = Infinity): SandboxFactory {
  return async (name, runtime, signal) => {
    const client = await sandboxClient(mode);
    if (signal.aborted || Date.now() >= dispatchUntil) throw new ProvisionError(true);
    try {
      return await client.create(name, runtime, signal);
    } catch {
      // A 404 during creation recovery can race a late allocation. Keep its lease.
      throw new ProvisionError(await client.remove(name) === 'deleted');
    }
  };
}

export function productionVercelProvider(job: string, dispatchUntil: number) {
  const configured = Number(process.env.SESSIO_REMOTE_COMMAND_TIMEOUT_MS);
  const commandMs = Number.isInteger(configured) && configured >= 1 && configured <= commandTimeoutMs
    ? configured : commandTimeoutMs;
  return vercelProvider(sandboxFactory('production', dispatchUntil), { provisionMs: provisionTimeoutMs, commandMs }, `sessio-${job}`);
}

export async function reconcileVercelSandbox(job: string) {
  return (await (await sandboxClient('production')).remove(`sessio-${job}`)) !== 'unknown';
}

export function vercelProvider(
  create: SandboxFactory = sandboxFactory('local'),
  limits = { provisionMs: provisionTimeoutMs, commandMs: commandTimeoutMs },
  name?: string,
): ExecutionProvider {
  return {
    id: 'vercel-sandbox',
    capabilities: { cancellation: true, compilation: true },
    async execute(request, signal, onPhase) {
      const plan = validExecutionRequest(request) ? resolveExecution(request.path) : null;
      if (!plan) throw new Error('Invalid execution request.');
      const started = performance.now();
      const stdout = new BoundedOutput();
      const stderr = new BoundedOutput();
      const allocationDeadline = AbortSignal.timeout(limits.provisionMs);
      let commandDeadline: AbortSignal | undefined;
      let sandbox: SandboxHandle | undefined;
      let creationAttempted = false;
      let status: ExecutionResult['status'] = 'provider-error';
      let exitCode: number | null = null;
      let cleanupConfirmed = true;
      let durationMs = 0;
      let commandDurationMs: number | null = null;
      const report = (phase: ExecutionPhase) => {
        try { onPhase?.(phase); } catch { /* Progress is advisory. */ }
      };
      try {
        signal.throwIfAborted();
        report('provisioning');
        creationAttempted = true;
        const transferSignal = AbortSignal.any([signal, allocationDeadline]);
        sandbox = await create(name ?? `sessio-${crypto.randomUUID()}`, plan.runtime, transferSignal);
        transferSignal.throwIfAborted();
        await sandbox.writeFiles([{ path: `${cwd}/${plan.entry}`, content: Buffer.from(request.source, 'utf8') }], { signal: transferSignal });
        transferSignal.throwIfAborted();
        report('running');
        commandDeadline = AbortSignal.timeout(limits.commandMs);
        const commandSignal = AbortSignal.any([signal, commandDeadline]);
        const execute = (command: { cmd: string; args: string[] }) => sandbox!.runCommand({
          ...command, cwd, stdout, stderr, signal: commandSignal, timeoutMs: limits.commandMs + 1_000,
        });
        const check = plan.check ? await execute(plan.check) : null;
        commandSignal.throwIfAborted();
        if (check && check.exitCode !== 0) {
          exitCode = check.exitCode;
          commandDurationMs = check.durationMs ?? null;
          status = 'compile-error';
        } else {
          const result = await execute(plan.run);
          commandSignal.throwIfAborted();
          exitCode = result.exitCode;
          commandDurationMs = result.durationMs ?? null;
          status = exitCode === 0 ? 'succeeded' : 'failed';
        }
      } catch (error) {
        status = signal.aborted ? 'cancelled' : (commandDeadline?.aborted || (!commandDeadline && allocationDeadline.aborted)) ? 'timeout' : 'provider-error';
        if (status !== 'provider-error') exitCode = null;
        if (!sandbox && creationAttempted) cleanupConfirmed = error instanceof ProvisionError && error.cleanupConfirmed;
      } finally {
        durationMs = Math.round(performance.now() - started);
        if (sandbox) {
          report('cleaning-up');
          cleanupConfirmed = await dispose(sandbox);
        }
        stdout.destroy();
        stderr.destroy();
      }
      return {
        id: request.id, path: request.path, language: plan.language, runtime: plan.runtime.id,
        status, stdout: stdout.text(), stderr: stderr.text(), exitCode, durationMs, commandDurationMs, cleanupConfirmed,
        outputTruncated: stdout.truncated || stderr.truncated,
        compilationError: status === 'compile-error' ? 'Syntax check failed.' : undefined,
        executionError: status === 'failed' ? 'The program exited with a nonzero status.'
          : status === 'provider-error' ? 'Sandbox setup or execution failed.' : undefined,
      };
    },
  };
}
