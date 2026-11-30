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
  outputTruncated: boolean;
  cleanupConfirmed: boolean;
  compilationError?: string;
  executionError?: string;
}

export interface ExecutionProvider {
  readonly id: string;
  readonly capabilities: ExecutionCapabilities;
  execute(request: ExecutionRequest, signal: AbortSignal): Promise<ExecutionResult>;
}
