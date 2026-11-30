export type WorkspaceFiles = ReadonlyMap<string, string>;
export interface WorkspaceTree {
  files: WorkspaceFiles;
  folders: ReadonlySet<string>;
}
export const maxFileUnits = 160_000;
export const maxWorkspaceUnits = 2_000_000;
export const maxEntries = 192;
const maxImportBytes = 512_000;
const reservedName = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;

export function parentPath(path: string) {
  return path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
}

export function inSubtree(path: string, root: string) {
  return path === root || path.startsWith(root + '/');
}

export function validatePath(path: string) {
  const parts = path.split('/');
  if (path.length > 240 || parts.length > 12 || parts.some((part) =>
    !part || part.endsWith('.') || part.trim() !== part || reservedName.test(part) || /[\\:*?"<>|]/.test(part) ||
    Array.from(part).some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127),
  )) return 'Enter a relative path inside the workspace, such as src/utils.ts.';
}

function addParents(folders: Set<string>, path: string) {
  for (let parent = parentPath(path); parent; parent = parentPath(parent)) folders.add(parent);
}

export function workspaceSize(files: WorkspaceFiles) {
  let size = 0;
  for (const content of files.values()) size += content.length;
  return size;
}

export function initialTree(files: WorkspaceFiles): WorkspaceTree {
  const folders = new Set<string>();
  for (const path of files.keys()) addParents(folders, path);
  return { files, folders };
}

export type TreeChange =
  | { type: 'files'; entries: readonly (readonly [string, string])[] }
  | { type: 'folder'; path: string }
  | { type: 'delete'; path: string }
  | { type: 'move' | 'duplicate'; path: string; destination: string };

export function editTree(tree: WorkspaceTree, change: TreeChange): WorkspaceTree | string {
  const files = new Map(tree.files);
  const folders = new Set(tree.folders);
  const newFiles: [string, string][] = [];
  const newFolders: string[] = [];

  if (change.type === 'files') {
    for (const [path, content] of change.entries) newFiles.push([path, content]);
  } else if (change.type === 'folder') {
    newFolders.push(change.path);
  } else {
    const { path } = change;
    if (!files.has(path) && !folders.has(path)) return 'This item is no longer in the workspace.';
    if (change.type === 'move' && path === change.destination) return tree;
    if (change.type !== 'delete' && inSubtree(change.destination, path)) return 'Choose a different path outside this item.';
    for (const [name, content] of files) {
      if (!inSubtree(name, path)) continue;
      if (change.type !== 'delete') newFiles.push([change.destination + name.slice(path.length), content]);
      if (change.type !== 'duplicate') files.delete(name);
    }
    for (const name of folders) {
      if (!inSubtree(name, path)) continue;
      if (change.type !== 'delete') newFolders.push(change.destination + name.slice(path.length));
      if (change.type !== 'duplicate') folders.delete(name);
    }
  }

  function validateDestination(path: string) {
    const invalid = validatePath(path);
    if (invalid) return invalid;
    if (files.has(path) || folders.has(path)) return 'This path conflicts with an existing file or folder.';
    for (let parent = parentPath(path); parent; parent = parentPath(parent)) {
      if (files.has(parent)) return 'This path conflicts with an existing file or folder.';
    }
  }

  for (const path of newFolders.sort((a, b) => a.length - b.length)) {
    const error = validateDestination(path);
    if (error) return error;
    folders.add(path);
    addParents(folders, path);
  }
  for (const [path, content] of newFiles) {
    const error = validateDestination(path);
    if (error) return error;
    if (content.length > maxFileUnits || content.includes('\0')) return 'Choose a supported text file within the size limit.';
    files.set(path, content);
    addParents(folders, path);
  }
  if (files.size + folders.size > maxEntries || workspaceSize(files) > maxWorkspaceUnits) {
    return 'This operation would exceed the workspace size limit.';
  }
  return { files, folders };
}

export async function readLocalFiles(files: readonly File[], folder = '') {
  if (files.length > maxEntries || files.some((file) => file.size > maxImportBytes) ||
    files.reduce((size, file) => size + file.size, 0) > maxWorkspaceUnits * 3) {
    throw new Error('The selected files exceed the import limits.');
  }
  const decoder = new TextDecoder('utf-8', { fatal: true });
  return Promise.all(files.map(async (file) => {
    try {
      const text = decoder.decode(await file.arrayBuffer()).replace(/\r\n?/g, '\n');
      return [folder ? `${folder}/${file.name}` : file.name, text] as const;
    } catch {
      throw new Error(`Unable to read ${file.name} as UTF-8 text.`);
    }
  }));
}

export function downloadFile(content: BlobPart, name: string, type = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function downloadWorkspace(tree: WorkspaceTree) {
  const data = {
    format: 'sessio-workspace',
    version: 1,
    folders: [...tree.folders],
    files: Array.from(tree.files, ([path, content]) => ({ path, content })),
  };
  downloadFile(JSON.stringify(data, null, 2), 'sessio-workspace.json', 'application/json');
}

export async function downloadWorkspaceZip(tree: WorkspaceTree, isCurrent: () => boolean) {
  const { strToU8, Zip, ZipPassThrough } = await import('fflate');
  if (!isCurrent()) return false;
  return new Promise<boolean>((resolve, reject) => {
    const chunks: ArrayBuffer[] = [];
    const zip = new Zip((error, chunk, final) => {
      if (error) { reject(error); return; }
      chunks.push(Uint8Array.from(chunk).buffer);
      if (!final) return;
      if (!isCurrent()) { resolve(false); return; }
      downloadFile(new Blob(chunks, { type: 'application/zip' }), 'sessio-workspace.zip', 'application/zip');
      resolve(true);
    });
    function add(path: string, bytes: Uint8Array) {
      const entry = new ZipPassThrough(path);
      zip.add(entry);
      entry.push(bytes, true);
    }
    for (const path of tree.folders) add(path + '/', new Uint8Array());
    for (const [path, content] of tree.files) add(path, strToU8(content));
    zip.end();
  });
}
