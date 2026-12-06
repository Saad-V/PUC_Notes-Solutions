# PUC Notes & Solutions migration baseline

The baseline uses source commit `87d5d4e` and the Next.js production server. The current public hostname is served by Vercel. Phase 1 adds release verification. The focused hardening pass defers rewarded-ad session restoration to a guarded microtask after hydration and removes the remaining lint issues without changing ad callbacks or published content.

## Reproduce the checks

Use Node.js 24 as in CI and run these commands from the repository root. See the [Cloudflare runbook](cloudflare-migration.md) for Phase 2 commands and results.

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build:baseline
npx --no-install playwright install chromium
npm run test:e2e
```

CI runs on pull requests, pushes to `main`, and manual dispatch. Lint, type checking, unit tests, and the fixture build and browser suite report independently. The original Next.js capture used a dummy Resend key and a fixture GAM network code. The Cloudflare fixture keeps the GAM test code and sitemap date and builds without a Resend key. The browser context intercepts external requests, including the first request of a PDF popup, and blocks contact submissions. The contact tests replace Resend at the module boundary. The independent baseline was recorded on the loopback Next.js server. The migration suite compares the fixture with local Wrangler using Chromium desktop and Pixel 7 emulation.

The browser suite uses the compiled app. Run `npm run build:baseline` again after changing app code or a build-time variable. Linux runners without the necessary browser system libraries can install them using `npx --no-install playwright install --with-deps chromium`.

## Review the checked-in baseline

- [Route snapshot](../tests/baseline/routes.json) records **105 legacy paths**, **106 registered paths**, **188 linked category paths**, **295 reachable pages**, and **287 ordered sitemap entries**. Of the 188 category paths, 180 are in the sitemap and eight are linked from the English archives. It records path, HTTP status, redirect target, content type, title, description, and canonical URL for pages. Separate probes cover true 404s, the known empty category, trailing-slash redirection, contact method handling, robots, ads.txt, and PWA assets.
- [Rendered semantics](../tests/baseline/semantics.json) cover H1s, internal link destinations, visible category and resource counts, OpenGraph, Twitter, page robots metadata, X-Robots-Tag headers, and the public robots.txt directives. They were captured from the unchanged build at `e5134b7` before the lint fixes. The original route and content fixtures are unchanged.
- [Content fingerprints](../tests/baseline/content.json) guard all six active catalog files including ordering. The content tests also verify hierarchy, slug mappings, category assignments and counts, PDF destinations, both English archives, and Statistics cross-listing in Science and Commerce. There are 4 classes, 6 streams, 28 subjects, 106 registry slugs, 65 resource groups, and 904 PDF entries across 892 distinct URLs.
- [Contact tests](../tests/integration/contact.test.ts) cover valid submissions, required fields, the expected destination and reply address, a Resend error response, and a rejected provider call.
- [Browser tests](../tests/e2e/) exercise student navigation, desktop and mobile layouts, PDF destinations, browser errors, and mocked rewarded ad success, expiry, dismissal, retry, no-fill, unsupported format and timeout. The success test checks all displayed Physics chapter-note destinations in order after the mock grant. Additional cases check that expired and invalid stored passes are discarded.

To reproduce the semantic snapshot, start the fixture build on loopback. Run the capture in a second terminal. It checks every original route expectation before writing the semantic fixture.

```sh
npm run build:baseline
npm run start -- --port 4317
```

```sh
npm run baseline:capture
git diff -- tests/baseline/semantics.json
```

Stop the manual Wrangler server before running the browser suite, which starts its own server. Review any differences against the approved change and the pre-cutover reference. The separate \`npm run baseline:content\` command refreshes content fingerprints for approved catalog changes.

The fixture build's 287 sitemap URLs matched the ordered production sitemap when this baseline was recorded. The checks use local HTTP responses for page metadata and status comparisons. Live delivery, ad fill, analytics ingestion, individual document permissions, and physical mobile devices are outside this verification.

## Known defects and current limitations

| Area | Baseline finding |
| --- | --- |
| Build configuration | A clean build fails at `/api/contact` without `RESEND_API_KEY`. The module creates its client while Next.js collects page data. |
| Content sync | Running `Inventory/scripts/generate_data.py` in a disposable copy of `Inventory` reduces 904 resource entries to 877, removes both English archive slugs, changes the current English notes groups, and drops all 104 `displayTitle` values. Normal builds read the committed catalog. |
| SEO | Three sitemap pages have the title `Not Found`: `/2nd-puc-physics` and both English archives. Eight sitemap pages omit canonicals and 12 entries canonicalize elsewhere. The eight linked archive category pages are outside the sitemap, have the title `Not Found`, and render a placeholder. The sitemap uses a common modification date. |
| Empty categories | `/2nd-puc-physics/textbook` returns HTTP 200 with a placeholder. An invalid category and an unrelated path return HTTP 404. |
| Catalog and PDFs | Some landing pages are placeholders, the class-specific textbook aggregate ignores its class filter, and 146 resource entries are categorized as unknown. The active PDF flow opens external links. The in-site viewer and its report action are outside that flow. |
| Ads | Category pages gate the list in browser state, while KCET and aggregate pages can offer direct links. The no-ad fallback still grants a pass. Ad event handlers are not removed on unmount. |
| Contact delivery | The route uses Resend's test sender and performs basic server-side validation. Real delivery, sender verification and production abuse controls require separate verification before cutover. |
| Dependency audit | The [reproducible npm report](dependency-audit.md) records full and production-only findings. Relevant findings need resolution before cutover. |

To reproduce the sync finding, copy the entire `Inventory` folder into a temporary directory, run `python Inventory/scripts/generate_data.py` there, and compare the generated `resources.json`, `slug-registry.json`, and `metadata.json` with their committed versions. The generator writes to the folder alongside its scripts.

## Dependency risk before cutover

- **Current Vercel app.** Next.js runs the production server and builds the pages, so direct Next findings and the associated Sharp and PostCSS chains need review. Exposure depends on the affected feature and deployment behavior. npm identifies a Next upgrade path in the report.
- **Build and toolchain.** This repo imports the shadcn CSS package and Tailwind/PostCSS during builds. Many package findings, including the critical `cross-spawn` and `proxy-addr` findings, enter through shadcn tooling dependencies. A production-only install classification does not establish that an affected server feature is reachable. Audit these dependencies in the build environment and verify what ships.
- **Proposed Cloudflare architecture.** Static assets would remove the Next.js request-time server from the content path. Next.js and CSS tooling would still run in the build. Audit the contact Worker and its actual bundled runtime dependencies separately. Phase 1 does not apply upgrades.

## Phase 2 blockers and acceptance checklist

- [ ] Account for all **188 linked category URLs**, including the **eight English archive category URLs that Next.js serves today without prerendering**. Compare all 295 pages and preserve the 105 legacy paths, genuine 404s, and the trailing-slash redirects. Capture a fresh read-only production reference before cutover and document any intentional changes to placeholders or metadata.
- [ ] Preserve all **904 resource entries** and all six catalog datasets. Keep `Inventory/scripts/generate_data.py` and `npm run sync-data` out of deployment. Check both archives and representative anonymous Drive and government document access.
- [ ] Add configurable test targets for local Wrangler and Cloudflare preview deployments. Keep the current loopback fixture default and require an explicit target when network verification is intended.
- [ ] Add separate network and PWA tests using real cache and service-worker behavior. Verify first navigation, repeat navigation, offline fallback, asset MIME types, cache updates and rollback with stale clients. The current browser suite blocks service workers and intercepts external requests.
- [ ] Port the contact API and add real HTTP integration tests against the Worker. Cover validation, supported methods, success and provider failure using a controlled provider or test sink. Confirm verified sender delivery separately and scope secrets to the Worker.
- [ ] Preserve public `ads.txt`, robots directives, sitemap coverage, SEO metadata, canonical host and per-page canonical behavior. Verify ad consent, provider configuration and analytics on preview using approved test workflows.
- [ ] Resolve relevant security findings across the build and Worker runtime before production cutover. Repeat both npm audit scopes against the exact release lockfile, review the Worker bundle, and record the disposition of each remaining finding.
- [ ] Record pre-cutover traffic, latency, errors and contact delivery. Agree on rollback thresholds, owners, and the monitoring window before changing traffic.

## Rollback plan for a later cutover

1. Retain the last known-good Vercel deployment and verify its direct deployment URL before moving traffic. Record the current DNS records, TTLs, redirect rules, Worker versions and bindings, and the credentials' owners without copying secret values.
2. Roll back if important paths or metadata regress, contact stops reaching its inbox, or production errors exceed the agreed threshold. If traffic is already on Cloudflare and a tested prior Worker version is healthy, restore that version. If the Cloudflare path is the issue, route the hostname back to the retained Vercel deployment using the recorded configuration.
3. Verify from independent clients after propagation. Check the apex redirect and canonical host, a representative legacy and archive URL, sitemap and robots, static assets, and contact delivery. Account for stale CDN and service-worker caches.
4. Keep the failed deployment and its logs for diagnosis. Repeat preview parity checks before another cutover.
