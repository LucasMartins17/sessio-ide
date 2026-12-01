'use client';

import { UserRound } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import type { WorkspaceAccount } from './use-account';

function Avatar({ url }: { url?: string | null }) {
  if (!url) return <UserRound size={18} aria-hidden="true" />;
  // eslint-disable-next-line @next/next/no-img-element -- GitHub serves the small public avatar directly.
  return <img className="account-avatar" src={url} alt="" width={22} height={22} referrerPolicy="no-referrer" />;
}

export function AccountButton({ account, onOpen }: { account: WorkspaceAccount; onOpen: () => void }) {
  const { status } = account;
  return <button type="button" className="icon-button account-button" aria-label="Workspace account"
    title={status?.user?.name ?? 'Workspace account'} onClick={onOpen} data-remote={status?.remote}>
    <Avatar url={status?.user?.avatar} />
  </button>;
}

export function AccountDialog({ account, onClose, remoteExpiresAt }: {
  account: WorkspaceAccount; onClose: () => void; remoteExpiresAt?: string;
}) {
  const { status, message, signingOut, signOut, refresh } = account;
  const remote = status?.remote === 'ready' ? 'Remote execution enabled'
    : status?.remote === 'denied' ? 'Remote execution is limited to the private beta.'
      : status?.remote === 'unavailable' ? 'Remote execution is temporarily unavailable.'
        : 'Remote execution is disabled.';
  return <Dialog title="Workspace account" onClose={onClose}>
    {!status && <p className="dialog-copy" role="status">Checking sign-in availability…</p>}
    {status?.state === 'unavailable' && <>
      <p className="dialog-copy">GitHub sign-in is unavailable. You can keep editing and exporting locally.</p>
      <div className="dialog-actions"><button type="button" className="button" onClick={() => void refresh()}>Retry</button></div>
    </>}
    {status?.state === 'guest' && <>
      <p className="dialog-copy">Sign in to use remote execution with an authorized account. GitHub opens in another tab.</p>
      <form method="post" action="/api/auth/github" target="_blank" rel="noopener" className="dialog-actions">
        <button type="submit" className="button button-primary">Sign in with GitHub</button>
      </form>
    </>}
    {status?.state === 'signed-in' && <>
      <p className="account-identity"><Avatar url={status.user?.avatar} />{status.user?.name}</p>
      <p className="dialog-copy" role="status">{remote}
        {typeof status.remaining === 'number' && <><br />{status.remaining} executions remaining today (UTC).</>}
        {remoteExpiresAt && <><br />Remote session ends at <time dateTime={remoteExpiresAt}>
          {new Date(remoteExpiresAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
        </time>.</>}
      </p>
      {status.remote === 'ready' && <p className="dialog-copy">Run sends the selected file to Sessio’s server for execution in Vercel Sandbox.</p>}
      <div className="dialog-actions"><button type="button" className="button" disabled={signingOut} onClick={() => void signOut()}>
        {signingOut ? 'Signing out…' : 'Sign out'}
      </button></div>
    </>}
    <p className="dialog-copy"><a href="https://github.com/LucasMartins17/sessio-ide/blob/main/docs/PRIVACY.md" target="_blank" rel="noreferrer">Privacy notice</a></p>
    {message && <p className="form-error" role="alert">{message}</p>}
  </Dialog>;
}
