# Sessio IDE

**Code anywhere. Keep what matters.**

Sessio IDE v0.1.0-alpha is an open-source, lightweight, mobile-first editor for temporary workspaces. Start coding in your browser on a phone, tablet, or shared computer. No installation or account is required to use the public app.

## Public Alpha

Choose **Open Workspace**, give your workspace a name, pick a starter, and select a duration from 15 minutes to 8 hours. You can start empty or use the JavaScript, TypeScript, Python, or HTML & CSS starter. **Try the demo** opens a 30-minute session with five example files.

| Capability | Status |
| --- | --- |
| Local templates, folders, search, UTF-8 file import, individual downloads, JSON and ZIP exports | Available |
| CodeMirror syntax, local autocomplete and snippets, editor preferences, and per-file language override | Available |
| Native touch keyboard, contextual symbols, Focus, and desktop panel resizing | Available |
| Isolated HTML, CSS, and Markdown previews and local JSON validation | Available |
| Authorized Vercel Sandbox for standalone JavaScript, Python, and erasable TypeScript on a loopback development server | Experimental |
| Optional GitHub sign-in and hosted Run for those files | Private execution beta, currently restricted to the project owner |
| Anonymous hosted execution | Unavailable |
| Persistent remote filesystems, interactive terminal, GitHub repository workflows, MCP, and AI | Planned |

Workspaces and preferences live in tab memory. Expiry closes the editor and clears output. The workspace is available for export for up to two minutes after the deadline, then the app clears it and returns home. Export anything you want to keep before reloading, closing, or discarding the session. Exported files remain on the device.

The project owner manually verified GitHub sign-in, Python 3.14, JavaScript, TypeScript via native type stripping, and HTML and CSS previews on the published app. A read-only production Supabase check found four execution records, four confirmed cleanups, zero pending executions, and one authorized account at the time of review. The local automated suites cover the editor, preview, and execution controls with controlled fixtures for hosted Run. [Production verification](docs/PRODUCTION-EXECUTION.md#published-verification)

Private Run sends the selected file to Vercel Sandbox through the Sessio server. The file type registry lists syntax highlighting and runtime support separately. [File Types](docs/FILE-TYPES.md) · [Privacy notice](docs/PRIVACY.md)

- Press **Ctrl/Command+Shift+Enter** for the current Run or Preview action.
- Press **Shift+F10** on an Explorer item to open its actions.
- In the editor, press **Escape**, then **Tab** to move focus out.
- Resize desktop panels by dragging the separator or focusing it and pressing the arrow keys. **Shift** increases the step.

## Develop locally

Use Node.js 22.19 or newer and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000).

| Command | Purpose |
| --- | --- |
| `npm run lint` | Run ESLint. |
| `npm run typecheck` | Generate App Router types and check TypeScript. |
| `npm run build` | Create the production build. |
| `npm start` | Serve the production build. |
| `npm run test:e2e` | Run Playwright against the production build on port 3100. |

Build the app and install Chromium with `npx playwright install chromium` before running browser tests. Set `PLAYWRIGHT_CHANNEL` to `chrome` or `msedge` to use an existing installation. See [Contributing](CONTRIBUTING.md) for cross-browser checks.

## Documentation

- [Deployment](docs/DEPLOYMENT.md) covers the zero-configuration guest build and performance measurement.
- [Authentication](docs/AUTHENTICATION.md), [Database](docs/DATABASE.md), and [Production Execution](docs/PRODUCTION-EXECUTION.md) cover the optional GitHub sign-in and private beta.
- [Architecture](docs/ARCHITECTURE.md) describes the app boundaries and session lifecycle.
- [File Types](docs/FILE-TYPES.md) lists highlighting and contextual actions.
- [Execution Engine](docs/EXECUTION-ENGINE.md) documents private setup and the live verification procedure.
- [Sandbox Integration](docs/SANDBOX-INTEGRATION.md) documents authorized loopback setup, the opt-in Run smoke suite, and live validation status.
- [Roadmap](docs/ROADMAP.md), [Changelog](CHANGELOG.md), and [Security](SECURITY.md).

[MIT License](LICENSE) · [Third-party notices](public/third-party-notices.txt).
