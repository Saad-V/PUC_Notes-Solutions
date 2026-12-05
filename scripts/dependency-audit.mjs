import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const npmCli = process.env.npm_execpath;
if (!npmCli) throw new Error("Run this report with npm run audit:report");

function npm(args, acceptedStatuses = [0]) {
  const result = spawnSync(process.execPath, [npmCli, ...args], {
    cwd: fileURLToPath(root),
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (!acceptedStatuses.includes(result.status)) {
    throw new Error(`npm ${args.join(" ")} exited with status ${result.status}`);
  }
  return result.stdout;
}

function readScope(flags) {
  const audit = JSON.parse(npm(["audit", "--json", ...flags], [0, 1]));
  if (!audit.vulnerabilities || !audit.metadata?.vulnerabilities) {
    throw new Error("npm returned no vulnerability report");
  }
  const tree = JSON.parse(npm(["ls", "--all", "--package-lock-only", "--json", ...flags]));
  return { audit, tree };
}

function lockedVersions(finding) {
  return [...new Set(finding.nodes.map((location) => {
    const version = lock.packages[location]?.version;
    if (!version) throw new Error("Audit location absent from lockfile: " + location);
    return version;
  }))].sort();
}

function representativePaths(tree, name, versions) {
  const shortest = new Map();
  function visit(node, path) {
    for (const [dependency, child] of Object.entries(node.dependencies ?? {}).sort()) {
      const next = [...path, `${dependency}@${child.version}`];
      if (dependency === name && versions.includes(child.version)) {
        const key = `${next[0]} → ${child.version}`;
        if (!shortest.has(key) || shortest.get(key).length > next.length) shortest.set(key, next);
      }
      visit(child, next);
    }
  }
  visit(tree, []);
  return [...shortest.values()].map((path) => path.join(" → ")).sort();
}

function fixLabel(fix) {
  if (!fix) return "npm did not report a fix";
  if (fix === true) return "npm reports a fix without specifying a target version";
  return `npm proposes \`${fix.name}@${fix.version}\`${fix.isSemVerMajor ? " (major update)" : ""}`;
}

function describeScope(scope, finding) {
  if (!finding) return null;
  const versions = lockedVersions(finding);
  return {
    severity: finding.severity,
    versions,
    paths: representativePaths(scope.tree, finding.name, versions),
    fix: fixLabel(finding.fixAvailable),
  };
}

function formatScope(label, details) {
  if (!details) return [];
  const { severity, versions, paths, fix } = details;
  return [
    "- " + label + " **" + severity + "** severity. Affected locked versions "
      + versions.map((version) => "`" + version + "`").join(", ") + ". " + fix + ".",
    ...paths.map((path) => "  - `" + path + "`"),
    ...(paths.length ? [] : ["  - The lockfile lists the affected instance, but npm did not show a logical path in this scope."]),
  ];
}

const lock = JSON.parse(readFileSync(new URL("package-lock.json", root), "utf8"));
const full = readScope([]);
const production = readScope(["--omit=dev"]);
const findings = [...new Set([
  ...Object.keys(full.audit.vulnerabilities),
  ...Object.keys(production.audit.vulnerabilities),
])].sort();

const details = findings.flatMap((name) => {
  const all = full.audit.vulnerabilities[name];
  const prod = production.audit.vulnerabilities[name];
  const causes = [...new Set([...(all?.via ?? []), ...(prod?.via ?? [])].filter((item) => typeof item === "string"))].sort();
  const advisories = new Map();
  for (const finding of [all, prod]) {
    for (const advisory of finding?.via ?? []) {
      if (typeof advisory !== "string") advisories.set(advisory.source, advisory);
    }
  }
  const productionIDs = new Set((prod?.via ?? []).filter((item) => typeof item !== "string").map(({ source }) => source));
  const fullDetails = describeScope(full, all);
  const productionDetails = describeScope(production, prod);
  const sharedDetails = JSON.stringify(fullDetails) === JSON.stringify(productionDetails);
  return [
    "### `" + name + "`",
    "",
    ...formatScope(sharedDetails ? "Both audits report" : "Full audit reports", fullDetails),
    ...(sharedDetails ? [] : formatScope("Production audit reports", productionDetails)),
    ...(causes.length ? [`- npm also attributes this finding to ${causes.map((cause) => `\`${cause}\``).join(", ")}. See the corresponding package advisories.`] : []),
    ...[...advisories.values()].sort((a, b) => a.source - b.source).map((advisory) =>
      `- [${new URL(advisory.url).pathname.split("/").at(-1)}](${advisory.url}) (${advisory.severity}, npm ID ${advisory.source}${productionIDs.has(advisory.source) ? ", in production audit" : ", full audit only"}), affected range \`${advisory.range}\`.`,
    ),
    "",
  ];
});

const summary = (label, scope) => {
  const counts = scope.audit.metadata.vulnerabilities;
  return `| ${label} | ${counts.low} | ${counts.moderate} | ${counts.high} | ${counts.critical} | ${counts.total} |`;
};
const lines = [
  "# npm dependency audit",
  "",
  `Captured ${new Date().toISOString().slice(0, 10)} UTC with Node ${process.version} and npm ${npm(["--version"]).trim()}.`,
  `Parsed lockfile SHA-256 \`${createHash("sha256").update(JSON.stringify(lock)).digest("hex")}\`.`,
  "",
  "Run `npm ci` and `npm run audit:report` from the repository root to refresh this report. For the original registry output, run `npm audit --json` and `npm audit --omit=dev --json`. npm returns a nonzero status when it reports vulnerabilities. Results can change as the registry updates.",
  "",
  "| Scope | Low | Moderate | High | Critical | Affected packages |",
  "| --- | ---: | ---: | ---: | ---: | ---: |",
  summary("Full dependency tree", full),
  summary("Production only", production),
  "",
  "Counts are affected packages as reported by npm. A package can have multiple advisories or a finding inherited from another package. Paths show the shortest logical chain npm returned for each top-level dependency and affected version. A reported fix is a proposed resolution and needs compatibility checks and a fresh audit.",
  "",
  "See the [runtime and cutover assessment](migration-baseline.md#dependency-risk-before-cutover) for how these findings apply to Vercel, the static build, and the future contact Worker.",
  "",
  "## Affected packages and advisories",
  "",
  ...details,
];
writeFileSync(new URL("docs/dependency-audit.md", root), lines.join("\n"), "utf8");
console.log(`Wrote docs/dependency-audit.md for ${findings.length} affected packages`);
