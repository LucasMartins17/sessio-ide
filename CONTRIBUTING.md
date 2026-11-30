# Contributing to Sessio IDE

Use Node.js 22.19 or newer. Run `npm ci` to install the locked dependencies and `npm run dev` to work locally.

Before opening a pull request, run `npm run lint`, `npm run typecheck`, `npm run build`, and `npm run test:e2e`. Install Playwright Chromium with `npx playwright install chromium` or use `PLAYWRIGHT_CHANNEL=chrome` for an existing Chrome installation. GitHub Actions uses Node.js 24 with the full suite on Chromium and compatibility checks on Firefox and WebKit. Describe the behavior changed and the checks you ran.

For portable browser smoke tests, install Firefox or WebKit with `npx playwright install firefox webkit`, then set `PLAYWRIGHT_BROWSER` to `firefox` or `webkit` and run `npm run test:e2e -- --grep @cross-browser`. Browser runs cover simulated viewports and touch events. Report physical iOS or Android checks separately.

Keep UI text and project documentation in English. Check keyboard focus and narrow touch layouts for interaction changes. Use shared design tokens and keep editor language support lazy. Keep files and editor history in tab memory. Update [AGENTS.md](AGENTS.md) when architecture changes, and update affected docs and the changelog when user-visible behavior changes.

For bug reports, include browser and device details, steps to reproduce, and the observed result. Use the [security policy](SECURITY.md) for private reports.
