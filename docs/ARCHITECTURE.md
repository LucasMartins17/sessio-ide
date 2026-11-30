# Architecture

## Routes and rendering

The App Router serves the home page and the workspace shell as static routes. The home page renders a compact preview in HTML and CSS. The workspace has a client boundary for the interactive tools. CodeMirror loads on demand in the workspace, and language extensions load when their file types are opened. Fonts are packaged locally with the application.

## Workspace state

Each workspace route creates its own Zustand store. The store owns an immutable file map, an explicit folder set, stable file IDs, open tabs, edit-mode overrides, the export baseline, and the session deadline. Relative paths and size limits are validated before an operation replaces the tree atomically. Moves remap tabs and active selection. Deletion prunes file state and history. JSON and ZIP exports capture a snapshot of paths, folders, and contents.

Explorer and editor tabs subscribe to path metadata and change indicators. CodeMirror caches document history, selection, and scroll by file ID so renames preserve edits. Compartments reconfigure the active language, indentation, and comments. A single registry describes detected type, icons, lazy syntax, and preview, validation, or execution capabilities. The status bar subscribes to cursor coordinates and offers temporary language selection. See [file types](FILE-TYPES.md).

## Preview and execution

Preview loads its parser only when the view opens and debounces file changes. It converts HTML or rendered Markdown into allowlisted markup, resolves relative workspace CSS links, and passes the result to a sandboxed iframe. CSS can be previewed against a nearby HTML file or sample content. JSON validation runs locally and sends its result to Output.

The execution engine resolves a file to a runtime plan, then delegates to an implementation of `ExecutionProvider`. The API gate and payload validation sit before the provider. The optional server-side Vercel adapter uses the selected Managed Image, a fixed entry path, a detached command and bounded streams, and cleanup after the run. The client displays actual provider results or an availability notice. See [execution engine](EXECUTION-ENGINE.md).

## Session lifecycle

Opening the workspace starts a 30-minute local countdown. Applying one of the six duration options replaces the deadline. The timer derives its display from that absolute deadline and checks the current time after visibility and focus changes. On expiry, the live workspace, editor cache, output, and operator authorization are cleared. A dirty export snapshot survives until the user downloads or discards it. Ending or expiring a session aborts its outstanding request and asks the server to stop a known sandbox execution. Refresh and document navigation can trigger a browser warning about unexported changes.

The session clears its application state before returning home. Returning through the browser's back-forward cache starts a fresh workspace.

## Future boundaries

| Capability | Extension point |
| --- | --- |
| Remote filesystem | Introduce an asynchronous file adapter at the workspace store boundary. The editor and Explorer can consume the same path and document state while saves handle remote revisions and conflicts. |
| Execution authorization | Introduce server-side identity, workspace ownership, job-level permissions, rate limits, and quotas before permitting public use. |
| Session lifecycle | Replace the local deadline lifecycle with an authoritative server session, keeping countdown display and close/export controls in the client. |
| GitHub integration | Connect Source Control to a scoped server-side repository adapter and map repository files into the workspace filesystem. |
| MCP registry | Place server discovery, permissions, and invocation policy behind the MCP feature. |
| AI provider adapters | Keep request routing and credentials on the server and expose a provider-neutral contract to the AI panel. |
| Multi-agent orchestration | Build on the provider-neutral contract and scope file and tool access to the current session. |
