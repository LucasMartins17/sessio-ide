# Execution engine

Remote execution is opt-in and limited to a private loopback development server. A normal build and Vercel deployment work without any provider credentials. Deployed requests receive a 404 before source parsing. The desktop and touch Run controls also open static previews and validate JSON locally.

## Runtime support

| Runtime | Supported standalone files | Behavior |
| --- | --- | --- |
| Node.js 24 | `.js`, `.mjs`, `.cjs` | Native syntax check and execution |
| Node.js 24 | `.ts`, `.mts`, `.cts` | Native type stripping for erasable TypeScript syntax |
| Python 3.14 | `.py` | Syntax check with `py_compile`, then isolated Python mode |

The server uploads only the active file, under a fixed entry name inside the sandbox. Programs can use standard-library modules. Workspace imports, package installation, TSX and JSX transforms, TypeScript type checking, and compilation toolchains for other languages are future work. Node.js type stripping has its own syntax and module constraints. [Node.js TypeScript support](https://nodejs.org/docs/latest-v24.x/api/typescript.html)

## Private development setup

1. Use a private Vercel project with Sandbox access. From the local checkout, run `npx vercel link` and `npx vercel env pull .env.local` to obtain a short-lived OIDC token. Refresh it when it expires. [Vercel Sandbox authentication](https://vercel.com/docs/sandbox/concepts/authentication)
2. In the ignored `.env.local`, set `SESSIO_SANDBOX_DEV=1` and `SESSIO_SANDBOX_DEV_TOKEN` to a separate random 32–128-character value. The [example environment file](../.env.example) shows the keys.
3. Start `npm run dev -- --hostname 127.0.0.1` and open `http://127.0.0.1:3000/workspace`. Choose **Run** on an eligible file and authorize with the Sessio development token. Vercel OIDC credentials stay on the server.
4. Verify valid JavaScript and Python programs, deliberately invalid syntax, and a bounded timeout test such as a Python file that calls `time.sleep(60)`. Check Output and the Sandbox dashboard for cleanup.

## Limits and lifecycle

The API compares the operator token and accepts a matching loopback HTTP origin on the development server. It validates the JSON request, type, and virtual path before selecting an allowlisted command. There is one in-flight execution per local server process, with a short cooldown. It passes source as a file and supplies neither user command arguments nor application credentials as process environment.

The `@vercel/sandbox` adapter uses managed Node.js and Python images with one vCPU, no published ports, a deny-all network policy, and persistence disabled. The service-side lifetime is 45 seconds. Provisioning and file transfer share an 18-second deadline, and syntax checking and execution share a 10-second deadline. Each log stream retains up to 16 KiB. The provider stops and deletes the sandbox in its cleanup path and reports when deletion cannot be confirmed. A service-side deadline bounds an allocation during connection failures. [SDK reference](https://vercel.com/docs/sandbox/sdk/javascript) · [Managed images](https://vercel.com/docs/sandbox/concepts/images)

An authorized run reports its runtime, elapsed time, available exit code, and captured stdout and stderr. Output identifies syntax failure, nonzero process exit, timeout, cancellation, and provider errors. Output is plain text with copy and clear controls. Workspace expiry, closure, and explicit Stop request cancellation and release local authorization.

## Validation and costs

Controlled tests cover runtime selection, request validation and access restrictions, output limits, cleanup, cancellation, and timeout. Live execution against Vercel has yet to be validated with authorized credentials. Vercel meters sandbox creation, active CPU, provisioned memory, and relevant transfer. Usage quotas and billing vary with plan and region. [Vercel Sandbox pricing and quotas](https://vercel.com/docs/sandbox/pricing)
