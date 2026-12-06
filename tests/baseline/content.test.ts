import { describe, expect, it } from "vitest";
import {
  getAllCategorySlugs,
  getAllResources,
  getAllResourcesForSubject,
  getCategoryMeta,
  getClasses,
  getResourceCategoriesForSubject,
  getResourcesForCategory,
  getSlugRegistry,
  getStreams,
  getSubjects,
} from "@/lib/data";
import fingerprint from "./content.json";
import routes from "./routes.json";
import { fingerprintContent } from "./content-fingerprint.mjs";

const classes = getClasses();
const streams = getStreams();
const subjects = getSubjects();
const registry = getSlugRegistry();
const crossListedSubjects: Record<string, string[]> = {
  "1st-pu-commerce": ["1st-pu-statistics"],
  "2nd-pu-commerce": ["2nd-pu-statistics"],
};

describe("published content", () => {
  it("preserves the catalog records and their order", () => {
    expect(fingerprintContent()).toEqual(fingerprint);
    expect(Object.keys(classes)).toHaveLength(4);
    expect(Object.keys(streams)).toHaveLength(6);
    expect(Object.keys(subjects)).toHaveLength(28);
    expect(Object.keys(registry)).toHaveLength(106);
  });

  it("connects classes, streams, and subjects and resolves their legacy route aliases", () => {
    for (const [id, entry] of Object.entries(classes)) {
      expect(entry.id).toBe(id);
      expect(registry[entry.slug]).toMatchObject({ type: "class", entityId: id });
      expect(entry.streams.toSorted()).toEqual(
        Object.values(streams).filter((stream) => stream.classId === id).map((stream) => stream.id).sort(),
      );
    }

    for (const [id, entry] of Object.entries(streams)) {
      expect(entry.id).toBe(id);
      expect(classes[entry.classId]?.streams).toContain(id);
      expect(entry.slugs.length).toBeGreaterThan(0);
      for (const slug of entry.slugs) {
        expect(registry[slug]).toMatchObject({ type: "stream", entityId: id });
      }
      const primarySubjects = Object.values(subjects)
        .filter((subject) => subject.streamId === id).map((subject) => subject.id);
      expect(entry.subjects.toSorted(), id).toEqual(
        [...primarySubjects, ...(crossListedSubjects[id] ?? [])].sort(),
      );
      for (const subjectId of entry.subjects) expect(subjects[subjectId]?.classId).toBe(entry.classId);
    }

    for (const [id, entry] of Object.entries(subjects)) {
      expect(entry.id).toBe(id);
      expect(streams[entry.streamId]?.classId).toBe(entry.classId);
      for (const slug of [entry.paperSlug, entry.notesSlug]) {
        expect(registry[slug]).toMatchObject({ type: "subject", entityId: id });
      }
    }

    const sitemapPaths = new Set(routes.sitemap.entries.map(({ loc }) => new URL(loc).pathname));
    for (const path of routes.legacyPaths) expect(sitemapPaths.has(path), path).toBe(true);
    for (const slug of Object.keys(registry)) expect(sitemapPaths.has("/" + slug), slug).toBe(true);
  });

  it("accounts for every subject resource in its category and preserves prerendered category URLs", () => {
    for (const subject of Object.values(subjects)) {
      const categories = getResourceCategoriesForSubject(subject.id);
      const all = getAllResourcesForSubject(subject);
      expect(categories.reduce((total, category) => total + category.count, 0), subject.id).toBe(all.length);
      expect(new Set(categories.map(({ slug }) => slug)).size).toBe(categories.length);
      for (const category of categories) {
        expect(getCategoryMeta(category.slug)?.title).toBe(category.title);
        expect(getResourcesForCategory(subject.id, category.slug)).toEqual(
          all.filter((resource) => resource.resourceType === category.id),
        );
      }
    }
    const prerendered = getAllCategorySlugs().map((segments) => "/" + segments.join("/")).sort();
    expect(prerendered).toHaveLength(180);
    expect(prerendered).toEqual(routes.sitemap.entries
      .map(({ loc }) => new URL(loc).pathname)
      .filter((path) => path.split("/").length === 3).sort());
  });

  it("preserves PDF destinations and baseline exceptions without contacting the hosts", () => {
    const groups = getAllResources();
    const resources = Object.values(groups).flat();
    expect(Object.keys(groups)).toHaveLength(65);
    expect(resources).toHaveLength(904);
    expect(new Set(resources.map(({ pdfUrl }) => pdfUrl)).size).toBe(892);
    expect(groups["1st-pu-notes-english-archive"]).toHaveLength(13);
    expect(groups["2nd-pu-notes-english-archive"]).toHaveLength(14);
    expect(resources.filter(({ resourceType }) => resourceType === "unknown")).toHaveLength(146);
    for (const [slug, entries] of Object.entries(groups)) {
      expect(registry[slug], slug).toBeDefined();
      expect(entries.length, slug).toBeGreaterThan(0);
      for (const resource of entries) {
        expect(resource.linkText.trim(), slug).not.toBe("");
        const url = new URL(resource.pdfUrl);
        expect(url.protocol).toBe("https:");
        if (url.hostname === "drive.google.com") {
          expect(resource.fileId, slug).not.toBe("");
          expect(resource.id).toBe(resource.fileId);
          expect(url.pathname).toContain(resource.fileId);
        } else {
          expect(url.hostname).toBe("pue.karnataka.gov.in");
          expect(url.pathname).toMatch(/\.pdf$/i);
        }
      }
    }
  });
});
