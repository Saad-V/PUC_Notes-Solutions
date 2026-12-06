# Production cutover and rollback

The release candidate is `1f1416d975cdf7cd2ab5727f964f90837816604a` from draft PR #4. The [preview evidence](cloudflare-preview-verification.md) and [dependency exposure review](cloudflare-dependency-exposure.md) are the release records. The commands under deployment and rollback require separate authorization. Prepare from a clean checkout of the reviewed source. If the eventual merge changes application code, the lockfile, or deployment configuration, verify that exact release before deployment.

## Owner checks before authorizing a merge

- In Vercel, select the project currently serving the site. Under **Settings → Build and Deployment**, confirm the **Root Directory** is the repository root, where [vercel.json](../vercel.json) disables Vercel Git deployments for every branch. The current GitHub workflow runs verification and has no deployment job.
- In **Settings → Git**, confirm the connected repository and review **Deploy Hooks**. Suspend any hook, external CI, integration, scheduled deploy, or manual promotion that can deploy this repository independently. For an unambiguous Git freeze, the owner can disconnect the repository in **Connected Git Repository** after recording the existing connection and confirming how the rollback candidate will be staged.
- In **Settings → Environments → Production → Branch Tracking**, record the tracked branch and switch off **Auto-assign Custom Production Domains** for the freeze. Under **Settings → Build and Deployment → Ignored Build Step**, **Don't build anything** can provide a second guard during the freeze if available for the project. Arrange an exception for the separately authorized staged fallback build if this would skip it. Pause manual Deploy, Redeploy, Promote and CLI/API production actions outside the runbook.
- In **Settings → Domains** and **Deployments → Production**, confirm the apex and `www` mappings, the **Current** deployment ID, and access to a direct deployment URL. Preserve the current deployment for diagnosis. Repeat the check after the authorized merge and before switching DNS traffic.

