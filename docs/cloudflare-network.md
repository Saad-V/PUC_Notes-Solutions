# Browser request measurements

I measured a direct visit and repeat visit to `/2nd-puc-physics/chapter-notes` on the local production Next.js server at `70d9915` and the local Cloudflare Wrangler runtime. Each pair used a fresh Chromium profile. No Playwright request routes were installed. Chromium's DNS rules blocked off-origin host resolution for the older build. The Wrangler fixture also disabled live third-party integrations at build time.

| Runtime | Visit | First-party responses | Encoded bytes reported by the page session | Browser cache flags | Service-worker responses |
| --- | --- | ---: | ---: | ---: | ---: |
| Next.js production server | Cold | 16 | 262,560 | 0 | 0 |
| Next.js production server | Warm | 16 | 0 | 13 | 1 |
| Wrangler static assets | Cold | 14 | 243,201 | 0 | 0 |
| Wrangler static assets | Warm | 14 | 2,693 | 0 | 1 |

The cold run completed one document, two fonts and one stylesheet in each runtime. The Next.js page completed 12 scripts, and the static export completed 10. Warm navigation can revalidate resources. These Chromium DevTools counters describe the page's session and exclude fetches owned internally by the service worker. They do not measure Vercel or Cloudflare edge cache traffic or production latency.

Run `node scripts/measure-network.mjs http://127.0.0.1:4317` with the desired server already running. The command accepts loopback targets only. For a reference measurement, use the same script with the Phase 1 commit in a separate checkout.

The asset checks use a Worker-only diagnostic response header. The local requests for HTML, CSS, JavaScript, fonts, an RSC payload, both 308 redirects, browser 404s and missing framework assets had no marker. The contact API produced the marker. A sampled unclassified missing icon also returned 404 without the marker. The [controlled edge sample](cloudflare-preview-verification.md) independently confirms the split for the tested requests. Use deployed telemetry for the actual traffic mix and to evaluate the 100,000 daily Worker request allowance before cutover.
