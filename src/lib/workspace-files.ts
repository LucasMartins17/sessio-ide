export type WorkspaceFiles = ReadonlyMap<string, string>;

export function validateFilePath(path: string, files: WorkspaceFiles): string | undefined {
  if (!path || path.length > 240 || path.split('/').some((part) =>
    !part || part === '.' || part === '..' || part.trim() !== part || /[\\:*?"<>|]/.test(part) ||
    Array.from(part).some((character) => character.charCodeAt(0) < 32),
  )) return 'Enter a relative file path, such as src/utils.ts.';
  if (files.has(path)) return 'A file with this path already exists.';
  for (const existing of files.keys()) {
    if (path.startsWith(existing + '/') || existing.startsWith(path + '/')) {
      return 'This path conflicts with an existing file or folder.';
    }
  }
}

export function writeFile(files: WorkspaceFiles, path: string, content: string): WorkspaceFiles {
  return new Map(files).set(path, content);
}

export function downloadWorkspace(files: WorkspaceFiles) {
  const data = {
    format: 'sessio-workspace',
    version: 1,
    files: Array.from(files, ([path, content]) => ({ path, content })),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'sessio-workspace.json';
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
