# Cloudflare migration runbook

The migration starts from `70d9915`, the verified Phase 1 merge. Keep [the original route fixture](../tests/baseline/routes.json), [the rendered semantic fixture](../tests/baseline/semantics.json), and [the content fingerprints](../tests/baseline/content.json) as independent references. Their contents did not change.

## Architecture and routing

Next.js emits static assets. The Worker handles `/api/contact` and returns 404s for unknown API paths. Wrangler uses asset-first serving, with Worker-first rules scoped to `/api` and `/api/*`. The asset router handles HTML 404s, and the `/_next/*` exclusion sends missing framework assets directly to Static Assets. Diagnostic builds expose an `X-PUC-Worker: executed` response header only when the Worker runs.

The old server accepted all 696 combinations of 58 subject aliases and 12 categories. I requested every combination on the pre-migration server, and all returned HTTP 200. The export includes all 696, including the eight archive category links and 508 additional placeholder combinations outside the linked baseline. The sitemap still uses the separate populated-category inventory. Its 287 URLs, their order, and the 904 resource records are held to the original fixtures. Keep `npm run sync-data` and the Python content generator out of deployment.

Wrangler's default HTML slash redirect is temporary. The build writes explicit 308 redirects for the 802 non-root page paths, with query forwarding verified by HTTP tests. `/offline.html` uses an internal asset rewrite so the service worker receives a non-redirected cacheable response. The rewrite uses a reserved internal asset path so the existing `/offline` 404 stays intact. The build sets the existing JavaScript MIME type on `/sw.js`. The sitemap and page canonicals continue to use the production hostname.

The standalone static 404 file includes the framework's 404 heading and normal site navigation in its initial HTML. In the original server response, those headings and links were absent from the initial 404 HTML. The test lists the exact allowed heading and navigation differences for the two missing-path probes and still requires HTTP 404 and the original noindex directive. This preserves the default framework error page without routing those navigations through application code.

The combined design met local routing checks and the [controlled edge sample](cloudflare-preview-verification.md). If deployed telemetry shows sustained Worker invocations for ordinary missing assets or page traffic, measure the patterns and daily request budget before cutover. A separate API Worker attached only to the same-host `/api/*` route, with an asset-only site Worker, can isolate API invocations from static traffic. That architecture would require validating route precedence on the production zone. The current repository keeps a single Worker.

The verified fixture export contains 4,869 files and 105,872,082 bytes before Wrangler processes control files. The largest single asset is `model-papers.html` at 2,139,584 bytes. Both are below the Workers Free limits of 20,000 files and 25 MiB per asset. The Worker bundle is separate from the static tree.

## Reproduce verification

