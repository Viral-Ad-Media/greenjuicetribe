import "server-only";
import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { options, posts, type Post } from "@/db/schema";
import { analyzeSeo, SEO_DEFAULT_MIN_PUBLISH_SCORE, type SeoResult } from "@/lib/seo/analyze";

export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.greenjuicetribe.com").replace(/\/$/, "");
export const siteHost = siteUrl.replace(/^https?:\/\/(www\.)?/, "");

/* ---------- options (like wp_options) ---------- */

export async function getOption(key: string, fallback: string) {
  const [row] = await db.select().from(options).where(eq(options.key, key)).limit(1);
  return row?.value ?? fallback;
}

export async function setOption(key: string, value: string) {
  await db.insert(options).values({ key, value }).onConflictDoUpdate({ target: options.key, set: { value } });
}

export type SeoSettings = { minScore: number; mode: "block" | "warn" };

export async function getSeoSettings(): Promise<SeoSettings> {
  const [min, mode] = await Promise.all([
    getOption("seo_min_publish_score", String(SEO_DEFAULT_MIN_PUBLISH_SCORE)),
    getOption("seo_publish_mode", "block"),
  ]);
  const n = Number(min);
  return {
    minScore: Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : SEO_DEFAULT_MIN_PUBLISH_SCORE,
    mode: mode === "warn" ? "warn" : "block",
  };
}

/* ---------- SEO ---------- */

/** Focus keywords of every other post that isn't in the trash. */
export async function otherFocusKeywords(excludeId?: number | null) {
  const rows = await db
    .select({ kw: posts.focusKeyword })
    .from(posts)
    .where(
      and(
        eq(posts.type, "post"),
        ne(posts.status, "trash"),
        sql`${posts.focusKeyword} is not null and ${posts.focusKeyword} <> ''`,
        excludeId ? ne(posts.id, excludeId) : sql`true`,
      ),
    );
  return rows.map((r) => r.kw!).filter(Boolean);
}

type SeoFields = Pick<Post, "id" | "title" | "slug" | "content" | "excerpt" | "seoTitle" | "seoDescription" | "focusKeyword" | "secondaryKeywords" | "featuredImage">;

/** Analyze several posts at once (used by the list tables, dashboard and report). */
export function analyzeMany<T extends SeoFields>(rows: T[]): Map<number, SeoResult> {
  const kwByPost = rows.map((r) => [r.id, r.focusKeyword?.trim() ?? ""] as const);
  const out = new Map<number, SeoResult>();
  for (const r of rows) {
    out.set(
      r.id,
      analyzeSeo({
        ...r,
        otherFocusKeywords: kwByPost.filter(([id, kw]) => id !== r.id && kw).map(([, kw]) => kw),
        siteHost,
      }),
    );
  }
  return out;
}
