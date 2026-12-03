import Image from "next/image";
import Link from "next/link";
import { PostCard } from "@/components/post-card";
import { ContentBlocks } from "@/components/content-blocks";
import { ReadingProgress, TableOfContents } from "@/components/toc";
import { splitShortcodes } from "@/lib/affiliate";
import { categoryHref, type PostWithCategories, type RenderedWidget, type TocSettings } from "@/lib/content";
import { AfterPostWidgets } from "@/components/widgets";
import { createArticleRenderer, readingMinutes } from "@/lib/markdown";
import type { Product } from "@/db/schema";

const dateFmt = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

export function ArticleView({
  post,
  related,
  products,
  toc: tocSettings,
  afterPost = [],
}: {
  post: PostWithCategories;
  related: PostWithCategories[];
  products: Map<number, Product>;
  toc: TocSettings;
  afterPost?: RenderedWidget[];
}) {
  const isPost = post.type === "post";
  const renderer = createArticleRenderer();
  // Rendering the segments here (not lazily in JSX) fills renderer.headings for the table of contents.
  const segments = splitShortcodes(post.content);
  const rendered = renderAll(segments, (md) => renderer.render(md));
  const body = <ContentBlocks segments={segments} render={(md) => rendered.get(md) ?? ""} products={products} />;

  const headings = renderer.headings.filter((h) => h.depth === 2 || tocSettings.includeH3);
  const showToc =
    post.tocMode === "show" ? headings.length > 0 : post.tocMode === "hide" ? false : tocSettings.enabled && isPost && headings.length >= tocSettings.minHeadings;

  const date = post.updatedAt ?? post.publishedAt;
  const minutes = readingMinutes(post.content);
  const hasAffiliateLinks = post.content.includes("](amazon:") || products.size > 0;
  const cat = post.categories[0];

  return (
    <article>
      {isPost && <ReadingProgress />}
      <header className="article-hero">
        <div className="mx-auto max-w-4xl px-4 pb-12 pt-10 text-center sm:pt-14">
          {isPost && (
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center justify-center gap-2 text-sm text-ink/60">
              <Link href="/" className="hover:text-leaf-700">Home</Link>
              <span aria-hidden="true">/</span>
              <Link href="/blog/" className="hover:text-leaf-700">Blog</Link>
              {cat && (
                <>
                  <span aria-hidden="true">/</span>
                  <Link href={categoryHref(cat)} className="font-semibold text-leaf-700 hover:text-leaf-800">{cat.name}</Link>
                </>
              )}
            </nav>
          )}
          <h1 className="mx-auto mt-5 max-w-3xl font-display text-4xl font-black leading-[1.1] text-ink sm:text-[3.4rem]">{post.title}</h1>
          {post.excerpt && <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-ink/70 sm:text-xl">{post.excerpt}</p>}
          {isPost && (
            <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-ink/70">
              <span className="inline-flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-leaf-600 font-display text-sm font-black text-white">GJ</span>
                <span>By <strong className="text-ink">Green Juice Tribe</strong></span>
              </span>
              <span className="hidden h-4 w-px bg-ink/15 sm:block" />
              <span>Updated <time dateTime={date?.toISOString()}>{date ? dateFmt.format(date) : ""}</time></span>
              <span className="hidden h-4 w-px bg-ink/15 sm:block" />
              <span>{minutes} min read</span>
            </div>
          )}
        </div>
        {post.featuredImage && (
          <div className="mx-auto max-w-5xl px-4">
            <div className="relative mx-auto aspect-[16/8] translate-y-10 overflow-hidden rounded-[2rem] bg-white shadow-xl shadow-leaf-900/10 ring-1 ring-leaf-100">
              <Image src={post.featuredImage} alt={post.title} fill priority sizes="(min-width: 1024px) 992px, 100vw" className="object-contain p-4" />
            </div>
          </div>
        )}
      </header>

      <div className={showToc ? "article-grid mx-auto max-w-6xl px-4 pt-24" : "mx-auto max-w-3xl px-4 pt-24"}>
        {showToc && (
          <aside className="article-aside">
            <TableOfContents headings={headings} title={tocSettings.title} collapsed={tocSettings.collapsed} />
          </aside>
        )}
        <div id="article-body" className="min-w-0">
          {hasAffiliateLinks && (
            <p className="mb-8 flex gap-3 rounded-2xl bg-white p-4 text-sm text-ink/70 ring-1 ring-leaf-100">
              <span aria-hidden="true" className="text-leaf-600">ⓘ</span>
              <span>
                We may earn a commission when you buy through links on this page, at no extra cost to you.{" "}
                <Link href="/affiliate-disclosure/" className="font-semibold text-leaf-700 underline">Learn more</Link>.
              </span>
            </p>
          )}
          {body}
          {isPost && <AfterPostWidgets widgets={afterPost} />}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-24 bg-leaf-50 py-16">
          <div className="mx-auto max-w-6xl px-4">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-leaf-600">Keep reading</p>
            <h2 className="mt-2 font-display text-3xl font-black">More {cat ? cat.name.toLowerCase() : "guides"} you&apos;ll like</h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((p) => <PostCard key={p.id} post={p} />)}
            </div>
          </div>
        </section>
      )}
    </article>
  );
}

/** Renders every Markdown part once, in order, so headings are collected before the page is built. */
function renderAll(segments: ReturnType<typeof splitShortcodes>, render: (md: string) => string) {
  const out = new Map<string, string>();
  const add = (md: string) => {
    if (!out.has(md)) out.set(md, render(md));
  };
  for (const seg of segments) {
    if (seg.kind === "markdown") add(seg.text);
    if (seg.kind === "columns") seg.cols.forEach(add);
  }
  return out;
}
