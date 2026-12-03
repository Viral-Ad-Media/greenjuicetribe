import "server-only";
import { and, eq, inArray, ne } from "drizzle-orm";
import { XMLParser } from "fast-xml-parser";
import { db } from "@/db";
import { categories, options, postCategories, posts, products, redirects } from "@/db/schema";
import { getSeoSettings, siteHost } from "@/lib/admin";
import { normalizeDestination, normalizeSource } from "@/lib/redirects";
import { analyzeSeo, slugify } from "@/lib/seo/analyze";
import { cleanMenus, cleanWidgets } from "@/lib/site-chrome";

/**
 * Site export and import, like WordPress's Tools > Export and Tools > Import.
 * The export is one JSON file. The import reads that file or a WordPress export (WXR) file.
 */

export const EXPORT_FORMAT = "greenjuicetribe-export";

export type ExportContent = "all" | "post" | "page";

type ExportPost = {
  slug: string;
  type: "post" | "page";
  status: "draft" | "published";
  title: string;
  excerpt: string;
  content: string;
  featuredImage: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  focusKeyword: string | null;
  secondaryKeywords: string;
  canonicalUrl: string | null;
  robotsNoindex: boolean;
  tocMode: "default" | "show" | "hide";
  publishedAt: string | null;
  categories: string[];
};
type ExportCategory = { slug: string; name: string; description: string; parentSlug: string | null; sortOrder: number };
type ExportProduct = Omit<typeof products.$inferSelect, "createdAt" | "updatedAt">;
type ExportRedirect = { source: string; destination: string; permanent: boolean; note: string };

export type SiteExport = {
  format: typeof EXPORT_FORMAT;
  version: 1;
  exportedAt: string;
  site: string;
  posts: ExportPost[];
  categories: ExportCategory[];
  products?: ExportProduct[];
  redirects?: ExportRedirect[];
  menus?: unknown;
  widgets?: unknown;
};

export async function buildExport(content: ExportContent, site: string): Promise<SiteExport> {
  const where = content === "all" ? ne(posts.status, "trash") : and(ne(posts.status, "trash"), eq(posts.type, content));
  const [rows, cats, links] = await Promise.all([
    db.select().from(posts).where(where).orderBy(posts.id),
    db.select().from(categories).orderBy(categories.sortOrder),
    db.select({ postId: postCategories.postId, slug: categories.slug }).from(postCategories).innerJoin(categories, eq(categories.id, postCategories.categoryId)),
  ]);
  const out: SiteExport = {
    format: EXPORT_FORMAT,
    version: 1,
    exportedAt: new Date().toISOString(),
    site,
    posts: rows.map((p) => ({
      slug: p.slug,
      type: p.type,
      status: p.status === "published" ? "published" : "draft",
      title: p.title,
      excerpt: p.excerpt,
      content: p.content,
      featuredImage: p.featuredImage,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      focusKeyword: p.focusKeyword,
      secondaryKeywords: p.secondaryKeywords,
      canonicalUrl: p.canonicalUrl,
      robotsNoindex: p.robotsNoindex,
      tocMode: p.tocMode,
      publishedAt: p.publishedAt?.toISOString() ?? null,
      categories: links.filter((l) => l.postId === p.id).map((l) => l.slug),
    })),
    categories: cats.map(({ slug, name, description, parentSlug, sortOrder }) => ({ slug, name, description, parentSlug, sortOrder })),
  };
  if (content === "all") {
    const [prods, reds, opts] = await Promise.all([
      db.select().from(products).orderBy(products.id),
      db.select().from(redirects).orderBy(redirects.source),
      db.select().from(options).where(inArray(options.key, ["menus", "widgets"])),
    ]);
    out.products = prods.map((p) => { const { createdAt, updatedAt, ...rest } = p; void createdAt; void updatedAt; return rest; });
    out.redirects = reds.map(({ source, destination, permanent, note }) => ({ source, destination, permanent, note }));
    for (const o of opts) {
      try {
        out[o.key as "menus" | "widgets"] = JSON.parse(o.value);
      } catch {}
    }
  }
  return out;
}

/* ---------- reading WordPress export (WXR) files ---------- */

const str = (v: unknown): string => {
  if (v == null) return "";
  if (typeof v === "object") return str((v as Record<string, unknown>)["#text"]);
  return String(v);
};
const arr = <T,>(v: T | T[] | undefined): T[] => (v == null ? [] : Array.isArray(v) ? v : [v]);

