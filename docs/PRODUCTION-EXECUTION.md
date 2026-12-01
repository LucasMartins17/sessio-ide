# Production execution

Sessio's hosted Run is a private beta. A default build works as a guest editor. Hosted Sandboxes require Production on Vercel, a trusted origin, a verified GitHub user, an active Auth session and allowlist entry, an owned and unexpired workspace, valid source, and a committed PostgreSQL reservation. Preview deployments cannot create Sandboxes. Local development retains the separate [loopback workflow](SANDBOX-INTEGRATION.md).

## Vercel setup

Keep the Next.js preset and choose Node.js 24. In **Project Settings → Environment Variables**, apply these settings after creating the dedicated [Supabase project and GitHub OAuth App](AUTHENTICATION.md).

| Variable | Production | Preview and local |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Dedicated project HTTPS URL | Optional dedicated Auth test project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Dedicated project's publishable key | Optional key for the dedicated Auth test project |
| `SESSIO_APP_ORIGIN` | `https://sessio-ide.vercel.app` | Optional exact Preview HTTPS origin. Local defaults to the exact loopback host and port. |
| `SUPABASE_SECRET_KEY` | Dedicated project's server-only secret key | Leave unset |
| `CRON_SECRET` | Set a random secret of at least 32 characters | Leave unset |
| `SESSIO_REMOTE_EXECUTION_ENABLED` | Initially `0`. Use `1` during controlled rollout. | Leave unset |
| `SESSIO_REMOTE_COMMAND_TIMEOUT_MS` | Optional. Defaults to `10000`. Accepts positive integers up to `10000`. | Leave unset |
| `SESSIO_SANDBOX_DEV`, `SESSIO_SANDBOX_DEV_TOKEN`, `VERCEL_OIDC_TOKEN` | Leave unset | Authorized, local loopback environment only |

Enable Vercel's managed OIDC Federation for the same project in Team issuer mode and expose system environment variables. Keep Fluid compute enabled and check that the project can access Sandbox on its current plan. The production Function uses the Vercel request-context token with a Production subject. It does not fall back to an environment or CLI token. GitHub Client ID and Client Secret are configured in Supabase's GitHub provider panel. [Sandbox authentication](https://vercel.com/docs/sandbox/concepts/authentication) · [Vercel OIDC request context](https://vercel.com/docs/oidc/reference)

The daily Vercel Cron Job targets `/api/execution/reconcile` at 04:17 UTC. Hobby schedules run within the scheduled hour. Vercel sends the configured secret in the Authorization header. Keep the route reachable to Cron and verify a successful invocation after deployment. An operator can invoke the same HTTPS GET with the bearer secret from a private terminal if a sweep was missed. Successful responses contain counts only. [Managing Vercel Cron Jobs](https://vercel.com/docs/cron-jobs/manage-cron-jobs)

## Controlled rollout

1. Apply the migrations to the dedicated Supabase project and verify RLS and function grants. Leave the environment flag and the database switch off. Deploy the reviewed revision through the normal release process and verify guest editing, previews, and exports on the canonical domain.
2. Complete real GitHub sign-in and sign-out on the deployed workspace. Sign in again with the owner's account and approve its verified Supabase UUID in [the allowlist](DATABASE.md). Confirm the other GitHub account used for testing has no entry.
3. Set `SESSIO_REMOTE_EXECUTION_ENABLED=1` in Vercel Production and redeploy. Keep the database switch off while checking Auth and configuration. When ready for a bounded smoke test, set the singleton switch from SQL Editor.

   ```sql
   update sessio.execution_policy set accepting = true where singleton;
   ```

4. From the published workspace, use the owner account to run `print("Hello from Sessio IDE!")` in `.py`, `console.log("Hello from Sessio IDE!")` in `.js`, and `const message: string = "Hello from Sessio IDE!"; console.log(message);` in `.ts`, one at a time. Confirm stdout, exit 0, runtime, consumed quota and deletion for each. Check Stop, manual closure, expired workspace, quota refusal, and a simultaneous attempt. Use low temporary quotas to verify rejection with a small number of runs. Confirm that guest and non-allowlisted requests create no Sandboxes. Record live evidence separately from controlled tests.
5. Confirm Vercel usage and the reconciliation job. To suspend execution immediately, flip the database switch. In-flight workers detect the change during authorization polling and request Sandbox cleanup. Set the environment flag back to `0` and redeploy for a deployment-level stop.

   ```sql
   update sessio.execution_policy set accepting = false where singleton;
   ```

## Limits and accounting

| Control | Initial value |
| --- | --- |
| Per-user / shared daily reservations | 20 / 100, UTC |
| Per-user / shared concurrent leases | 1 / 2 |
| Shared burst | 10 reservations per rolling minute |
| Registration limit | 32 remote workspace registrations per user per hour |
| Remote workspace deadline | Fixed at first Run, based on remaining local duration, with an eight-hour maximum |
| Per-Sandbox resources | 1 vCPU, 2 GB memory, no ports, no drives, deny-all network, persistence disabled |
| Execution | 18 s provision/upload window, up to 10 s for syntax and execution, 45 s provider lifetime |
| Output retention in the app | Up to 16 KiB each for stdout and stderr, held in memory |
| UTC monthly nominal budget and headroom | 18,000 reserved sandbox-seconds with 20% withheld, leaving 14,400 seconds, or up to 320 reservations |

The server reserves the full provider lifetime per job, including failures and cancellations. At full use this is at most four vCPU-hours and approximately 10.7 GB-hours of provisioned memory at the provider's one-minute minimum per Sandbox, assuming one Sandbox per reservation. Vercel currently documents 5 Sandbox active CPU-hours, 420 GB-hours of Sandbox memory, 5,000 creations each month, a 10-Sandbox concurrency quota, and an initial 20 vCPU creations per minute on Hobby. The estimate excludes Function costs and other traffic or Sandbox use by the team. Compare actual usage and the provider's accounting period before changing limits. The app budget is an internal control and provider billing remains independent. [Vercel Sandbox pricing and quotas](https://vercel.com/docs/sandbox/pricing)

The local editor can restart or extend its own countdown. The fixed remote deadline remains independent, and a new workspace is required after remote expiry. Explicit end requests closure and interrupts the browser stream. Server authorization polling handles database revocation across instances. A hard Sandbox lifetime bounds remote work if a Function or network disappears. PostgreSQL and the reconciliation job preserve lease, budget, and cleanup state across invocations. [Database](DATABASE.md)
