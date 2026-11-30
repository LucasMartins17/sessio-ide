import type { FileTypeId, RuntimeId } from '@/features/editor/file-types';

export interface ExecutionCapabilities {
  readonly cancellation: boolean;
  readonly compilation: boolean;
}

export interface RuntimeDefinition {
  readonly id: RuntimeId;
  readonly label: string;
  readonly image: string;
  readonly capabilities: ExecutionCapabilities;
}

export type ExecutionStatus =
  | 'running' | 'succeeded' | 'failed' | 'compile-error' | 'timeout' | 'cancelled' | 'unavailable' | 'provider-error';

export type ExecutionPhase = 'provisioning' | 'running' | 'cleaning-up';
export const executionStreamType = 'application/x-ndjson';

export type ExecutionEvent =
  | { type: 'phase'; phase: ExecutionPhase }
  | { type: 'result'; result: ExecutionResult }
  | { type: 'error' };

export interface ExecutionRequest {
  id: string;
  path: string;
  source: string;
}

export interface ExecutionResult {
  id: string;
  path: string;
  language: FileTypeId;
  runtime: RuntimeId;
  status: Exclude<ExecutionStatus, 'running'>;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  durationMs: number;
  commandDurationMs: number | null;
  outputTruncated: boolean;
  cleanupConfirmed: boolean;
  compilationError?: string;
  executionError?: string;
}

export interface ExecutionProvider {
  readonly id: string;
  readonly capabilities: ExecutionCapabilities;
  execute(request: ExecutionRequest, signal: AbortSignal, onPhase?: (phase: ExecutionPhase) => void): Promise<ExecutionResult>;
}
