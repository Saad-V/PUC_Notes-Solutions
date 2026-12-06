import { chromium } from "@playwright/test";
(async () => {
  const origin = process.argv[2] ?? "http://127.0.0.1:4317";
  if (new URL(origin).hostname !== "127.0.0.1") throw new Error("Measure only an isolated loopback server");
  const browser = await chromium.launch({
    args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1", "--no-proxy-server"],
  });
  try {
    const page = await browser.newPage();
    const session = await page.context().newCDPSession(page);
    await session.send("Network.enable");
    let responses = new Map();
    let cached = new Set();
    session.on("Network.requestServedFromCache", ({ requestId }) => cached.add(requestId));
    session.on("Network.responseReceived", ({ requestId, response, type }) => {
      if (new URL(response.url).origin === origin) responses.set(requestId, {
        type, cached: response.fromDiskCache === true, serviceWorker: response.fromServiceWorker === true,
        status: response.status, bytes: 0,
      });
    });
    session.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => {
      if (responses.has(requestId)) responses.get(requestId).bytes = encodedDataLength;
    });
    const results = [];
    for (const visit of ["cold", "warm"]) {
      responses = new Map();
      cached = new Set();
      await page.goto(origin + "/2nd-puc-physics/chapter-notes", { waitUntil: "networkidle" });
      await page.locator("h1").first().waitFor();
      await page.evaluate(() => navigator.serviceWorker.ready);
      const rows = [...responses.entries()];
      results.push({
        visit,
        responses: rows.length,
        transferredBytes: rows.reduce((total, [, row]) => total + row.bytes, 0),
        browserCache: rows.filter(([id, row]) => cached.has(id) || row.cached).length,
        serviceWorker: rows.filter(([, row]) => row.serviceWorker).length,
        byType: Object.fromEntries([...new Set(rows.map(([, row]) => row.type))].sort()
          .map((type) => [type, rows.filter(([, row]) => type === row.type).length])),
      });
    }
    process.stdout.write(JSON.stringify(results, null, 2) + "\n");
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
