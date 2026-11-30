import { Clipboard, List, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { fileTypes } from '@/features/editor/file-types';
import type { ExecutionPhase, ExecutionResult } from './contracts';
import { runtimes } from './runtimes';
import type { OutputEntry } from './use-workspace-execution';

const statusLabels: Record<ExecutionResult['status'], string> = {
  succeeded: 'Execution succeeded',
  failed: 'Execution failed',
  'compile-error': 'Syntax check failed',
  timeout: 'Execution timed out',
  cancelled: 'Execution cancelled',
  unavailable: 'Execution unavailable',
  'provider-error': 'Sandbox error',
};

const phaseLabels = {
  checking: 'Checking private sandbox access…',
  provisioning: 'Provisioning the sandbox…',
  running: 'Running in the sandbox…',
  'cleaning-up': 'Cleaning up the sandbox…',
};

function outputText(entry: OutputEntry) {
  if (entry.kind === 'notice') return `${entry.title}\n${entry.detail}`;
  const result = entry.result;
  return [
    statusLabels[result.status], result.path, fileTypes[result.language].title, runtimes[result.runtime].label,
    `Elapsed: ${result.durationMs} ms`, result.commandDurationMs === null ? '' : `Command: ${result.commandDurationMs} ms`,
    result.exitCode === null ? '' : `Exit code: ${result.exitCode}`,
    result.compilationError, result.executionError,
    result.stdout ? 'stdout\n' + result.stdout : '', result.stderr ? 'stderr\n' + result.stderr : '',
    result.outputTruncated ? 'Output exceeded the capture limit.' : '',
    !result.cleanupConfirmed ? 'Sandbox cleanup could not be confirmed.' : '',
  ].filter(Boolean).join('\n');
}

export function OutputPanel({ entry, phase, stopping, onClear, onStop }: {
  entry: OutputEntry | null;
  phase: ExecutionPhase | 'checking' | null;
  stopping: boolean;
  onClear: () => void;
  onStop: () => void;
}) {
  const [copyStatus, setCopyStatus] = useState('');
  const result = entry?.kind === 'execution' ? entry.result : null;
  return (
    <div className="output-panel" aria-label="Execution output">
      <div className="output-toolbar">
        <span><List size={15} /> {phase ? 'Private sandbox' : result ? `Vercel Sandbox · ${runtimes[result.runtime].label}` : 'Workspace output'}</span>
        {phase && <button type="button" className="output-stop" onClick={onStop} disabled={stopping || phase === 'cleaning-up'}>{stopping ? 'Stopping…' : 'Stop execution'}</button>}
        <button type="button" className="icon-button" aria-label="Copy output" title="Copy output" disabled={!entry} onClick={async () => {
          if (!entry) return;
          try { await navigator.clipboard.writeText(outputText(entry)); setCopyStatus('Output copied.'); }
          catch { setCopyStatus('Clipboard unavailable. You can select and copy the output.'); }
        }}><Clipboard size={15} /></button>
        <button type="button" className="icon-button" aria-label="Clear output" title="Clear output" disabled={!entry} onClick={() => { onClear(); setCopyStatus(''); }}><Trash2 size={15} /></button>
      </div>
      {copyStatus && <p className="output-feedback" role="status">{copyStatus}</p>}
      <div className="output-messages">
        {phase && <p className="output-line" role="status" data-tone="info">{stopping && phase !== 'cleaning-up' ? 'Stopping the sandbox…' : phaseLabels[phase]}</p>}
        {!phase && !entry && <div className="output-line"><h2>No execution output</h2><p>Run a supported file to see its result here.</p></div>}
        {entry?.kind === 'notice' && <div className="output-line" role="status" data-tone={entry.tone}><h2>{entry.title}</h2><p>{entry.detail}</p></div>}
        {result && <>
          <div className="output-line" role="status" data-tone={result.status === 'succeeded' ? 'success' : ['timeout', 'cancelled'].includes(result.status) ? 'warning' : 'error'}>
            <h2>{statusLabels[result.status]}</h2>
            <p>{result.path} · {fileTypes[result.language].title} · Elapsed {result.durationMs} ms{result.exitCode !== null && ` · Exit ${result.exitCode}`}</p>
            {result.commandDurationMs !== null && <p>Command {result.commandDurationMs} ms</p>}
            {result.compilationError && <p>{result.compilationError}</p>}
            {result.executionError && <p>{result.executionError}</p>}
          </div>
          {result.stdout && <div className="output-stream"><h3>stdout</h3><pre>{result.stdout}</pre></div>}
          {result.stderr && <div className="output-stream" data-tone="error"><h3>stderr</h3><pre>{result.stderr}</pre></div>}
          {result.outputTruncated && <p className="output-line" data-tone="warning">Output exceeded the capture limit.</p>}
          {!result.cleanupConfirmed && <p className="output-line" data-tone="warning">Sandbox cleanup could not be confirmed. The service-side deadline still applies.</p>}
        </>}
      </div>
    </div>
  );
}
