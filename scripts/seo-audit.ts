/**
 * Scores every post in content/posts/ with the admin's SEO checks.
 *
 *   npm run seo:audit            # one line per post
 *   npm run seo:audit -- -v      # plus every check that isn't fully passing
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { analyzeSeo } from "../src/lib/seo/analyze";
import { parseFrontmatter } from "./frontmatter";

const verbose = process.argv.includes("-v");
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7);
const dir = "content/posts";
const files = readdirSync(dir).filter((f) => f.endsWith(".md")).sort();
const docs = files.map((f) => ({ slug: f.replace(/\.md$/, ""), ...parseFrontmatter(readFileSync(join(dir, f), "utf8")) }));

let min = 100;
for (const d of docs) {
  if (only && !d.slug.includes(only)) continue;
  const r = analyzeSeo({
    title: d.front.title,
    slug: d.slug,
    content: d.body,
    excerpt: d.front.excerpt,
    featuredImage: d.front.image,
    seoTitle: d.front.seo_title,
    seoDescription: d.front.seo_description,
    focusKeyword: d.front.focus_keyword,
    secondaryKeywords: d.front.secondary_keywords,
    otherFocusKeywords: docs.filter((o) => o.slug !== d.slug).map((o) => o.front.focus_keyword).filter(Boolean),
  });
  min = Math.min(min, r.score);
  console.log(`${String(r.score).padStart(3)}  ${String(r.stats.words).padStart(5)}w  ${r.stats.density}%  ${d.slug}`);
  if (verbose) for (const c of r.checks) if (c.status !== "pass") console.log(`       - [${c.earned}/${c.weight}] ${c.message}`);
}
console.log(`lowest: ${min}`);