/** Turns WordPress post HTML into content our Markdown renderer handles (it passes HTML through, sanitized). */
export function wpContentToMarkdown(html: string, oldSite: string) {
  let s = html.replace(/\r\n?/g, "\n");
  s = s.replace(/<!--\s*\/?wp:[\s\S]*?-->\n?/g, ""); // block editor comments
  s = s.replace(/<!--more-->/g, "");
  if (oldSite) {
    const host = oldSite.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/\./g, "\\.");
    s = s.replace(new RegExp(`https?://(?:www\\.)?${host}/wp-content/uploads/`, "g"), "/uploads/");
  }
  return s.replace(/\n{3,}/g, "\n\n").trim();
}

export function parseWxr(xml: string): SiteExport {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    parseTagValue: false,
    processEntities: true,
    htmlEntities: true,
    isArray: (name) => ["item", "wp:category", "category", "wp:postmeta"].includes(name),
  });
  const doc = parser.parse(xml);
  const channel = doc?.rss?.channel;
  if (!channel) throw new Error("This isn't a WordPress export file (no <rss><channel>).");
  const site = str(channel["wp:base_blog_url"]) || str(channel.link);

  const cats: ExportCategory[] = arr(channel["wp:category"]).map((c: Record<string, unknown>, i) => ({
    slug: str(c["wp:category_nicename"]),
    name: str(c["wp:cat_name"]) || str(c["wp:category_nicename"]),
    description: str(c["wp:category_description"]),
    parentSlug: str(c["wp:category_parent"]) || null,
    sortOrder: i + 1,
  })).filter((c) => c.slug && c.slug !== "uncategorized");

  const items = arr(channel.item) as Record<string, unknown>[];
  const attachments = new Map<string, string>();
  for (const it of items) if (str(it["wp:post_type"]) === "attachment") attachments.set(str(it["wp:post_id"]), str(it["wp:attachment_url"]));

  const out: ExportPost[] = [];
  for (const it of items) {
    const type = str(it["wp:post_type"]);
    if (type !== "post" && type !== "page") continue;
    const wpStatus = str(it["wp:status"]);
    if (wpStatus === "trash" || wpStatus === "auto-draft" || wpStatus === "inherit") continue;
    const meta = new Map<string, string>();
    for (const m of arr(it["wp:postmeta"]) as Record<string, unknown>[]) meta.set(str(m["wp:meta_key"]), str(m["wp:meta_value"]));
    const title = str(it.title).trim() || "(no title)";
    const rankKw = meta.get("rank_math_focus_keyword") ?? "";
    const [focus, ...secondary] = rankKw.split(",").map((k) => k.trim()).filter(Boolean);
    const thumb = attachments.get(meta.get("_thumbnail_id") ?? "");
    const date = str(it["wp:post_date_gmt"]);
    const fixUrl = (u: string) => wpContentToMarkdown(u, site);
    out.push({
      slug: slugify(decodeURIComponent(str(it["wp:post_name"]) || "")) || slugify(title),
      type,
      status: wpStatus === "publish" ? "published" : "draft",
      title,
      excerpt: str(it["excerpt:encoded"]).replace(/<[^>]+>/g, "").trim(),
      content: wpContentToMarkdown(str(it["content:encoded"]), site),
      featuredImage: thumb ? fixUrl(thumb) : null,
      seoTitle: meta.get("rank_math_title") || meta.get("_yoast_wpseo_title") || null,
      seoDescription: meta.get("rank_math_description") || meta.get("_yoast_wpseo_metadesc") || null,
      focusKeyword: focus || meta.get("_yoast_wpseo_focuskw") || null,
      secondaryKeywords: secondary.join(", "),
      canonicalUrl: meta.get("rank_math_canonical_url") || null,
      robotsNoindex: (meta.get("rank_math_robots") ?? "").includes("noindex"),
      tocMode: "default",
      publishedAt: date && !date.startsWith("0000") ? new Date(`${date.replace(" ", "T")}Z`).toISOString() : null,
      categories: (arr(it.category) as unknown[])
        .filter((c) => typeof c === "object" && (c as Record<string, unknown>)["@_domain"] === "category")
        .map((c) => str((c as Record<string, unknown>)["@_nicename"]))
        .filter((s) => s && s !== "uncategorized"),
    });
  }
  return { format: EXPORT_FORMAT, version: 1, exportedAt: new Date().toISOString(), site, posts: out, categories: cats };
}

