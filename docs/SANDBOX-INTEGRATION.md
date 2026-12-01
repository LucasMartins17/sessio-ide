# Private Vercel Sandbox integration

This guide covers **Run** on an explicitly enabled loopback development server. Each run uses one nonpersistent Sandbox. The default hosted app requires zero Sandbox configuration. The separately configured [Production beta](PRODUCTION-EXECUTION.md) uses an authenticated allowlist and shared admission.

## Evidence and supported files

The developer reported that the official Sandbox CLI successfully ran Python 3.14.4, Node.js 24.22.3, and TypeScript via Node type stripping in `vercel-sandbox-default-project`. That session used Ubuntu 26.04.1 LTS, had Git 2.53.0 and APT, lacked GCC, G++, and Java by default, and was closed with `--rm`. The developer also reported Team issuer mode on the separate `sessio-ide` project. The CLI test establishes what ran in its own project. The linked development OIDC token determines which project receives Sessio's SDK allocations. [Sandbox authentication](https://vercel.com/docs/sandbox/concepts/authentication) · [OIDC issuer modes](https://vercel.com/docs/oidc)

| Files | Managed image | Verification |
| --- | --- | --- |
| `.py` | `vcr.vercel.com/vercel/sandbox/python:3.14` | Python ran via CLI and was confirmed through Sessio Run on the linked Development project. |
| `.js`, `.mjs`, `.cjs` | `vcr.vercel.com/vercel/sandbox/node:24` | JavaScript ran via CLI. All three Sessio extensions are in the smoke suite. |
| `.ts`, `.mts`, `.cts` | Same Node image | Type stripping ran via CLI. All three Sessio extensions are in the smoke suite. |

