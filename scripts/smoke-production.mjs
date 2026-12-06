import { strict as assert } from "node:assert";

const origin = "https://www.pucnotes-solutions.com";
const checks = [
  ["/", 200], ["/2nd-puc-physics/chapter-notes", 200],
  ["/2nd-puc-physics/textbook", 200], ["/sitemap.xml", 200], ["/robots.txt", 200], ["/ads.txt", 200],
  ["/api/contact", 405], ["/offline", 404], ["/migration-baseline-not-a-route", 404],
];
for (const [path, expected] of checks) {
  const response = await fetch(new URL(path, origin), { redirect: "manual", signal: AbortSignal.timeout(15_000) });
  assert.equal(response.status, expected, path);
  await response.body?.cancel();
  console.log(response.status, path);
}
