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
4. Use only the fixtures below or other disposable code. Keep the operator token and Vercel credentials out of source files, transcripts, and logs.

### Live verification

Run each fixture as the active file. Use the corresponding extension and wait for cleanup after each run. Give the server its one-second cooldown before starting the next one.

| Case | JavaScript (.js) | TypeScript (.ts) | Python (.py) | Expected |
| --- | --- | --- | --- | --- |
| Success | `console.log("sessio-js")` | `const label: string = "sessio-ts"; console.log(label)` | `print("sessio-py")` | Success, exit code 0, expected stdout |
| Syntax error | `const value = ;` | `const value: = 1` | `print(` | Syntax check fails for JavaScript and Python. Native TypeScript parsing exits nonzero with a diagnostic. |
| Runtime error | `throw new Error("fixture")` | `throw new Error("fixture")` | `raise RuntimeError("fixture")` | Failed, nonzero exit code and diagnostic |
| Timeout | `setTimeout(() => {}, 60000)` | `setTimeout(() => {}, 60000)` | `import time; time.sleep(60)` | Timed out around the command deadline plus cleanup |
| Cancellation | Run the timeout fixture and select **Stop execution** as soon as it starts | Same | Same | Cancelled, or a stop-request notice if the connection closes before acknowledgement |

For an egress check, use `fetch("https://example.com", { signal: AbortSignal.timeout(3000) }).then(() => { console.error("unexpected network access"); process.exitCode = 1; }, () => console.log("egress denied"))` in JavaScript or TypeScript. The request should fail. In Python, use the standard library to test the same destination:

```python
from urllib.request import urlopen

try:
    with urlopen("https://example.com", timeout=3):
        print("unexpected network access")
        raise SystemExit(1)
except OSError:
    print("egress denied")
```

Confirm the sandbox has no published ports and no running session after each success, failure, timeout, or cancellation. Match the `sessio-` prefix and timestamps in the private Sandbox dashboard. Check that the nonpersistent instance is deleted and record whether cleanup was confirmed. If it cannot be confirmed, check again after the service-side deadline, including for a cancelled allocation. Record date, SDK version, image, outcome, elapsed time, and cleanup confirmation using fixture identifiers. Record missing credentials or failed checks as pending.

## Limits and lifecycle

The API compares the operator token and accepts a matching loopback HTTP origin on the development server. It validates JSON, runtime eligibility, and virtual paths before selecting an allowlisted command. It accepts one request body or run at a time per local server process and applies a short cooldown after execution. The body is capped at 1,100,000 bytes and read for up to five seconds. The provider passes source as a file with fixed command arguments. It supplies no application credentials to the program and avoids logging source or program output.

The `@vercel/sandbox` adapter uses managed Node.js and Python images with one vCPU, no published ports, a deny-all network policy, and persistence disabled. Vercel allocates 2,048 MB of RAM per vCPU. The service-side lifetime is 45 seconds. Provisioning and file transfer share an 18-second deadline, and syntax checking and execution share a 10-second deadline. Each log stream retains up to 16 KiB. The provider stops and deletes the sandbox in its cleanup path and reports when deletion cannot be confirmed. A service-side deadline bounds an allocation during connection failures. [SDK reference](https://vercel.com/docs/sandbox/sdk/javascript) · [Managed images](https://vercel.com/docs/sandbox/concepts/images)

An authorized run reports its runtime, elapsed time, available exit code, and captured stdout and stderr. Output identifies syntax failure, nonzero process exit, timeout, cancellation, and provider errors. Output is plain text with copy and clear controls. Workspace expiry, closure, and explicit Stop request cancellation and release local authorization.

## Validation and costs

Controlled tests cover runtime selection, request validation and access restrictions, output limits, cleanup, cancellation, and timeout. Live execution against Vercel has yet to be validated with authorized credentials. Vercel meters sandbox creation, active CPU, provisioned memory, and relevant transfer. Usage quotas and billing vary with plan and region. [Vercel Sandbox pricing and quotas](https://vercel.com/docs/sandbox/pricing)
