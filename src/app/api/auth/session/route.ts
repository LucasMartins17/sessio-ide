import type { AccountStatus } from '@/features/auth/contracts';
import { appOrigin, privateJson, remoteExecutionEnabled } from '@/features/auth/server/origin';
import { authClient, verifyIdentity } from '@/features/auth/server/supabase';
import { databaseAdmission } from '@/features/execution/server/admission';

export async function GET(request: Request) {
  const origin = appOrigin(request, process.env);
  const site = request.headers.get('sec-fetch-site');
  if (site && !['same-origin', 'none'].includes(site)) return privateJson({}, 403);
  const remote = remoteExecutionEnabled(process.env);
  const verified = await verifyIdentity(await authClient(origin));
  let status: AccountStatus = { state: verified.state, remote: remote ? 'unavailable' : 'disabled' };
  if (verified.state === 'signed-in') {
    status.user = verified.identity.account;
    if (remote) {
      try {
        const access = await databaseAdmission().access(verified.identity);
        if (access.state === 'sign-in') status = { state: 'guest', remote: 'unavailable' };
        else if (access.state === 'ready' || access.state === 'denied' || access.state === 'disabled') {
          status.remote = access.state;
          if (typeof access.remaining === 'number') status.remaining = access.remaining;
        }
      } catch { /* The account and local editor remain available. */ }
    }
  }
  return privateJson(status);
}
