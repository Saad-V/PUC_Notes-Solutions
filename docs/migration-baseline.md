# PUC Notes & Solutions migration baseline

The baseline uses source commit `87d5d4e` and the Next.js production server. The current public hostname is served by Vercel. Phase 1 adds release verification and leaves the production runtime, content and hosting configuration as they were.

## Reproduce the checks

Use Node.js 24 as in CI and run these commands from the repository root.

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build:baseline
npx --no-install playwright install chromium
npm run test:e2e
```

Lint runs independently in CI so its known failures remain visible. The baseline build supplies a dummy Resend key and a fixture GAM network code, disables configured AdSense, and uses the sitemap's existing default date. The browser context intercepts external requests, including the first request of a PDF popup, and blocks contact submissions. The contact tests replace Resend at the module boundary. Tests use the loopback production server and Chromium desktop and Pixel 7 emulation.

The browser suite uses the compiled app. Run `npm run build:baseline` again after changing app code or a build-time variable. Linux runners without the necessary browser system libraries can install them using `npx --no-install playwright install --with-deps chromium`.

## Review the checked-in baseline

- [Route snapshot](../tests/baseline/routes.json) records **105 legacy paths**, **106 registered paths**, **188 linked category paths**, **295 reachable pages**, and **287 ordered sitemap entries**. Of the 188 category paths, 180 are in the sitemap and eight are linked from the English archives. It records path, HTTP status, redirect target, content type, title, description, and canonical URL for pages. Separate probes cover true 404s, the known empty category, trailing-slash redirection, contact method handling, robots, ads.txt, and PWA assets.
- [Content fingerprints](../tests/baseline/content.json) guard all six active catalog files including ordering. The content tests also verify hierarchy, slug mappings, category assignments and counts, PDF destinations, both English archives, and Statistics cross-listing in Science and Commerce. There are 4 classes, 6 streams, 28 subjects, 106 registry slugs, 65 resource groups, and 904 PDF entries across 892 distinct URLs.
- [Contact tests](../tests/integration/contact.test.ts) cover valid submissions, required fields, the expected destination and reply address, a Resend error response, and a rejected provider call.
- [Browser tests](../tests/e2e/) exercise student navigation, desktop and mobile layouts, PDF destinations, browser errors, and mocked rewarded ad success, expiry, dismissal, retry, no-fill, unsupported-format and timeout behavior.

To deliberately recapture the snapshot, start the production server on loopback after the fixture build. In a separate terminal, run the capture and review the diff.

```sh
npm run build:baseline
npm run start -- --hostname 127.0.0.1 --port 4317
```

```sh
npm run baseline:capture
npm run baseline:content
git diff -- tests/baseline/routes.json tests/baseline/content.json
```

For manual capture on a clean shell, set the same dummy `RESEND_API_KEY=re_baseline_fixture_only` in the environment before starting the server. Stop that server before running the Playwright suite, which starts its own server. Review each difference against the approved change and the pre-cutover production baseline. Regeneration can overwrite evidence of a regression.

The fixture build's 287 sitemap URLs matched the ordered production sitemap when this baseline was recorded. The checks use local HTTP responses for page metadata and status comparisons. Live delivery, ad fill, analytics ingestion, individual document permissions, and physical mobile devices are outside this verification.

## Known defects and current limitations

| Area | Baseline finding |
| --- | --- |
| Lint | Three existing errors in `analyze-logs.js` and `src/components/rewarded-ad-wall.tsx`. There are also three existing unused-variable warnings. The workflow leaves lint failing until those issues are fixed. |
| Build configuration | A clean build fails at `/api/contact` without `RESEND_API_KEY`. The module creates its client while Next.js collects page data. |
| Content sync | Running `Inventory/scripts/generate_data.py` in a disposable copy of `Inventory` reduces 904 resource entries to 877, removes both English archive slugs, changes the current English notes groups, and drops all 104 `displayTitle` values. Normal builds read the committed catalog. |
| SEO | Three sitemap pages have the title `Not Found`: `/2nd-puc-physics` and both English archives. Eight sitemap pages omit canonicals and 12 entries canonicalize elsewhere. The eight linked archive category pages are outside the sitemap, have the title `Not Found`, and render a placeholder. The sitemap uses a common modification date. |
| Empty categories | `/2nd-puc-physics/textbook` returns HTTP 200 with a placeholder. An invalid category and an unrelated path return HTTP 404. |
| Catalog and PDFs | Some landing pages are placeholders, the class-specific textbook aggregate ignores its class filter, and 146 resource entries are categorized as unknown. The active PDF flow opens external links. The in-site viewer and its report action are outside that flow. |
| Ads | Category pages gate the list in browser state, while KCET and aggregate pages can offer direct links. The no-ad fallback still grants a pass. Ad event handlers are not removed on unmount. |
| Contact delivery | The route uses Resend's test sender and performs basic server-side validation. Real delivery, sender verification and production abuse controls require separate verification before cutover. |
| Dependency audit | Earlier audit findings include high and critical ratings. Phase 1 leaves application dependency versions unchanged. Review them independently before cutover. |

To reproduce the sync finding, copy the entire `Inventory` folder into a temporary directory, run `python Inventory/scripts/generate_data.py` there, and compare the generated `resources.json`, `slug-registry.json`, and `metadata.json` with their committed versions. The generator writes to the folder alongside its scripts.

## Acceptance checklist for a later migration

- [ ] Capture a fresh read-only production reference before the cutover. Document each intentional change to status, redirect, metadata, or content. Preserve the remaining legacy paths, eight linked archive categories, canonical hostname, and sitemap coverage.
- [ ] On a Cloudflare preview, compare the rendered HTML for all 295 pages with the baseline. Check trailing-slash redirects, true 404s, and existing placeholder responses. Confirm asset MIME types, Next client navigation and refresh, robots.txt, ads.txt, manifest, and service worker behavior.
- [ ] Verify the content fingerprints and compare category and PDF counts, including both archives. Test representative Drive and government links on mobile and desktop and verify anonymous access manually.
- [ ] Route contact `POST` to the Worker and compare success, validation, provider error, and unsupported method behavior. Confirm secrets are scoped to the Worker and verified-sender email reaches a controlled inbox. Keep production mail out of automated tests.
- [ ] Run the mocked rewarded ad tests and verify provider configuration, ad consent and analytics on the preview using the providers' approved test workflows. Review live service metrics without clicking ads.
- [ ] Establish a pre-cutover baseline for traffic, latency, 404 and 5xx errors and contact delivery. Agree on rollback thresholds, the owner who can act, and the monitoring window before changing traffic.

## Rollback plan for a later cutover

1. Retain the last known-good Vercel deployment and verify its direct deployment URL before moving traffic. Record the current DNS records, TTLs, redirect rules, Worker versions and bindings, and the credentials' owners without copying secret values.
2. Roll back if important paths or metadata regress, contact stops reaching its inbox, or production errors exceed the agreed threshold. If traffic is already on Cloudflare and a tested prior Worker version is healthy, restore that version. If the Cloudflare path is the issue, route the hostname back to the retained Vercel deployment using the recorded configuration.
3. Verify from independent clients after propagation. Check the apex redirect and canonical host, a representative legacy and archive URL, sitemap and robots, static assets, and contact delivery. Account for stale CDN and service-worker caches.
4. Keep the failed deployment and its logs for diagnosis. Repeat preview parity checks before another cutover.
