type DeploymentEnvironment = {
  NODE_ENV?: string;
  VERCEL?: string;
  VERCEL_ENV?: string;
  SESSIO_APP_ORIGIN?: string;
  SESSIO_REMOTE_EXECUTION_ENABLED?: string;
};

export function appOrigin(request: Request, env: DeploymentEnvironment) {
  const host = request.headers.get('host') ?? '';
  if (env.SESSIO_APP_ORIGIN) {
    try {
      const url = new URL(env.SESSIO_APP_ORIGIN);
      if (env.SESSIO_APP_ORIGIN === url.origin && url.host === host &&
        (url.protocol === 'https:' || (!env.VERCEL && loopback.test(host) && url.protocol === 'http:'))) return url.origin;
    } catch { /* An invalid configured origin disables authentication. */ }
    return null;
  }
  return !env.VERCEL && loopback.test(host) ? `http://${host}` : null;
}

const loopback = /^(localhost|127\.0\.0\.1):[1-9]\d{0,4}$/;

export function sameOrigin(request: Request, origin: string | null) {
  const site = request.headers.get('sec-fetch-site');
  return origin !== null && request.headers.get('origin') === origin && (!site || site === 'same-origin');
}

export function productionDeployment(env: DeploymentEnvironment) {
  return env.NODE_ENV === 'production' && env.VERCEL === '1' && env.VERCEL_ENV === 'production';
}

export function remoteExecutionEnabled(env: DeploymentEnvironment) {
  return productionDeployment(env) && env.SESSIO_REMOTE_EXECUTION_ENABLED === '1';
}

export function privateJson(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}
