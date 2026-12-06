# Emergency rollback to Vercel Pro

Cloudflare is the primary host. The objective is zero recurring hosting expenditure while the site runs there. The owner will consider Vercel Pro only for a serious Cloudflare failure that cannot be resolved through the production Worker’s verified version rollback. Preserve the existing Vercel project, its retained deployment, domain configuration, and Production environment variables. The fallback source preserves AdSense, Google Analytics, Vercel Analytics, Speed Insights, the advertisement components, and the legacy contact route.

## Recovery record

| Item | Value |
| --- | --- |
| Source branch | `codex/vercel-pro-fallback`, based on `14cbc62` |
| Verified commit | `500f74b655f36dd369a51588a8b3a5064050a609` |
| Recovery artifact | `vercel-pro-fallback.bundle`, a standalone Git bundle containing the branch and its history. SHA-256 `acf5baf5900077dc73cc511eb8e3618544f8e8de54ad41e436af5388d52f5343` |
| Verification | Clean install, lint, type check, 11 unit and integration tests, 12 original Playwright tests, fixture build, and Next.js production build passed on Node 25.2.1. The 293-page build retained the approved publisher and GA4 tags and the dynamic contact route. A clean clone of the bundle resolved to the verified commit. |
| Dependency audit | 24 affected packages in the full tree and 18 in production scope. Each scope has 10 high and zero critical. The production audit on the base reported 13 high. |
| Hosting status | Source and build verified locally. An emergency Vercel deployment still needs approval, account access, staging, and verification. |

