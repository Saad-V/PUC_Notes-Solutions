# Cloudflare preview verification

Wrangler deployment status confirmed that the existing [isolated preview](https://puc-notes-migration-preview.saadvworkersdev.workers.dev) serves **100%** of traffic on version **`66879e6f-fc5c-4d93-bccd-ae5a369149b5`**. Cloudflare records that version as uploaded by Wrangler on December 6, 2026 at 18:11 IST. The deploy ran from source commit `1f1416d975cdf7cd2ab5727f964f90837816604a`. The manual upload did not record a Git annotation. The source linkage comes from the verified checkout and its deployment transcript.

| Preview version | Deployed source | Worker bundle | Verification |
| --- | --- | --- | --- |
| `210ab44f-793c-493f-96f1-422cea5abcad` | `02de8f5` | 7.32 KiB / 2.75 KiB gzipped | Owner deployment and original tagged sample |
| `1ae2fb8b-e1b6-4957-84b9-6d637bd9ff3b` | `54c00f5` | 7.32 KiB / 2.75 KiB gzipped | [Source-commit CI](https://github.com/Saad-V/PUC_Notes-Solutions/actions/runs/47644583316) and [5 hosted edge tests](https://github.com/Saad-V/PUC_Notes-Solutions/actions/runs/47645839883/job/146070456382) from test commit `3794e9b` |
| `66879e6f-fc5c-4d93-bccd-ae5a369149b5` | `1f1416d` | 7.43 KiB / 2.76 KiB gzipped | [4 required PR jobs](https://github.com/Saad-V/PUC_Notes-Solutions/actions/runs/47650189133) and [9 hosted edge tests in 34.5 seconds](https://github.com/Saad-V/PUC_Notes-Solutions/actions/runs/47650696908/job/146085820241), both at `1f1416d` |

The current candidate passed 22 unit and integration tests, 17 fixture browser tests, and 9 local preview checks. The hosted edge suite exercised all 696 supported categories and the 295-page semantic baseline, including 287 sitemap entries. The Cloudflare release window and configuration are covered in the [production cutover runbook](cloudflare-cutover.md).

## Export and upload counts

| Measurement | Initial preview | Both subsequent previews |
| --- | ---: | ---: |
| Entries in Wrangler’s recursive directory listing | 6,482 | 6,482 |
| Directories | 1,613 | 1,613 |
| Regular files | 4,869 | 4,869 |
| Wrangler control files | 2 | 2 |
| Upload manifest entries | 4,867 | 4,867 |
| Uploaded assets | 3,258 | 3,218 |
| Assets already present | 1,609 | 1,649 |

In Wrangler 4.171.0, `buildAssetManifest` logs the length of the recursive `readdir` result before it distinguishes files from directories. The count of 6,482 therefore includes 1,613 directories. Of the 4,869 regular files, Wrangler processes `_headers` and `_redirects` as configuration. Both return 404 if requested over HTTP. The original upload total of 3,258 plus 1,609 and each subsequent total of 3,218 plus 1,649 each equal the 4,867 deployable assets.

The current preview build generated 808 Next.js static routes and 802 permanent slash redirects. The 4,869 files include 805 HTML documents and 4,022 text files, mainly Next.js browser RSC payloads. They total 105,869,959 bytes. The largest is `model-papers.html` at 2,139,584 bytes. The Worker bundle is separate from the static export.

The export check matched output against the Next.js prerendered route list, expected browser chunks, styles, fonts and manifests, and public source assets. It rejected non-regular entries and scanned file contents for known private variable names and configured secret values. The production-profile Worker dry-run and fixture asset tree also passed a synthetic secret-canary scan. The Next.js server output, build caches, Worker source, and Wrangler configuration are outside the upload tree. Eleven HTTP probes of common private paths and Wrangler control files returned 404 at the edge.

## Edge observations

The table gives the sample types for the 28 tagged GETs on each version at the Singapore (`SIN`) Cloudflare location. All three samples matched on status, indexing, and the Worker marker. All 28 responses in each sample included `X-Robots-Tag: noindex, nofollow`.

| Sample | HTTP | Response type or cache observation on the earlier tagged run | Worker marker |
| --- | ---: | --- | --- |
| Document, CSS, JavaScript, WOFF2 | 200 | Expected MIME types and `CF-Cache-Status: HIT` | Absent |
| Next.js RSC payload | 200 | `text/plain`, `MISS` | Absent |
| Sitemap, robots.txt, ads.txt, offline.html | 200 | XML, plain text, or HTML as appropriate, all `HIT` | Absent |
| Nested slash redirect | 308 | `Location` retained query values | Absent |
| Missing page, navigation, framework JS, other asset, and /offline | 404 | HTML; the raw miss was `MISS` and repeat navigation was `HIT` | Absent |
| Eleven private or control paths | 404 | HTML | Absent |
| /api/contact | 405 | GET rejected | `executed` |
| Unknown /api path | 404 | JSON | `executed` |

The acceptance suite also checks bare subject and nested category redirects. It compares decoded keys, values and duplicate keys in order. Cloudflare may serialize a space as `+` in `Location` where the original request used `%20`. Canonical paths and decoded values are preserved.

On the current version, all 28 tagged GETs at SIN returned `noindex, nofollow`. The 26 non-API requests bypassed the Worker. All 11 private/control URLs returned 404. The category redirect returned 308 with preserved decoded query values. `/api/contact` returned 405 and the unknown API path returned 404, both with `X-PUC-Worker: executed`. Wrangler tail recorded exactly those two events against `66879e6f-fc5c-4d93-bccd-ae5a369149b5`, with outcome `ok` and reported CPU and wall time of 0 ms each. The deployed `ads.txt` matched the export byte for byte. The earlier `1ae2fb8b` sample also recorded two matching API events. These are controlled observations at one edge location. Traffic-wide rates and billing require production telemetry.

## Preview limiter and test scope

Wrangler bindings are environment-specific. Preview explicitly configures an empty `ratelimits` array and runs with `CONTACT_MODE=disabled`, `PUC_PREVIEW=1`, and `PUC_TRACE_ROUTING=1`. The preview guard exits before any limiter or mail delivery call. Wrangler 4.171.0 still emits its inheritance advisory. Its validator looks for a generic `binding` key on the top-level rate-limit entry, which uses `name`, so it prints `undefined`. The deploy binding list verified the omission. Production retains its native limiter and the mocked local Worker HTTP tests exercise throttling.

The initial full crawl from this workstation encountered intermittent timeouts and connection resets. The hosted run passed after the crawler moved to Playwright’s HTTP transport. The manual Migration baseline workflow takes a preview URL and can run the same assertions from another network.

The expanded suite checks all 696 category routes at the edge and verifies route, sitemap and semantic parity for the original 295 pages. Chromium exercises direct and client-side navigation, reload, browser history, and every PDF destination across the 180 populated baseline categories using a seeded unlock. A separate Chromium project checks service-worker registration and the offline fallback with normal caches. The preview is the only host that can bypass Chromium’s non-forwarding proxy. Tests also fail if they observe any attempted third-party browser request. Contact delivery tests use a local provider mock.

The repository owner manually verified the deployed preview’s `sitemap.xml` and `ads.txt` in a browser. Disabling live rewarded ads leaves the existing artificial five-second fallback countdown when a visitor requests an unlock.

## Reproduce

```sh
npx --no-install wrangler whoami
npm run build:preview
node scripts/inspect-export.mjs out-preview
PUC_PREVIEW_LOCAL=1 npm run test:e2e
npx --no-install wrangler deployments status --env preview --json
PUC_PREVIEW_URL=https://puc-notes-migration-preview.saadvworkersdev.workers.dev npm run test:e2e
```

For a routing sample, run `npx --no-install wrangler tail --env preview --format json` and issue GETs with a unique query tag against the URL types in the table. Match tail events on the tag. Record only method, path, status, version, elapsed time, CPU time and outcome. Raw events can contain client details. See [Static Assets routing](https://developers.cloudflare.com/workers/static-assets/binding/) and [Cloudflare metrics and analytics](https://developers.cloudflare.com/workers/observability/metrics-and-analytics/).
