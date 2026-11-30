/**
 * One-time SEO upgrade for databases seeded before the admin SEO panel existed.
 *
 *   npm run seo:upgrade             # apply
 *   npm run seo:upgrade -- --dry    # report what would change
 *
 * For each post in content/posts that has a focus_keyword in its frontmatter, it looks
 * up the database row with the same slug. Rows that already have a focus keyword are
 * left alone, so the script is safe to run on every deploy.
 *
 * - If the row's content is still the original imported article (its hash matches
 *   scripts/data/original-post-hashes.json), the title and content are replaced with the
 *   SEO-optimized versions from content/posts, and the SEO fields are filled in.
 * - If someone already edited the post in the admin, only the empty SEO fields are filled
 *   in and the content is left as it is.
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { neon } from "@neondatabase/serverless";
import { eq } from "drizzle-orm";
import { drizzle as drizzleNeon, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/db/schema";
import { parseFrontmatter } from "./frontmatter";

const { posts } = schema;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const dry = process.argv.includes("--dry");
  const isLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  const pool = isLocal ? new Pool({ connectionString: url }) : null;
  const db = (pool ? drizzlePg(pool, { schema }) : drizzleNeon(neon(url), { schema })) as NeonHttpDatabase<typeof schema>;

  const originals: Record<string, string> = JSON.parse(readFileSync("scripts/data/original-post-hashes.json", "utf8"));
  const dir = "content/posts";
  let full = 0, metaOnly = 0, skipped = 0, missing = 0;

  for (const file of readdirSync(dir).filter((f) => f.endsWith(".md")).sort()) {
    const slug = file.replace(/\.md$/, "");
    const { front, body } = parseFrontmatter(readFileSync(join(dir, file), "utf8"));
    if (!front.focus_keyword) continue;

    const [row] = await db.select().from(posts).where(eq(posts.slug, slug)).limit(1);
    if (!row) { missing++; continue; }
    if (row.focusKeyword) { skipped++; continue; }

    const seo = {
      focusKeyword: front.focus_keyword,
      secondaryKeywords: front.secondary_keywords ?? "",
      seoTitle: row.seoTitle || front.seo_title || null,
      seoDescription: front.seo_description || row.seoDescription || null,
    };
    const untouched = originals[slug] && sha(row.content.trim() + "\n") === originals[slug];
    const values = untouched ? { ...seo, title: front.title, content: body, updatedAt: new Date() } : seo;

    console.log(`${untouched ? "content+seo" : "seo only   "}  ${slug}`);
    if (untouched) full++; else metaOnly++;
    if (!dry) await db.update(posts).set(values).where(eq(posts.id, row.id));
  }

  console.log(`SEO upgrade${dry ? " (dry run)" : ""}: ${full} with new content, ${metaOnly} SEO fields only, ${skipped} already done, ${missing} not in the database.`);
  await pool?.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
