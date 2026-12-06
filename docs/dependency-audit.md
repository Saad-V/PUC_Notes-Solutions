# npm dependency audit

Captured 2026-12-06 UTC with Node v25.2.1 and npm 11.6.2.
Parsed lockfile SHA-256 `1e433dc19ecba492d7513fa056c943897568194d6a1b3e28619b61512c50fdb5`.

Run `npm ci` and `npm run audit:report` from the repository root to refresh this report. For the original registry output, run `npm audit --json` and `npm audit --omit=dev --json`. npm returns a nonzero status when it reports vulnerabilities. Results can change as the registry updates.

| Scope | Low | Moderate | High | Critical | Affected packages |
| --- | ---: | ---: | ---: | ---: | ---: |
| Full dependency tree | 0 | 15 | 13 | 0 | 28 |
| Production only | 0 | 8 | 13 | 0 | 21 |

Counts are affected packages as reported by npm. A package can have multiple advisories or a finding inherited from another package. Paths show the shortest logical chain npm returned for each top-level dependency and affected version. A reported fix is a proposed resolution and needs compatibility checks and a fresh audit.

See the [runtime and cutover assessment](migration-baseline.md#dependency-risk-before-cutover) for how these findings apply to Vercel, the static build, and the future contact Worker.

## Affected packages and advisories

### `@hono/node-server`

- Both audits report **moderate** severity. Affected locked versions `1.19.14`. npm reports a fix without specifying a target version.
  - `shadcn@4.11.1 → @modelcontextprotocol/sdk@1.29.0 → @hono/node-server@1.19.14`
- [GHSA-frvp-7c67-39w9](https://github.com/advisories/GHSA-frvp-7c67-39w9) (moderate, npm ID 1139322, in production audit), affected range `<1.19.15`.
- [GHSA-rmxm-3fg6-px4f](https://github.com/advisories/GHSA-rmxm-3fg6-px4f) (moderate, npm ID 1243661, in production audit), affected range `>=1.19.10 <2.1.3`.
- [GHSA-jpvv-r467-5p4w](https://github.com/advisories/GHSA-jpvv-r467-5p4w) (moderate, npm ID 1246357, in production audit), affected range `<1.19.18`.

### `@modelcontextprotocol/sdk`

- Both audits report **high** severity. Affected locked versions `1.29.0`. npm reports a fix without specifying a target version.
  - `shadcn@4.11.1 → @modelcontextprotocol/sdk@1.29.0`
- [GHSA-22jm-h49p-29qw](https://github.com/advisories/GHSA-22jm-h49p-29qw) (high, npm ID 1242628, in production audit), affected range `>=1.24.0 <1.32.0`.
- [GHSA-46jr-4wx8-v453](https://github.com/advisories/GHSA-46jr-4wx8-v453) (high, npm ID 1242649, in production audit), affected range `>=1.3.0 <1.32.0`.
- [GHSA-rvq5-wwqv-78pq](https://github.com/advisories/GHSA-rvq5-wwqv-78pq) (moderate, npm ID 1242667, in production audit), affected range `>=1.6.0 <1.32.0`.
- [GHSA-f897-62hf-6gxq](https://github.com/advisories/GHSA-f897-62hf-6gxq) (high, npm ID 1243488, in production audit), affected range `>=1.10.0 <1.30.1`.
- [GHSA-6prh-2h8m-c8cw](https://github.com/advisories/GHSA-6prh-2h8m-c8cw) (moderate, npm ID 1244498, in production audit), affected range `<1.32.0`.
- [GHSA-6qxp-vccf-f47h](https://github.com/advisories/GHSA-6qxp-vccf-f47h) (high, npm ID 1250728, in production audit), affected range `>=1.12.0 <1.31.0`.

### `@tailwindcss/postcss`

- Full audit reports **moderate** severity. Affected locked versions `4.3.1`. npm reports a fix without specifying a target version.
  - `@tailwindcss/postcss@4.3.1`
- npm also attributes this finding to `postcss`. See the corresponding package advisories.

### `@ts-morph/common`

- Both audits report **moderate** severity. Affected locked versions `0.27.0`. npm reports a fix without specifying a target version.
  - `shadcn@4.11.1 → ts-morph@26.0.0 → @ts-morph/common@0.27.0`
- npm also attributes this finding to `minimatch`. See the corresponding package advisories.

### `@typescript-eslint/eslint-plugin`

- Full audit reports **moderate** severity. Affected locked versions `8.62.0`. npm reports a fix without specifying a target version.
  - `eslint-config-next@16.4.5 → typescript-eslint@8.62.0 → @typescript-eslint/eslint-plugin@8.62.0`
- npm also attributes this finding to `@typescript-eslint/type-utils`, `@typescript-eslint/utils`. See the corresponding package advisories.

### `@typescript-eslint/parser`

- Full audit reports **moderate** severity. Affected locked versions `8.62.0`. npm reports a fix without specifying a target version.
  - `eslint-config-next@16.4.5 → typescript-eslint@8.62.0 → @typescript-eslint/parser@8.62.0`
- npm also attributes this finding to `@typescript-eslint/typescript-estree`. See the corresponding package advisories.

### `@typescript-eslint/type-utils`

- Full audit reports **moderate** severity. Affected locked versions `8.62.0`. npm reports a fix without specifying a target version.
  - `eslint-config-next@16.4.5 → typescript-eslint@8.62.0 → @typescript-eslint/eslint-plugin@8.62.0 → @typescript-eslint/type-utils@8.62.0`
- npm also attributes this finding to `@typescript-eslint/typescript-estree`, `@typescript-eslint/utils`. See the corresponding package advisories.

### `@typescript-eslint/typescript-estree`

- Full audit reports **moderate** severity. Affected locked versions `8.62.0`. npm reports a fix without specifying a target version.
  - `eslint-config-next@16.4.5 → typescript-eslint@8.62.0 → @typescript-eslint/typescript-estree@8.62.0`
- npm also attributes this finding to `minimatch`. See the corresponding package advisories.

### `@typescript-eslint/utils`

- Full audit reports **moderate** severity. Affected locked versions `8.62.0`. npm reports a fix without specifying a target version.
  - `eslint-config-next@16.4.5 → typescript-eslint@8.62.0 → @typescript-eslint/utils@8.62.0`
- npm also attributes this finding to `@typescript-eslint/typescript-estree`. See the corresponding package advisories.

### `baseline-browser-mapping`

- Both audits report **moderate** severity. Affected locked versions `2.10.40`. npm reports a fix without specifying a target version.
  - `next@16.4.5 → baseline-browser-mapping@2.10.40`
  - `shadcn@4.11.1 → browserslist@4.28.4 → baseline-browser-mapping@2.10.40`
- [GHSA-w5vr-8v7q-w6rv](https://github.com/advisories/GHSA-w5vr-8v7q-w6rv) (moderate, npm ID 1193686, in production audit), affected range `>=2.0.0 <2.11.0`.

### `body-parser`

- Both audits report **high** severity. Affected locked versions `2.3.0`. npm reports a fix without specifying a target version.
  - `shadcn@4.11.1 → @modelcontextprotocol/sdk@1.29.0 → express@5.2.1 → body-parser@2.3.0`
- [GHSA-27r3-jxmh-p828](https://github.com/advisories/GHSA-27r3-jxmh-p828) (high, npm ID 1243074, in production audit), affected range `>=2.0.0 <2.4.0`.

### `brace-expansion`

- Full audit reports **high** severity. Affected locked versions `1.1.15`, `5.0.6`. npm reports a fix without specifying a target version.
  - `eslint-config-next@16.4.5 → typescript-eslint@8.62.0 → @typescript-eslint/typescript-estree@8.62.0 → minimatch@10.2.5 → brace-expansion@5.0.6`
  - `eslint@9.39.4 → minimatch@3.1.5 → brace-expansion@1.1.15`
  - `shadcn@4.11.1 → ts-morph@26.0.0 → @ts-morph/common@0.27.0 → minimatch@10.2.5 → brace-expansion@5.0.6`
- Production audit reports **high** severity. Affected locked versions `5.0.6`. npm reports a fix without specifying a target version.
  - `shadcn@4.11.1 → ts-morph@26.0.0 → @ts-morph/common@0.27.0 → minimatch@10.2.5 → brace-expansion@5.0.6`
- [GHSA-3jxr-9vmj-r5cp](https://github.com/advisories/GHSA-3jxr-9vmj-r5cp) (high, npm ID 1123897, full audit only), affected range `<1.1.16`.
- [GHSA-3jxr-9vmj-r5cp](https://github.com/advisories/GHSA-3jxr-9vmj-r5cp) (high, npm ID 1123898, in production audit), affected range `>=3.0.0 <5.0.7`.
- [GHSA-mh99-v99m-4gvg](https://github.com/advisories/GHSA-mh99-v99m-4gvg) (high, npm ID 1130588, full audit only), affected range `<1.1.17`.
- [GHSA-mh99-v99m-4gvg](https://github.com/advisories/GHSA-mh99-v99m-4gvg) (high, npm ID 1130591, in production audit), affected range `>=4.0.0 <5.0.8`.
- [GHSA-rgw5-rvv9-x895](https://github.com/advisories/GHSA-rgw5-rvv9-x895) (high, npm ID 1130734, in production audit), affected range `>=4.0.0 <5.0.9`.
- [GHSA-rgw5-rvv9-x895](https://github.com/advisories/GHSA-rgw5-rvv9-x895) (high, npm ID 1130737, full audit only), affected range `<1.1.18`.
- [GHSA-q2hr-2g5m-vwhr](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr) (moderate, npm ID 1240100, full audit only), affected range `<1.1.21`.
- [GHSA-q2hr-2g5m-vwhr](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr) (moderate, npm ID 1240103, in production audit), affected range `>=4.0.0 <5.0.12`.
- [GHSA-qhr7-859c-m2p7](https://github.com/advisories/GHSA-qhr7-859c-m2p7) (high, npm ID 1240104, full audit only), affected range `<1.1.20`.
- [GHSA-qhr7-859c-m2p7](https://github.com/advisories/GHSA-qhr7-859c-m2p7) (high, npm ID 1240107, in production audit), affected range `>=4.0.0 <5.0.11`.
- [GHSA-6j4f-fj2g-mc7p](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p) (high, npm ID 1240108, full audit only), affected range `<1.1.19`.
- [GHSA-6j4f-fj2g-mc7p](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p) (high, npm ID 1240111, in production audit), affected range `>=4.0.0 <5.0.10`.

### `browserslist`

- Both audits report **high** severity. Affected locked versions `4.28.4`. npm reports a fix without specifying a target version.
  - `shadcn@4.11.1 → browserslist@4.28.4`
- [GHSA-c83g-rgw3-j3cx](https://github.com/advisories/GHSA-c83g-rgw3-j3cx) (high, npm ID 1153171, in production audit), affected range `<=4.28.6`.
- [GHSA-73wf-gq98-2v4g](https://github.com/advisories/GHSA-73wf-gq98-2v4g) (high, npm ID 1153172, in production audit), affected range `<=4.28.6`.

### `fast-uri`

- Both audits report **high** severity. Affected locked versions `3.1.2`. npm reports a fix without specifying a target version.
  - `shadcn@4.11.1 → @modelcontextprotocol/sdk@1.29.0 → ajv@8.20.0 → fast-uri@3.1.2`
- [GHSA-v2hh-gcrm-f6hx](https://github.com/advisories/GHSA-v2hh-gcrm-f6hx) (high, npm ID 1124064, in production audit), affected range `>=3.0.0 <=3.1.3`.
- [GHSA-7p8r-x3mc-p8w7](https://github.com/advisories/GHSA-7p8r-x3mc-p8w7) (high, npm ID 1130720, in production audit), affected range `>=3.0.0 <3.1.5`.
- [GHSA-f65p-4m7j-42xc](https://github.com/advisories/GHSA-f65p-4m7j-42xc) (high, npm ID 1158524, in production audit), affected range `>=3.0.0 <3.1.6`.
- [GHSA-fph4-wmhf-6fwf](https://github.com/advisories/GHSA-fph4-wmhf-6fwf) (high, npm ID 1158527, in production audit), affected range `>=3.1.2 <3.1.6`.
- [GHSA-jqff-g426-hqxp](https://github.com/advisories/GHSA-jqff-g426-hqxp) (high, npm ID 1158530, in production audit), affected range `>=3.0.0 <3.1.6`.
- [GHSA-4c8g-83qw-93j6](https://github.com/advisories/GHSA-4c8g-83qw-93j6) (high, npm ID 1204921, in production audit), affected range `>=3.0.0 <3.1.3`.
- [GHSA-qw65-cvwx-89v3](https://github.com/advisories/GHSA-qw65-cvwx-89v3) (high, npm ID 1239943, in production audit), affected range `>=3.0.0 <3.1.7`.
- [GHSA-hrr3-gc8f-f4qj](https://github.com/advisories/GHSA-hrr3-gc8f-f4qj) (moderate, npm ID 1240091, in production audit), affected range `>=3.0.0 <3.1.8`.
- [GHSA-w74x-v6f9-j3xg](https://github.com/advisories/GHSA-w74x-v6f9-j3xg) (moderate, npm ID 1243098, in production audit), affected range `>=3.0.0 <3.1.9`.
- [GHSA-xhq7-xmqj-769h](https://github.com/advisories/GHSA-xhq7-xmqj-769h) (low, npm ID 1243101, in production audit), affected range `>=3.0.0 <3.1.9`.
- [GHSA-333x-w4r6-6crp](https://github.com/advisories/GHSA-333x-w4r6-6crp) (low, npm ID 1243107, in production audit), affected range `>=3.0.0 <3.1.9`.

### `hono`

- Both audits report **moderate** severity. Affected locked versions `4.12.27`. npm reports a fix without specifying a target version.
  - `shadcn@4.11.1 → @modelcontextprotocol/sdk@1.29.0 → hono@4.12.27`
- [GHSA-8j4g-w8fx-2239](https://github.com/advisories/GHSA-8j4g-w8fx-2239) (moderate, npm ID 1130733, in production audit), affected range `<4.12.34`.
- [GHSA-f23p-vx2j-j53r](https://github.com/advisories/GHSA-f23p-vx2j-j53r) (moderate, npm ID 1138771, in production audit), affected range `>=3.8.0 <4.12.34`.
- [GHSA-79qm-7rj5-m7r9](https://github.com/advisories/GHSA-79qm-7rj5-m7r9) (low, npm ID 1138772, in production audit), affected range `>=4.7.0 <4.12.34`.
- [GHSA-54fx-42gc-7vw4](https://github.com/advisories/GHSA-54fx-42gc-7vw4) (moderate, npm ID 1138773, in production audit), affected range `>=4.12.0 <4.12.34`.
- [GHSA-gqvv-2mrq-wpjv](https://github.com/advisories/GHSA-gqvv-2mrq-wpjv) (moderate, npm ID 1193729, in production audit), affected range `<4.13.5`.
- [GHSA-g6gw-c38x-mqfc](https://github.com/advisories/GHSA-g6gw-c38x-mqfc) (moderate, npm ID 1193730, in production audit), affected range `<4.13.5`.
- [GHSA-crvj-82cr-hjcx](https://github.com/advisories/GHSA-crvj-82cr-hjcx) (moderate, npm ID 1193731, in production audit), affected range `<4.13.5`.
- [GHSA-hxh3-vqpv-xpqv](https://github.com/advisories/GHSA-hxh3-vqpv-xpqv) (moderate, npm ID 1240640, in production audit), affected range `<4.13.7`.
- [GHSA-5r4p-p66f-jhc7](https://github.com/advisories/GHSA-5r4p-p66f-jhc7) (moderate, npm ID 1242595, in production audit), affected range `>=4.12.4 <4.13.11`.
- [GHSA-4m76-xfj5-7975](https://github.com/advisories/GHSA-4m76-xfj5-7975) (moderate, npm ID 1246368, in production audit), affected range `<4.13.16`.
- [GHSA-h7mg-cq63-vhpq](https://github.com/advisories/GHSA-h7mg-cq63-vhpq) (moderate, npm ID 1246369, in production audit), affected range `>=4.1.4 <=4.13.15`.
- [GHSA-46wx-v44x-9hh2](https://github.com/advisories/GHSA-46wx-v44x-9hh2) (moderate, npm ID 1246373, in production audit), affected range `<4.13.16`.
- [GHSA-4h7h-rv7c-7m2v](https://github.com/advisories/GHSA-4h7h-rv7c-7m2v) (moderate, npm ID 1246374, in production audit), affected range `>=4.5.1 <=4.13.15`.
- [GHSA-3gg2-335m-rxc6](https://github.com/advisories/GHSA-3gg2-335m-rxc6) (low, npm ID 1250776, in production audit), affected range `>=3.12.0 <=4.13.15`.

### `ip-address`

- Both audits report **high** severity. Affected locked versions `10.2.0`. npm reports a fix without specifying a target version.
  - `shadcn@4.11.1 → @modelcontextprotocol/sdk@1.29.0 → express-rate-limit@8.5.2 → ip-address@10.2.0`
- [GHSA-mwp4-54f8-5fhr](https://github.com/advisories/GHSA-mwp4-54f8-5fhr) (high, npm ID 1130722, in production audit), affected range `<=10.3.0`.
- [GHSA-4xrf-jv44-h6hh](https://github.com/advisories/GHSA-4xrf-jv44-h6hh) (moderate, npm ID 1130723, in production audit), affected range `>=10.1.1 <=10.2.1`.
- [GHSA-22jq-vg5j-6vgg](https://github.com/advisories/GHSA-22jq-vg5j-6vgg) (moderate, npm ID 1130724, in production audit), affected range `>=10.1.1 <=10.2.0`.
- [GHSA-rpw4-54j3-4h4q](https://github.com/advisories/GHSA-rpw4-54j3-4h4q) (moderate, npm ID 1239948, in production audit), affected range `<=10.5.0`.
- [GHSA-2vr4-cq9g-pvrc](https://github.com/advisories/GHSA-2vr4-cq9g-pvrc) (moderate, npm ID 1239949, in production audit), affected range `>=10.2.0 <=10.5.0`.
- [GHSA-j6r3-76f7-8jcv](https://github.com/advisories/GHSA-j6r3-76f7-8jcv) (moderate, npm ID 1240097, in production audit), affected range `<=10.7.0`.
- [GHSA-h3mg-xc3c-68pw](https://github.com/advisories/GHSA-h3mg-xc3c-68pw) (moderate, npm ID 1240098, in production audit), affected range `<=10.7.0`.
- [GHSA-rxp7-6hxx-x8q5](https://github.com/advisories/GHSA-rxp7-6hxx-x8q5) (moderate, npm ID 1242883, in production audit), affected range `<=10.7.3`.

### `js-yaml`

- Full audit reports **high** severity. Affected locked versions `4.2.0`. npm reports a fix without specifying a target version.
  - `eslint@9.39.4 → @eslint/eslintrc@3.3.5 → js-yaml@4.2.0`
  - `shadcn@4.11.1 → cosmiconfig@9.0.2 → js-yaml@4.2.0`
- Production audit reports **high** severity. Affected locked versions `4.2.0`. npm reports a fix without specifying a target version.
  - `shadcn@4.11.1 → cosmiconfig@9.0.2 → js-yaml@4.2.0`
- [GHSA-52cp-r559-cp3m](https://github.com/advisories/GHSA-52cp-r559-cp3m) (high, npm ID 1123911, in production audit), affected range `>=4.0.0 <4.3.0`.
- [GHSA-5p4m-2wfm-xmqj](https://github.com/advisories/GHSA-5p4m-2wfm-xmqj) (high, npm ID 1138115, in production audit), affected range `>=4.0.0 <4.3.1`.
- [GHSA-2883-xcg3-v3hh](https://github.com/advisories/GHSA-2883-xcg3-v3hh) (high, npm ID 1193727, in production audit), affected range `>=4.0.0 <4.3.2`.

### `minimatch`

- Full audit reports **moderate** severity. Affected locked versions `10.2.5`. npm reports a fix without specifying a target version.
  - `eslint-config-next@16.4.5 → typescript-eslint@8.62.0 → @typescript-eslint/typescript-estree@8.62.0 → minimatch@10.2.5`
  - `shadcn@4.11.1 → ts-morph@26.0.0 → @ts-morph/common@0.27.0 → minimatch@10.2.5`
- Production audit reports **moderate** severity. Affected locked versions `10.2.5`. npm reports a fix without specifying a target version.
  - `shadcn@4.11.1 → ts-morph@26.0.0 → @ts-morph/common@0.27.0 → minimatch@10.2.5`
- [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) (moderate, npm ID 1244623, in production audit), affected range `>=7.0.0 <11.0.1`.
- [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) (moderate, npm ID 1251034, in production audit), affected range `>=7.4.0 <=11.0.7`.

### `postcss`

- Full audit reports **high** severity. Affected locked versions `8.5.15`. npm reports a fix without specifying a target version.
  - `@tailwindcss/postcss@4.3.1 → postcss@8.5.15`
  - `shadcn@4.11.1 → postcss@8.5.15`
- Production audit reports **high** severity. Affected locked versions `8.5.15`. npm reports a fix without specifying a target version.
  - `shadcn@4.11.1 → postcss@8.5.15`
- [GHSA-fxqj-rqcc-2cmp](https://github.com/advisories/GHSA-fxqj-rqcc-2cmp) (moderate, npm ID 1130709, in production audit), affected range `<=8.5.22`.
- [GHSA-r28c-9q8g-f849](https://github.com/advisories/GHSA-r28c-9q8g-f849) (high, npm ID 1139510, in production audit), affected range `<=8.5.17`.

### `postcss-selector-parser`

- Both audits report **moderate** severity. Affected locked versions `7.1.4`. npm reports a fix without specifying a target version.
  - `shadcn@4.11.1 → postcss-selector-parser@7.1.4`
- [GHSA-rj75-hqrm-r3gf](https://github.com/advisories/GHSA-rj75-hqrm-r3gf) (moderate, npm ID 1243380, in production audit), affected range `>=7.0.0 <7.1.6`.

### `qs`

- Both audits report **moderate** severity. Affected locked versions `6.15.3`. npm reports a fix without specifying a target version.
  - `shadcn@4.11.1 → @modelcontextprotocol/sdk@1.29.0 → express@5.2.1 → qs@6.15.3`
- [GHSA-x5fp-wj9c-mxmx](https://github.com/advisories/GHSA-x5fp-wj9c-mxmx) (moderate, npm ID 1158506, in production audit), affected range `>=6.14.2 <=6.15.3`.
- [GHSA-4mjr-xmp4-gh2g](https://github.com/advisories/GHSA-4mjr-xmp4-gh2g) (moderate, npm ID 1158507, in production audit), affected range `>=2.2.5 <6.16.0`.
- [GHSA-6pq8-jhm2-2vcw](https://github.com/advisories/GHSA-6pq8-jhm2-2vcw) (moderate, npm ID 1243687, in production audit), affected range `>=6.7.0 <=6.16.0`.

### `shadcn`

- Both audits report **high** severity. Affected locked versions `4.11.1`. npm reports a fix without specifying a target version.
  - `shadcn@4.11.1`
- npm also attributes this finding to `ts-morph`, `zod`. See the corresponding package advisories.

### `source-map-js`

- Full audit reports **high** severity. Affected locked versions `1.2.1`. npm reports a fix without specifying a target version.
  - `@tailwindcss/postcss@4.3.1 → @tailwindcss/node@4.3.1 → source-map-js@1.2.1`
  - `next@16.4.5 → postcss@8.5.23 → source-map-js@1.2.1`
- Production audit reports **high** severity. Affected locked versions `1.2.1`. npm reports a fix without specifying a target version.
  - `next@16.4.5 → postcss@8.5.23 → source-map-js@1.2.1`
  - `shadcn@4.11.1 → postcss@8.5.15 → source-map-js@1.2.1`
- [GHSA-68fv-2mgg-jv7q](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) (high, npm ID 1241209, in production audit), affected range `>=1.0.0 <1.2.2`.

### `systeminformation`

- Both audits report **high** severity. Affected locked versions `5.31.11`. npm reports a fix without specifying a target version.
  - `shadcn@4.11.1 → @dotenvx/dotenvx@1.75.1 → systeminformation@5.31.11`
- [GHSA-4vjg-vx72-qq4g](https://github.com/advisories/GHSA-4vjg-vx72-qq4g) (low, npm ID 1243616, in production audit), affected range `<5.33.14`.
- [GHSA-7648-jmwf-vw7j](https://github.com/advisories/GHSA-7648-jmwf-vw7j) (moderate, npm ID 1243617, in production audit), affected range `<5.33.13`.
- [GHSA-3f7j-7jwc-fxfj](https://github.com/advisories/GHSA-3f7j-7jwc-fxfj) (high, npm ID 1243663, in production audit), affected range `<5.33.16`.

### `ts-morph`

- Both audits report **moderate** severity. Affected locked versions `26.0.0`. npm reports a fix without specifying a target version.
  - `shadcn@4.11.1 → ts-morph@26.0.0`
- npm also attributes this finding to `@ts-morph/common`. See the corresponding package advisories.

### `typescript-eslint`

- Full audit reports **moderate** severity. Affected locked versions `8.62.0`. npm reports a fix without specifying a target version.
  - `eslint-config-next@16.4.5 → typescript-eslint@8.62.0`
- npm also attributes this finding to `@typescript-eslint/eslint-plugin`, `@typescript-eslint/parser`, `@typescript-eslint/typescript-estree`, `@typescript-eslint/utils`. See the corresponding package advisories.

### `undici`

- Both audits report **high** severity. Affected locked versions `7.28.0`. npm reports a fix without specifying a target version.
  - `shadcn@4.11.1 → undici@7.28.0`
- [GHSA-8xcm-r25x-g524](https://github.com/advisories/GHSA-8xcm-r25x-g524) (moderate, npm ID 1130715, in production audit), affected range `>=7.0.0 <7.29.0`.
- [GHSA-4cwx-7wf7-3272](https://github.com/advisories/GHSA-4cwx-7wf7-3272) (high, npm ID 1130718, in production audit), affected range `>=7.0.0 <7.29.0`.
- [GHSA-m8rv-5g2x-5cg5](https://github.com/advisories/GHSA-m8rv-5g2x-5cg5) (moderate, npm ID 1130726, in production audit), affected range `>=7.0.0 <7.29.0`.
- [GHSA-jr45-8vmc-qm54](https://github.com/advisories/GHSA-jr45-8vmc-qm54) (moderate, npm ID 1130729, in production audit), affected range `>=7.0.0 <7.29.0`.
- [GHSA-v3r7-h72x-cjcm](https://github.com/advisories/GHSA-v3r7-h72x-cjcm) (moderate, npm ID 1130731, in production audit), affected range `>=7.0.0 <7.29.0`.
- [GHSA-3wwx-pv8p-q78v](https://github.com/advisories/GHSA-3wwx-pv8p-q78v) (moderate, npm ID 1239933, in production audit), affected range `>=7.28.0 <7.29.1`.
- [GHSA-pmjh-fq2x-6v4x](https://github.com/advisories/GHSA-pmjh-fq2x-6v4x) (moderate, npm ID 1240036, in production audit), affected range `>=7.11.0 <7.29.1`.
- [GHSA-r53p-7pc4-xj5r](https://github.com/advisories/GHSA-r53p-7pc4-xj5r) (low, npm ID 1240038, in production audit), affected range `>=7.0.0 <7.29.1`.
- [GHSA-rfgv-xxqx-mfg5](https://github.com/advisories/GHSA-rfgv-xxqx-mfg5) (high, npm ID 1240041, in production audit), affected range `>=7.0.0 <7.29.1`.
- [GHSA-3xpg-4rpp-hhhm](https://github.com/advisories/GHSA-3xpg-4rpp-hhhm) (moderate, npm ID 1240044, in production audit), affected range `>=7.15.0 <7.29.1`.
- [GHSA-2jfj-6hjv-fm6j](https://github.com/advisories/GHSA-2jfj-6hjv-fm6j) (moderate, npm ID 1240046, in production audit), affected range `>=7.0.0 <7.29.1`.
- [GHSA-2gqq-gqf2-x968](https://github.com/advisories/GHSA-2gqq-gqf2-x968) (low, npm ID 1240048, in production audit), affected range `>=7.1.0 <7.29.1`.
- [GHSA-w293-vg96-wgc3](https://github.com/advisories/GHSA-w293-vg96-wgc3) (high, npm ID 1240050, in production audit), affected range `>=7.24.1 <7.29.1`.
- [GHSA-8436-99hf-9mmv](https://github.com/advisories/GHSA-8436-99hf-9mmv) (low, npm ID 1240052, in production audit), affected range `>=7.0.0 <7.29.1`.
- [GHSA-rx4f-c7p8-82vq](https://github.com/advisories/GHSA-rx4f-c7p8-82vq) (moderate, npm ID 1240055, in production audit), affected range `>=7.0.0 <7.29.1`.
- [GHSA-4qv8-2p9j-2685](https://github.com/advisories/GHSA-4qv8-2p9j-2685) (moderate, npm ID 1243078, in production audit), affected range `>=7.0.0 <7.30.1`.
- [GHSA-f72v-6w45-q472](https://github.com/advisories/GHSA-f72v-6w45-q472) (moderate, npm ID 1243081, in production audit), affected range `>=7.15.0 <7.30.1`.
- [GHSA-xjj6-f33q-929c](https://github.com/advisories/GHSA-xjj6-f33q-929c) (high, npm ID 1243113, in production audit), affected range `>=7.18.0 <7.30.1`.
- [GHSA-4w7w-5xrc-9h26](https://github.com/advisories/GHSA-4w7w-5xrc-9h26) (high, npm ID 1243473, in production audit), affected range `>=7.0.0 <7.30.1`.
- [GHSA-2m5v-pch6-74hx](https://github.com/advisories/GHSA-2m5v-pch6-74hx) (high, npm ID 1243475, in production audit), affected range `>=7.0.0 <7.30.1`.
- [GHSA-qrxm-fqhp-jwvm](https://github.com/advisories/GHSA-qrxm-fqhp-jwvm) (high, npm ID 1243478, in production audit), affected range `>=7.0.0 <7.30.1`.
- [GHSA-9fm3-97px-rjf6](https://github.com/advisories/GHSA-9fm3-97px-rjf6) (moderate, npm ID 1243481, in production audit), affected range `>=7.0.0 <7.30.1`.
- [GHSA-55wc-3pg8-jfw6](https://github.com/advisories/GHSA-55wc-3pg8-jfw6) (moderate, npm ID 1243484, in production audit), affected range `>=7.15.0 <7.30.1`.

### `zod`

- Full audit reports **high** severity. Affected locked versions `3.25.76`, `4.4.3`. npm reports a fix without specifying a target version.
  - `eslint-config-next@16.4.5 → eslint-plugin-react-hooks@7.1.1 → zod@4.4.3`
  - `shadcn@4.11.1 → @modelcontextprotocol/sdk@1.29.0 → zod@4.4.3`
  - `shadcn@4.11.1 → zod@3.25.76`
- Production audit reports **high** severity. Affected locked versions `3.25.76`, `4.4.3`. npm reports a fix without specifying a target version.
  - `shadcn@4.11.1 → @modelcontextprotocol/sdk@1.29.0 → zod@4.4.3`
  - `shadcn@4.11.1 → zod@3.25.76`
- [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) (high, npm ID 1243066, in production audit), affected range `<4.6.6`.
