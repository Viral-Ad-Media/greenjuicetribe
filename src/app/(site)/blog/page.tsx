import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BlogExplorer, type BlogItem } from "@/components/blog-explorer";
import { categoryHref, getAllCategories, getPublishedPosts, type PostWithCategories } from "@/lib/content";
import { readingMinutes } from "@/lib/markdown";

// Cached, and regenerated at most once a day. Saving a post in the admin refreshes it at once.
export const revalidate = 86400;

export const metadata: Metadata = {
  title: "Blog",
  description: "Every Green Juice Tribe guide, review and recipe: juicer and blender buying guides, green juice recipes and how-tos.",
  alternates: { canonical: "/blog/" },
};

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

function Meta({ p }: { p: PostWithCategories }) {
  return (
    <p className="text-xs font-semibold uppercase tracking-wider text-ink/50">
      {p.categories[0] && <span className="text-leaf-600">{p.categories[0].name}</span>}
      {p.categories[0] && " · "}
      {readingMinutes(p.content)} min read
    </p>
  );
}

export default async function BlogPage() {
  const [posts, cats] = await Promise.all([getPublishedPosts(), getAllCategories()]);
  const [lead, ...rest] = posts;
  const fresh = rest.slice(0, 3);

  const counts = cats
    .map((c) => ({ ...c, count: posts.filter((p) => p.categories.some((pc) => pc.id === c.id)).length }))
    .filter((c) => c.count > 0);
  const topics = counts
    .filter((c) => !c.parentSlug)
    .map((c) => ({ ...c, cover: posts.find((p) => p.categories.some((pc) => pc.id === c.id) && p.featuredImage)?.featuredImage ?? null }));

  const items: BlogItem[] = posts.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    image: p.featuredImage,
    minutes: readingMinutes(p.content),
    date: p.publishedAt?.toISOString() ?? "",
    cats: p.categories.map((c) => ({ slug: c.slug, name: c.name })),
  }));

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-leaf-900 text-white">
        <div aria-hidden="true" className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-leaf-500/30 blur-3xl" />
        <div aria-hidden="true" className="absolute -bottom-32 left-1/4 h-80 w-80 rounded-full bg-citrus/20 blur-3xl" />
        <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-14 sm:pb-20 sm:pt-20">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-leaf-200 ring-1 ring-white/15">
            <span className="h-1.5 w-1.5 rounded-full bg-citrus" /> The Green Juice Tribe blog
          </p>
          <h1 className="mt-6 max-w-3xl font-display text-5xl font-black leading-[1.02] sm:text-7xl">
            Juice smarter. <span className="text-leaf-300">Blend better.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/75 sm:text-xl">
            Straight-talking juicer and blender reviews, easy green recipes and the how-tos that make healthy habits stick.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#all-articles" className="rounded-full bg-citrus px-6 py-3 font-bold text-ink shadow-lg shadow-black/20 transition hover:brightness-95">Browse all {posts.length} articles</a>
            <Link href="/green-juice-recipe-for-beginners/" className="rounded-full px-6 py-3 font-bold text-white ring-1 ring-white/30 transition hover:bg-white/10">New to juicing? Start here</Link>
          </div>
          <dl className="mt-12 grid max-w-xl grid-cols-3 gap-6 border-t border-white/10 pt-6">
            <div><dt className="text-xs uppercase tracking-wider text-white/50">Guides</dt><dd className="font-display text-3xl font-black">{posts.length}</dd></div>
            <div><dt className="text-xs uppercase tracking-wider text-white/50">Topics</dt><dd className="font-display text-3xl font-black">{topics.length}</dd></div>
            <div><dt className="text-xs uppercase tracking-wider text-white/50">Updated</dt><dd className="font-display text-3xl font-black">{posts.reduce((y, p) => Math.max(y, (p.updatedAt ?? p.publishedAt)?.getUTCFullYear() ?? 0), 0) || "—"}</dd></div>
          </dl>
        </div>
      </section>

      {/* Featured + fresh */}
      {lead && (
        <section className="relative z-10 mx-auto -mt-8 max-w-6xl px-4 sm:-mt-10">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <article className="group relative overflow-hidden rounded-[2rem] bg-white shadow-xl shadow-leaf-900/10 ring-1 ring-leaf-100">
              <Link href={`/${lead.slug}/`} className="relative block aspect-[16/10] bg-leaf-50">
                {lead.featuredImage && (
                  <Image src={lead.featuredImage} alt="" fill priority sizes="(min-width: 1024px) 640px, 100vw" className="object-contain p-6 transition duration-500 group-hover:scale-[1.03]" />
                )}
                <span className="absolute left-5 top-5 rounded-full bg-citrus px-3 py-1 text-xs font-black uppercase tracking-wider text-ink">Featured</span>
              </Link>
              <div className="p-6 sm:p-8">
                <Meta p={lead} />
                <h2 className="mt-2 font-display text-2xl font-black leading-tight sm:text-3xl">
                  <Link href={`/${lead.slug}/`} className="hover:text-leaf-700">{lead.title}</Link>
                </h2>
                <p className="mt-3 line-clamp-3 text-ink/70">{lead.excerpt}</p>
                <Link href={`/${lead.slug}/`} className="mt-5 inline-flex items-center gap-2 font-bold text-leaf-700 hover:gap-3 hover:text-leaf-800">Read the guide <span aria-hidden="true">→</span></Link>
              </div>
            </article>

            <div className="flex flex-col rounded-[2rem] bg-white p-6 shadow-xl shadow-leaf-900/5 ring-1 ring-leaf-100 sm:p-8">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-leaf-600">Fresh off the press</p>
              <ol className="mt-4 flex flex-1 flex-col divide-y divide-leaf-100">
                {fresh.map((p, i) => (
                  <li key={p.id} className="group flex flex-1 items-center gap-4 py-4">
                    <span className="font-display text-3xl font-black text-leaf-200 transition group-hover:text-leaf-400">{String(i + 1).padStart(2, "0")}</span>
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-leaf-50">
                      {p.featuredImage && <Image src={p.featuredImage} alt="" fill sizes="64px" className="object-contain p-1.5" />}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-extrabold leading-snug">
                        <Link href={`/${p.slug}/`} className="hover:text-leaf-700">{p.title}</Link>
                      </h3>
                      <p className="mt-1 text-xs text-ink/50">{p.publishedAt ? dateFmt.format(p.publishedAt) : ""} · {readingMinutes(p.content)} min</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      )}

      {/* Topics */}
      <section className="mx-auto mt-20 max-w-6xl px-4">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-leaf-600">Pick a topic</p>
        <h2 className="mt-2 font-display text-3xl font-black sm:text-4xl">What are you working on?</h2>
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {topics.map((c) => (
            <Link key={c.id} href={categoryHref(c)} className="group relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-3xl bg-leaf-100 p-4 ring-1 ring-leaf-200 transition hover:-translate-y-1 hover:shadow-lg">
              {c.cover && <Image src={c.cover} alt="" fill sizes="(min-width: 1024px) 180px, 45vw" className="object-contain p-5 pb-16 transition duration-500 group-hover:scale-105" />}
              <span className="relative font-display text-lg font-black leading-tight">{c.name}</span>
              <span className="relative text-xs font-semibold text-ink/55">{c.count} {c.count === 1 ? "article" : "articles"}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* All articles */}
      <div className="mx-auto mt-20 max-w-6xl px-4">
        <BlogExplorer items={items} categories={counts.map((c) => ({ slug: c.slug, name: c.name, count: c.count }))} />
      </div>

      {/* CTA */}
      <section className="mx-auto my-24 max-w-6xl px-4">
        <div className="relative overflow-hidden rounded-[2rem] bg-citrus px-6 py-12 sm:px-12">
          <div aria-hidden="true" className="absolute -right-10 -top-16 h-64 w-64 rounded-full bg-white/30 blur-2xl" />
          <div className="relative grid items-center gap-6 lg:grid-cols-[1fr_auto]">
            <div>
              <h2 className="font-display text-3xl font-black text-ink sm:text-4xl">Juicer or blender? Not sure where to start?</h2>
              <p className="mt-3 max-w-2xl text-lg text-ink/75">Our side-by-side guide explains what each one does best, so you buy the right tool the first time.</p>
            </div>
            <Link href="/juicing-vs-blending-2026/" className="justify-self-start rounded-full bg-ink px-7 py-3.5 font-bold text-white shadow-lg transition hover:bg-leaf-900">Compare juicing vs. blending →</Link>
          </div>
        </div>
      </section>
    </>
  );
}
