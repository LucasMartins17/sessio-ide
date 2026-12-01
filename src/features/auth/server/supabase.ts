import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { AccountUser } from '../contracts';

export function supabaseConfig() {
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const value = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!key?.startsWith('sb_publishable_') || !value) return null;
  try {
    const url = new URL(value);
    if (value !== url.origin || url.protocol !== 'https:') return null;
    return { url: url.origin, key };
  } catch { return null; }
}

export function boundedFetch(input: RequestInfo | URL, init: RequestInit | undefined, timeout: number) {
  const deadline = AbortSignal.timeout(timeout);
  const incoming = init?.signal ?? (input instanceof Request ? input.signal : undefined);
  return fetch(input, {
    ...init, cache: 'no-store', redirect: 'error',
    signal: incoming ? AbortSignal.any([deadline, incoming]) : deadline,
  });
}

export function authFetch(project: string, transport: typeof fetch = fetch): typeof fetch {
  return async (input, init) => {
    const signal = AbortSignal.timeout(8000);
    const incoming = init?.signal ?? (input instanceof Request ? input.signal : undefined);
    const response = await transport(input, {
      ...init, cache: 'no-store', redirect: 'error',
      signal: incoming ? AbortSignal.any([signal, incoming]) : signal,
    });
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.origin !== project || url.pathname !== '/auth/v1/token' || !response.ok) return response;
    // Auth returns GitHub credentials with the PKCE exchange. Keep them out of SDK cookie storage.
    const session = await response.json();
    delete session.provider_token;
    delete session.provider_refresh_token;
    return Response.json(session, { status: response.status });
  };
}

export async function authClient(origin: string | null) {
  const config = supabaseConfig();
  if (!config || !origin) return null;
  const jar = await cookies();
  const secure = origin.startsWith('https:');
  const name = secure ? '__Host-sessio-auth' : 'sessio-auth';
  const cookieOptions = { name, httpOnly: true, secure, sameSite: 'lax', path: '/' } as const;
  const matching = () => jar.getAll().filter((cookie) =>
    cookie.name === name || cookie.name.startsWith(`${name}.`) || cookie.name.startsWith(`${name}-`));
  const client = createServerClient(config.url, config.key, {
    cookieOptions,
    global: { fetch: authFetch(config.url) },
    cookies: {
      encode: 'tokens-only',
      getAll: () => jar.getAll(),
      setAll: (values) => {
        for (const { name, value, options } of values) {
          const maxAge = options.maxAge === 0 ? 0 : name.includes('-code-verifier') ? 600 : 28_800;
          jar.set(name, value, { ...options, maxAge });
        }
      },
    },
  });
  return {
    client, project: config.url,
    hasSession: matching().some((cookie) => cookie.name === name || cookie.name.startsWith(`${name}.`)),
    clear: () => {
      for (const cookie of matching()) jar.set(cookie.name, '', { ...cookieOptions, maxAge: 0 });
    },
  };
}

export type Identity = { userId: string; authSession: string; expiresAt: number; account: AccountUser };
export type IdentityResult = { state: 'guest' | 'unavailable' } | { state: 'signed-in'; identity: Identity };

export async function verifyIdentity(auth: Awaited<ReturnType<typeof authClient>>): Promise<IdentityResult> {
  if (!auth) return { state: 'unavailable' };
  if (!auth.hasSession) return { state: 'guest' };
  try {
    const { data, error } = await auth.client.auth.getUser();
    if (error || !data.user) {
      return { state: !error || error.status === 400 || error.status === 401 || error.status === 403 ? 'guest' : 'unavailable' };
    }
    const github = data.user.identities?.find(({ provider }) => provider === 'github');
    const { data: verified, error: claimsError } = await auth.client.auth.getClaims();
    if (claimsError) return { state: claimsError.status && claimsError.status < 500 ? 'guest' : 'unavailable' };
    const claims = verified?.claims;
    const session = claims?.session_id;
    if (!github || claims?.sub !== data.user.id || typeof session !== 'string' ||
      !/^[\da-f-]{36}$/i.test(session) || typeof claims.exp !== 'number' || claims.exp * 1000 <= Date.now()) return { state: 'guest' };
    const profile = github.identity_data;
    const label = profile?.user_name ?? profile?.preferred_username ?? profile?.name;
    const avatar = typeof profile?.avatar_url === 'string' ? profile.avatar_url : '';
    return { state: 'signed-in', identity: {
      userId: data.user.id, authSession: session, expiresAt: claims.exp * 1000,
      account: {
        id: data.user.id,
        name: typeof label === 'string' && label.trim() ? label.slice(0, 80) : 'GitHub account',
        avatar: /^https:\/\/avatars\.githubusercontent\.com\/u\/\d+(?:\?v=\d+)?$/.test(avatar) ? avatar : null,
      },
    } };
  } catch { return { state: 'unavailable' }; }
}