Vercel’s repository setting covers its Git integration. Dashboard controls and independent deployment paths require owner verification. [Git configuration](https://vercel.com/docs/project-configuration/git-configuration) · [Project settings](https://vercel.com/docs/project-configuration/project-settings) · [Production domain assignment](https://vercel.com/docs/deployments/promoting-a-deployment)

## Production configuration

| System | Exact production setting |
| --- | --- |
| Cloudflare | Use the top-level `puc-notes-solutions` Worker, `worker/index.ts`, `out/`, the `ASSETS` binding, compatibility date `2026-12-06`, and native `CONTACT_RATE_LIMITER` namespace `7130601` at 5 requests per 60 seconds per location. Keep workers.dev and version preview URLs disabled. |
| Cloudflare runtime | The public release uses `CONTACT_MODE=live` after explicit approval. Keep `PUC_PREVIEW`, `PUC_TRACE_ROUTING` and the mock `RESEND_TEST` binding absent. The checked-in `CONTACT_MODE=disabled` default supports safe staging and an explicitly chosen contact-off recovery version. Set `CONTACT_MODE:live` on each release upload. |
| Worker secrets | `RESEND_API_KEY`, `CONTACT_FROM`, `CONTACT_EMAIL`. Set these on the production Worker only. `CONTACT_FROM` is a plain verified sender address and `CONTACT_EMAIL` is the intended support inbox. Omit these from Next.js build inputs, source control, preview, and terminal history. |
| Resend | In **Domains**, confirm the sender domain is **Verified** and that all required SPF and DKIM records supplied by Resend exist in the authoritative zone. Copy and verify these records during the DNS move. In **API Keys**, create a **Sending access** key restricted to that domain. Confirm the sender and recipient before enabling live delivery. |
| AdSense | Set the public build variable `NEXT_PUBLIC_ADSENSE_CLIENT_ID=ca-pub-7312439573017839` after the owner verifies the publisher from **Account information** and the domain and ads.txt status under **Sites**. The exported `ads.txt` authorizes `pub-7312439573017839`. Verify the three configured display slots `2610848868`, `3860351353`, `6936126746` belong to this account. Do not create impressions or click ads for verification. |
| Google Analytics | The application uses the existing public GA4 measurement ID `G-YLX6DZ2X31` from source. No GA build variable or secret is needed. In **Admin → Data streams → Web**, verify the ID and `https://www.pucnotes-solutions.com`. Check existing Realtime traffic after cutover without generating artificial events. |
| Build isolation | `npm run build` forces `NEXT_PUBLIC_ENABLE_TEST_ADS=false` and enables the production analytics script. Leave `PUC_ENABLE_REWARDED_ADS` and `NEXT_PUBLIC_GAM_NETWORK_CODE` unset. The existing five-second unlock fallback remains. Keep the production sitemap build inputs at their reviewed values and skip content-generation commands. |

[Resend domain-scoped sending keys](https://resend.com/changelog/new-api-key-permissions) · [Cloudflare Worker configuration](https://developers.cloudflare.com/workers/wrangler/configuration/) · [AdSense publisher settings](https://support.google.com/adsense/answer/105516) · [AdSense site status](https://support.google.com/adsense/answer/12170222) · [GA4 measurement ID](https://support.google.com/analytics/answer/12270356)

## Build and inspect locally

Run in PowerShell from a clean release checkout using Node 24 and its bundled npm. Use a shell and checkout without production Worker credentials in environment files. Run fixture checks first because fixture builds also write `out/`.

```powershell
npm ci
npm run lint -- --max-warnings 0
npm run typecheck
npm test
npm run build:baseline
npx --no-install playwright install chromium
npm run test:e2e -- --workers=2

$env:NEXT_PUBLIC_ADSENSE_CLIENT_ID = 'ca-pub-7312439573017839'
Remove-Item Env:PUC_ENABLE_REWARDED_ADS, Env:NEXT_PUBLIC_GAM_NETWORK_CODE, Env:PUC_PREVIEW, Env:PUC_TRACE_ROUTING, Env:BUILD_DATE -ErrorAction SilentlyContinue
Remove-Item Env:RESEND_API_KEY, Env:CONTACT_FROM, Env:CONTACT_EMAIL, Env:CONTACT_MODE -ErrorAction SilentlyContinue
npm run build
if ($LASTEXITCODE -ne 0) { throw 'Production export failed' }
node scripts/inspect-export.mjs out
if ($LASTEXITCODE -ne 0) { throw 'Export inspection failed' }
Get-Content out/_headers
npx --no-install wrangler deploy --env= --dry-run --outdir .worker-dist --var CONTACT_MODE:live
```

### Local release evidence

At source `1f1416d`, the targeted production build on local Node 25.2.1 used the publisher listed in `ads.txt`, without opening an ad-enabled browser. It produced 4,869 files totaling 107,184,141 bytes and the Wrangler dry-run bundle was 7.43 KiB (2.76 KiB gzipped). The 4,846 scanned text assets had no preview runtime flags, contact configuration or secret names, `X-PUC-Worker`, fixture GAM ID `999999999`, or rendered `data-ad-test="on"`. The production control file had no `X-Robots-Tag`. The GA4 script reference and reviewed publisher appeared as expected. The default `1234567890` placeholder comparison remained in one client chunk and was absent from rendered ad slots. Local Wrangler GETs returned 200 on the home and category pages, 405 on the contact endpoint, and 404 on a missing page. None carried preview headers. An additional local Wrangler run with synthetic mail bindings confirmed the live override reached JSON validation and returned 400 for malformed input before delivery. The tested category canonical matched the baseline and the home page kept its baseline metadata.

Check every command before continuing. Require 808 generated static routes, 802 slash redirects, 287 sitemap entries, and 4,867 uploadable files for this candidate. Build and deploy from the same verified directory. Review the production `_headers` file for only the service-worker/offline MIME rules. A normal public page and an API GET must have neither the preview `X-Robots-Tag` nor `X-PUC-Worker`. Keep the genuine missing-page HTML noindex meta directive. Confirm the rendered ad markup uses the verified publisher and actual slot IDs. The shared AdBanner client code includes an inactive placeholder comparison, so check emitted ad markup and fixture IDs separately. In Wrangler 4.171.0 a command-line variable override may display as `(hidden)` in the dry-run output.

## Stage the Worker and switch the domain

**Authorized deployment window only.** Keep the isolated preview operational. In a clean shell use Wrangler whoami to verify the existing account, and confirm the active zone in the dashboard. Use the top-level environment indicated by `--env=`; the named preview environment is a different Worker.

1. **Stage Cloudflare DNS while Vercel keeps serving.** Public DNS at review time delegates to `ns10.wixdns.net` and `ns11.wixdns.net`. The apex A answer was `216.198.79.1`, and `www` CNAME was `8b0c602975316a56.vercel-dns-017.com`. Recheck those values and export the complete authoritative zone from its owner dashboard. Copy records to an active-plan Cloudflare full zone and compare A/AAAA, CNAME, MX, TXT, CAA and subdelegations, especially mail and verification records. Leave the website records **DNS only** to the existing Vercel endpoints. At the registrar, verify delegation and parent DS status, then use the two exact nameservers Cloudflare assigns in **Overview**. Registry RDAP lists Wix.com Ltd. as registrar. Use **Domains → Domain Actions → Manage DNS records → Nameservers → Use custom nameservers**. If a legacy DS exists, reconcile it and let it expire before switching. Registry RDAP reported the delegation unsigned at review time. Verify Cloudflare activation, DNS propagation across independent resolvers, Vercel HTTPS, apex forwarding, and mail DNS before the application switch. Re-enable DNSSEC with the new Cloudflare DS once authorized and stable. [Cloudflare full setup](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/) · [Wix nameserver settings](https://support.wix.com/en/article/changing-nameserver-ns-records-for-a-wix-domain)
2. **Create the detached production Worker.** Confirm there are no existing production routes or custom domains against this script before the initial `deploy`. Use the verified `out/` from above. Record the contact-off version ID as a candidate for contact-only recovery, and verify it separately before relying on it.

```powershell
npx --no-install wrangler whoami
$releaseSha = git rev-parse --short HEAD
npx --no-install wrangler deploy --env= --var CONTACT_MODE:disabled --tag "${releaseSha}-contact-off"
npx --no-install wrangler secret put RESEND_API_KEY --env=
npx --no-install wrangler secret put CONTACT_FROM --env=
npx --no-install wrangler secret put CONTACT_EMAIL --env=
npx --no-install wrangler secret list --env=
```

Enter the values only at the secure prompts. Check all three names. Secret commands can create a new version or deployment, so keep the Worker detached until configuration is complete.

3. **Activate the live release only with mail authorization.** Upload the release version separately from trigger configuration, then select the returned version ID. Verify the name, tag, three secret bindings, `CONTACT_MODE`, native limiter, and 100% allocation locally and in the Cloudflare dashboard before attaching a hostname.

```powershell
npx --no-install wrangler versions upload --env= --var CONTACT_MODE:live --tag "${releaseSha}-live"
$liveVersion = Read-Host 'Production version ID returned by Wrangler'
$releaseInfo = npx --no-install wrangler versions view $liveVersion --env= --json | ConvertFrom-Json
$bindings = $releaseInfo.resources.bindings
$bindings | Select-Object name,type
if (($bindings | Where-Object name -eq 'CONTACT_MODE').text -ne 'live') { throw 'Wrong contact mode' }
if ($bindings.name -contains 'PUC_PREVIEW' -or $bindings.name -contains 'PUC_TRACE_ROUTING') { throw 'Preview binding found' }
npx --no-install wrangler versions deploy "${liveVersion}@100%" --env=
npx --no-install wrangler deployments status --env= --json
```

4. **Switch only the canonical hostname to the Worker.** In **Workers & Pages → puc-notes-solutions → Settings → Domains & Routes → Add → Custom Domain**, enter `www.pucnotes-solutions.com`. Existing CNAME records conflict with Worker Custom Domains. Lower the website record TTL ahead of the window where supported. During the window remove the recorded Vercel `www` CNAME if required by the UI, attach the Custom Domain immediately, and verify the generated DNS record and active TLS. Stop and restore the old record if verification fails. Keep the apex redirect on Vercel until the new `www` serves correctly. Then proxy the apex record and use **Rules → Redirect Rules → Single Redirect**, filter `http.host eq "pucnotes-solutions.com"`, dynamic target `concat("https://www.pucnotes-solutions.com", http.request.uri.path)`, **308**, **Preserve query string** enabled. Test HTTP and HTTPS. This matches the observed Vercel 308 and keeps the path and decoded query. Avoid rules that overwrite production headers, robots policies, or the contact API cache policy. [Worker Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) · [Single Redirects](https://developers.cloudflare.com/rules/url-forwarding/single-redirects/settings/)

## Post-cutover checks

```powershell
Resolve-DnsName pucnotes-solutions.com -Type NS -Server 1.1.1.1
Resolve-DnsName pucnotes-solutions.com -Type NS -Server 8.8.8.8
Resolve-DnsName www.pucnotes-solutions.com -Type A -Server 1.1.1.1
node scripts/smoke-production.mjs
curl.exe -fsS -D - -o NUL 'https://www.pucnotes-solutions.com/'
curl.exe -sS -D - -o NUL 'https://www.pucnotes-solutions.com/api/contact'
curl.exe -sS -D - -o NUL 'https://www.pucnotes-solutions.com/2nd-puc-physics/chapter-notes/?from=release%20check&tag=one&tag=two'
curl.exe -sS -D - -o NUL 'https://pucnotes-solutions.com/2nd-puc-physics?from=release%20check'
curl.exe -sS -D - -o NUL 'https://www.pucnotes-solutions.com/_next/static/missing-release-asset.js'
[xml]$releaseSitemap = (Invoke-WebRequest 'https://www.pucnotes-solutions.com/sitemap.xml').Content
$releaseSitemap.urlset.url.Count
curl.exe -fsS 'https://www.pucnotes-solutions.com/robots.txt'
curl.exe -fsS 'https://www.pucnotes-solutions.com/ads.txt'
npx --no-install wrangler deployments status --env= --json
```

Expect public HTML 200, GET contact 405 with `Allow: POST`, `Cache-Control: no-store`, no preview headers on either response, both redirects at 308 with equivalent query values, genuine missing asset 404, and 287 ordered production sitemap URLs. Check important PUC landing pages, archive URLs, and their original canonicals. Verify TLS, `/sw.js`, `/offline.html`, and uncached client navigation in approved checks that block advertising traffic. Keep the full Playwright remote suite on preview. Confirm AdSense status and normal GA4 traffic in their dashboards. Only after separate mail authorization, manually submit one controlled message to the configured inbox and confirm delivery and reply-to. Watch edge errors, API 429/5xx, Worker invocation counts, homepage/category status, and contact outcomes. Roll back on a persistent traffic, SEO, or delivery regression.

## Rollback decision and commands

**First cutover requires a real fallback.** GitHub records Vercel deployment `8321934695` from `70d9915`, whose production lockfile has three critical-rated packages. Its [direct deployment URL](https://puc-notes-solutions-uosh3kdu4-v-muhammed-saads-projects.vercel.app) returned an authentication redirect to the unauthenticated check. Confirm it from the owner’s Vercel account. Preserve it for diagnosis. It requires explicit incident risk acceptance if ever contemplated as a last resort. Neither isolated Cloudflare preview version is a valid production rollback target.

- **A serviceable patched Vercel fallback is preferred for an edge or DNS routing failure.** The pre-Cloudflare commit `14cbc62` preserves the Vercel runtime and patches the three critical-rated packages. Its fresh production-lockfile audit found 21 packages, 13 high and zero critical. It already passed the original 23 tests, but the candidate has no verified staged Vercel deployment. Review remaining high build exposure, including PostCSS and source-map-js, and port the compatible fixes on the fallback branch as appropriate. Run the baseline checks against the exact fallback commit and stage it through an owner-authorized Vercel project with protection. Record the protected URL, deployment ID, audit and tests. Verify runtime, SEO, assets, and the contact sender configuration separately. The existing Vercel handler uses `onboarding@resend.dev` and configuration differs from the Worker. Do not assume it can deliver to the intended live inbox. When ready, deploy staged from the patched Vercel checkout with `vercel deploy --prod --skip-domain`. Verify the direct staged URL before authorizing promotion.
- **For a Worker code or contact regression with healthy Cloudflare routing**, restore a verified version on the **production** Worker. A verified contact-off version can keep pages available during an inbox or provider incident, with contact outage declared to the owner. Record both version IDs and retain the build artifacts. Rollback does not change routing, DNS, or external resources. Browser and service-worker caches can still reference files from the failed version, so retest from a clean client and an existing session. [Cloudflare rollback behavior](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) · [Static asset version skew](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)

```powershell
$rollbackVersion = Read-Host 'Verified prior version ID for puc-notes-solutions'
npx --no-install wrangler rollback $rollbackVersion --env= --message 'Production cutover rollback'
npx --no-install wrangler deployments status --env= --json
node scripts/smoke-production.mjs
```

- **For a Cloudflare routing incident after DNS delegation is stable**, confirm the patched staged Vercel target and promote with `vercel promote <verified-staged-deployment-url>` in the correct existing project. For a previously promoted and independently verified patched target use `vercel rollback <verified-deployment-url>`. Remove the `www` Custom Domain connection from the Worker and restore the recorded Vercel DNS-only CNAME. If necessary, restore the apex DNS-only origin record and disable the Cloudflare apex redirect to restore the recorded Vercel configuration. Keep the Cloudflare nameservers during an ordinary application rollback. If delegation itself is broken, only the owner should revert nameservers and coordinate the corresponding DNSSEC DS records after confirming the prior zone still matches. Verify the direct target before restoring aliases, then rerun the public checks and confirm apex, TLS, DNS, and client caches. [Vercel staged promotion and rollback](https://vercel.com/docs/deployments/promoting-a-deployment)

The owner must approve and record the Vercel freeze, registrar and zone access, tested rollback target, external provider configuration, and the deployment and DNS windows. Hold production cutover until a verified, security-reviewed rollback target is recorded.
