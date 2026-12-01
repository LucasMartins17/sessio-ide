# Sessio IDE

Sessio IDE is an MIT-licensed, lightweight, mobile-first IDE for temporary browser workspaces. Its tagline is **Code anywhere. Keep what matters.** Make the public app useful on old computers, phones, tablets, and shared devices without installation or an account.

## Architecture and style

- Stack: Next.js App Router, React, strict TypeScript, Tailwind and shared CSS, Zustand, CodeMirror 6, and Playwright. Optional hosted features use Supabase Auth and PostgreSQL. The root lockfile defines the installed dependency graph.
- `src/app` owns routes and metadata. `src/features` owns the editor, explorer, preview, execution, session, and workspace. `src/stores` owns per-workspace state. Use the central file type registry for syntax, snippets, icons, and action capabilities. Read [Architecture](docs/ARCHITECTURE.md) before changing those boundaries.
- Write user-facing copy and documentation in English. Preserve the original Sessio mark and compact IDE chrome. Base colors are background `#101218`, surface `#191D26`, panel `#252A36`, border `#343844`, accent `#A78BFA`, success `#4ADE80`, warning `#FBBF24`, error `#F87171`, text `#F8FAFC`, and secondary text `#94A3B8`.
- Keep state changes atomic. Reuse shared path validation, dialog, and theme conventions. Preserve undo, cursor, and selection through editor reconfiguration. Support keyboard access, visible focus, touch targets, safe areas, and reduced motion.
- Keep downloads, preview parsers, and language extensions lazy. Package fonts locally. Target mobile Lighthouse Performance above 95, LCP below 2.5 seconds, and initial workspace JavaScript below 220 KiB gzip. Add dependencies only when existing browser APIs and packages are insufficient. Explain the cost and commit the matching lockfile. Avoid required analytics, tracking, and browser runtimes.

## Development and verification

- Use Node.js 22.19 or newer and `npm ci`. Start with `npm run dev`. Run `npm run lint`, `npm run typecheck`, `npm run build`, and `npm run test:e2e`. Install test browsers with `npx playwright install chromium`. CI uses Node.js 24.
- Test narrow and landscape touch layouts alongside desktop. Distinguish automated desktop, emulated touch, physical devices, and live provider validation. Report failures and skipped checks. Never invent test results or credentials.
- Update this file after significant architecture changes. Update the capability matrix, changelog, and affected docs for user-visible behavior or security changes. Follow [Deployment](docs/DEPLOYMENT.md). Never run `git push` automatically.

## Session, privacy, and feature boundaries

- **Available** · Setup templates, local file operations, CodeMirror editing, scoped editor preferences, Focus, panel resizing, static previews, JSON validation, and JSON/ZIP export.
- **Experimental** · Optional GitHub sign-in and allowlisted Production Run, behind server and PostgreSQL switches. Authenticate and verify workspace ownership before reading source. Reserve quota and concurrency in PostgreSQL before allocation. Keep the distinct, opt-in loopback Sandbox flow. Keep both SDKs server-side, with fixed commands, bounded output, deny-all egress, and cleanup. Require explicit authorization before acquiring credentials or running live Sandbox checks. Keep CLI evidence, SDK Run results, and controlled fixtures distinct. See [Security](SECURITY.md), [Production Execution](docs/PRODUCTION-EXECUTION.md), and [Sandbox Integration](docs/SANDBOX-INTEGRATION.md).
- **Planned** · Persistent remote filesystems, GitHub repository workflows, a Linux terminal, permitted MCP tools, provider-neutral BYOK, and collaborative AI. Track scope in the [Roadmap](docs/ROADMAP.md).
- Use absolute session deadlines and recheck on resume. Clear the live editor and cancel associated work at expiry. Hold exportable files in memory for at most two minutes after the deadline while the app can run. Keep files, output, and provider credentials out of browser storage. Supabase app sessions use HttpOnly cookies. Describe disposal as clearing application state.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
