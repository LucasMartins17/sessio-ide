'use client';

import { useEffect, useState } from 'react';
import { useWorkspace } from '@/stores/workspace-context';
import type { PreviewKind } from '@/features/editor/file-types';
import { renderPreview } from './render-preview';

export default function PreviewPane({ path, kind }: { path: string; kind: PreviewKind }) {
  const files = useWorkspace((state) => state.files);
  const [source, setSource] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let ignored = false;
    const timer = window.setTimeout(async () => {
      try {
        const document = await renderPreview(path, kind, files);
        if (!ignored) {
          setSource(document);
          setFailed(false);
        }
      } catch {
        if (!ignored) setFailed(true);
      }
    }, 240);
    return () => {
      ignored = true;
      window.clearTimeout(timer);
    };
  }, [files, path, kind]);

  return <div className="preview-pane">
    {failed ? <p className="editor-loading" role="alert">Unable to render this preview.</p>
      : source === undefined ? <p className="editor-loading" role="status">Rendering preview…</p>
        : <iframe title={`Static preview: ${path}`} srcDoc={source} sandbox="" referrerPolicy="no-referrer" />}
  </div>;
}
