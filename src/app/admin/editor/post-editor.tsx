"use client";

import { marked } from "marked";
import { ContentBlocks } from "@/components/content-blocks";
import type { ProductBoxData } from "@/components/product-box";
import { splitShortcodes } from "@/lib/affiliate";
import Link from "next/link";
import { useActionState, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import type { Category } from "@/db/schema";
import { analyzeSeo, countWords, slugify } from "@/lib/seo/analyze";
import { savePost, trashFromEditor, type SaveState } from "../actions";
import { autosavePost, discardAutosave } from "../revisions/actions";
import { IconCalendar, IconClock, IconEye, IconKey, IconMedia, IconPin } from "../_components/icons";
import { SeoBadge } from "../_components/ui";
import { MediaModal, type MediaItem } from "./media-modal";
import { ProductPicker } from "./product-picker";
import { SeoPanel, type SeoFields } from "./seo-panel";

export type EditorPost = {
  id: number;
  title: string;
  slug: string;
  status: "draft" | "published" | "trash";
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
  publishedAt: Date | null;
  updatedAt: Date;
};

const dateFmt = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
const timeFmt = new Intl.DateTimeFormat("en-US", { timeStyle: "short" });

/** How often the editor autosaves while there are unsaved changes (WordPress uses 60 seconds). */
const AUTOSAVE_MS = 60_000;

export type AutosaveData = {
  savedAt: Date;
  title: string;
  content: string;
  excerpt: string;
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
};
type LocalBackup = Omit<AutosaveData, "savedAt"> & { savedAt: number };

function previewHtml(md: string) {
  const html = marked.parse(md.replace(/\]\(amazon:([^)]+)\)/g, (_, q: string) => `](https://www.amazon.com/s?k=${encodeURIComponent(q.trim())})`), {
    async: false,
    gfm: true,
  }) as string;
  // Admin-only preview of the admin's own content; still drop scripts and inline handlers.
  return html.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/\son[a-z]+="[^"]*"/gi, "");
}

