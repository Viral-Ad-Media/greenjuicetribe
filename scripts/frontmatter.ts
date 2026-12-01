/** Minimal frontmatter parser for content/*.md (one `key: value` per line). */
export function parseFrontmatter(raw: string): { front: Record<string, string>; body: string } {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error("Missing frontmatter");
  const front: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i < 0) continue;
    let v = line.slice(i + 1).trim();
    if (v.startsWith('"') && v.endsWith('"')) v = v.slice(1, -1);
    front[line.slice(0, i).trim()] = v;
  }
  return { front, body: m[2].trim() + "\n" };
}
