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

export type GalleryImage = { src: string; alt: string };
export type ContentSegment =
  | { kind: "markdown"; text: string }
  | { kind: "products"; ids: number[] }
  | { kind: "gallery"; images: GalleryImage[]; columns: number }
  | { kind: "columns"; cols: string[] }
  | { kind: "button"; label: string; href: string; style: "primary" | "secondary" | "amazon"; align: "left" | "center" };

/** Attribute values from a shortcode such as [button url="/x/" style="primary"]. */
function attrs(s: string) {
  const out: Record<string, string> = {};
  for (const m of s.matchAll(/(\w+)="([^"]*)"/g)) out[m[1].toLowerCase()] = m[2];
  return out;
}

/** Image sources allowed in galleries: site paths and http(s) URLs. */
function safeSrc(src: string) {
  const s = src.trim();
  return s.startsWith("/") || /^https?:\/\//i.test(s) ? s : null;
}

/** Link targets allowed on buttons: site paths, #anchors, http(s), mailto: and amazon:Name. */
export function buttonHref(url: string) {
  const u = url.trim();
  if (u.startsWith("amazon:")) return amazonUrl(u.slice(7).trim());
  if (u.startsWith("/") || u.startsWith("#") || /^(https?:\/\/|mailto:)/i.test(u)) return u;
  return /^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(u) ? `https://${u}` : "#";
}

const BUTTON = /^\[button([^\]]*)\](.+?)\[\/button\]$/i;
const GALLERY_OPEN = /^\[gallery([^\]]*)\]$/i;
const COLUMNS_OPEN = /^\[columns\]$/i;

/**
 * Splits article Markdown into Markdown chunks and block shortcodes, each alone on its line:
 * - [product id="3"] or [product id="1,2,3"]: affiliate product boxes
 * - [gallery columns="3"] … image lines … [/gallery]: an image grid
 * - [columns] … [column] … [/columns]: side-by-side columns
 * - [button url="/page/" style="primary"]Label[/button]: a call-to-action button
 * Shortcodes inside code fences are left alone.
 */
export function splitShortcodes(md: string): ContentSegment[] {
  const out: ContentSegment[] = [];
  let buf: string[] = [];
  let fence = false;
  const flush = () => {
    if (buf.join("").trim()) out.push({ kind: "markdown", text: buf.join("\n") });
    buf = [];
  };
  const lines = md.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    const t = line.trim();
    if (fence) {
      buf.push(line);
      continue;
    }
    const product = t.match(PRODUCT_SHORTCODE);
    const button = t.match(BUTTON);
    const gallery = t.match(GALLERY_OPEN);
    if (product) {
      flush();
      const ids = product[1].split(",").map((s) => Number(s.trim())).filter((n) => Number.isInteger(n) && n > 0);
      if (ids.length) out.push({ kind: "products", ids });
    } else if (button) {
      flush();
      const a = attrs(button[1]);
      out.push({
        kind: "button",
        label: button[2].trim(),
        href: buttonHref(a.url ?? a.href ?? "#"),
        style: a.style === "secondary" || a.style === "amazon" ? a.style : "primary",
        align: a.align === "center" ? "center" : "left",
      });
    } else if (gallery || COLUMNS_OPEN.test(t)) {
      const close = gallery ? /^\[\/gallery\]$/i : /^\[\/columns\]$/i;
      let j = i + 1;
      while (j < lines.length && !close.test(lines[j].trim())) j++;
      if (j >= lines.length) {
        buf.push(line); // no closing tag: leave the text as written
        continue;
      }
      flush();
      const inner = lines.slice(i + 1, j);
      if (gallery) {
        const images: GalleryImage[] = [];
        for (const l of inner) {
          for (const m of l.matchAll(/!\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+"[^"]*")?\s*\)/g)) {
            const src = safeSrc(m[2]);
            if (src) images.push({ src, alt: m[1] });
          }
        }
        const n = Math.round(Number(attrs(gallery[1]).columns));
        if (images.length) out.push({ kind: "gallery", images, columns: Number.isFinite(n) ? Math.min(4, Math.max(1, n)) : 3 });
      } else {
        const cols: string[][] = [[]];
        for (const l of inner) {
          if (/^\[column\]$/i.test(l.trim())) cols.push([]);
          else cols[cols.length - 1].push(l);
        }
        const texts = cols.map((c) => c.join("\n")).filter((c) => c.trim()).slice(0, 4);
        if (texts.length) out.push({ kind: "columns", cols: texts });
      }
      i = j;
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