export function PostEditor({
  type,
  post,
  categories,
  selectedCategories,
  media,
  canUpload = false,
  otherKeywords,
  siteUrl,
  settings,
  flash,
  products,
  tocDefault,
  revisions = 0,
  autosave,
}: {
  type: "post" | "page";
  post?: EditorPost;
  categories: Category[];
  selectedCategories: number[];
  media: MediaItem[];
  canUpload?: boolean;
  otherKeywords: string[];
  siteUrl: string;
  settings: { minScore: number; mode: "block" | "warn" };
  flash?: string;
  products: (ProductBoxData & { id: number })[];
  tocDefault: boolean;
  revisions?: number;
  autosave?: AutosaveData | null;
}) {
  const [state, formAction, pending] = useActionState<SaveState, FormData>(savePost, {});
  const [title, setTitle] = useState(post?.title ?? "");
  const [slug, setSlug] = useState(post?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!post);
  const [editingSlug, setEditingSlug] = useState(false);
  const [content, setContent] = useState(post?.content ?? "");
  const [excerpt, setExcerpt] = useState(post?.excerpt ?? "");
  const [image, setImage] = useState(post?.featuredImage ?? "");
  const [cats, setCats] = useState<number[]>(selectedCategories);
  const [seo, setSeo] = useState<SeoFields>({
    seoTitle: post?.seoTitle ?? "",
    seoDescription: post?.seoDescription ?? "",
    focusKeyword: post?.focusKeyword ?? "",
    secondaryKeywords: post?.secondaryKeywords ?? "",
    canonicalUrl: post?.canonicalUrl ?? "",
    robotsNoindex: post?.robotsNoindex ?? false,
  });
  const [view, setView] = useState<"text" | "preview">("text");
  const [picker, setPicker] = useState<null | "insert" | "featured" | "product" | "gallery">(null);
  const [tocMode, setTocMode] = useState<"default" | "show" | "hide">(post?.tocMode ?? "default");
  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const [dirty, setDirty] = useState(false);
  const [showFlash, setShowFlash] = useState(!!flash);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const status = state.status ?? (post?.status === "published" ? "published" : "draft");
  const isPublished = status === "published";
  const noun = type === "page" ? "Page" : "Post";

  // Typing in the title fills in the permalink until it's edited by hand, like WordPress before first save.
  const effectiveSlug = slugTouched ? slug : slugify(title);
  const touch = useCallback(() => setDirty(true), []);

  // After a successful save, clear the "unsaved changes" flag and the old flash notice.
  const [seenSave, setSeenSave] = useState(state.savedAt);
  if (state.savedAt !== seenSave) {
    setSeenSave(state.savedAt);
    setDirty(false);
    setShowFlash(false);
  }
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  /* ---------- Autosave ---------- */
  // Saved posts autosave to the server (a separate copy; the live post never changes).
  // New posts that haven't been saved yet keep a backup in this browser, like WordPress does.
  const backupKey = `wa-backup-new-${type}`;
  const [autosaveOffer, setAutosaveOffer] = useState<AutosaveData | null>(autosave ?? null);
  const [backupOffer, setBackupOffer] = useState<LocalBackup | null>(null);
  const [autosavedAt, setAutosavedAt] = useState<number | null>(null);
  const latest = useRef({ title, content, excerpt, seo });
  const changeTick = useRef(0);
  useEffect(() => {
    latest.current = { title, content, excerpt, seo };
    changeTick.current++;
  }, [title, content, excerpt, seo]);

  useEffect(() => {
    try {
      if (post) {
        // The post was just created from a new-post screen, so that screen's backup is no longer needed.
        if (flash) localStorage.removeItem(backupKey);
        return;
      }
      const raw = localStorage.getItem(backupKey);
      if (raw) {
        const b = JSON.parse(raw) as LocalBackup;
        // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser storage once after mount
        if (b && (b.title || b.content)) setBackupOffer(b);
      }
    } catch {}
  }, [post, flash, backupKey]);

  useEffect(() => {
    if (!dirty) return;
    let savedTick = -1;
    const timer = window.setInterval(async () => {
      if (savedTick === changeTick.current) return;
      savedTick = changeTick.current;
      const { title: t, content: c, excerpt: x, seo: s } = latest.current;
      if (!post) {
        try {
          const b: LocalBackup = { savedAt: Date.now(), title: t, content: c, excerpt: x, seoTitle: s.seoTitle, seoDescription: s.seoDescription, focusKeyword: s.focusKeyword };
          localStorage.setItem(backupKey, JSON.stringify(b));
          setAutosavedAt(b.savedAt);
        } catch {}
        return;
      }
      try {
        const r = await autosavePost({ id: post.id, title: t, content: c, excerpt: x, seoTitle: s.seoTitle, seoDescription: s.seoDescription, focusKeyword: s.focusKeyword });
        if (r.ok && r.at) setAutosavedAt(r.at);
      } catch {}
    }, AUTOSAVE_MS);
    return () => window.clearInterval(timer);
  }, [dirty, post, backupKey]);

  function applyVersion(v: Omit<AutosaveData, "savedAt">) {
    setTitle(v.title);
    setContent(v.content);
    setExcerpt(v.excerpt);
    setSeo((s) => ({ ...s, seoTitle: v.seoTitle, seoDescription: v.seoDescription, focusKeyword: v.focusKeyword }));
    setDirty(true);
  }

  const deferredContent = useDeferredValue(content);
  const result = useMemo(
    () =>
      analyzeSeo({
        title,
        slug: effectiveSlug,
        content: deferredContent,
        excerpt,
        featuredImage: image,
        ...seo,
        otherFocusKeywords: otherKeywords,
        siteHost: siteUrl,
      }),
    [title, effectiveSlug, deferredContent, excerpt, image, seo, otherKeywords, siteUrl],
  );
  const gated = type === "post" && settings.mode === "block" && result.score < settings.minScore;
  const words = useMemo(() => countWords(deferredContent.replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/[#>*_`|[\]()-]/g, " ")), [deferredContent]);

  function wrap(before: string, after = "", placeholder = "") {
    const ta = textRef.current;
    if (!ta) return;
    const { selectionStart: s, selectionEnd: e } = ta;
    const sel = content.slice(s, e) || placeholder;
    const next = content.slice(0, s) + before + sel + after + content.slice(e);
    setContent(next);
    touch();
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(s + before.length, s + before.length + sel.length);
    });
  }
  function linePrefix(prefix: string) {
    const ta = textRef.current;
    if (!ta) return;
    const { selectionStart: s, selectionEnd: e } = ta;
    const start = content.lastIndexOf("\n", s - 1) + 1;
    const block = content.slice(start, e).split("\n").map((l) => prefix + l.replace(/^(#{1,6} |> |- |\d+\. )/, "")).join("\n");
    setContent(content.slice(0, start) + block + content.slice(e));
    touch();
    requestAnimationFrame(() => ta.focus());
  }
  function insertAtCursor(text: string) {
    const ta = textRef.current;
    const pos = ta ? ta.selectionStart : content.length;
    const next = content.slice(0, pos) + text + content.slice(pos);
    setContent(next);
    touch();
    requestAnimationFrame(() => {
      ta?.focus();
      ta?.setSelectionRange(pos + text.length, pos + text.length);
    });
  }

  const publishedOn = post?.publishedAt ? dateFmt.format(post.publishedAt) : null;

  return (
    <form action={formAction} onChange={touch}>
      {post && <input type="hidden" name="id" value={post.id} />}
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="slug" value={effectiveSlug} />
      <input type="hidden" name="content" value={content} />
      <input type="hidden" name="featuredImage" value={image} />
      <input type="hidden" name="seoTitle" value={seo.seoTitle} />
      <input type="hidden" name="seoDescription" value={seo.seoDescription} />
      <input type="hidden" name="focusKeyword" value={seo.focusKeyword} />
      <input type="hidden" name="secondaryKeywords" value={seo.secondaryKeywords} />
      <input type="hidden" name="canonicalUrl" value={seo.canonicalUrl} />
      <input type="hidden" name="tocMode" value={tocMode} />
      {seo.robotsNoindex && <input type="hidden" name="robotsNoindex" value="on" />}

      <div className="wa-head">
        <h1 className="wa-h1">{post ? `Edit ${noun}` : `Add New ${noun}`}</h1>
        {post && <Link href={type === "page" ? "/admin/pages/new/" : "/admin/posts/new/"} className="wa-btn wa-page-action">Add New {noun}</Link>}
      </div>

      {showFlash && flash && (
        <div className="wa-notice wa-notice-success" role="status">
          <p>{flash} {isPublished && <a href={`/${post?.slug}/`} target="_blank" rel="noopener">View {noun.toLowerCase()}</a>}</p>
        </div>
      )}
      {state.message && !pending && (
        <div className="wa-notice wa-notice-success" role="status">
          <p>{state.message} {isPublished && <a href={`/${effectiveSlug}/`} target="_blank" rel="noopener">View {noun.toLowerCase()}</a>}</p>
        </div>
      )}
      {autosaveOffer && post && (
        <div className="wa-notice wa-notice-warning">
          <p>
            There is an autosave of this {noun.toLowerCase()} that is more recent than the version below ({dateFmt.format(autosaveOffer.savedAt)} UTC).{" "}
            <button type="button" className="wa-link-btn" onClick={() => { applyVersion(autosaveOffer); setAutosaveOffer(null); }}>Restore the autosave</button>
            {" · "}
            <Link href={`/admin/revisions/${post.id}/`}>Compare it first</Link>
            {" · "}
            <button type="button" className="wa-link-btn" onClick={() => { setAutosaveOffer(null); void discardAutosave(post.id); }}>Dismiss</button>
          </p>
          <p className="description" style={{ marginTop: 0 }}>Restoring fills in the editor. Nothing changes on the site until you save.</p>
        </div>
      )}
      {backupOffer && !post && (
        <div className="wa-notice wa-notice-warning">
          <p>
            The backup of an unsaved {noun.toLowerCase()} in this browser is different from the version below
            {backupOffer.title ? <> (“{backupOffer.title}”)</> : null}.{" "}
            <button type="button" className="wa-link-btn" onClick={() => { applyVersion(backupOffer); setBackupOffer(null); }}>Restore the backup</button>
            {" · "}
            <button type="button" className="wa-link-btn" onClick={() => { setBackupOffer(null); try { localStorage.removeItem(backupKey); } catch {} }}>Dismiss</button>
          </p>
        </div>
      )}
      {state.warning && !pending && <div className="wa-notice wa-notice-warning"><p>{state.warning}</p></div>}
      {state.error && !pending && (
        <div className="wa-notice wa-notice-error" role="alert">
          <p>{state.error}</p>
          {state.failing?.length ? <ul>{state.failing.map((f) => <li key={f}>{f}</li>)}</ul> : null}
        </div>
      )}

      <div className="wa-poststuff">
        <div style={{ minWidth: 0 }}>
          <label className="screen-reader-text" htmlFor="title">Add title</label>
          <input
            id="title"
            name="title"
            type="text"
            className="wa-title-input"
            placeholder="Add title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoComplete="off"
            required
          />
          <div className="wa-permalink">
            <strong>Permalink:</strong>
            {editingSlug ? (
              <>
                <span>{siteUrl}/</span>
                <input
                  type="text"
                  value={effectiveSlug}
                  aria-label="Permalink slug"
                  onChange={(e) => {
                    setSlug(e.target.value);
                    setSlugTouched(true);
                  }}
                />
                <span>/</span>
                <button
                  type="button"
                  className="wa-btn wa-btn-sm"
                  onClick={() => {
                    setSlug(slugify(effectiveSlug));
                    setSlugTouched(true);
                    setEditingSlug(false);
                  }}
                >
                  OK
                </button>
              </>
            ) : (
              <>
                {isPublished ? (
                  <a href={`/${effectiveSlug}/`} target="_blank" rel="noopener">{siteUrl}/<b>{effectiveSlug || "…"}</b>/</a>
                ) : (
                  <span>{siteUrl}/<b>{effectiveSlug || "…"}</b>/</span>
                )}
                <button type="button" className="wa-btn wa-btn-sm" onClick={() => setEditingSlug(true)}>Edit</button>
              </>
            )}
          </div>

          <div className="wa-editor-tools">
            <button type="button" className="wa-btn" onClick={() => setPicker("insert")}>
              <IconMedia /> Add Media
            </button>
            <div className="wa-editor-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={view === "preview"} className={view === "preview" ? "is-active" : ""} onClick={() => setView("preview")}>Preview</button>
              <button type="button" role="tab" aria-selected={view === "text"} className={view === "text" ? "is-active" : ""} onClick={() => setView("text")}>Text</button>
            </div>
          </div>
          <div className="wa-editor">
            {view === "text" ? (
              <>
                <div className="wa-quicktags" role="toolbar" aria-label="Formatting">
                  <button type="button" title="Bold" onClick={() => wrap("**", "**", "bold text")}><b>b</b></button>
                  <button type="button" title="Italic" onClick={() => wrap("_", "_", "italic text")}><i>i</i></button>
                  <button type="button" title="Link" onClick={() => {
                    const url = prompt("Link URL (use /slug/ for posts on this site)", "https://");
                    if (url) wrap("[", `](${url})`, "link text");
                  }}>link</button>
                  <button type="button" title="Heading 2" onClick={() => linePrefix("## ")}>H2</button>
                  <button type="button" title="Heading 3" onClick={() => linePrefix("### ")}>H3</button>
                  <button type="button" title="Quote" onClick={() => linePrefix("> ")}>b-quote</button>
                  <button type="button" title="Bulleted list" onClick={() => linePrefix("- ")}>ul</button>
                  <button type="button" title="Numbered list" onClick={() => linePrefix("1. ")}>ol</button>
                  <button type="button" title="Image" onClick={() => setPicker("insert")}>img</button>
                  <button type="button" title="Inline code" onClick={() => wrap("`", "`", "code")}>code</button>
                  <button type="button" title="Amazon product button" onClick={() => {
                    const name = prompt("Product name (searched on Amazon with your affiliate tag)");
                    if (name) insertAtCursor(`[Check price on Amazon](amazon:${name})`);
                  }}>amazon</button>
                  <button type="button" title="Affiliate product box" onClick={() => setPicker("product")}>product</button>
                  <button type="button" title="Image gallery" onClick={() => setPicker("gallery")}>gallery</button>
                  <button type="button" title="Two columns" onClick={() => insertAtCursor("\n\n[columns]\nLeft column text.\n[column]\nRight column text.\n[/columns]\n\n")}>columns</button>
                  <button type="button" title="Button" onClick={() => {
                    const label = prompt("Button text", "Check price on Amazon");
                    if (!label) return;
                    const url = prompt("Link (a page like /best-juicers/, a full https:// address, or amazon:Product Name)", "amazon:");
                    if (!url) return;
                    const style = url.startsWith("amazon:") ? "amazon" : "primary";
                    insertAtCursor(`\n\n[button url="${url.replace(/"/g, "")}" style="${style}" align="center"]${label.replace(/\[|\]/g, "")}[/button]\n\n`);
                  }}>button</button>
                  <button type="button" title="Table" onClick={() => insertAtCursor("\n| Column | Column |\n|---|---|\n| Cell | Cell |\n")}>table</button>
                </div>
                <label className="screen-reader-text" htmlFor="content">Content (Markdown)</label>
                <textarea
                  id="content"
                  ref={textRef}
                  className="wa-content-area"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  spellCheck
                />
              </>
            ) : (
              <div className="wa-preview">
                <ContentBlocks segments={splitShortcodes(content)} render={previewHtml} products={productMap} className="" />
              </div>
            )}
            <div className="wa-statusbar">
              <span>Word count: {words.toLocaleString()}</span>
              <span>
                {dirty
                  ? autosavedAt
                    ? `${post ? "Draft autosaved" : "Backed up in this browser"} at ${timeFmt.format(autosavedAt)}`
                    : "Unsaved changes"
                  : post
                    ? `Last edited ${dateFmt.format(post.updatedAt)} UTC`
                    : "Not saved yet"}
              </span>
            </div>
          </div>

          <div style={{ height: 20 }} />
          <SeoPanel
            fields={seo}
            onChange={(patch) => {
              setSeo((s) => ({ ...s, ...patch }));
              touch();
            }}
            result={result}
            title={title}
            slug={effectiveSlug}
            onSlug={(s) => {
              setSlug(s);
              setSlugTouched(true);
              touch();
            }}
            excerpt={excerpt}
            siteUrl={siteUrl}
            gate={{ ...settings, applies: type === "post" }}
          />

          <div className="wa-postbox">
            <h2 className="wa-postbox-h">Excerpt</h2>
            <div className="wa-postbox-in">
              <label className="screen-reader-text" htmlFor="excerpt">Excerpt</label>
              <textarea id="excerpt" name="excerpt" rows={3} className="large-text" value={excerpt} onChange={(e) => setExcerpt(e.target.value)} />
              <p className="description">Excerpts are the summaries shown under the title and on post cards. They&apos;re also the meta description when the SEO panel&apos;s is blank.</p>
            </div>
          </div>
        </div>

        <div style={{ minWidth: 0 }}>
          <div className="wa-postbox">
            <h2 className="wa-postbox-h">Publish</h2>
            <div className="wa-postbox-in">
              <div className="wa-pub-minor">
                {!isPublished ? (
                  <button className="wa-btn" name="intent" value="draft" disabled={pending}>Save Draft</button>
                ) : (
                  <button className="wa-btn" name="intent" value="draft" disabled={pending} title="Unpublish and save as a draft">Switch to Draft</button>
                )}
                <button type="button" className="wa-btn" onClick={() => { setView("preview"); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                  {isPublished ? "Preview Changes" : "Preview"}
                </button>
              </div>
              <div className="wa-pub-misc">
                <div className="wa-pub-row"><IconKey /> Status: <b>{isPublished ? "Published" : "Draft"}</b></div>
                <div className="wa-pub-row"><IconEye /> Visibility: <b>{seo.robotsNoindex ? "Public, noindex" : "Public"}</b></div>
                <div className="wa-pub-row"><IconCalendar /> {publishedOn ? <>Published on: <b>{publishedOn}</b></> : <>Publish <b>immediately</b></>}</div>
                {post && (
                  <div className="wa-pub-row">
                    <IconClock /> Revisions: <b>{revisions + (state.savedAt ? 1 : 0)}</b>{" "}
                    {revisions > 0 && <Link href={`/admin/revisions/${post.id}/`}>Browse</Link>}
                  </div>
                )}
                <div className="wa-pub-row">
                  <IconPin /> SEO: <SeoBadge score={seo.focusKeyword.trim() ? result.score : null} title="Live SEO score" />
                </div>
                {gated && (
                  <div className="wa-gate" style={{ marginTop: 4 }}>
                    {isPublished ? "Updating" : "Publishing"} needs an SEO score of {settings.minScore}+. <a href="#seo-panel">See what to fix</a>.
                  </div>
                )}
                {type === "post" && !gated && result.score < settings.minScore && (
                  <div className="wa-gate warn" style={{ marginTop: 4 }}>SEO score is below {settings.minScore}.</div>
                )}
              </div>
              <div className="wa-pub-major">
                {post ? (
                  <button
                    className="wa-link-delete"
                    formAction={trashFromEditor}
                    formNoValidate
                    onClick={(e) => {
                      if (!confirm(`Move this ${noun.toLowerCase()} to the Trash?`)) e.preventDefault();
                    }}
                  >
                    Move to Trash
                  </button>
                ) : <span />}
                <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {pending && <span className="wa-spinner" aria-label="Saving" />}
                  <button
                    className="wa-btn wa-btn-primary wa-btn-lg"
                    name="intent"
                    value={isPublished ? "update" : "publish"}
                    disabled={pending || gated}
                    title={gated ? `Raise the SEO score to ${settings.minScore} to ${isPublished ? "update" : "publish"}` : undefined}
                  >
                    {isPublished ? "Update" : "Publish"}
                  </button>
                </span>
              </div>
            </div>
          </div>

          {type === "post" && (
            <div className="wa-postbox">
              <h2 className="wa-postbox-h">Categories</h2>
              <div className="wa-postbox-in">
                <ul className="wa-cat-list">
                  {categories.map((c) => (
                    <li key={c.id} className={c.parentSlug ? "child" : undefined}>
                      <label className="wa-check">
                        <input
                          type="checkbox"
                          name="categories"
                          value={c.id}
                          checked={cats.includes(c.id)}
                          onChange={(e) => setCats((cs) => (e.target.checked ? [...cs, c.id] : cs.filter((x) => x !== c.id)))}
                        />
                        {c.name}
                      </label>
                    </li>
                  ))}
                </ul>
                <p style={{ marginBottom: 0 }}><Link href="/admin/categories/">+ Add New Category</Link></p>
              </div>
            </div>
          )}

          <div className="wa-postbox">
            <h2 className="wa-postbox-h">Table of Contents</h2>
            <div className="wa-postbox-in">
              <fieldset className="wa-stack">
                <legend className="screen-reader-text">Table of contents</legend>
                <label className="wa-check"><input type="radio" checked={tocMode === "default"} onChange={() => { setTocMode("default"); touch(); }} /> Site default ({tocDefault ? "on" : "off"})</label>
                <label className="wa-check"><input type="radio" checked={tocMode === "show"} onChange={() => { setTocMode("show"); touch(); }} /> Always show</label>
                <label className="wa-check"><input type="radio" checked={tocMode === "hide"} onChange={() => { setTocMode("hide"); touch(); }} /> Hide on this {noun.toLowerCase()}</label>
              </fieldset>
              <p className="description" style={{ marginBottom: 0 }}>Built from your H2 headings. <Link href="/admin/settings/?tab=reading">Table of contents settings</Link></p>
            </div>
          </div>

          <div className="wa-postbox">
            <h2 className="wa-postbox-h">Featured image</h2>
            <div className="wa-postbox-in">
              {image ? (
                <>
                  <button type="button" style={{ padding: 0, border: 0, background: "none", width: "100%" }} onClick={() => setPicker("featured")} title="Change featured image">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={image} alt="" className="wa-featured-img" />
                  </button>
                  <p className="description" style={{ marginTop: 0 }}>Click the image to edit or update</p>
                  <button type="button" className="wa-link-delete" onClick={() => { setImage(""); touch(); }}>Remove featured image</button>
                </>
              ) : (
                <button type="button" className="wa-link-btn" onClick={() => setPicker("featured")}>Set featured image</button>
              )}
            </div>
          </div>
        </div>
      </div>

      {picker === "product" && (
        <ProductPicker
          products={products}
          onClose={() => setPicker(null)}
          onInsert={(ids) => {
            setPicker(null);
            setView("text");
            insertAtCursor(`\n\n[product id="${ids.join(",")}"]\n\n`);
          }}
        />
      )}

      {picker === "gallery" && (
        <MediaModal
          media={media}
          canUpload={canUpload}
          title="Create gallery"
          button="Insert gallery"
          withAlt
          onClose={() => setPicker(null)}
          onSelectMany={(items) => {
            setPicker(null);
            setView("text");
            const cols = Math.min(4, Math.max(2, items.length >= 4 ? 4 : items.length));
            insertAtCursor(`\n\n[gallery columns="${cols}"]\n${items.map(({ item, alt }) => `![${alt.replace(/[[\]]/g, "")}](${item.src})`).join("\n")}\n[/gallery]\n\n`);
          }}
        />
      )}

      {picker && picker !== "product" && picker !== "gallery" && (
        <MediaModal
          media={media}
          canUpload={canUpload}
          title={picker === "featured" ? "Featured image" : "Add media"}
          button={picker === "featured" ? "Set featured image" : "Insert into post"}
          withAlt={picker === "insert"}
          onClose={() => setPicker(null)}
          onSelect={(m, alt) => {
            if (picker === "featured") {
              setImage(m.src);
              touch();
            } else {
              setView("text");
              insertAtCursor(`\n![${alt.replace(/[[\]]/g, "")}](${m.src})\n`);
            }
            setPicker(null);
          }}
        />
      )}
    </form>
  );
}
