# Roadmap

## Phase 01 · Local editor foundation

- App Router, responsive IDE layout, and Sessio design tokens.
- Editable demo filesystem, local search, multiple file tabs, and touch programming tools.
- Configurable demo session deadlines, expiry warnings, and JSON export.
- Honest placeholders for execution, GitHub, MCP, and AI.

## Phase 02 · Intelligent editor and execution engine

- File type registry, language icons, extra syntax modes, local snippets, and contextual touch controls.
- Folder-aware file management, import, individual downloads, JSON, and ZIP exports.
- Isolated HTML, CSS, and Markdown previews, local JSON validation, and structured output.
- Optional, development-only Vercel Sandbox adapter for JavaScript, Python, and erasable TypeScript.

## Phase 03 · Public Alpha

- Add named local workspace templates, editor preferences, Focus, and panel resizing.
- Add bounded session recovery, release metadata, production CI, and a standard Vercel release procedure.
- Keep the Sandbox adapter experimental and the public execution API closed.

## Phase 03.1 · Private Run integration

- Stream real provider phases to Run and Output on loopback.
- Harden OIDC scope, cancellation, and cleanup. Keep the SDK on the server.
- Run the opt-in smoke suite against the authorized Development project when available. The CLI results describe a separate verification. [Sandbox Integration](SANDBOX-INTEGRATION.md)

## Phase 04 · Authentication and private hosted execution

- Implement server-side GitHub OAuth through Supabase Auth and preserve the credential-free Guest workspace. [Authentication](AUTHENTICATION.md)
- Use PostgreSQL ownership, fixed deadlines, revocation, rate limits, budgets, concurrency, and idempotency. Keep source in the request, and record metadata in the durable lease and quota ledger. [Database](DATABASE.md)
- Reuse the streamed Sandbox engine with Production OIDC, strictly scoped runtime plans, and daily reconciliation. The hosted beta defaults to disabled. [Production Execution](PRODUCTION-EXECUTION.md)
- Set up the dedicated Supabase project and validate GitHub sign-in and a Python run on the deployed workspace. [Production verification](PRODUCTION-EXECUTION.md#published-verification)

## Phase 04.1 · Public release audit

- Record the owner's successful manual runs of Python 3.14, JavaScript, and TypeScript via native type stripping, along with HTML and CSS previews in the published app.
- Record the production Supabase snapshot of four execution records, four confirmed cleanups, no pending executions, and one authorized account. Document the two hosted migration versions. [Database](DATABASE.md#reconcile-an-existing-remote-ledger)
- Verify browser behavior and execution controls with local Playwright fixtures and PostgreSQL tests. [Verification evidence](PRODUCTION-EXECUTION.md#published-verification)

Before expanding access beyond the private beta, measure provider usage under load and evaluate abuse controls and operational capacity.

### Future toolchains

The file registry recognizes C (GCC), C++ (G++), Java (JDK), C# (.NET SDK), Go, Rust, PHP, Ruby, and Kotlin for editing. Their run commands remain unavailable. Start with a documented managed image where it supplies the required toolchain. For other runtimes, compare a version-pinned custom image against a clean snapshot built by operators. A prebuilt image or snapshot can avoid installs on the code path but increases image or storage cost and adds patching and distribution work. Measure cold start, build size, and isolation. Keep snapshot builds free of user data and credentials. Avoid package installation on user jobs because it adds network access, startup time, and supply-chain exposure. [Managed and custom images](https://vercel.com/docs/sandbox/concepts/images) · [Snapshots](https://vercel.com/docs/sandbox/concepts/snapshots)

Also test native keyboard behavior and selection on physical iOS and Android devices and continue measuring the performance budget.

## Later

- Add scoped GitHub repository workflows.
- Add an MCP registry with per-session tool permissions.
- Add provider-neutral AI adapters, then evaluate multi-agent orchestration with explicit workspace access rules.
