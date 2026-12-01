# Execution engine

Remote execution is opt-in. The private loopback path uses an operator token. The hosted beta uses a verified GitHub identity, PostgreSQL admission and Vercel Production OIDC. The default build and deploy work without provider credentials and reject remote execution before source parsing. The desktop and touch Run controls also open static previews and validate JSON locally.

## Runtime support

| Runtime | Supported standalone files | Behavior |
| --- | --- | --- |
| Node.js 24 | `.js`, `.mjs`, `.cjs` | Native syntax check and execution |
| Node.js 24 | `.ts`, `.mts`, `.cts` | Native type stripping for erasable TypeScript syntax |
| Python 3.14 | `.py` | Syntax check with `py_compile`, then isolated Python mode |

The server uploads only the active file, under a fixed entry name inside the sandbox. Programs can use standard-library modules. Workspace imports, package installation, TSX and JSX transforms, TypeScript type checking, and compilation toolchains for other languages are future work. Node.js type stripping has its own syntax and module constraints. [Node.js TypeScript support](https://nodejs.org/docs/latest-v24.x/api/typescript.html)

## Private development

Use the [Sandbox Integration guide](SANDBOX-INTEGRATION.md) to link the authorized development project, verify the OIDC scope, run the fixed opt-in fixtures through the browser, and confirm cleanup. The operator token authorizes the local route. The server passes the explicit Development OIDC token and its resource scope to the SDK.

## Production beta

The Production handler uses the same runtime plan, body cap, stream, Sandbox isolation, output limits, and cleanup. It accepts same-origin cookie-authenticated requests only. PostgreSQL checks workspace ownership, revocation, rate, daily and monthly reservations, concurrency, and single dispatch. Stop and workspace closure record cancellation state across Function instances. The admitted worker polls that state during provisioning and execution. See [Production Execution](PRODUCTION-EXECUTION.md) and [Database](DATABASE.md).

The project owner manually verified Python 3.14, JavaScript, and TypeScript via native type stripping through Run in the published IDE. The production Supabase snapshot and the local automated checks are documented in [Published verification](PRODUCTION-EXECUTION.md#published-verification).

## Limits and lifecycle

The API compares the operator token and accepts a matching loopback HTTP origin on the development server. It validates JSON, runtime eligibility, and virtual paths before selecting an allowlisted command. It accepts one request body or run at a time per local server process and applies a one-second cooldown after execution. The body is capped at 1,100,000 bytes and read for up to five seconds. The browser sends a job UUID in a header and in the body so Stop can cancel the read before the provider is loaded. The provider passes source as a file with fixed command arguments. It supplies no app credentials to the program and avoids logging source or output.

The `@vercel/sandbox` adapter uses managed Node.js and Python images with one vCPU, no published ports, a deny-all network policy, and persistence disabled. Vercel allocates 2,048 MB of RAM per vCPU. The service-side lifetime is 45 seconds. Provisioning and file transfer share an 18-second deadline, and syntax checking and execution share a 10-second deadline. Each log stream retains up to 16 KiB, and the adapter stops reading SDK logs at the 128 KiB per-command threshold. The provider stops and deletes the sandbox in its cleanup path and reports when deletion cannot be confirmed. A service-side deadline bounds an allocation during connection failures. [SDK reference](https://vercel.com/docs/sandbox/sdk/javascript) · [Managed images](https://vercel.com/docs/sandbox/concepts/images)

The browser requests newline-delimited JSON and receives provider stages and one terminal result. JSON-only callers can receive just the terminal result. An authorized run reports its language, runtime, elapsed time before cleanup, provider-reported command time when available, exit code, stdout, and stderr. Output identifies syntax-check failure, nonzero process exit, timeout, cancellation, and provider errors. Output is plain text with copy and clear controls. Expiry and closure release local authorization. Explicit Stop cancels the current job and leaves the operator authorization scoped to the current workspace.

## Validation and costs

Controlled tests cover runtime selection, request validation, access restrictions, output limits, cleanup, cancellation, and timeout. The developer verified Python through Sessio's loopback Run. JavaScript and TypeScript still need live Run verification, and hosted checks require the dedicated Supabase project and rollout. Usage quotas and billing vary with plan and region. [Sandbox Integration](SANDBOX-INTEGRATION.md) · [Vercel Sandbox pricing and quotas](https://vercel.com/docs/sandbox/pricing)
