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

## Phase 04 · Session and execution foundations

### Authorization and admission

1. Authenticate a user server-side and store authoritative workspace ownership, session deadlines, and revocation state. Check ownership and the current session on all job creation, status, and cancellation requests. Keep provider credentials in a worker-side scope.
2. Use durable shared admission. In one transaction, reserve per-user quota and a global concurrency slot, create an idempotent job, and hand it to a bounded worker queue. Use distributed rate limits by user and network signal with conservative defaults. Fail closed when admission storage is unavailable.
3. Reserve estimated usage before allocation and reconcile provider usage on completion. Apply per-user and project-wide daily ceilings, an emergency stop, and an explicit policy for aborted or lost jobs. Durable job records should store operational metadata with short retention and exclude source, credentials, and routine output from logs.
4. Put each allocation behind a lease and hard runtime deadline. Revocation, cancellation, and expiration must stop new work and trigger cleanup. A reconciler should stop orphaned resources and release slots only after cleanup or a confirmed provider deadline.
5. Apply per-job inputs, output caps, resource limits, default denied egress, and an allowlist. Combine abuse signals, operator controls, and budget alerts. Exercise distributed concurrency, identity isolation, retries, revocation, and failure recovery before exposing any public execution.

An in-process Vercel Function counter cannot enforce a global quota across instances. Evaluate managed PostgreSQL, including Supabase, for transactional admission, durable job state, and row-level access. An optional distributed limiter can absorb bursts while the database remains authoritative for reservations and quotas. Compare failure behavior, operations, and cost before selecting a service. [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security)

### Future toolchains

The file registry recognizes C (GCC), C++ (G++), Java (JDK), C# (.NET SDK), Go, Rust, PHP, Ruby, and Kotlin for editing. Their run commands remain unavailable. Start with a documented managed image where it supplies the required toolchain. For other runtimes, compare a version-pinned custom image against a clean snapshot built by operators. A prebuilt image or snapshot can avoid installs on the code path but increases image or storage cost and adds patching and distribution work. Measure cold start, build size, and isolation. Keep snapshot builds free of user data and credentials. Avoid package installation on user jobs because it adds network access, startup time, and supply-chain exposure. [Managed and custom images](https://vercel.com/docs/sandbox/concepts/images) · [Snapshots](https://vercel.com/docs/sandbox/concepts/snapshots)

Also test native keyboard behavior and selection on physical iOS and Android devices and continue measuring the performance budget.

## Later

- Add scoped GitHub authentication and repository workflows.
- Add an MCP registry with per-session tool permissions.
- Add provider-neutral AI adapters, then evaluate multi-agent orchestration with explicit workspace access rules.
