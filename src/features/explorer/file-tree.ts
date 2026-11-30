export type TreeNode =
  | { kind: 'folder'; path: string; name: string; children: TreeNode[] }
  | { kind: 'file'; path: string; name: string };

export function buildFileTree(paths: readonly string[], folders: ReadonlySet<string>) {
  const root: TreeNode[] = [];
  const directories = new Map<string, Extract<TreeNode, { kind: 'folder' }>>();

  function ensureDirectory(parts: string[]) {
    let children = root;
    let parentPath = '';
    for (const part of parts) {
      parentPath = parentPath ? `${parentPath}/${part}` : part;
      let folder = directories.get(parentPath);
      if (!folder) {
        folder = { kind: 'folder', path: parentPath, name: part, children: [] };
        children.push(folder);
        directories.set(parentPath, folder);
      }
      children = folder.children;
    }
    return children;
  }

  for (const folder of folders) ensureDirectory(folder.split('/'));
  for (const path of paths) {
    const parts = path.split('/');
    const name = parts.pop()!;
    ensureDirectory(parts).push({ kind: 'file', name, path });
  }

  function foldersFirst(nodes: TreeNode[]) {
    nodes.sort((a, b) => Number(a.kind === 'file') - Number(b.kind === 'file'));
    for (const node of nodes) if (node.kind === 'folder') foldersFirst(node.children);
  }
  foldersFirst(root);
  return root;
}
