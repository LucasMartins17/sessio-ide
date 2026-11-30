# Architecture

## Routes and rendering

The App Router serves the home page and the workspace shell as static routes. The home page renders a compact preview in HTML and CSS. The workspace has a client boundary for the interactive tools. CodeMirror loads on demand in the workspace, and language extensions load when their file types are opened. Fonts are packaged locally with the application.

## Workspace state

Each workspace route creates its own Zustand store. The store owns paths, file contents, open tabs, cursor coordinates, the export baseline, and the session deadline. Editors keep their CodeMirror states, selections, scroll positions, and history for the duration of the live editing session. CodeMirror transactions update the store for edits. The filesystem functions validate relative paths and operate on immutable maps. A JSON export snapshots the current path and content pairs through a browser download.

Explorer and editor tabs subscribe to path metadata and change indicators. The working document, editor selection and undo stack stay inside CodeMirror. The status bar subscribes to the cursor coordinates. This lets typing update the components that display change or cursor information without rebuilding navigation or panels.

## Session lifecycle

Opening the workspace starts a 30-minute local countdown. Applying one of the six duration options replaces the deadline. The timer derives its display from that absolute deadline and checks the current time after visibility and focus changes. At expiry, the editor unmounts and the session offers export or dismissal. Manual ending prompts before discarding. Refresh and document navigation can trigger the browser's native warning when unexported changes exist. The warning depends on browser support and prior user interaction.

The session clears its application state before returning home. Returning through the browser's back-forward cache starts a fresh workspace.

## Future boundaries

| Capability | Extension point |
| --- | --- |
| Remote filesystem | Introduce an asynchronous file adapter at the workspace store boundary. The editor and Explorer can consume the same path and document state while saves handle remote revisions and conflicts. |
| Sandbox provider | Add a server-side execution provider and route its job status and logs to the Run and Terminal surfaces. |
| Session lifecycle | Replace the local deadline lifecycle with an authoritative server session, keeping countdown display and close/export controls in the client. |
| GitHub integration | Connect Source Control to a scoped server-side repository adapter and map repository files into the workspace filesystem. |
| MCP registry | Place server discovery, permissions, and invocation policy behind the MCP feature. |
| AI provider adapters | Keep request routing and credentials on the server and expose a provider-neutral contract to the AI panel. |
| Multi-agent orchestration | Build on the provider-neutral contract and scope file and tool access to the current session. |
