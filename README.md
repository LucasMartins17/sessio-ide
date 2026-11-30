# Sessio IDE

**Code anywhere. Keep what matters.**

Sessio IDE is an open-source, mobile-first cloud IDE under development. Its goal is to make modern development accessible from phones, tablets, older devices, and shared computers through temporary workspaces. The project is designed for future GitHub integration, remote execution, MCP support, and provider-agnostic multi-agent AI.

## Phase 01 · Local demo

- Open a browser-local workspace with five editable example files.
- Create files, browse folders, search file contents, and switch between editor tabs.
- Edit JavaScript, TypeScript, JSON, HTML, CSS, and Markdown with CodeMirror 6. Syntax highlighting, local completion, bracket pairing, indentation, and undo/redo are available.
- On touch screens, use the native keyboard with a programming toolbar for symbols, cursor movement, indentation, and history.
- Start with a 30-minute session. Change the duration in Session Settings, check the remaining time, and export a JSON snapshot before ending the session.
- Preview the planned Terminal, GitHub, MCP, and AI integrations. The Run button explains the remote runtime requirement in the Output panel.

Workspace files and edit history live in browser memory. Reloading starts a fresh demo. A session approaching expiry displays a warning. Expiration pauses editing and offers an export before the workspace is closed. A JSON export contains the workspace's relative paths and file contents. Keep exported copies somewhere appropriate on shared devices.

When editing with a physical keyboard, press **Escape**, then **Tab** to move focus out of the editor.

## Stack

Next.js App Router, React, TypeScript in strict mode, Tailwind CSS, CodeMirror 6, Zustand, Lucide React, Geist Sans, JetBrains Mono, and ESLint. Playwright covers browser flows. Fonts are self-hosted.

## Develop locally

Use Node.js 22 or newer and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) and choose **Open Workspace**.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server. |
| `npm run lint` | Run ESLint. |
| `npm run typecheck` | Generate route types and check TypeScript. |
| `npm run build` | Build for production. |
| `npm start` | Serve the production build. |
| `npm run test:e2e` | Run Playwright against the production build. |

Before running browser tests, build the app and run `npx playwright install chromium`. To use an installed Chrome or Edge, set `PLAYWRIGHT_CHANNEL` to `chrome` or `msedge` instead. The Playwright configuration starts the production server automatically on port 3100.

The project uses the standard Next.js build and requires zero environment variables or external services for Vercel deployment. Mobile Lighthouse Performance above 90 on the home route is an optimization target.

## Roadmap

Planned work includes remote filesystems, isolated code execution, server-managed sessions, GitHub authentication and repository workflows, MCP discovery, and AI adapters for GPT, Claude, and Gemini. See the [roadmap](docs/ROADMAP.md), [architecture](docs/ARCHITECTURE.md), [contributing guide](CONTRIBUTING.md), and [security policy](SECURITY.md).

## License

[MIT](LICENSE).
