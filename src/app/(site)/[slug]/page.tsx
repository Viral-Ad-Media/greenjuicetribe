import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleView } from "@/components/article-view";
import { CategoryView } from "@/components/category-view";
import { followRedirect } from "@/lib/redirects";
import { getCategory, getPostsInCategory, getProductsFor, getPublishedBySlug, getRelatedPosts, getSiteChrome, getTocSettings } from "@/lib/content";

export const revalidate = 86400;

// Render each URL on first visit, then cache it (ISR). Admin saves revalidate immediately.
export async function generateStaticParams() {
  return [];
}

// Like WordPress with "no category base", /<slug>/ can be a post, a page or a top-level category.
async function resolve(slug: string) {
  const post = await getPublishedBySlug(slug);
  if (post) return { kind: "post" as const, post };
  const category = await getCategory(slug, null);
  if (category) return { kind: "category" as const, category };
  return null;
}

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const r = await resolve(slug);
  if (!r) return {};
  if (r.kind === "category") {
    return { title: r.category.name, description: r.category.description, alternates: { canonical: `/${slug}/` } };
  }
  const p = r.post;
  const title = p.seoTitle?.trim() || p.title;
  const description = p.seoDescription?.trim() || p.excerpt;
  return {
    // A custom SEO title is used as the whole <title> (what the SEO panel previews); otherwise "Title | Green Juice Tribe".
    title: p.seoTitle?.trim() ? { absolute: title } : title,
    description,
    alternates: { canonical: p.canonicalUrl?.trim() || `/${slug}/` },
    robots: p.robotsNoindex ? { index: false, follow: true } : undefined,
    // The share image is the branded card from ./opengraph-image.tsx (title + featured image).
    openGraph: {
      siteName: "Green Juice Tribe",
      type: p.type === "post" ? "article" : "website",
      url: `/${slug}/`,
      title,
      description,
      ...(p.type === "post" && p.publishedAt
        ? {
            publishedTime: p.publishedAt.toISOString(),
            modifiedTime: p.updatedAt.toISOString(),
            section: p.categories[0]?.name,
          }
        : {}),
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function SlugPage({ params }: PageProps<"/[slug]">) {
  const { slug } = await params;
  // Redirects from Tools → Redirects win, like the Redirection plugin.
  await followRedirect(slug);
  const r = await resolve(slug);
  if (!r) notFound();
  if (r.kind === "category") {
    return <CategoryView category={r.category} posts={await getPostsInCategory(r.category.id)} />;
  }
  const [related, products, toc, chrome] = await Promise.all([
    r.post.type === "post" ? getRelatedPosts(r.post) : Promise.resolve([]),
    getProductsFor(r.post.content),
    getTocSettings(),
    getSiteChrome(),
  ]);
  return <ArticleView post={r.post} related={related} products={products} toc={toc} afterPost={chrome.areas["after-post"]} />;
}
