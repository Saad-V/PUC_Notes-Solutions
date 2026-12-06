import { deepStrictEqual } from "node:assert";
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { DomUtils, Parser, parseDocument } from "htmlparser2";

export const baselineFile = new URL("./routes.json", import.meta.url);
export const semanticFile = new URL("./semantics.json", import.meta.url);
const canonicalOrigin = "https://www.pucnotes-solutions.com";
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
  const { children } = parseDocument(html);
  const { findAll, findOne, textContent } = DomUtils;
  const head = findOne((element) => element.name === "head", children);
  const meta = findAll((element) => element.name === "meta", head?.children ?? []);
  const internalLinks = new Set<string>();
  const crawlLinks = new Set<string>();
  const categoryCounts = [];

  for (const anchor of findAll((element) => element.name === "a", children)) {
    const href = anchor.attribs.href;
    if (!href) continue;
    const target = new URL(href, pageUrl);
    if (target.origin !== pageUrl.origin && target.origin !== canonicalOrigin) continue;
    if (href.startsWith("/") && !href.startsWith("//")) crawlLinks.add(target.pathname);
    if (href.startsWith("#")) continue;
    const destination = target.pathname + target.search + target.hash;
    internalLinks.add(destination);
    const count = findOne(
      (element) => element.name === "span" && /^\d+ PDFs?$/.test(textContent(element).trim()),
      anchor.children,
    );
    if (count) categoryCounts.push({ href: destination, count: parseInt(textContent(count), 10) });
  }

  const social = (prefix: string) => meta.flatMap(({ attribs }) => {
    const name = attribs.property ?? attribs.name;
    return name?.startsWith(prefix) && attribs.content !== undefined
      ? [{ name, content: attribs.content }]
      : [];
  });
  const counts = (elementName: string, pattern: RegExp) =>
    findAll((element) => element.name === elementName, children)
      .flatMap((element) => {
        const match = pattern.exec(textContent(element).trim());
        return match ? [Number(match[1])] : [];
      });

  const title = findOne((element) => element.name === "title", head?.children ?? []);
  const canonical = findOne(
    (element) => element.name === "link" && element.attribs.rel === "canonical", head?.children ?? [],
  );
  return {
    title: title ? textContent(title) || null : null,
    description: meta.find(({ attribs }) => attribs.name === "description")?.attribs.content ?? null,
    canonical: canonical?.attribs.href ?? null,
    crawlLinks,
    semantics: {
      h1: findAll((element) => element.name === "h1", children)
        .map((heading) => textContent(heading).replace(/\s+/g, " ").trim()),
      internalLinks: [...internalLinks].sort(),
      categoryCounts,
      totalResourceCounts: counts("span", /^(\d+) total resources?$/),
      availableResourceCounts: counts("p", /^(\d+) resources? available$/),
      openGraph: social("og:"),
      twitter: social("twitter:"),
      robotsMeta: meta.flatMap(({ attribs }) => {
        const name = attribs.name?.toLowerCase();
        return name && ["robots", "googlebot", "googlebot-news", "bingbot"].includes(name)
          ? [{ name, content: attribs.content ?? "" }]
          : [];
      }),
    },
  };
}

interface HttpPage {
  status: number;
  headers: Headers;
  body: string;
}

type ReadResponse = (url: URL) => Promise<HttpPage>;

async function readLocalResponse(url: URL): Promise<HttpPage> {
  const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15_000) });
  return { status: response.status, headers: response.headers, body: await response.text() };
}

async function readPage(origin: string, path: string, readResponse: ReadResponse) {
  const url = new URL(path, origin);
  if (url.origin !== new URL(origin).origin) throw new Error("Non-local route path: " + path);
  const { status, headers, body } = await readResponse(url);
  const rawLocation = headers.get("location");
  const locationUrl = rawLocation ? new URL(rawLocation, url) : null;
  const location = locationUrl?.origin === url.origin
    ? locationUrl.pathname + locationUrl.search
    : rawLocation;
  const contentType = headers.get("content-type")?.split(";")[0] ?? null;
  const { crawlLinks, semantics, ...metadata } = parsePage(contentType === "text/html" ? body : "", url);
  return {
    path,
    status,
    location,
    contentType,
    ...metadata,
    crawlLinks,
    semantics: { ...semantics, xRobotsTag: headers.get("x-robots-tag") },
    robotsTxt: path === "/robots.txt" ? body : null,
  };
}

