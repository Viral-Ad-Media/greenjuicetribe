/** Affiliate link helpers. Safe to import on the client (the Amazon tag is public). */

const AMAZON_TAG = process.env.NEXT_PUBLIC_AMAZON_TAG ?? "";

/**
 * Product links are written as `amazon:Product Name`. They become Amazon search links,
 * with the affiliate tag appended when NEXT_PUBLIC_AMAZON_TAG is set, so the tag lives in one place.
 */
export function amazonUrl(query: string) {
  const params = new URLSearchParams({ k: query });
  if (AMAZON_TAG) params.set("tag", AMAZON_TAG);
  return `https://www.amazon.com/s?${params.toString()}`;
}

/** Turns a stored product URL ("amazon:Name" or a full URL) into a link target. */
export function productHref(url: string) {
  const u = url.trim();
  if (!u) return "";
  if (u.startsWith("amazon:")) return amazonUrl(u.slice(7).trim());
  return /^https?:\/\//.test(u) ? u : `https://${u}`;
}

/** `[product id="3"]` or `[product id="1,2,3"]`, alone on its line. */
export const PRODUCT_SHORTCODE = /^\[product\s+id="?([\d,\s]+)"?\s*\]$/;

export type ContentSegment = { kind: "markdown"; text: string } | { kind: "products"; ids: number[] };

/** Splits article Markdown into Markdown chunks and product-box shortcodes. */
export function splitShortcodes(md: string): ContentSegment[] {
  const out: ContentSegment[] = [];
  let buf: string[] = [];
  let fence = false;
  const flush = () => {
    if (buf.join("").trim()) out.push({ kind: "markdown", text: buf.join("\n") });
    buf = [];
  };
  for (const line of md.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    const m = !fence && line.trim().match(PRODUCT_SHORTCODE);
    if (m) {
      flush();
      const ids = m[1].split(",").map((s) => Number(s.trim())).filter((n) => Number.isInteger(n) && n > 0);
      if (ids.length) out.push({ kind: "products", ids });
    } else buf.push(line);
  }
  flush();
  return out;
}

export function productIdsIn(md: string) {
  return [...new Set(splitShortcodes(md).flatMap((s) => (s.kind === "products" ? s.ids : [])))];
}

export function lines(s: string) {
  return s.split("\n").map((l) => l.replace(/^[-*•]\s*/, "").trim()).filter(Boolean);
}

/** Only allow #rgb / #rrggbb colors into inline styles. */
export function safeColor(c: string, fallback: string) {
  return /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c.trim()) ? c.trim() : fallback;
}
