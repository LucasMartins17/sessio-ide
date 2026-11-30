import { createHash, timingSafeEqual } from 'node:crypto';

type LocalEnvironment = {
  NODE_ENV?: string;
  VERCEL?: string;
  VERCEL_URL?: string;
  VERCEL_OIDC_TOKEN?: string;
  SESSIO_SANDBOX_DEV?: string;
  SESSIO_SANDBOX_DEV_TOKEN?: string;
};

export function localAccess(headers: Headers, env: LocalEnvironment) {
  const token = env.SESSIO_SANDBOX_DEV_TOKEN;
  if (env.NODE_ENV !== 'development' || env.VERCEL || env.VERCEL_URL ||
    env.SESSIO_SANDBOX_DEV !== '1' || !env.VERCEL_OIDC_TOKEN || !token || token.length < 32 || token.length > 128) return 404;
  const host = headers.get('host') ?? '';
  if (!/^(localhost|127\.0\.0\.1):[1-9]\d{0,4}$/.test(host) ||
    headers.get('origin') !== `http://${host}` ||
    headers.has('forwarded') || (headers.get('sec-fetch-site') && headers.get('sec-fetch-site') !== 'same-origin')) return 403;

  const supplied = headers.get('authorization');
  if (!supplied?.startsWith('Bearer ') || supplied.length > 135) return 401;
  const hash = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(hash(supplied.slice(7)), hash(token)) ? 200 : 401;
}