Use Node.js 24 and its bundled npm.

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build:baseline
npx --no-install playwright install chromium
npm run test:e2e
npm run audit:report
```

`build:baseline` emits `out/` with analytics and display ads disabled. The fixture command generates a fresh private canary before Next.js builds, passes it to the build and Wrangler dry run, and rejects the exact value in the static tree or Worker bundle. The mocked rewarded suite uses a fixture network code and its own intercepted browser context. The PWA test and [network measurement](cloudflare-network.md) use normal browser caching and service workers without request interception.

To inspect the production site's current behavior, run `node scripts/smoke-production.mjs`. It performs a few GET requests and never submits the contact form or executes browser scripts.

## Preview deployment

```sh
npm run build:preview
PUC_PREVIEW_LOCAL=1 npm run test:e2e
npx --no-install wrangler whoami
npm run preview:deploy
PUC_PREVIEW_URL=https://puc-notes-migration-preview.YOUR-SUBDOMAIN.workers.dev npm run test:e2e
```

The preview has its own Worker name and builds into `out-preview/`. It emits `X-Robots-Tag: noindex, nofollow` for assets and Worker responses. Analytics, display ads, live rewarded ads, and contact delivery are disabled. The preview needs no Resend secrets, and the remote test target makes read-only requests. For terminal commands, use `npx --no-install wrangler` when Wrangler is not globally installed.

See the isolated preview and local Wrangler results in the [preview verification](cloudflare-preview-verification.md). Wrangler bindings are environment-specific. Preview declares an empty rate-limit binding list because contact delivery is disabled and preview exits before rate limiting or delivery. The production binding remains configured and the local contact HTTP tests exercise throttling with a mock. Authenticate only if `wrangler whoami` reports that authorization is missing.

## Environment and mail

| Variable | Scope | Behavior |
| --- | --- | --- |
| `RESEND_API_KEY` | Production Worker secret | Send-only key for the verified Resend sender. The static build does not use it. |
| `CONTACT_FROM` | Production Worker secret | Plain sender address on a domain verified in Resend. The Worker adds the display name. |
| `CONTACT_EMAIL` | Production Worker secret | Intended support inbox. Confirm the recipient and delivery before cutover. |
| `CONTACT_MODE` | Worker variable | Defaults to `disabled`. Set to `live` only for the approved production deployment. `test` requires a mock service binding. |
| `CONTACT_RATE_LIMITER` | Native Worker binding | Five submissions per minute per connecting IP in each Cloudflare location. A live deployment fails closed if the binding is absent. |
| `NEXT_PUBLIC_ADSENSE_CLIENT_ID` | Production static build | Existing public publisher ID. Preview and fixture builds ignore it. |
| `PUC_ENABLE_REWARDED_ADS`, `NEXT_PUBLIC_GAM_NETWORK_CODE` | Production static build | Live rewarded requests require the explicit flag and the GAM network code. Leave the flag unset pending independent policy and account verification. With the flag off, the unlock button still runs the existing artificial five-second fallback countdown before granting a pass. |
| `PUC_PREVIEW_LOCAL`, `PUC_PREVIEW_URL` | Tests only | Select the isolated Wrangler environment or an explicitly supplied `workers.dev` preview. |
| `PUC_PREVIEW`, `PUC_TRACE_ROUTING` | Preview or local Worker | Enforce preview noindex and mail disablement, or annotate responses for routing verification. |

No sender domain or inbox was verified from this workspace. Set Worker secrets through `wrangler secret put RESEND_API_KEY`, `wrangler secret put CONTACT_FROM`, and `wrangler secret put CONTACT_EMAIL` only in the intended account during the authorized rollout. Confirm delivery manually to a controlled inbox. Existing automated tests use a mocked provider, including real HTTP requests to the local Worker.

The contact form uses strict JSON validation, a 24 KiB body limit, field limits and HTML escaping. Method, content type and origin are checked first. Enabled delivery uses native rate limiting before reading JSON, and malformed or oversized JSON consumes the same request allowance. Disabled or incompletely configured delivery returns 503 before reading the body. Rate limiting is per Cloudflare location and approximate. Monitor shared campus and mobile IPs for false positives. Turnstile is an option if abuse warrants a bot challenge. It would add a browser flow and token-verification request, so this migration does not make it a dependency.

## Security and release gates

[The reproducible npm audit](dependency-audit.md) identifies direct and transitive advisories. The [exposure review](cloudflare-dependency-exposure.md) covers the twelve original high-rated findings and the retained Vercel deployment. The dedicated remediation commit upgraded Next.js and its ESLint config to 16.4.5, cross-spawn to 7.1.2, and proxy-addr to 2.0.8. The full Vercel baseline suite passed before subsequent hosting changes. Remaining findings include build and shadcn CLI dependencies; a production-scope npm result does not establish Worker reachability. Next.js is required for the build and the retained Vercel deployment still uses its own dependency versions. Confirm the retained deployment's patch level, check newly published advisories and audit the actual Worker bundle before approving a production cutover.

## Cutover and rollback

1. Record the last known-good Vercel deployment ID, direct URL, current domain routing, DNS records and TTLs. Verify that deployment independently and keep it available. The migration branch includes `vercel.json` to disable Git-triggered Vercel deployments. Before merging or promoting migration code, verify that safeguard and coordinate a Vercel-side freeze on the production branch and manual promotion paths. A deployment from a different commit or a manual promotion can bypass repository configuration.
2. After independent review, verify the isolated Cloudflare preview, ad and analytics settings, contact delivery to the verified inbox, and the full route, SEO, PWA and security gates. Build with the production variables and explicitly approve the contact mode and DNS changes. Keep the rewarded live flag disabled pending approval.
3. After a separately authorized cutover, monitor error rates, Worker invocations, contact delivery and key search landing paths against the pre-cutover baseline. Check the apex redirect, main canonicals, redirects and sitemap from independent clients.
4. If contact delivery, 404s, redirects or key routes regress, restore the last tested Cloudflare version when it is known good, or return routing to the retained Vercel deployment using the recorded DNS configuration. Retest before merging future changes and account for stale CDN and service-worker caches. Keep both deployments and their logs until the cutover is stable.
