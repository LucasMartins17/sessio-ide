# Sessio IDE

**Code anywhere. Keep what matters.**

Sessio IDE is an open-source, mobile-first cloud IDE under development. Its goal is to make modern development accessible from phones, tablets, older devices, and shared computers through temporary workspaces. The project is designed for future GitHub integration, remote execution, MCP support, and provider-agnostic multi-agent AI.

## Phase 02 · Editor and execution engine

- Open a browser-local workspace with five editable example files.
- Create folders and files, rename, move, duplicate, delete, import UTF-8 files, and export individual files or the whole workspace as JSON or ZIP.
- Edit recognized languages with CodeMirror 6, local completion, snippets, bracket pairing, contextual indentation, commenting, and find and replace. A file's type and icon follow its name. The status bar lets you override the editing language.
- Preview HTML, CSS, and Markdown in an isolated frame. Validate JSON and read the result in Output.
- On touch screens, use the native keyboard with a language-aware toolbar for symbols, cursor movement, indentation, and history. Expand the toolbar for more symbols.
- Start with a 30-minute session. Change the duration in Session Settings, check the remaining time, and export before ending the session.
- An optional private development adapter supports single-file JavaScript, Python, and erasable TypeScript through Vercel Sandbox. Remote execution is disabled by default and on deployments. Terminal, GitHub, MCP, and AI remain planned.

Workspace files and edit history live in browser memory. Reloading starts a fresh demo. At expiry the editor and output are cleared. When unexported changes exist, a snapshot stays in memory until the user exports or discards it. Exported files remain on the device.

Use **Ctrl/Command+Shift+Enter** for the current Run action. Press **Shift+F10** on a file or folder to open its actions. In the editor, press **Escape**, then **Tab** to move focus out.

## Stack

Next.js App Router, React, TypeScript in strict mode, Tailwind CSS, CodeMirror 6, Zustand, Lucide React, Geist Sans, JetBrains Mono, and ESLint. Playwright covers browser flows. Fonts are self-hosted.

## Develop locally

Use Node.js 22.19 or newer and npm.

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

The project uses the standard Next.js build and requires zero environment variables or external services for Vercel deployment. Mobile Lighthouse Performance above 90 on the home route is an optimization target. See [file types](docs/FILE-TYPES.md) for the language matrix and the [execution engine](docs/EXECUTION-ENGINE.md) for opt-in setup, limits, and the status of live validation.

## Roadmap

Planned work includes remote filesystems, server-managed sessions, authorized execution with quotas, GitHub repository workflows, MCP discovery, and AI adapters for GPT, Claude, and Gemini. See the [roadmap](docs/ROADMAP.md), [architecture](docs/ARCHITECTURE.md), [contributing guide](CONTRIBUTING.md), and [security policy](SECURITY.md).

## License

[MIT](LICENSE).
