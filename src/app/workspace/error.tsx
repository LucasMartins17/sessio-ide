'use client';

import Link from 'next/link';
import { Brand } from '@/components/ui/brand';

export default function WorkspaceError({ reset }: { reset: () => void }) {
  return (
    <main className="route-message" aria-labelledby="workspace-error">
      <Brand />
      <h1 id="workspace-error">Workspace interrupted</h1>
      <p>Try reopening the workspace. Files from an interrupted session may be unavailable.</p>
      <div><Link href="/" className="button">Return home</Link><button type="button" className="button button-primary" onClick={reset}>Try again</button></div>
    </main>
  );
}
