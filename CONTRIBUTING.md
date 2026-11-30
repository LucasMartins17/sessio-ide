# Contributing to Sessio IDE

Use Node.js 22 or newer. Run `npm ci` to install the locked dependencies and `npm run dev` to work locally.

Before opening a pull request, run `npm run lint`, `npm run typecheck`, and `npm run build`. For workspace or navigation changes, run `npm run test:e2e` after installing Playwright Chromium with `npx playwright install chromium`. Describe the behavior changed and the checks you ran.

Keep user interface text and project documentation in English. Check keyboard focus and narrow touch layouts for interaction changes. Use shared design tokens and keep editor language support lazy. Keep Phase 01 files in browser memory and avoid adding external services to the demo.

For bug reports, include browser and device details, steps to reproduce, and the observed result. Use the [security policy](SECURITY.md) for private reports.
