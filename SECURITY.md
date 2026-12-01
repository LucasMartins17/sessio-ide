# Security Policy

Security fixes target the latest revision of the project. Report vulnerabilities privately through the repository's GitHub security advisory form when available. Include the affected revision, reproduction steps, and expected impact. Use redacted examples and remove credentials and personal data from attachments.

## Public Alpha boundaries

- Workspace contents and editor history live in tab memory. Files and output remain out of browser storage. Authorized execution sends the active source file to the server and Vercel Sandbox. The optional app session uses HttpOnly cookies.
- Closing a session clears application state. Expiry clears the live editor, output, and operator authorization. The app holds an export snapshot for up to two minutes after the deadline while the tab can run. It rechecks the deadline when the tab resumes and clears the snapshot if the recovery window has elapsed. Browser or operating system recovery, crash dumps, and physical access are outside these guarantees.
- Exported JSON, ZIP, and individual files remain on the device. They contain source in plain text.
- Preview rebuilds markup from an allowlist and renders it in an opaque-origin iframe with an empty sandbox permission set and a restrictive content security policy. Scripts, navigation links, network resources, frame embedding, and form submissions are removed or blocked. CSS may affect the preview only.
- Public responses deny cross-site framing, document base changes and embedded objects. They also limit unneeded browser permissions. Keep private operator credentials out of public Vercel projects.

## Optional private execution

- The private development handler requires explicit server configuration, a loopback host and matching origin, and the separate operator token. Deployed execution is governed by the Production beta controls below.
- The backend bounds request size and body read time, validates file names and runtime eligibility, and accepts a single authorized request at a time per local server. It uses fixed commands and uploads only the active file. It avoids logging source, program output, and credentials. The development token and Vercel credentials stay out of the microVM.
- The SDK uses the explicit server-side OIDC context. The operator token has a separate purpose and lives only in the local workspace's memory. Run and Stop requests reject redirects. The authorized execution response is streamed without caching.
- The SDK creates a nonpersistent sandbox with a fixed service-side deadline, one vCPU, no public ports, and denied network access. One in-process slot covers upload through cleanup. Ending a session clears local output and waits briefly for Stop acknowledgement when possible. If remote cleanup cannot be confirmed, the service deadline remains the fallback.
- The adapter has controlled test coverage. Live SDK isolation and cleanup remain pending. Use a private machine and a verified Development OIDC project for live tests. See [Sandbox Integration](docs/SANDBOX-INTEGRATION.md).

## Production private beta

- Production Run is disabled by default at both deployment and database layers. Preview cannot allocate. Same-origin mutation routes use a configured HTTPS origin and Fetch Metadata when present. OAuth uses PKCE and fixed redirect destinations. Supabase app cookies are host-only, Secure on deployed HTTPS, SameSite=Lax, and HttpOnly. GitHub provider tokens are discarded during exchange.
- The server checks the verified Supabase UUID and Auth session against a private allowlist and the workspace owner before reading source. PostgreSQL repeats authorization at reservation and dispatch. It enforces distributed rate, daily and monthly quotas, active leases, and idempotency. Failure to verify admission results in zero allocations.
- One managed production OIDC allocation uses one vCPU, 2 GB RAM, no exposed ports, denied network egress, and no persistence. The app retains up to 16 KiB per output stream and stops reading SDK logs after the command reaches its 128 KiB log threshold. Source, paths, output, OAuth credentials and detailed upstream errors stay out of the database and application logs. Runtime and outcome metadata have a documented retention policy. [Privacy notice](docs/PRIVACY.md)
- Sign-out and workspace closure revoke admission. Stop is owner- and session-scoped. Active workers poll cancellation and revocation and attempt cleanup even when the client disconnects. The provider lifetime is a fallback during infrastructure loss. Reconciliation only looks up and removes known Sandbox names, without resuming them.
- The database emergency switch takes effect on admission and worker checks without a redeployment. The deployment-level flag can also disable new jobs. Rotate project keys through their respective dashboards and keep the privileged Supabase key server-only. [Authentication](docs/AUTHENTICATION.md) · [Database](docs/DATABASE.md) · [Production Execution](docs/PRODUCTION-EXECUTION.md)

## Dependency audit

The Phase 04 audit found one Zod resource-exhaustion advisory and three parent-package alerts in the production Sandbox dependency graph. The lockfile keeps Sandbox 5.0.0 and applies a scoped Zod 4.6.7 override under `@vercel/cli-config`. Both the full and production-only npm audits returned zero advisories after the update. [Zod advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)
