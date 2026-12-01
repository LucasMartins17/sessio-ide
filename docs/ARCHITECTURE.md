# Architecture

## Routes and rendering

The App Router statically builds the landing page, the demo at `/workspace`, and the setup shell at `/workspace/new`. The home page renders a compact preview in HTML and CSS. Setup creates the chosen tree, name, and duration in the browser. The workspace has a client boundary for the interactive tools. CodeMirror loads on demand, and language extensions load when their file types are opened. Fonts are packaged locally.

## Workspace state

Each workspace route creates its own Zustand store. The store owns an immutable file map, an explicit folder set, stable file IDs, open tabs, edit-mode overrides, the export baseline, and the session deadline. Relative paths and size limits are validated before an operation replaces the tree atomically. Moves remap tabs and active selection. Deletion prunes file state and history. JSON and ZIP exports capture a snapshot of paths, folders, and contents.

Explorer and editor tabs subscribe to path metadata and change indicators. CodeMirror caches document history, selection, and scroll by file ID so renames preserve edits. Compartments reconfigure language, document behavior, and editor preferences. A single registry describes detected type, icons, lazy syntax, and preview, validation, or execution capabilities. The status bar subscribes to cursor coordinates and offers temporary language selection. See [File Types](FILE-TYPES.md).

Desktop separators resize the two sidebars and bottom panel with pointer or keyboard controls. Focus preserves the panel sizes and collapses the chrome around the editor. Mobile uses a single active view, the native input surface of CodeMirror, and a symbol toolbar that preserves the active editor selection when pressed.

## Preview and execution

Preview loads its parser only when the view opens and debounces file changes. It converts HTML or rendered Markdown into allowlisted markup, resolves relative workspace CSS links, and passes the result to a sandboxed iframe. CSS can be previewed against a nearby HTML file or sample content. JSON validation runs locally and sends its result to Output.

The execution engine resolves a file to a runtime plan, then delegates to an implementation of `ExecutionProvider`. The loopback handler retains its cancellable process-local slot and explicit Development OIDC context. In Vercel Production, the route validates the app origin and Supabase identity, checks workspace ownership before reading source, and reserves quota and concurrency through PostgreSQL. Single dispatch and authorization polling happen before and during the shared provider flow. A Run request can choose a newline-delimited JSON stream for provisioning, running, cleanup, and a terminal result. [Execution Engine](EXECUTION-ENGINE.md) · [Production Execution](PRODUCTION-EXECUTION.md)

## Authentication and admission

Account controls query same-origin Route Handlers without making the workspace routes dynamic. The Supabase SDKs run on the server. GitHub sign-in uses a separate tab and PKCE, and the callback stores only Supabase app session credentials in HttpOnly cookies. On sign-in, the browser renders a verified public profile returned by the server. PostgreSQL holds workspace ownership, allowlist, revocation, quotas, and operational execution metadata. The server keeps submitted source in request memory and sends it directly to the Sandbox after reservation. [Authentication](AUTHENTICATION.md) · [Database](DATABASE.md)

## Session lifecycle

Starting a workspace sets its absolute deadline. The demo defaults to 30 minutes. Applying a duration replaces the deadline and keeps the files. A quick extension adds up to 15 minutes, bounded to eight hours remaining. The lifecycle checks wall-clock time in its scheduled callback and after visibility and focus changes. Code changes and Run also check the deadline at their entry points.

Expiry clears the live tree, editor cache, output, and operator authorization. The recovery deadline is always two minutes after expiry. An exportable snapshot survives only within that window. The optional hosted Run session is registered at first Run with a fixed database deadline, capped at eight hours. Closing or expiring the editor sends a keepalive request to close that server workspace and interrupts the active stream. Loopback closure keeps its separate Stop request. Manual closure waits briefly for acknowledgement before navigation. Transport cancellation, the provider deadline and the daily reconciler cover cleanup failures. Refresh and document navigation can trigger a browser warning about unexported changes. Returning through the browser's back-forward cache starts a fresh workspace.

## Future boundaries

| Capability | Extension point |
| --- | --- |
| Remote filesystem | Introduce an asynchronous file adapter at the workspace store boundary. The editor and Explorer can consume the same path and document state while saves handle remote revisions and conflicts. |
| Execution expansion | Validate the hosted beta, provider accounting and a broader abuse model before expanding access. |
| Session lifecycle | Add explicit remote workspace renewal if supported by the beta's limits and lifecycle. |
| GitHub integration | Connect Source Control to a scoped server-side repository adapter and map repository files into the workspace filesystem. |
| MCP registry | Place server discovery, permissions, and invocation policy behind the MCP feature. |
| AI provider adapters | Keep request routing and credentials on the server and expose a provider-neutral contract to the AI panel. |
| Multi-agent orchestration | Build on the provider-neutral contract and scope file and tool access to the current session. |
