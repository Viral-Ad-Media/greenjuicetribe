import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { categories, options, postCategories, posts, products, type Category, type Post, type Product } from "@/db/schema";
import { cache } from "react";
import { productIdsIn } from "@/lib/affiliate";
import { renderMarkdown } from "@/lib/markdown";
import {
  cleanMenus, cleanWidgets, DEFAULT_MENUS, DEFAULT_WIDGETS, parseJson, WIDGET_AREAS,
  type MenuItem, type MenusConfig, type WidgetAreaKey, type WidgetsConfig,
} from "@/lib/site-chrome";

export type PostWithCategories = Post & { categories: Category[] };

async function attachCategories(rows: Post[]): Promise<PostWithCategories[]> {
  if (rows.length === 0) return [];
  const links = await db
    .select({ postId: postCategories.postId, category: categories })
    .from(postCategories)
    .innerJoin(categories, eq(postCategories.categoryId, categories.id))
    .where(inArray(postCategories.postId, rows.map((r) => r.id)))
    .orderBy(asc(categories.sortOrder));
  return rows.map((p) => ({
    ...p,
    categories: links.filter((l) => l.postId === p.id).map((l) => l.category),
  }));
}

export async function getPublishedPosts(limit?: number) {
  const q = db
    .select()
    .from(posts)
    .where(and(eq(posts.type, "post"), eq(posts.status, "published")))
    .orderBy(desc(posts.publishedAt));
  const rows = limit ? await q.limit(limit) : await q;
  return attachCategories(rows);
}

export async function getPublishedBySlug(slug: string) {
  const [row] = await db
    .select()
    .from(posts)
    .where(and(eq(posts.slug, slug), eq(posts.status, "published")))
    .limit(1);
  if (!row) return null;
  const [withCats] = await attachCategories([row]);
  return withCats;
}

export async function getCategory(slug: string, parentSlug: string | null = null) {
  const [row] = await db.select().from(categories).where(eq(categories.slug, slug)).limit(1);
  if (!row || (row.parentSlug ?? null) !== parentSlug) return null;
  return row;
}

export async function getAllCategories() {
  return db.select().from(categories).orderBy(asc(categories.sortOrder));
}

export async function getPostsInCategory(categoryId: number) {
  const rows = await db
    .select({ post: posts })
    .from(posts)
    .innerJoin(postCategories, eq(postCategories.postId, posts.id))
    .where(
      and(
        eq(postCategories.categoryId, categoryId),
        eq(posts.status, "published"),
        eq(posts.type, "post"),
      ),
    )
    .orderBy(desc(posts.publishedAt));
  return attachCategories(rows.map((r) => r.post));
}

export async function getRelatedPosts(post: PostWithCategories, limit = 3) {
  const catId = post.categories[0]?.id;
  if (!catId) return [];
  const inCat = await getPostsInCategory(catId);
  return inCat.filter((p) => p.id !== post.id).slice(0, limit);
}

export function categoryHref(c: Pick<Category, "slug" | "parentSlug">) {
  return c.parentSlug ? `/${c.parentSlug}/${c.slug}/` : `/${c.slug}/`;
}

/* ---------- Table of contents ---------- */

export type TocSettings = { enabled: boolean; minHeadings: number; title: string; includeH3: boolean; collapsed: boolean };

export const TOC_DEFAULTS: TocSettings = { enabled: true, minHeadings: 3, title: "In this article", includeH3: false, collapsed: false };

export async function getTocSettings(): Promise<TocSettings> {
  const rows = await db.select().from(options).where(inArray(options.key, ["toc_enabled", "toc_min_headings", "toc_title", "toc_include_h3", "toc_collapsed"]));
  const o = new Map(rows.map((r) => [r.key, r.value]));
  const min = Number(o.get("toc_min_headings"));
  return {
    enabled: o.has("toc_enabled") ? o.get("toc_enabled") === "1" : TOC_DEFAULTS.enabled,
    minHeadings: Number.isInteger(min) && min >= 1 ? min : TOC_DEFAULTS.minHeadings,
    title: o.get("toc_title")?.trim() || TOC_DEFAULTS.title,
    includeH3: o.has("toc_include_h3") ? o.get("toc_include_h3") === "1" : TOC_DEFAULTS.includeH3,
    collapsed: o.get("toc_collapsed") === "1",
  };
}

