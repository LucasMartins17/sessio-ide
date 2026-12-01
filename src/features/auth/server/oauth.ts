import { appOrigin, privateJson, sameOrigin } from './origin';
import { authClient } from './supabase';

export function oauthComplete(origin: string, status: 'signed-in' | 'error' | 'unavailable') {
  return new Response(null, { status: 303, headers: {
    Location: `${origin}/auth/complete?status=${status}`,
    'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer',
  } });
}

export function githubAuthorizationUrl(value: string, project: string) {
  try {
    const url = new URL(value);
    return url.origin === project && url.pathname === '/auth/v1/authorize' &&
      url.searchParams.get('provider') === 'github' ? url.href : null;
  } catch { return null; }
}

export function createOAuthHandlers(loadAuth: typeof authClient, env: Parameters<typeof appOrigin>[1]) {
  return {
    async begin(request: Request) {
      const origin = appOrigin(request, env);
      if (!origin || !sameOrigin(request, origin)) return privateJson({}, 403);
      try {
        const auth = await loadAuth(origin);
        if (!auth) return oauthComplete(origin, 'unavailable');
        const { data, error } = await auth.client.auth.signInWithOAuth({
          provider: 'github', options: { redirectTo: `${origin}/auth/callback`, skipBrowserRedirect: true },
        });
        const location = !error && data.url && githubAuthorizationUrl(data.url, auth.project);
        if (location) return new Response(null, { status: 303, headers: {
          Location: location, 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer',
        } });
      } catch { /* Return a fixed error destination. */ }
      return oauthComplete(origin, 'error');
    },
    async callback(request: Request) {
      const origin = appOrigin(request, env);
      if (!origin) return privateJson({}, 403);
      const params = new URL(request.url).searchParams;
      const code = params.get('code');
      if (!code || code.length > 1024 || params.has('error') || params.getAll('code').length !== 1) {
        return oauthComplete(origin, 'error');
      }
      try {
        const auth = await loadAuth(origin);
        if (!auth) return oauthComplete(origin, 'unavailable');
        const { data, error } = await auth.client.auth.exchangeCodeForSession(code);
        if (!error && data.session) return oauthComplete(origin, 'signed-in');
      } catch { /* Return a fixed error destination. */ }
      return oauthComplete(origin, 'error');
    },
  };
}

export const oauth = createOAuthHandlers(authClient, process.env);