export async function captureBaseline(origin: string, options?: { remotePreview?: ReadResponse }) {
  const base = new URL(origin);
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(base.hostname);
  const preview = base.protocol === "https:" && base.hostname.endsWith(".workers.dev") ? options?.remotePreview : undefined;
  const readResponse = local ? readLocalResponse : preview;
  if (!readResponse) {
    throw new Error("Capture requires a locally running build or the isolated Cloudflare preview");
  }
  const legacy = await readFile(legacyFile, "utf8");
  const registry = JSON.parse(await readFile(registryFile, "utf8"));
  const registeredPaths = Object.keys(registry).map((slug) => "/" + slug).sort();
  // The legacy inventory has one URL column and no embedded line breaks.
  const legacyPaths = [...new Set(legacy.trim().split(/\r?\n/).slice(1).map((row) =>
    new URL(row.trim().replace(/^"|"$/g, "")).pathname.replace(/\/$/, "") || "/",
  ))].sort();
  const sitemapResponse = await readResponse(new URL("/sitemap.xml", base));
  if (sitemapResponse.status !== 200) throw new Error("Sitemap returned HTTP " + sitemapResponse.status);
  const sitemap = parseSitemap(sitemapResponse.body);

  const pages = new Map<string, Awaited<ReturnType<typeof readPage>>>();
  let pending = [...new Set([...legacyPaths, ...registeredPaths, ...sitemap.map(({ loc }) => new URL(loc).pathname)])].sort();
  // Crawl links from the catalog as well, including the archive categories absent from the sitemap.
  while (pending.length) {
    const batch = await Promise.all(pending.splice(0, 8).map((path) => readPage(origin, path, readResponse)));
    for (const page of batch) pages.set(page.path, page);
    if (!pending.length) {
      pending = [...new Set([...pages.values()].flatMap(({ crawlLinks }) => [...crawlLinks]))]
        .filter((path) => !pages.has(path)).sort();
    }
  }

  const probePages = await Promise.all([...probes, ...endpoints].sort().map((path) => readPage(origin, path, readResponse)));
  const orderedPages = [...pages.keys()].sort().map((path) => pages.get(path)!);
  const routes = {
    legacyPaths,
    registeredPaths,
    categoryPaths: [...pages.keys()].filter((path) => path.split("/").length === 3).sort(),
    sitemap: {
      status: sitemapResponse.status,
      contentType: sitemapResponse.headers.get("content-type")?.split(";")[0] ?? null,
      entries: sitemap,
    },
    pages: orderedPages.map(({ path, status, location, contentType, title, description, canonical }) =>
      ({ path, status, location, contentType, title, description, canonical })),
    probes: probePages.map(({ path, status, location, contentType }) => ({ path, status, location, contentType })),
  };
  const robotsTxt = probePages.find(({ path }) => path === "/robots.txt")?.robotsTxt ?? "";
  return {
    routes,
    semantics: {
      pages: orderedPages.map(({ path, semantics }) => ({ path, ...semantics })),
      probes: probePages.filter(({ contentType }) => contentType === "text/html")
        .map(({ path, semantics }) => ({ path, ...semantics })),
      robotsTxt: robotsTxt.split(/\r?\n/).map((line) => line.replace(/#.*$/, "").trim()).filter(Boolean),
    },
  };
}

function formatSemantics(semantics: Awaited<ReturnType<typeof captureBaseline>>["semantics"]) {
  const formatRows = (rows: readonly unknown[]) => rows.map((row) => "    " + JSON.stringify(row)).join(",\n");
  // Keep each route on one line so fixture diffs are keyed by route.
  return [
    "{",
    '  "pages": [',
    formatRows(semantics.pages),
    "  ],",
    '  "probes": [',
    formatRows(semantics.probes),
    "  ],",
    '  "robotsTxt": [',
    formatRows(semantics.robotsTxt),
    "  ]",
    "}",
    "",
  ].join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const origin = process.argv[2] ?? "http://127.0.0.1:4317";
  const { routes, semantics } = await captureBaseline(origin);
  // Add semantic expectations only if the existing route snapshot still matches.
  deepStrictEqual(routes, JSON.parse(await readFile(baselineFile, "utf8")));
  await writeFile(semanticFile, formatSemantics(semantics));
  console.log(`Recorded semantic signals for ${routes.pages.length} pages after checking the existing route baseline`);
}