The fallback pins Tailwind’s PostCSS to the patched version 8.5.23 and resolves source-map-js to 1.3.0 within existing compatible ranges. It also updates the shadcn and dotenvx Undici dependency to 7.30.5 within its existing 7.x range. Confirm the selected Vercel Node runtime is on a supported, patched release separately. The npm override applies to the repository dependency. It retains the compatible Next.js, cross-spawn and proxy-addr patches from `14cbc62`. Re-run the registry audit before an incident deployment. Resolve or explicitly accept remaining findings based on their exposure in the Vercel request runtime and build chain. The [PostCSS advisory](https://github.com/advisories/GHSA-fxqj-rqcc-2cmp) and [source-map-js advisory](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) describe the CSS toolchain fixes. See also the [Undici security advisories](https://github.com/nodejs/undici/security/advisories).

The bundle contains committed source and the lockfile. Keep an owner-accessible copy with a SHA-256 checksum in existing recovery storage. Record the Vercel project and team names, emergency operator, registry access, and DNS zone export in that same recovery record. Keep existing credentials in their current secure locations. The source branch is available from the bundle without a Git push that could trigger external deployment automation.

**Recovery time is untested.** A provider failure can leave the site unavailable while the owner authorizes billing, accesses the project and npm registry, rechecks the audit, builds and stages the deployment, verifies it, promotes it, and waits for DNS and TLS. A Cloudflare DNS control-plane failure can add registrar and nameserver propagation time. A local build verifies source compatibility. It gives no measured end-to-end recovery time. The owner should record acceptance of this delay before cutover.

## Activate only during an authorized incident

1. Confirm the production Worker cannot be recovered quickly through a known-good Worker version. Record the incident and obtain separate approval for Vercel Pro, deploy, promotion, and any DNS change. In Vercel, select the existing project’s owning scope, then **Settings → Billing → Plan**. Confirm eligibility, cost and usage terms before the owner approves the upgrade. Keep the current project and Production environment configuration. [Vercel Pro upgrade](https://vercel.com/docs/plans/hobby#upgrading-to-pro)
2. Recover the verified branch from the retained bundle. Compare its recorded checksum before use. In a clean PowerShell checkout, run the regression, build, and audit for the pinned source. Use the project’s supported Node runtime and npm lockfile. Automated tests use mock mail and block live ads. For the local production build, use a synthetic Resend key and the approved public AdSense publisher ID. Save the refreshed audit in the incident record and restore the generated report in the clean release checkout before deployment. Keep that shell separate from the Vercel deployment command and use the Vercel project’s existing environment at deployment time.

```powershell
$bundle = Read-Host 'Path to the verified vercel-pro-fallback.bundle'
Get-FileHash -Algorithm SHA256 $bundle
git clone --branch codex/vercel-pro-fallback $bundle vercel-pro-emergency
Set-Location vercel-pro-emergency
git rev-parse HEAD
npm ci
npm run lint -- --max-warnings 0
npm run typecheck
npm test
npm run build:baseline
npx --no-install playwright install chromium
npm run test:e2e -- --workers=2
npm run audit:report
$env:RESEND_API_KEY = 're_synthetic_vercel_fallback_build_only'
$env:NEXT_PUBLIC_ADSENSE_CLIENT_ID = 'ca-pub-7312439573017839'
$env:NEXT_PUBLIC_ENABLE_TEST_ADS = 'false'
Remove-Item Env:NEXT_PUBLIC_GAM_NETWORK_CODE -ErrorAction SilentlyContinue
npm run build
Remove-Item Env:RESEND_API_KEY, Env:NEXT_PUBLIC_ADSENSE_CLIENT_ID, Env:NEXT_PUBLIC_ENABLE_TEST_ADS -ErrorAction SilentlyContinue
```

3. From a fresh deployment shell, authenticate and link to the **existing** project after the owner confirms Pro is active in the owning scope. Confirm Production environment variables, domain mappings, and deployment protection. Confirm the configured publisher matches ads.txt and the existing GA4 measurement ID. The fallback carries the original rewarded integration. Keep live rewarded-ad activation subject to separate authorization. Maintain the Vercel project’s Git freeze.

```powershell
vercel whoami
vercel link
vercel deploy --prod --skip-domain
```

4. Check the protected staged URL through authorized access. Verify the homepage, important categories, redirects, canonicals, sitemap count, robots.txt, ads.txt, PWA assets, TLS, and the GET contact response. Review contact configuration separately: the legacy handler uses `RESEND_API_KEY`, `CONTACT_EMAIL`, and the existing `onboarding@resend.dev` sender in code. Record any delivery limitation before promotion. A live email test requires separate authorization. Inspect ad and analytics tags without executing live advertising in tests. Record the staged deployment ID, source SHA, audit, validation results, and approved DNS targets. After explicit promotion authorization:

```powershell
$stagedUrl = Read-Host 'Verified staged deployment URL'
vercel promote $stagedUrl
```

[Deploy without domain assignment](https://vercel.com/docs/cli/deploy) · [Vercel staged promotion](https://vercel.com/docs/deployments/promoting-a-deployment)

## Switch traffic back to Vercel

- With healthy Cloudflare DNS, keep its nameservers. Verify the Vercel domains and the actual DNS records the project requires. Once the patched stage has been validated and promotion authorized, remove the production Worker Custom Domain for `www.pucnotes-solutions.com` and restore the recorded **DNS-only** Vercel CNAME. At release preparation it was `8b0c602975316a56.vercel-dns-017.com`. Restore the apex DNS-only record and disable the Cloudflare apex redirect if needed to return forwarding to Vercel. The recorded apex address was `216.198.79.1`. Preserve MX, TXT, CAA and other service records.
- If authoritative Cloudflare DNS or its control plane is unavailable, use the separately authorized registrar plan. Restore the complete verified prior DNS zone at Wix, using the recorded Vercel targets and mail and verification records. Coordinate the correct DNSSEC DS state and wait for delegation propagation. The prior nameservers were `ns10.wixdns.net` and `ns11.wixdns.net`. Verify current values before using them. [Cloudflare full setup and DNSSEC](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/) · [Wix nameserver settings](https://support.wix.com/en/article/changing-nameserver-ns-records-for-a-wix-domain)
- From the Cloudflare migration checkout, run `node scripts/smoke-production.mjs`. Verify both hostnames from independent resolvers, production TLS, the apex 308 with query preservation, key pages and SEO signals, and the new deployment’s Vercel status. Confirm ordinary AdSense and Analytics status in their dashboards. Keep Cloudflare artifacts and Worker versions intact so the site can return once the incident is resolved.

When Cloudflare is stable again, confirm traffic and integrations after an authorized return. Review Vercel billing only after the monetized site has left Vercel. Keep the retained project and recovery record available.