/* ---------- Affiliate products ---------- */

/** The products a post's [product id="…"] shortcodes refer to, keyed by id. */
export async function getProductsFor(md: string): Promise<Map<number, Product>> {
  const ids = productIdsIn(md);
  if (ids.length === 0) return new Map();
  const rows = await db.select().from(products).where(inArray(products.id, ids));
  return new Map(rows.map((r) => [r.id, r]));
}

/* ---------- Menus and widgets ---------- */

export async function getMenusConfig(): Promise<MenusConfig> {
  const [row] = await db.select().from(options).where(eq(options.key, "menus")).limit(1);
  return parseJson(row?.value, cleanMenus, DEFAULT_MENUS);
}

export async function getWidgetsConfig(): Promise<WidgetsConfig> {
  const [row] = await db.select().from(options).where(eq(options.key, "widgets")).limit(1);
  return parseJson(row?.value, cleanWidgets, DEFAULT_WIDGETS);
}

export type RenderedWidget =
  | { id: string; type: "text"; title: string; html: string }
  | { id: string; type: "links"; title: string; links: MenuItem[] }
  | { id: string; type: "product"; title: string; product: Product };

/** The header menu and every widget area, ready to render. Cached per request. */
export const getSiteChrome = cache(async () => {
  const [menus, widgets] = await Promise.all([getMenusConfig(), getWidgetsConfig()]);
  const menuById = new Map(menus.menus.map((m) => [m.id, m]));
  const all = Object.values(widgets).flat();
  const needRecent = Math.max(0, ...all.map((w) => (w.type === "recent" ? w.count : 0)));
  const productIds = all.flatMap((w) => (w.type === "product" && w.productId ? [w.productId] : []));
  const [recent, cats, prods] = await Promise.all([
    needRecent
      ? db.select({ slug: posts.slug, title: posts.title }).from(posts)
          .where(and(eq(posts.type, "post"), eq(posts.status, "published")))
          .orderBy(desc(posts.publishedAt)).limit(needRecent)
      : Promise.resolve([]),
    all.some((w) => w.type === "categories") ? getAllCategories() : Promise.resolve([]),
    productIds.length ? db.select().from(products).where(inArray(products.id, productIds)) : Promise.resolve([]),
  ]);
  const productById = new Map(prods.map((p) => [p.id, p]));
  const year = String(new Date().getFullYear());

  const areas = {} as Record<WidgetAreaKey, RenderedWidget[]>;
  for (const { key } of WIDGET_AREAS) {
    areas[key] = widgets[key].flatMap((w): RenderedWidget[] => {
      switch (w.type) {
        case "text":
          return w.text.trim() || w.title.trim() ? [{ id: w.id, type: "text", title: w.title, html: renderMarkdown(w.text.replaceAll("{year}", year)) }] : [];
        case "menu": {
          const m = menuById.get(w.menuId);
          return m?.items.length ? [{ id: w.id, type: "links", title: w.title, links: m.items }] : [];
        }
        case "recent":
          return recent.length
            ? [{ id: w.id, type: "links", title: w.title, links: recent.slice(0, w.count).map((r) => ({ id: r.slug, label: r.title, href: `/${r.slug}/` })) }]
            : [];
        case "categories": {
          const top = cats.filter((c) => !c.parentSlug);
          return top.length ? [{ id: w.id, type: "links", title: w.title, links: top.map((c) => ({ id: String(c.id), label: c.name, href: categoryHref(c) })) }] : [];
        }
        case "product": {
          const p = w.productId ? productById.get(w.productId) : undefined;
          return p ? [{ id: w.id, type: "product", title: w.title, product: p }] : [];
        }
      }
    });
  }
  const primary = menus.locations.primary ? menuById.get(menus.locations.primary) : undefined;
  return { header: primary?.items ?? [], areas };
});
