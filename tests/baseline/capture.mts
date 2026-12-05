import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { Parser } from "htmlparser2";

export const baselineFile = new URL("./routes.json", import.meta.url);
const legacyFile = new URL("../../Inventory/content/all_urls.csv", import.meta.url);
const registryFile = new URL("../../Inventory/content/slug-registry.json", import.meta.url);
const probes = [
  "/2nd-puc-physics/textbook",
  "/2nd-puc-physics/",
  "/2nd-puc-physics/invalid-category",
  "/migration-baseline-not-a-route",
];
const endpoints = ["/ads.txt", "/api/contact", "/manifest.json", "/offline.html", "/robots.txt", "/sw.js"];

interface SitemapEntry {
  loc: string;
  lastmod?: string;
  changefreq?: string;
  priority?: string;
}

function parseSitemap(xml: string): SitemapEntry[] {
  const entries: SitemapEntry[] = [];
  let entry: SitemapEntry | undefined;
  let field: keyof SitemapEntry | undefined;
  let value = "";
  const parser = new Parser({
    onopentag(tag) {
      if (tag === "url") entry = { loc: "" };
      if (entry && (tag === "loc" || tag === "lastmod" || tag === "changefreq" || tag === "priority")) {
        field = tag;
        value = "";
      }
    },
    ontext(text) {
      if (field) value += text;
    },
    onclosetag(tag) {
      if (entry && field === tag) {
        entry[field] = value.trim();
        field = undefined;
      }
      if (tag === "url" && entry) {
        entries.push(entry);
        entry = undefined;
      }
    },
  }, { xmlMode: true });
  parser.end(xml);
  if (!entries.length || entries.some(({ loc }) => !loc)) throw new Error("Invalid sitemap");
  return entries;
}

function parsePage(html: string, pageUrl: URL) {
  let inHead = false;
  let inTitle = false;
  let title = "";
  let description: string | null = null;
  let canonical: string | null = null;
  const links = new Set<string>();
  const parser = new Parser({
    onopentag(tag, attributes) {
      if (tag === "head") inHead = true;
      if (inHead && tag === "title") inTitle = true;
      if (inHead && tag === "meta" && attributes.name === "description") description = attributes.content;
      if (inHead && tag === "link" && attributes.rel === "canonical") canonical = attributes.href;
      if (tag === "a" && attributes.href?.startsWith("/") && !attributes.href.startsWith("//")) {
        links.add(new URL(attributes.href, pageUrl).pathname);
      }
    },
    ontext(text) {
      if (inTitle) title += text;
    },
    onclosetag(tag) {
      if (tag === "title") inTitle = false;
      if (tag === "head") inHead = false;
    },
  });
  parser.end(html);
  return { title: title || null, description, canonical, links };
}

async function readPage(origin: string, path: string) {
  const url = new URL(path, origin);
  if (url.origin !== new URL(origin).origin) throw new Error("Non-local route path: " + path);
  const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15_000) });
  const rawLocation = response.headers.get("location");
  const locationUrl = rawLocation ? new URL(rawLocation, url) : null;
  const location = locationUrl?.origin === url.origin
    ? locationUrl.pathname + locationUrl.search
    : rawLocation;
  const contentType = response.headers.get("content-type")?.split(";")[0] ?? null;
  const body = await response.text();
  const { links, ...metadata } = parsePage(contentType === "text/html" ? body : "", url);
  return {
    path,
    status: response.status,
    location,
    contentType,
    ...metadata,
    links,
  };
}

export async function captureBaseline(origin: string) {
  const base = new URL(origin);
  if (!["127.0.0.1", "localhost", "[::1]"].includes(base.hostname)) {
    throw new Error("Capture requires a locally running production build");
  }
  const legacy = await readFile(legacyFile, "utf8");
  const registry = JSON.parse(await readFile(registryFile, "utf8"));
  const registeredPaths = Object.keys(registry).map((slug) => "/" + slug).sort();
  // The legacy inventory has one URL column and no embedded line breaks.
  const legacyPaths = [...new Set(legacy.trim().split(/\r?\n/).slice(1).map((row) =>
    new URL(row.trim().replace(/^"|"$/g, "")).pathname.replace(/\/$/, "") || "/",
  ))].sort();
  const sitemapResponse = await fetch(new URL("/sitemap.xml", base), {
    redirect: "manual",
    signal: AbortSignal.timeout(15_000),
  });
  if (!sitemapResponse.ok) throw new Error(`Sitemap returned HTTP ${sitemapResponse.status}`);
  const sitemap = parseSitemap(await sitemapResponse.text());

  const pages = new Map<string, Awaited<ReturnType<typeof readPage>>>();
  let pending = [...new Set([...legacyPaths, ...registeredPaths, ...sitemap.map(({ loc }) => new URL(loc).pathname)])].sort();
  // Crawl links from the catalog as well, including the archive categories absent from the sitemap.
  while (pending.length) {
    const batch = await Promise.all(pending.splice(0, 8).map((path) => readPage(origin, path)));
    for (const page of batch) pages.set(page.path, page);
    if (!pending.length) {
      pending = [...new Set([...pages.values()].flatMap(({ links }) => [...links]))]
        .filter((path) => !pages.has(path)).sort();
    }
  }

  return {
    legacyPaths,
    registeredPaths,
    categoryPaths: [...pages.keys()].filter((path) => path.split("/").length === 3).sort(),
    sitemap: {
      status: sitemapResponse.status,
      contentType: sitemapResponse.headers.get("content-type")?.split(";")[0] ?? null,
      entries: sitemap,
    },
    pages: [...pages.keys()].sort().map((path) => {
      const { path: pagePath, status, location, contentType, title, description, canonical } = pages.get(path)!;
      return { path: pagePath, status, location, contentType, title, description, canonical };
    }),
    probes: await Promise.all([...probes, ...endpoints].sort().map(async (path) => {
      const { status, location, contentType } = await readPage(origin, path);
      return { path, status, location, contentType };
    })),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const origin = process.argv[2] ?? "http://127.0.0.1:4317";
  const snapshot = await captureBaseline(origin);
  await writeFile(baselineFile, JSON.stringify(snapshot, null, 2) + "\n");
  console.log(`Recorded ${snapshot.pages.length} pages and ${snapshot.sitemap.entries.length} sitemap entries`);
}
