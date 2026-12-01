"use client";

import Image from "next/image";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";

export type BlogItem = {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  image: string | null;
  minutes: number;
  date: string;
  cats: { slug: string; name: string }[];
};

/** Searchable, filterable list of every article. Runs in the browser, so the page itself stays cached. */
export function BlogExplorer({ items, categories }: { items: BlogItem[]; categories: { slug: string; name: string; count: number }[] }) {
  const [cat, setCat] = useState<string>("all");
  const [query, setQuery] = useState("");
  const q = useDeferredValue(query.trim().toLowerCase());

  const shown = useMemo(
    () =>
      items.filter(
        (p) =>
          (cat === "all" || p.cats.some((c) => c.slug === cat)) &&
          (!q || p.title.toLowerCase().includes(q) || p.excerpt.toLowerCase().includes(q)),
      ),
    [items, cat, q],
  );

  return (
    <section id="all-articles" className="scroll-mt-24">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-leaf-600">The library</p>
          <h2 className="mt-2 font-display text-3xl font-black sm:text-4xl">Browse every guide</h2>
        </div>
        <label className="relative block w-full lg:w-80">
          <span className="sr-only">Search articles</span>
          <svg aria-hidden="true" viewBox="0 0 20 20" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 fill-ink/40">
            <path d="M8.5 3a5.5 5.5 0 1 0 3.4 9.8l3.7 3.6 1.1-1.1-3.6-3.7A5.5 5.5 0 0 0 8.5 3Zm0 1.5a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search juicers, recipes, tips…"
            className="w-full rounded-full border-0 bg-white py-3 pl-11 pr-4 text-sm shadow-sm ring-1 ring-leaf-200 outline-none placeholder:text-ink/40 focus:ring-2 focus:ring-leaf-500"
          />
        </label>
      </div>

      <div className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none]" role="tablist" aria-label="Filter by topic">
        {[{ slug: "all", name: "All", count: items.length }, ...categories].map((c) => (
          <button
            key={c.slug}
            type="button"
            role="tab"
            aria-selected={cat === c.slug}
            onClick={() => setCat(c.slug)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
              cat === c.slug ? "bg-ink text-white shadow" : "bg-white text-ink/70 ring-1 ring-leaf-200 hover:bg-leaf-50 hover:text-ink"
            }`}
          >
            {c.name} <span className={cat === c.slug ? "text-white/60" : "text-ink/40"}>{c.count}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="mt-10 rounded-3xl bg-white p-10 text-center ring-1 ring-leaf-100">
          <p className="font-display text-xl font-black">No articles match “{query}”.</p>
          <button type="button" onClick={() => { setQuery(""); setCat("all"); }} className="mt-4 font-semibold text-leaf-700 underline">Clear filters</button>
        </div>
      ) : (
        <div className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((p) => (
            <article key={p.id} className="group flex flex-col">
              <Link href={`/${p.slug}/`} className="relative block aspect-[4/3] overflow-hidden rounded-3xl bg-white ring-1 ring-leaf-100 transition group-hover:shadow-lg group-hover:shadow-leaf-900/10">
                {p.image && (
                  <Image src={p.image} alt="" fill sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" className="object-contain p-5 transition duration-500 group-hover:scale-[1.04]" />
                )}
                <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-ink shadow-sm">{p.minutes} min read</span>
              </Link>
              <div className="mt-4 flex flex-1 flex-col">
                {p.cats[0] && <p className="text-xs font-bold uppercase tracking-wider text-leaf-600">{p.cats[0].name}</p>}
                <h3 className="mt-1.5 font-display text-xl font-extrabold leading-snug">
                  <Link href={`/${p.slug}/`} className="bg-[linear-gradient(var(--color-leaf-200),var(--color-leaf-200))] bg-[length:0%_40%] bg-left-bottom bg-no-repeat transition-[background-size] duration-300 group-hover:bg-[length:100%_40%]">
                    {p.title}
                  </Link>
                </h3>
                <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink/65">{p.excerpt}</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
