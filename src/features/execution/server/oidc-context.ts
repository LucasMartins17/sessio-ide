export function sandboxOidcContext(token: string | undefined, environment?: 'production') {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3 || parts.some((part) => !part || !/^[\w-]+$/.test(part))) return null;
  try {
    // The claims only scope the request. Vercel authenticates the original token.
    const { owner_id, project_id, exp, sub } = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    if (typeof owner_id !== 'string' || !owner_id || typeof project_id !== 'string' || !project_id ||
      typeof exp !== 'number' || !Number.isFinite(exp) || exp <= Date.now() / 1000) return null;
    if (environment && (typeof sub !== 'string' || !sub.endsWith(`:environment:${environment}`))) return null;
    return { teamId: owner_id, projectId: project_id, token };
  } catch {
    return null;
  }
}
