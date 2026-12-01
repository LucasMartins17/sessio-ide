# Deploy the Public Alpha

Sessio IDE v0.1.0-alpha uses the standard Next.js App Router build. The public version requires no environment variables, external datastore, Sandbox credentials, or AI service.

## Vercel

1. Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm run build`, and `npm run test:e2e`. Install Playwright Chromium before the browser tests.
2. Connect [the official GitHub repository](https://github.com/LucasMartins17/sessio-ide) to a Vercel project. Select the Next.js preset, the repository root, and Node.js 24 to match CI. Use the default build and output settings. [Next.js on Vercel](https://vercel.com/docs/frameworks/full-stack/nextjs)
3. Leave environment variables empty. Keep Sandbox development flags, operator credentials, and Vercel OIDC fixtures out of the public project. Use Vercel’s native Git integration for preview and production deployments.
4. Review the preview deployment. Open `/`, create and edit a workspace, check a static preview and a ZIP export, and try a narrow touch viewport. Check that a missing route returns 404. Send POST and DELETE to `/api/execution` and expect 404 with `Cache-Control: no-store`.
5. Verify the favicon and the public URL in the share metadata. The build uses Vercel's system production hostname when supplied by the platform. Check links to GitHub, documentation, and the MIT license.
6. Publish the reviewed revision through the project’s normal Git release process. If a regression is found, promote a known-good deployment using the Vercel dashboard.

Private Run is a separate local workflow. A project may have OIDC Federation in Team mode while its public Sessio deployment still rejects execution. Link and pull credentials only on an authorized private machine. The live smoke command stays outside CI. [Sandbox Integration](SANDBOX-INTEGRATION.md)

The optional hosted beta uses the same build and CLI-free managed Production OIDC. Keep Preview in Guest Mode, or configure Auth against a dedicated test project and exact Preview origin. Follow the separate [Production Execution guide](PRODUCTION-EXECUTION.md) to roll out Auth and enable the database and deployment switches in order. The daily reconciliation route requires the Production cron secret and the dedicated database.

## Performance budget

Target mobile Lighthouse Performance above 95 and LCP below 2.5 seconds on the landing page. Target initial workspace JavaScript below 220 KiB gzip. Keep preview, download, and language modules lazy and load assets locally.

Measure a local production build with `npm start -- --hostname 127.0.0.1 --port 3101`. Run Lighthouse in headless Chrome with the default simulated mobile configuration and record the version, throttling, device emulation, score, and LCP. Repeat on an idle test machine and keep comparison conditions consistent.

```sh
npx lighthouse@13.6.0 http://127.0.0.1:3101/ --only-categories=performance --chrome-flags="--headless" --output=json
```

For the initial JavaScript budget, sum the gzip sizes of unique external script tags in each route’s production HTML. Use gzip level 9 per asset and include compatibility scripts consistently between revisions. This measures the initial HTML references and excludes lazy editor and language chunks, inline data, CSS, and fonts. Browser transfers and real-device memory depend on the browser, cache, and workload.

### Public Alpha measurements

The November 30, 2026 local production measurements used Windows, Node.js 25.5.0, headless Chrome 144, and Lighthouse 13.6.0. Lighthouse used a 412 × 823 mobile viewport at 1.75 device pixel ratio, 150 ms simulated RTT, 1,638.4 Kbps throughput, and 4× CPU slowdown. The alpha values are medians of three runs. The Phase 02 Lighthouse values come from the historical report with the same configuration. JavaScript sizes were recalculated from both production builds with the method above.

| Metric | Phase 02 (`50942e1`) | Public Alpha |
| --- | ---: | ---: |
| Landing Lighthouse mobile performance | 99/100 | 99/100 |
| Landing LCP | 1.53 s | 1.51 s |
| Initial JavaScript gzip, landing | 173.68 KiB | 177.79 KiB |
| Initial JavaScript gzip, demo workspace | 191.82 KiB | 206.15 KiB |
| Initial JavaScript gzip, workspace setup | — | 210.46 KiB |

### Phase 03.1 measurements

Three local Lighthouse runs used the same Chrome and simulated mobile settings. Landing performance remained 99/100 at the median, with LCP at 1,515 ms compared with 1,514 ms in Phase 03. Initial JavaScript gzip measured 177.79 KiB on the landing page, 206.83 KiB in the demo workspace, and 211.13 KiB in workspace setup. The browser keeps loading editor and language modules on demand. The Sandbox SDK stays on the server.

### Phase 04 measurements

December 1, 2026 local production builds used headless Chrome 144 and Lighthouse 13.6.0 with default simulated mobile throttling. Scores and LCP use medians of three runs. The Phase 03.1 landing and bundle figures come from the previous measurements. Demo workspace performance was measured again from a clean archive of commit `5acfca7`.

| Metric | Phase 03.1 | Phase 04 |
| --- | ---: | ---: |
| Landing Lighthouse mobile performance | 99/100 | 99/100 |
| Landing LCP | 1,515 ms | 1,512 ms |
| Demo workspace Lighthouse mobile performance | 82/100 | 82/100 |
| Demo workspace LCP | 4,716 ms | 4,581 ms |
| Initial JavaScript gzip, landing | 177.79 KiB | 177.79 KiB |
| Initial JavaScript gzip, demo workspace | 206.83 KiB | 208.58 KiB |
| Initial JavaScript gzip, workspace setup | 211.13 KiB | 213.09 KiB |

Lighthouse Accessibility measured 100/100 on the landing, demo, and setup routes. The measured demo LCP element is the lazily rendered CodeMirror content. Demo performance remains below 95, while both workspace routes meet the initial JavaScript budget. Auth uses same-origin Route Handlers and has no browser SDK. The default build kept the landing and workspace routes static.
