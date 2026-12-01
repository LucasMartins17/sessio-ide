'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { accountChannel, type AccountStatus } from './contracts';

export function useAccount() {
  const [status, setStatus] = useState<AccountStatus>();
  const [message, setMessage] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const pending = useRef<AbortController>(null);
  const refresh = useCallback(async () => {
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    try {
      const response = await fetch('/api/auth/session', {
        cache: 'no-store', redirect: 'error',
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]),
      });
      if (!response.ok) throw new Error();
      const account: AccountStatus = await response.json();
      if (!request.signal.aborted) setStatus(account);
      return account;
    } catch {
      if (!request.signal.aborted) setStatus({ state: 'unavailable', remote: 'unavailable' });
    }
  }, []);

  useEffect(() => {
    const update = () => { if (document.visibilityState === 'visible') void refresh(); };
    const events = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(accountChannel);
    if (events) events.onmessage = ({ data }) => {
      setMessage(data === 'error' ? 'GitHub sign-in could not be completed. Try again.'
        : data === 'unavailable' ? 'GitHub sign-in is unavailable.' : '');
      void refresh();
    };
    const initial = window.setTimeout(update, 0);
    window.addEventListener('focus', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearTimeout(initial);
      pending.current?.abort();
      events?.close();
      window.removeEventListener('focus', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, [refresh]);

  async function signOut() {
    setSigningOut(true);
    setMessage('');
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) throw new Error();
      const result = await response.json();
      setStatus({ state: 'guest', remote: 'disabled' });
      if (!result.revoked) setMessage('You signed out of this browser. The server could not confirm session revocation.');
      if (typeof BroadcastChannel !== 'undefined') {
        const events = new BroadcastChannel(accountChannel);
        events.postMessage('signed-out');
        events.close();
      }
      await refresh();
    } catch { setMessage('Unable to sign out. Try again.'); }
    finally { setSigningOut(false); }
  }

  return { status, message, signingOut, signOut, refresh };
}

export type WorkspaceAccount = ReturnType<typeof useAccount>;
