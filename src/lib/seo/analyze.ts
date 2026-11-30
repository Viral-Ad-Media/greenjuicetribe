/**
 * On-page SEO analysis modeled on Rank Math's content tests.
 *
 * Pure TypeScript with no server-only imports, so the post editor runs it live in the browser
 * and the save action runs the same code on the server before it lets a post be published.
 * The checks and weights add up to 100. A score of 80 or more is "good" (green), like Rank Math.
 *
 * Thresholds follow the plantbasedtribes content pipeline where it is stricter than Rank Math's
 * defaults: SEO title up to 60 characters, meta description up to 160, a primary and a secondary
 * focus keyword, paragraphs of at most 120 words, and at least one dofollow external link.
 */
import { marked, type Token } from "marked";

export const SEO_GOOD_SCORE = 80;
export const SEO_DEFAULT_MIN_PUBLISH_SCORE = 80;
export const SITE_NAME = "Green Juice Tribe";
export const TITLE_SUFFIX = ` | ${SITE_NAME}`;

export type SeoGroup = "basic" | "additional" | "title" | "readability";

export const SEO_GROUP_LABELS: Record<SeoGroup, string> = {
  basic: "Basic SEO",
  additional: "Additional",
  title: "Title Readability",
  readability: "Content Readability",
};

export type SeoCheck = {
  id: string;
  group: SeoGroup;
  weight: number;
  earned: number;
  /** "pass" = full points, "partial" = some points, "fail" = none */
  status: "pass" | "partial" | "fail";
  message: string;
};

export type SeoInput = {
  title: string;
  /** Custom SEO title. Used as the full <title> when set; otherwise the post title plus " | Green Juice Tribe". */
  seoTitle?: string | null;
  /** Meta description. Falls back to the excerpt, as on the live site. */
  seoDescription?: string | null;
  excerpt?: string | null;
  slug: string;
  /** Markdown */
  content: string;
  focusKeyword?: string | null;
  /** Comma-separated */
  secondaryKeywords?: string | null;
  featuredImage?: string | null;
  /** Focus keywords already used by other posts (any case). */
  otherFocusKeywords?: string[];
  /** e.g. "greenjuicetribe.com". Links to it count as internal. */
  siteHost?: string;
};

export type SeoResult = {
  score: number;
  checks: SeoCheck[];
  stats: {
    words: number;
    keywordCount: number;
    density: number;
    effectiveTitle: string;
    effectiveDescription: string;
    internalLinks: number;
    externalLinks: number;
    dofollowExternalLinks: number;
    images: number;
  };
};

/* ---------------- text helpers ---------------- */

const ENTITY: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };

function decode(s: string) {
  return s.replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (_, e: string) => ENTITY[e] ?? " ");
}