The managed tags can receive updates. Record the image and observed runtime version during live verification. Node removes erasable types. Enums, parameter properties, TSX, compilation and full type checking are outside the execution plan. Each upload contains one file. Standard-library imports can work within that file. Workspace imports and package installation are unavailable. [Managed images](https://vercel.com/docs/sandbox/concepts/images) · [Node.js TypeScript modules](https://nodejs.org/docs/latest-v24.x/api/typescript.html)

The developer linked the local app to the `sessio-ide` Vercel project via Development OIDC and confirmed Python 3.14 in the actual Run UI. The program printed `Hello from Sessio IDE!` followed by 0 through 4. Output showed Vercel Sandbox, **Execution succeeded**, exit code 0, a 1,450 ms elapsed time and 28 ms command duration. This was a manual Python check. The JavaScript and TypeScript UI runs and the full live smoke suite remain pending.

## Set up on a private machine

Use a personal computer or an authorized private environment. Confirm the exact team and existing project in the Vercel dashboard, verify that Sandbox is available and that the project has Development OIDC configured, and review the usage budget. Choose the authorized project explicitly. The CLI's earlier default project and the app project have separate scopes. Use an environment with no unrelated development secrets, since `env pull` can fetch all variables in that environment. Keep the public deployment free of Sessio's private flags and operator token. [Sandbox overview](https://vercel.com/docs/sandbox) · [Vercel CLI link](https://vercel.com/docs/cli/link) · [Vercel CLI env](https://vercel.com/docs/cli/env)

Run these commands in the checkout after authorization. Select the existing authorized project when prompted. Review any existing `.env.local` before pulling development variables. Both `.env.local` and `.vercel/` are ignored by Git.

```sh
npm ci
npx playwright install chromium
npx vercel link
npx vercel env pull .env.local --environment=development
```

Add a separate random operator token to the ignored local file. With PowerShell, the following appends fresh options without printing the token. Remove prior definitions of these two Sessio keys in your local editor if the file already contains them.

```powershell
@'
const { appendFileSync } = require('node:fs');
const { randomBytes } = require('node:crypto');
appendFileSync('.env.local', '\nSESSIO_SANDBOX_DEV=1\nSESSIO_SANDBOX_DEV_TOKEN=' + randomBytes(32).toString('hex') + '\n', { mode: 0o600 });
'@ | node -
npm run dev -- --hostname 127.0.0.1 --port 3000
```

Open `http://127.0.0.1:3000/workspace` for a manual run. Choose **Run**, then enter only the Sessio operator token from your local file. The OIDC token belongs to the server. Use a local editor to read the operator value and avoid copying either credential into shell output, screenshots, logs, or chat. For the scripted run, the script reads the operator value from the private file in memory. If OIDC expires, stop the local server, re-pull Development variables, check that the two Sessio options are present, and restart. The adapter uses the explicitly supplied OIDC token with its team and project claims. Vercel validates the token.

Use local browser touch emulation to test the private mobile UI. Keep the server bound to loopback.

## Run the smoke checks

With the local server running, use a second terminal in the same checkout:

```sh
npm run sandbox:smoke -- --live
```

The script verifies the linked-project claims, checks local authorization without submitting code, and drives the actual **Run** button in Chromium. It submits a maximum of 16 fixed fixtures sequentially, with a cooldown and no run retries. It stops on failure and attempts cancellation of the known job on failure or interruption. It reports fixture names, outcome, elapsed time, and cleanup acknowledgement. Debug tracing stays off and neither source nor program output is printed.

| Case | Expected observation |
| --- | --- |
| Valid Python and all six Node extensions | Success, expected stdout, exit 0, deletion confirmed. The JavaScript fixture also checks that both app credentials are absent from the guest environment. |
| Python syntax error and runtime exception | Syntax check failure and nonzero runtime exit respectively, with stderr and confirmed deletion. |
| JavaScript syntax error | Syntax check failure, nonzero exit, stderr, deletion confirmed. |
| Unsupported TypeScript enum | Native Node parse failure, nonzero exit, diagnostic, deletion confirmed. |
| Controlled timeout | A timer longer than the command window ends with the timeout status. |
| Cancel during execution | Running is shown, Stop is accepted, cancellation and cleanup follow. |
| Bounded output | Stdout stops at 16 KiB, the truncation notice is present, and the small stderr marker is retained. |
| Denied egress | A bounded request to a benign external destination fails, with no outbound success reported. Use dashboard network evidence to corroborate the result. |
| End session during execution | The running workspace closes, the local server acknowledges the stop request, and the dashboard confirms deletion. |

Watch the project dashboard during the script. Correlate instance names beginning with `sessio-` by timestamp. Confirm no exposed ports, no persistent instance, and no active session after successful runs, failures, or cancellation. A stop acknowledgement means the server accepted the request. Confirm remote deletion in the dashboard for the final session-close case, where the UI intentionally discards the result. If the app reports unconfirmed deletion, wait for the configured service deadline, then stop and delete only confirmed leftovers in that project. Stop the local server after validation and remove the test-only local credentials when finished.

## Limits and cost

The server admits one request or run at a time, including cleanup. It caps request bodies at 1,100,000 bytes and source at 160,000 UTF-16 code units and 512,000 UTF-8 bytes. Each run uses one vCPU with the provider's 2 GB allocation, no mounts, zero published ports, and deny-all egress. Provisioning and upload share 18 seconds, syntax checking and execution share 10 seconds, and a 45-second provider session deadline bounds an interrupted allocation. Stop and delete each have a separate four-second request deadline. Each capture stream retains 16 KiB. Provider failure messages omit upstream details.

Vercel meters creations, active CPU, provisioned memory and relevant traffic. Its pricing page also describes minimum provisioned-memory billing increments. Sixteen fixtures can consume 16 creations even when they complete quickly. Check the plan and usage before enabling the live suite. Estimated billing depends on provider terms and region. [Sandbox pricing and quotas](https://vercel.com/docs/sandbox/pricing) · [SDK reference](https://vercel.com/docs/sandbox/sdk/javascript)

## Phase 03.1 verification

The public alpha returned HTTP 200 at the landing page and 404 for GET, POST, and DELETE on `/api/execution`. The checkout used for development had no local project link or authorized OIDC token. The live script therefore remains pending.

Lint, typecheck, and the production build passed. Chromium passed all 46 tests, including 13 focused execution-engine checks. Firefox and WebKit passed 12 compatibility checks each. The controlled tests use fixtures or a fake provider for the execution contract, runtime allowlist, authorization, streaming phases, cancellation, output boundaries, and UI. A separate local Next.js check exercised the private HTTP route with an invalid OIDC fixture. It rejected allocation and returned a sanitized streamed failure. These checks consumed zero Sandbox resources.

Record future live results by date, project, SDK version, runtime version, fixture result, and confirmed cleanup. Keep credentials and source out of that record.
