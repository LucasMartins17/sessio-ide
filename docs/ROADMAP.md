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

## Phase 04 · Session and execution foundations

- Define server-authoritative session and filesystem contracts.
- Verify the adapter in an authorized private Vercel project, including timeouts, cancellation, egress, and cleanup.
- Design authenticated workspace ownership, rate limits, and spending quotas before expanding execution availability.
- Test the native keyboard and selection behavior on physical iOS and Android devices and keep measuring the performance budget.
- Design multi-file execution and evaluate isolated toolchains for compiled languages.

## Later

- Add scoped GitHub authentication and repository workflows.
- Add an MCP registry with per-session tool permissions.
- Add provider-neutral AI adapters, then evaluate multi-agent orchestration with explicit workspace access rules.
