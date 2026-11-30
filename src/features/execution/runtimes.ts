import { canRunFile, fileExtension, identifyFile } from '@/features/editor/file-types';
import type { RuntimeDefinition } from './contracts';

export const runtimes = {
  node: { id: 'node', label: 'Node.js 24', image: 'vcr.vercel.com/vercel/sandbox/node:24', capabilities: { cancellation: true, compilation: true } },
  python: { id: 'python', label: 'Python 3.14', image: 'vcr.vercel.com/vercel/sandbox/python:3.14', capabilities: { cancellation: true, compilation: true } },
} satisfies Record<string, RuntimeDefinition>;

export function resolveExecution(path: string) {
  const id = canRunFile(path);
  if (!id) return null;
  const language = identifyFile(path).type.id;
  const runtime = runtimes[id];
  const entry = `entry.${fileExtension(path)}`;
  const target = './' + entry;
  if (id === 'python') {
    return {
      runtime, language, entry,
      check: { cmd: 'python3', args: ['-I', '-B', '-m', 'py_compile', target] },
      run: { cmd: 'python3', args: ['-I', '-B', target] },
    };
  }
  return {
    runtime, language, entry,
    check: language === 'javascript' ? { cmd: 'node', args: ['--check', target] } : null,
    run: { cmd: 'node', args: [target] },
  };
}