export function normalize(s: string | null | undefined) {
  return decode(String(s ?? ""))
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function countWords(text: string) {
  return text.match(/[a-z0-9]+(?:['’-][a-z0-9]+)*/gi)?.length ?? 0;
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function phraseRegex(keyword: string) {
  const parts = normalize(keyword).split(" ").filter(Boolean).map(escapeRegExp);
  return new RegExp(`(?:^|[^a-z0-9])${parts.join("[\\s-]+")}(?=$|[^a-z0-9])`, "gi");
}

/** Exact-phrase matches of the keyword, ignoring case, like the pipeline's density check. */
export function countPhrase(text: string, keyword: string) {
  if (!normalize(keyword)) return 0;
  return normalize(text).match(phraseRegex(keyword))?.length ?? 0;
}

export function containsPhrase(text: string | null | undefined, keyword: string) {
  return countPhrase(String(text ?? ""), keyword) > 0;
}

export function slugify(s: string) {
  return normalize(s).replace(/&/g, " and ").replace(/['"]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function parseKeywords(s: string | null | undefined) {
  const seen = new Set<string>();
  return String(s ?? "")
    .split(/[,;\n|]+/)
    .map((k) => k.trim())
    .filter((k) => {
      const key = normalize(k);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/* ---------------- markdown parsing ---------------- */

type AnyToken = Token & { tokens?: Token[]; items?: Token[]; header?: { tokens: Token[] }[]; rows?: { tokens: Token[] }[][] };

function plain(tokens: Token[] | undefined): string {
  if (!tokens) return "";
  let out = "";
  for (const raw of tokens) {
    const t = raw as AnyToken;
    switch (t.type) {
      case "image":
      case "space":
      case "hr":
        out += " ";
        break;
      case "br":
        out += " ";
        break;
      case "list":
        out += " " + (t.items ?? []).map((i) => plain((i as AnyToken).tokens)).join(" ") + " ";
        break;
      case "table":
        out += " " + (t.header ?? []).map((c) => plain(c.tokens)).join(" ") + " ";
        out += (t.rows ?? []).map((r) => r.map((c) => plain(c.tokens)).join(" ")).join(" ") + " ";
        break;
      case "html":
        out += " " + String((t as { text?: string }).text ?? "").replace(/<[^>]+>/g, " ") + " ";
        break;
      default:
        if (t.tokens) out += plain(t.tokens);
        else out += (t as { text?: string }).text ?? "";
        if (["paragraph", "heading", "code", "blockquote", "list_item"].includes(t.type)) out += " ";
    }
  }
  return out;
}

function walk(tokens: Token[] | undefined, visit: (t: AnyToken) => void) {
  if (!tokens) return;
  for (const raw of tokens) {
    const t = raw as AnyToken;
    visit(t);
    walk(t.tokens, visit);
    walk(t.items, visit);
    t.header?.forEach((c) => walk(c.tokens, visit));
    t.rows?.forEach((r) => r.forEach((c) => walk(c.tokens, visit)));
  }
}

export function isAffiliateHref(href: string) {
  return /^amazon:/i.test(href) || /^https?:\/\/([a-z0-9-]+\.)*(amazon\.[a-z.]+|amzn\.to)(\/|$)/i.test(href);
}

export function parseContent(md: string) {
  // `[Check price](amazon:Product Name)` has spaces in the href, so encode it the way the renderer does.
  const src = (md ?? "").replace(/\]\(amazon:([^)]+)\)/g, (_, q: string) => `](amazon:${encodeURIComponent(q.trim())})`);
  const tokens = marked.lexer(src, { gfm: true });
  const text = decode(plain(tokens)).replace(/\s+/g, " ").trim();
  const headings: { depth: number; text: string }[] = [];
  const paragraphs: string[] = [];
  const images: { alt: string; src: string }[] = [];
  const links: { href: string }[] = [];
  for (const t of tokens) if (t.type === "paragraph") paragraphs.push(decode(plain([t])));
  walk(tokens, (t) => {
    if (t.type === "heading") headings.push({ depth: (t as { depth: number }).depth, text: decode(plain(t.tokens)) });
    if (t.type === "image") images.push({ alt: (t as { text: string }).text ?? "", src: (t as { href: string }).href ?? "" });
    if (t.type === "link") links.push({ href: (t as { href: string }).href ?? "" });
  });
  // Raw <img> or <iframe> tags in the Markdown count as media too.
  for (const m of (md ?? "").matchAll(/<img\b[^>]*>/gi)) {
    images.push({ alt: m[0].match(/\balt=["']([^"']*)["']/i)?.[1] ?? "", src: m[0].match(/\bsrc=["']([^"']*)["']/i)?.[1] ?? "" });
  }
  const videos = (md ?? "").match(/<iframe\b|youtube\.com\/watch|youtu\.be\//gi)?.length ?? 0;
  return { text, headings, paragraphs, images, links, videos };
}

/* ---------------- word lists for title readability ---------------- */

// Original lists of common headline "power" and sentiment words.
const POWER_WORDS = [
  "best", "ultimate", "essential", "proven", "easy", "simple", "quick", "fast", "complete", "expert", "honest",
  "top", "perfect", "powerful", "secret", "surprising", "amazing", "effortless", "guaranteed", "instant", "free",
  "healthy", "fresh", "beginner", "beginners", "budget", "cheap", "affordable", "premium", "pro", "smart",
  "tested", "reviewed", "compared", "definitive", "must-have", "game-changing", "boost", "energizing", "delicious",
];
const POSITIVE_WORDS = [
  "best", "great", "easy", "simple", "healthy", "fresh", "delicious", "love", "perfect", "amazing", "top", "boost",
  "win", "winning", "success", "happy", "better", "improve", "energy", "energizing", "favorite", "glowing", "quick",
  "effortless", "smooth", "clean", "bright", "tasty", "powerful", "affordable",
];
const NEGATIVE_WORDS = [
  "worst", "avoid", "mistake", "mistakes", "bad", "never", "stop", "fail", "warning", "dangerous", "toxic", "problem",
  "problems", "wrong", "hate", "waste", "overrated", "myth", "myths",
];

function hasAnyWord(text: string, list: string[]) {
  const words = new Set(normalize(text).match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) ?? []);
  return list.some((w) => words.has(w));
}

/* ---------------- the analysis ---------------- */

export function effectiveTitle(input: Pick<SeoInput, "title" | "seoTitle">) {
  const custom = input.seoTitle?.trim();
  return custom ? custom : `${input.title.trim()}${TITLE_SUFFIX}`;
}

export function effectiveDescription(input: Pick<SeoInput, "seoDescription" | "excerpt">) {
  return (input.seoDescription?.trim() || input.excerpt?.trim() || "").replace(/\s+/g, " ");
}

export function scoreColor(score: number): "good" | "ok" | "bad" {
  return score >= SEO_GOOD_SCORE ? "good" : score >= 50 ? "ok" : "bad";
}

export function analyzeSeo(input: SeoInput): SeoResult {
  const kw = (input.focusKeyword ?? "").trim();
  const hasKw = normalize(kw).length > 0;
  const secondaries = parseKeywords(input.secondaryKeywords).filter((k) => normalize(k) !== normalize(kw));
  const title = effectiveTitle(input);
  const description = effectiveDescription(input);
  const slug = (input.slug || slugify(input.title)).toLowerCase();
  const host = (input.siteHost ?? "greenjuicetribe.com").replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "").toLowerCase();
  const c = parseContent(input.content);

  const words = countWords(c.text);
  const kwCount = hasKw ? countPhrase(c.text, kw) : 0;
  // Density is keyword occurrences per 100 words, the same formula as the pipeline's density check.
  const densityPerHundred = words ? Number(((kwCount * 100) / words).toFixed(2)) : 0;

  const checks: SeoCheck[] = [];
  const add = (id: string, group: SeoGroup, weight: number, fraction: number, message: string) => {
    const f = Math.max(0, Math.min(1, fraction));
    checks.push({ id, group, weight, earned: Math.round(weight * f * 10) / 10, status: f >= 1 ? "pass" : f > 0 ? "partial" : "fail", message });
  };
  const needKw = "Set a focus keyword for this post first.";

  /* Basic SEO (45) */
  add("kw-title", "basic", 10, hasKw && containsPhrase(title, kw) ? 1 : 0,
    !hasKw ? needKw : containsPhrase(title, kw) ? "Hurray! You're using the focus keyword in the SEO title." : "Add the focus keyword to the SEO title.");
  add("kw-meta", "basic", 6, hasKw && containsPhrase(description, kw) ? 1 : 0,
    !hasKw ? needKw : containsPhrase(description, kw) ? "Focus keyword used in the meta description." : "Add the focus keyword to your meta description.");
  const kwSlug = slugify(kw);
  add("kw-url", "basic", 6, hasKw && kwSlug && slug.includes(kwSlug) ? 1 : 0,
    !hasKw ? needKw : slug.includes(kwSlug) ? "Focus keyword used in the URL." : "Use the focus keyword in the URL (slug).");
  const allWords = c.text.match(/\S+/g) ?? [];
  const opening = allWords.slice(0, Math.max(60, Math.ceil(allWords.length * 0.1))).join(" ");
  add("kw-intro", "basic", 6, hasKw && containsPhrase(opening, kw) ? 1 : 0,
    !hasKw ? needKw : containsPhrase(opening, kw) ? "Focus keyword appears in the first 10% of the content." : "Use the focus keyword near the beginning of your content (first paragraph).");
  add("kw-content", "basic", 4, kwCount > 0 ? 1 : 0,
    !hasKw ? needKw : kwCount > 0 ? "Focus keyword found in the content." : "The focus keyword doesn't appear in the content.");
  const lengthFraction = words >= 2500 ? 1 : words >= 1500 ? 0.8 : words >= 1000 ? 0.6 : words >= 600 ? 0.4 : words >= 300 ? 0.2 : 0;
  add("length", "basic", 10, lengthFraction,
    words >= 2500 ? `Content is ${words} words long. Good job!` : `Content is ${words} words long. Aim for at least ${words < 600 ? 600 : words < 1000 ? 1000 : words < 1500 ? 1500 : 2500} words; 2,500+ earns full points.`);
  const dl = description.length;
  add("meta-length", "basic", 3, dl >= 120 && dl <= 160 ? 1 : dl >= 70 && dl <= 175 ? 0.5 : 0,
    dl === 0 ? "Write a meta description (120–160 characters)." : `Meta description is ${dl} characters${dl >= 120 && dl <= 160 ? "." : `. Aim for 120–160.`}`);

  /* Additional (35) */
  const subheads = c.headings.filter((h) => h.depth >= 2 && h.depth <= 4);
  const kwInSub = hasKw && subheads.some((h) => containsPhrase(h.text, kw));
  add("kw-subheading", "additional", 5, kwInSub ? 1 : 0,
    !hasKw ? needKw : kwInSub ? "Focus keyword found in the subheading(s)." : "Use the focus keyword in at least one H2 or H3 subheading.");
  const alts = [...c.images.map((i) => i.alt), ...(input.featuredImage ? [input.title] : [])];
  const kwInAlt = hasKw && alts.some((a) => containsPhrase(a, kw));
  add("kw-alt", "additional", 5, kwInAlt ? 1 : 0,
    !hasKw ? needKw : kwInAlt ? "Focus keyword found in image alt text." : c.images.length || input.featuredImage ? "Add the focus keyword to an image's alt text." : "Add an image with the focus keyword in its alt text.");
  const densityOk = densityPerHundred >= 0.8 && densityPerHundred <= 2.5;
  const densityNear = densityPerHundred >= 0.5 && densityPerHundred <= 3;
  add("density", "additional", 6, !hasKw ? 0 : densityOk ? 1 : densityNear ? 0.5 : 0,
    !hasKw ? needKw : `Keyword density is ${densityPerHundred}% (the focus keyword appears ${kwCount} time${kwCount === 1 ? "" : "s"}). ${densityOk ? "Nice." : densityPerHundred > 2.5 ? "That's too high; aim for 1–2.5%." : "Aim for 1–2.5% (the content pipeline targets 1.7%)."}`);
  add("url-length", "additional", 3, slug.length <= 75 ? 1 : 0,
    slug.length <= 75 ? `URL is ${slug.length} characters long. Kudos!` : `URL is ${slug.length} characters long. Keep it under 75.`);

  let internal = 0, external = 0, dofollow = 0;
  for (const l of c.links) {
    const href = l.href.trim();
    if (isAffiliateHref(href)) { external++; continue; }
    if (/^https?:\/\//i.test(href)) {
      const h = href.replace(/^https?:\/\//i, "").replace(/^www\./i, "").split(/[/?#]/)[0].toLowerCase();
      if (h === host) internal++;
      else { external++; dofollow++; }
    } else if (href.startsWith("/") || href.startsWith("#")) internal++;
  }
  add("external-links", "additional", 4, external > 0 ? 1 : 0,
    external > 0 ? `You're linking to ${external} external resource${external === 1 ? "" : "s"}.` : "Link out to at least one external resource.");
  add("dofollow-link", "additional", 2, dofollow > 0 ? 1 : 0,
    dofollow > 0 ? "At least one external link is dofollow." : "Add a dofollow link to an authoritative source (affiliate links are nofollow).");
  add("internal-links", "additional", 5, internal > 0 ? 1 : 0,
    internal > 0 ? `You're linking to ${internal} other page${internal === 1 ? "" : "s"} on this site.` : "Add internal links to related posts on this site.");
  const used = hasKw && (input.otherFocusKeywords ?? []).some((k) => normalize(k) === normalize(kw));
  add("kw-unique", "additional", 3, hasKw && !used ? 1 : 0,
    !hasKw ? needKw : used ? "You've already used this focus keyword on another post." : "You haven't used this focus keyword before.");
  const secOk = secondaries.length > 0 && secondaries.every((s) => countPhrase(c.text, s) >= 2);
  const secSome = secondaries.some((s) => countPhrase(c.text, s) >= 1);
  add("secondary", "additional", 2, secOk ? 1 : secSome ? 0.5 : 0,
    secondaries.length === 0 ? "Add a secondary keyword." : secOk ? "Secondary keyword(s) used at least twice." : `Use each secondary keyword at least twice (${secondaries.map((s) => `“${s}” ×${countPhrase(c.text, s)}`).join(", ")}).`);

  /* Title readability (10) */
  const firstHalf = title.slice(0, Math.ceil(title.length / 2) + kw.length);
  const kwEarly = hasKw && containsPhrase(firstHalf, kw) && normalize(title).indexOf(normalize(kw)) <= title.length / 2;
  add("title-kw-start", "title", 4, kwEarly ? 1 : 0,
    !hasKw ? needKw : kwEarly ? "Focus keyword is near the beginning of the SEO title." : "Move the focus keyword closer to the beginning of the SEO title.");
  const tl = title.length;
  add("title-length", "title", 3, tl >= 30 && tl <= 60 ? 1 : tl > 60 && tl <= 70 ? 0.5 : 0,
    `SEO title is ${tl} characters${tl >= 30 && tl <= 60 ? "." : tl > 60 ? ". Keep it to 60 so Google doesn't cut it off." : ". Make it at least 30."}`);
  add("title-number", "title", 1, /\d/.test(title) ? 1 : 0,
    /\d/.test(title) ? "You're using a number in the SEO title." : "Try using a number in the SEO title.");
  add("title-power", "title", 1, hasAnyWord(title, POWER_WORDS) ? 1 : 0,
    hasAnyWord(title, POWER_WORDS) ? "Your title contains a power word." : "Add a power word to the title (for example best, easy, proven).");
  const sentiment = hasAnyWord(title, POSITIVE_WORDS) || hasAnyWord(title, NEGATIVE_WORDS);
  add("title-sentiment", "title", 1, sentiment ? 1 : 0,
    sentiment ? "Your title has a positive or negative sentiment." : "Give the title some sentiment (positive or negative words).");

  /* Content readability (10) */
  const longest = c.paragraphs.reduce((m, p) => Math.max(m, countWords(p)), 0);
  add("short-paragraphs", "readability", 3, longest <= 120 ? 1 : 0,
    longest <= 120 ? "You're using short paragraphs." : `One paragraph is ${longest} words long. Keep paragraphs to 120 words or fewer.`);
  const media = c.images.length + c.videos;
  add("media", "readability", 4, media > 0 ? 1 : 0,
    media > 0 ? `Your content contains ${media} image${media === 1 ? "" : "s"} or video${media === 1 ? "" : "s"}.` : "Add images or videos to the content.");
  const h2 = c.headings.filter((h) => h.depth === 2).length;
  const h1 = c.headings.some((h) => h.depth === 1);
  add("subheadings", "readability", 3, h2 >= 2 && !h1 ? 1 : h2 >= 1 ? 0.5 : 0,
    h1 ? "Don't use H1 in the content; the post title is already the H1." : h2 >= 2 ? `Content is organized with ${h2} H2 subheadings.` : "Break the content up with H2 subheadings.");

  const score = Math.round(checks.reduce((s, ch) => s + ch.earned, 0));
  return {
    score,
    checks,
    stats: {
      words,
      keywordCount: kwCount,
      density: densityPerHundred,
      effectiveTitle: title,
      effectiveDescription: description,
      internalLinks: internal,
      externalLinks: external,
      dofollowExternalLinks: dofollow,
      images: c.images.length,
    },
  };
}
