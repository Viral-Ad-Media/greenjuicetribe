/**
 * Writes src/generated/media.json: every image in public/uploads/, for the admin's Media Library
 * and the editor's "Add Media" picker. (On Vercel, public/ files are served by the CDN and can't be
 * listed at runtime, so the list is generated at build time.)
 *
 *   npx tsx scripts/media-manifest.ts
 */
import { mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const root = "public/uploads";
const out: { src: string; name: string; bytes: number; folder: string }[] = [];

function walk(dir: string) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) walk(full);
    else if (/\.(jpe?g|png|gif|webp|avif|svg)$/i.test(entry)) {
      const rel = relative("public", full).split("\\").join("/");
      out.push({ src: `/${rel}`, name: entry, bytes: st.size, folder: rel.split("/").slice(1, 3).join("/") });
    }
  }
}

walk(root);
// Newest upload folders first, like the WordPress media library.
out.sort((a, b) => b.folder.localeCompare(a.folder) || a.name.localeCompare(b.name));
mkdirSync("src/generated", { recursive: true });
writeFileSync("src/generated/media.json", JSON.stringify(out, null, 1) + "\n");
console.log(`media.json: ${out.length} files`);