/* ---------- importing ---------- */

export type ImportOptions = { overwrite: boolean; chrome: boolean; authorId: string };
export type ImportReport = {
  posts: { created: number; updated: number; skipped: number; drafted: string[] };
  categories: { created: number; skipped: number };
  products: { created: number; skipped: number };
  redirects: { created: number; skipped: number };
  menus: boolean;
  widgets: boolean;
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const s = (v: unknown, max = 100_000) => (typeof v === "string" ? v.slice(0, max) : "");
const sOrNull = (v: unknown, max = 2000) => (typeof v === "string" && v.trim() ? v.slice(0, max) : null);

/** Accepts our JSON export (from this site or another copy of it). */
export function parseJsonExport(text: string): SiteExport {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("The file isn't valid JSON.");
  }
  if (!isObj(data) || data.format !== EXPORT_FORMAT || !Array.isArray(data.posts)) throw new Error("This JSON file isn't an export from this admin.");
  return data as SiteExport;
}

/** Maps product ids in [product id="…"] shortcodes from the exporting site to this one. */
export function remapProductIds(content: string, map: Map<number, number>) {
  if (!map.size) return content;
  return content.replace(/(\[product\b[^\]]*?\bids?=["']?)([\d,\s]+)/gi, (_m, head: string, ids: string) =>
    head + ids.split(",").map((x) => { const n = Number(x.trim()); return String(map.get(n) ?? n); }).join(","),
  );
}

export async function runImport(data: SiteExport, opts: ImportOptions): Promise<ImportReport> {
  const report: ImportReport = {
    posts: { created: 0, updated: 0, skipped: 0, drafted: [] },
    categories: { created: 0, skipped: 0 },
    products: { created: 0, skipped: 0 },
    redirects: { created: 0, skipped: 0 },
    menus: false,
    widgets: false,
  };

  // Categories, matched by slug.
  for (const c of arr(data.categories)) {
    if (!isObj(c)) continue;
    const slug = slugify(s(c.slug, 200));
    if (!slug) continue;
    const [row] = await db
      .insert(categories)
      .values({ slug, name: s(c.name, 200) || slug, description: s(c.description, 2000), parentSlug: sOrNull(c.parentSlug, 200), sortOrder: Number(c.sortOrder) || 0 })
      .onConflictDoNothing()
      .returning({ id: categories.id });
    if (row) report.categories.created++;
    else report.categories.skipped++;
  }

  // Products, matched by name and URL. Keep a map of old ids to new ones for the shortcodes.
  const productMap = new Map<number, number>();
  for (const p of arr(data.products)) {
    if (!isObj(p) || !s(p.name)) continue;
    const name = s(p.name, 300);
    const url = s(p.url, 2000);
    const [existing] = await db.select({ id: products.id }).from(products).where(and(eq(products.name, name), eq(products.url, url))).limit(1);
    if (existing) {
      productMap.set(Number(p.id), existing.id);
      report.products.skipped++;
      continue;
    }
    const pick = <T extends string>(v: unknown, allowed: readonly T[], d: T): T => (allowed.includes(v as T) ? (v as T) : d);
    const color = (v: unknown, d: string) => (typeof v === "string" && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v) ? v : d);
    const [row] = await db
      .insert(products)
      .values({
        name,
        url,
        imageUrl: sOrNull(p.imageUrl),
        imageAlt: s(p.imageAlt, 300),
        badge: s(p.badge, 100),
        description: s(p.description, 5000),
        price: s(p.price, 100),
        rating: s(p.rating, 10),
        pros: s(p.pros, 5000),
        cons: s(p.cons, 5000),
        buttonText: s(p.buttonText, 100) || "Check price on Amazon",
        layout: pick(p.layout, ["horizontal", "card", "compact"] as const, "horizontal"),
        buttonColor: color(p.buttonColor, "#f0c14b"),
        buttonTextColor: color(p.buttonTextColor, "#1f2a1a"),
        accentColor: color(p.accentColor, "#5a9137"),
        frame: pick(p.frame, ["shadow", "outline", "none"] as const, "shadow"),
        imageFit: pick(p.imageFit, ["contain", "cover"] as const, "contain"),
        openInNewTab: p.openInNewTab !== false,
      })
      .returning({ id: products.id });
    productMap.set(Number(p.id), row.id);
    report.products.created++;
  }

  // Posts and pages, matched by slug. Published posts still have to pass the SEO gate.
  const seo = await getSeoSettings();
  const allCats = await db.select({ id: categories.id, slug: categories.slug }).from(categories);
  const catId = new Map(allCats.map((c) => [c.slug, c.id]));
  const focusInUse = (await db.select({ id: posts.id, kw: posts.focusKeyword }).from(posts).where(ne(posts.status, "trash"))).filter((r) => r.kw);
  for (const p of data.posts) {
    if (!isObj(p)) continue;
    const title = s(p.title, 500).trim();
    const slug = slugify(s(p.slug, 200)) || slugify(title);
    if (!slug || !title) {
      report.posts.skipped++;
      continue;
    }
    const type = p.type === "page" ? "page" : "post";
    const [existing] = await db.select({ id: posts.id }).from(posts).where(eq(posts.slug, slug)).limit(1);
    if (existing && !opts.overwrite) {
      report.posts.skipped++;
      continue;
    }
    const values = {
      slug,
      type,
      title,
      excerpt: s(p.excerpt, 5000),
      content: remapProductIds(s(p.content, 2_000_000).replace(/\r\n?/g, "\n"), productMap),
      featuredImage: sOrNull(p.featuredImage),
      seoTitle: sOrNull(p.seoTitle, 300),
      seoDescription: sOrNull(p.seoDescription, 500),
      focusKeyword: sOrNull(p.focusKeyword, 200),
      secondaryKeywords: s(p.secondaryKeywords, 1000),
      canonicalUrl: sOrNull(p.canonicalUrl),
      robotsNoindex: p.robotsNoindex === true,
      tocMode: (["show", "hide"].includes(p.tocMode as string) ? p.tocMode : "default") as "default" | "show" | "hide",
    } as const;
    let status: "draft" | "published" = p.status === "published" ? "published" : "draft";
    if (status === "published" && type === "post" && seo.mode === "block") {
      const others = focusInUse.filter((r) => r.id !== existing?.id).map((r) => r.kw!);
      const { score } = analyzeSeo({ ...values, otherFocusKeywords: others, siteHost });
      if (score < seo.minScore) {
        status = "draft";
        report.posts.drafted.push(`${title} (${score}/100)`);
      }
    }
    const publishedAt = typeof p.publishedAt === "string" && !Number.isNaN(Date.parse(p.publishedAt)) ? new Date(p.publishedAt) : status === "published" ? new Date() : null;
    let id: number;
    if (existing) {
      await db.update(posts).set({ ...values, status, publishedAt, updatedAt: new Date() }).where(eq(posts.id, existing.id));
      await db.delete(postCategories).where(eq(postCategories.postId, existing.id));
      id = existing.id;
      report.posts.updated++;
    } else {
      const [row] = await db.insert(posts).values({ ...values, status, publishedAt, authorId: opts.authorId }).returning({ id: posts.id });
      id = row.id;
      report.posts.created++;
    }
    if (values.focusKeyword) focusInUse.push({ id, kw: values.focusKeyword });
    const ids = arr(p.categories as string[]).map((c) => catId.get(String(c))).filter((x): x is number => !!x);
    if (ids.length) await db.insert(postCategories).values(ids.map((categoryId) => ({ postId: id, categoryId }))).onConflictDoNothing();
  }

  // Redirects, matched by source.
  for (const r of arr(data.redirects)) {
    if (!isObj(r)) continue;
    const source = normalizeSource(s(r.source, 500), siteHost);
    const destination = normalizeDestination(s(r.destination, 2000), siteHost);
    if (!source || !destination || source === destination) {
      report.redirects.skipped++;
      continue;
    }
    const [row] = await db.insert(redirects).values({ source, destination, permanent: r.permanent !== false, note: s(r.note, 300) }).onConflictDoNothing().returning({ id: redirects.id });
    if (row) report.redirects.created++;
    else report.redirects.skipped++;
  }

  // Menus and widgets replace the current ones only when asked.
  if (opts.chrome) {
    for (const key of ["menus", "widgets"] as const) {
      if (data[key] == null) continue;
      const value = JSON.stringify(key === "menus" ? cleanMenus(data[key]) : cleanWidgets(data[key]));
      await db.insert(options).values({ key, value }).onConflictDoUpdate({ target: options.key, set: { value } });
      report[key] = true;
    }
  }
  return report;
}
