import { notFound } from "next/navigation";
import { Metadata } from "next";
import {
  resolveSlug, getAllSlugs, getMetadata, getSupportedCategorySlugs,
  getClass, getStream, getSubject, getSubjectBySlug,
  getCategoryMeta,
} from "@/lib/data";

// Page templates
import { ClassPage } from "@/components/templates/class-page";
import { StreamPage } from "@/components/templates/stream-page";
import { SubjectPage } from "@/components/templates/subject-page";
import { ResourceAggregatePage } from "@/components/templates/resource-aggregate-page";
import { ResourceCategoryPage } from "@/components/templates/resource-category-page";
import { StaticPage } from "@/components/templates/static-page";
import { KcetSubpage } from "@/components/templates/kcet-subpage";

interface PageProps {
  params: Promise<{ slug: string[] }>;
}

// ──────────────────────────────────────────────
// Static generation
// ──────────────────────────────────────────────

export const dynamicParams = false;

export async function generateStaticParams() {
  // Dedicated App Router pages already export these registry entries.
  const dedicatedPages = new Set(["about", "contact", "privacy-policy", "terms-conditions"]);
  const singleSlugs = getAllSlugs().filter((slug) => !dedicatedPages.has(slug)).map((slug) => ({ slug: [slug] }));

  // Export every route accepted by the legacy dispatcher. The sitemap uses its own inventory.
  const categorySlugs = getSupportedCategorySlugs().map(([subjectSlug, categorySlug]) => ({
    slug: [subjectSlug, categorySlug],
  }));

  return [...singleSlugs, ...categorySlugs];
}

// ──────────────────────────────────────────────
// Dynamic metadata from SEO data
// ──────────────────────────────────────────────

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const baseUrl = "https://www.pucnotes-solutions.com";

  if (slug.length === 1) {
    const pathSlug = slug[0];
    const meta = getMetadata(pathSlug);
    if (!meta) {
      return { title: "Not Found", description: "Page not found." };
    }
    
    // Resolve primary slug for canonical URL to avoid duplicate content penalties
    let canonicalPath = pathSlug;
    const entry = resolveSlug(pathSlug);
    if (entry) {
      if (entry.type === "stream") {
        const stream = getStream(entry.entityId!);
        if (stream && stream.slugs.length > 0) canonicalPath = stream.slugs[0];
      } else if (entry.type === "class") {
        const cls = getClass(entry.entityId!);
        if (cls && cls.slug) canonicalPath = cls.slug;
      }
    }

    const canonicalUrl = `${baseUrl}/${canonicalPath}`;
    
    return { 
      title: meta.title, 
      description: meta.description,
      alternates: { canonical: canonicalUrl },
      openGraph: {
        title: meta.title,
        description: meta.description,
        url: canonicalUrl,
        siteName: "PUC Notes & Solutions",
        type: "website",
        locale: "en_IN",
      },
      twitter: {
        card: "summary_large_image",
        title: meta.title,
        description: meta.description,
      }
    };
  }

  if (slug.length === 2) {
    const [subjectSlug, categorySlug] = slug;
    const subject = getSubjectBySlug(subjectSlug);
    const catMeta = getCategoryMeta(categorySlug);

    if (subject && catMeta) {
      const title = `${subject.name} ${catMeta.title} | PUC Notes & Solutions`;
      const description = `Download ${subject.name} ${catMeta.title.toLowerCase()} — ${catMeta.description}.`;
      const canonicalUrl = `${baseUrl}/${subjectSlug}/${categorySlug}`;
      
      return {
        title,
        description,
        alternates: { canonical: canonicalUrl },
        openGraph: {
          title,
          description,
          url: canonicalUrl,
          siteName: "PUC Notes & Solutions",
          type: "website",
          locale: "en_IN",
        },
        twitter: {
          card: "summary_large_image",
          title,
          description,
        }
      };
    }
  }

  return { title: "Not Found", description: "Page not found." };
}

// ──────────────────────────────────────────────
// Slug dispatcher — renders the correct template
// ──────────────────────────────────────────────

export default async function DynamicPage({ params }: PageProps) {
  const { slug } = await params;

  // ── Two-segment routes: subject/category ──
  if (slug.length === 2) {
    const [subjectSlug, categorySlug] = slug;
    const entry = resolveSlug(subjectSlug);

    // The first segment must be a subject slug
    if (!entry || entry.type !== 'subject') {
      notFound();
    }

    // Validate the category slug
    const catMeta = getCategoryMeta(categorySlug);
    if (!catMeta) {
      notFound();
    }

    return (
      <ResourceCategoryPage
        subjectSlug={subjectSlug}
        categorySlug={categorySlug}
      />
    );
  }

  // ── Single-segment routes: existing pages ──
  if (slug.length === 1) {
    const entry = resolveSlug(slug[0]);

    if (!entry) {
      notFound();
    }

    switch (entry.type) {
      case 'class': {
        const classData = getClass(entry.entityId!);
        if (!classData) notFound();
        return <ClassPage classData={classData!} slug={slug[0]} />;
      }

      case 'stream': {
        const streamData = getStream(entry.entityId!);
        if (!streamData) notFound();
        return <StreamPage streamData={streamData!} slug={slug[0]} />;
      }

      case 'subject': {
        const subjectData = getSubject(entry.entityId!);
        if (!subjectData) notFound();
        return <SubjectPage subjectData={subjectData!} slug={slug[0]} subType={entry.subType || 'papers'} />;
      }

      case 'resource-aggregate': {
        return (
          <ResourceAggregatePage
            slug={slug[0]}
            resourceType={entry.resourceType || ''}
            classId={entry.classId}
          />
        );
      }

      case 'kcet-subpage': {
        return <KcetSubpage slug={slug[0]} subType={entry.subType || 'resource'} />;
      }

      case 'static': {
        return <StaticPage slug={slug[0]} />;
      }

      default: {
        notFound();
      }
    }
  }

  // ── Anything else: 404 ──
  notFound();
}
