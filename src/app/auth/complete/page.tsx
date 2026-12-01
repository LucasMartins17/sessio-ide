'use client';

import { useEffect, useState } from 'react';
import { accountChannel } from '@/features/auth/contracts';

export default function AuthenticationComplete() {
  const [result, setResult] = useState<string | null>(null);
  useEffect(() => {
    const status = new URLSearchParams(window.location.search).get('status');
    const message = status === 'signed-in' || status === 'unavailable' ? status : 'error';
    if (typeof BroadcastChannel !== 'undefined') {
      const events = new BroadcastChannel(accountChannel);
      events.postMessage(message);
      events.close();
    }
    const render = window.setTimeout(() => setResult(message), 0);
    return () => window.clearTimeout(render);
  }, []);
  return <main className="route-message">
    <h1>{result === 'signed-in' ? 'Signed in to Sessio' : result === 'unavailable' ? 'Sign-in unavailable'
      : result ? 'Could not sign in' : 'Finishing GitHub sign-in'}</h1>
    <p>Close this tab and return to your Sessio workspace.</p>
    <button className="button" type="button" onClick={() => window.close()}>Close tab</button>
  </main>;
}
