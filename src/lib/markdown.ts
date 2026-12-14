import { Marked, type Tokens } from "marked";
import sanitizeHtml from "sanitize-html";
import { amazonUrl } from "@/lib/affiliate";
import { isAffiliateHref } from "@/lib/seo/analyze";

export { amazonUrl };

export type Heading = { id: string; text: string; depth: 2 | 3 };

function rewriteAmazonLinks(md: string) {
  return md.replace(/\]\(amazon:([^)]+)\)/g, (_, q: string) => `](${amazonUrl(q.trim())})`);
}

function slugifyHeading(text: string) {
  return (
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/&[a-z]+;|&#\d+;/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "section"
  );
}

const plain = (html: string) => sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').trim();

/**
 * Renders article Markdown. One renderer is used per article so heading ids stay unique
 * across the Markdown chunks around product boxes; `headings` collects the H2s and H3s
 * for the table of contents.
 */
export function createArticleRenderer() {
  const headings: Heading[] = [];
  const used = new Map<string, number>();
  const marked = new Marked({ gfm: true });
  marked.use({
    renderer: {
      heading(this: { parser: { parseInline: (t: Tokens.Generic[]) => string } }, { tokens, depth }: Tokens.Heading) {
        const inner = this.parser.parseInline(tokens);
        if (depth !== 2 && depth !== 3) return `<h${depth}>${inner}</h${depth}>\n`;
        const text = plain(inner);
        const base = slugifyHeading(text);
        const n = used.get(base) ?? 0;
        used.set(base, n + 1);
        const id = n ? `${base}-${n + 1}` : base;
        headings.push({ id, text, depth });
        return `<h${depth} id="${id}">${inner}</h${depth}>\n`;
      },
    },
  });

  function render(md: string): string {
    const raw = marked.parse(rewriteAmazonLinks(md), { async: false }) as string;
    return sanitizeHtml(raw, {
      allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img", "h1", "h2", "figure", "figcaption"]),
      allowedAttributes: {
        a: ["href", "title", "rel", "target"],
        img: ["src", "alt", "title", "width", "height", "loading"],
        h2: ["id"],
        h3: ["id"],
        th: ["align"],
        td: ["align"],
      },
      allowedSchemes: ["http", "https", "mailto"],
      transformTags: {
        a: (tagName, attribs) => {
          const href = attribs.href ?? "";
          const host = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.greenjuicetribe.com").replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "");
          const external = /^https?:\/\//.test(href) && !href.replace(/^https?:\/\/(www\.)?/, "").startsWith(host);
          if (!external) return { tagName, attribs };
          // Affiliate links stay nofollow/sponsored. Other external links (sources, studies) are
          // dofollow, which the SEO panel's "dofollow external link" check expects.
          const rel = isAffiliateHref(href) ? "nofollow sponsored noopener" : "noopener";
          return { tagName, attribs: { ...attribs, target: "_blank", rel } };
        },
        img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: "lazy" } }),
      },
    });
  }

  return { render, headings };
}

export function renderMarkdown(md: string): string {
  return createArticleRenderer().render(md);
}

export function readingMinutes(md: string) {
  return Math.max(1, Math.round(md.split(/\s+/).length / 225));
}
