import { appOrigin, privateJson, sameOrigin } from '@/features/auth/server/origin';
import { authClient, verifyIdentity } from '@/features/auth/server/supabase';
import { databaseAdmission } from '@/features/execution/server/admission';

export async function POST(request: Request) {
  const origin = appOrigin(request, process.env);
  if (!sameOrigin(request, origin)) return privateJson({}, 403);
  const auth = await authClient(origin);
  if (!auth) return privateJson({ state: 'unavailable' }, 503);
  const verified = await verifyIdentity(auth);
  const closed = verified.state === 'signed-in'
    ? databaseAdmission().revoke(verified.identity).then(() => true, () => false)
    : Promise.resolve(false);
  const revoked = auth.client.auth.signOut({ scope: 'local' }).then(({ error }) => !error, () => false);
  const [workspaceClosed, authRevoked] = await Promise.all([closed, revoked]);
  auth.clear();
  return privateJson({ state: 'guest', revoked: !auth.hasSession || authRevoked, workspaceClosed });
}
