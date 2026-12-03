"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { categories, postCategories, posts, redirects } from "@/db/schema";
import { getSeoSettings, otherFocusKeywords, setOption, siteHost } from "@/lib/admin";
import { can } from "@/lib/auth";
import { canEditItem, requireAction } from "@/lib/permissions";
import { editPath, listPath } from "@/lib/admin-paths";
import { redirectOldSlug } from "@/lib/redirects";
import { recordRevision, type RevisionFields } from "@/lib/revisions";
import { analyzeSeo, parseKeywords, slugify } from "@/lib/seo/analyze";



const RESERVED = new Set(["admin", "api", "blog", "sign-in", "sitemap.xml", "robots.txt", "uploads", "_next"]);


/* ---------- Save from the editor ---------- */

export type SaveState = {
  error?: string;
  /** Failing SEO checks, shown under the error when the score gate blocks publishing. */
  failing?: string[];
  ok?: boolean;
  message?: string;
  warning?: string;
  status?: "draft" | "published";
  savedAt?: number;
};

export async function savePost(prev: SaveState, form: FormData): Promise<SaveState> {
  const session = await requireAction("edit_posts");

  const id = Number(form.get("id")) || null;
  const intent = String(form.get("intent") ?? "draft"); // "draft" | "publish" | "update"
  const type = form.get("type") === "page" ? ("page" as const) : ("post" as const);
  if (type === "page" && !can(session.role, "edit_pages")) return { error: "Sorry, your role can't edit pages." };
  const title = String(form.get("title") ?? "").trim();
  const slug = slugify(String(form.get("slug") ?? "") || title);
  if (!title) return { error: "Please add a title." };
  if (!slug || RESERVED.has(slug)) return { error: "Please choose a different permalink (slug)." };

  const [clash] = await db.select({ id: posts.id }).from(posts).where(eq(posts.slug, slug)).limit(1);
  if (clash && clash.id !== id) return { error: `Another post or page already uses the permalink “/${slug}/”.` };

  let current: (RevisionFields & { status: string; publishedAt: Date | null; slug: string; type: string; authorId: string | null }) | undefined;
  if (id) {
    [current] = await db
      .select({
        status: posts.status, publishedAt: posts.publishedAt, slug: posts.slug, type: posts.type, authorId: posts.authorId,
        title: posts.title, content: posts.content, excerpt: posts.excerpt,
        seoTitle: posts.seoTitle, seoDescription: posts.seoDescription, focusKeyword: posts.focusKeyword,
      })
      .from(posts)
      .where(eq(posts.id, id))
      .limit(1);
    if (!current) return { error: "This item no longer exists." };
    if (!canEditItem(session, current)) return { error: "Sorry, you can only edit your own posts." };
  }

  const status: "draft" | "published" =
    intent === "publish" ? "published" : intent === "update" ? (current?.status === "published" ? "published" : "draft") : "draft";

  const values = {
    title,
    slug,
    type,
    status,
    excerpt: String(form.get("excerpt") ?? "").trim(),
    // Browsers send form text with CRLF line endings; store plain LF so versions compare cleanly.
    content: String(form.get("content") ?? "").replace(/\r\n/g, "\n"),
    featuredImage: String(form.get("featuredImage") ?? "").trim() || null,
    seoTitle: String(form.get("seoTitle") ?? "").trim() || null,
    seoDescription: String(form.get("seoDescription") ?? "").trim() || null,
    focusKeyword: String(form.get("focusKeyword") ?? "").trim() || null,
    secondaryKeywords: parseKeywords(String(form.get("secondaryKeywords") ?? "")).join(", "),
    canonicalUrl: String(form.get("canonicalUrl") ?? "").trim() || null,
    robotsNoindex: form.get("robotsNoindex") === "on",
    tocMode: (["show", "hide"].includes(String(form.get("tocMode"))) ? String(form.get("tocMode")) : "default") as "default" | "show" | "hide",
    updatedAt: new Date(),
  };

  let warning: string | undefined;
  // The SEO gate: blog posts need a high score before they go live.
  if (type === "post" && status === "published") {
    const settings = await getSeoSettings();
    const result = analyzeSeo({ ...values, otherFocusKeywords: await otherFocusKeywords(id), siteHost });
    if (result.score < settings.minScore) {
      const failing = result.checks.filter((c) => c.status !== "pass").sort((a, b) => b.weight - b.earned - (a.weight - a.earned)).map((c) => c.message);
      const msg = `The SEO score is ${result.score}/100. Posts need at least ${settings.minScore} to be published.`;
      if (settings.mode === "block") {
        return { error: `${msg} ${current?.status === "published" ? "Your changes weren't saved, so the live post is unchanged." : "Nothing was published."} Fix the items below, or save it as a draft.`, failing: failing.slice(0, 8) };
      }
      warning = `${msg} It was published anyway because the SEO rule is set to “warn only”.`;
    }
  }

  const categoryIds = form.getAll("categories").map(Number).filter(Boolean);

  let postId: number;
  if (id && current) {
    await db
      .update(posts)
      .set({ ...values, publishedAt: current.publishedAt ?? (status === "published" ? new Date() : null) })
      .where(eq(posts.id, id));
    postId = id;
    if (current.slug !== slug) {
      revalidatePath(`/${current.slug}/`);
      // Like Rank Math: when a live post's permalink changes, send the old URL to the new one.
      if (current.status === "published") await redirectOldSlug(current.slug, slug);
    }
  } else {
    [{ id: postId }] = await db
      .insert(posts)
      .values({ ...values, authorId: session.user.id, publishedAt: status === "published" ? new Date() : null })
      .returning({ id: posts.id });
  }

  if (type === "post") {
    await db.delete(postCategories).where(eq(postCategories.postId, postId));
    if (categoryIds.length) await db.insert(postCategories).values(categoryIds.map((categoryId) => ({ postId, categoryId })));
  }

  await recordRevision(postId, current ?? null, values, session.user.name || session.user.email);
  // A live post at this URL replaces any redirect that was set up for it.
  if (status === "published") await db.delete(redirects).where(eq(redirects.source, `/${slug}/`));

  revalidatePath("/", "layout");
  const noun = type === "page" ? "Page" : "Post";
  const message =
    intent === "publish" ? `${noun} published.` : intent === "update" && status === "published" ? `${noun} updated.` : `${noun} draft updated.`;
  if (!id) redirect(`${editPath(type, postId)}?message=${encodeURIComponent(message)}`);
  return { ok: true, message, warning, status, savedAt: Date.now() };
}

/* ---------- Trash / restore / delete (row actions and bulk actions) ---------- */

export async function listAction(form: FormData) {
  const session = await requireAction("edit_posts");
  const back = String(form.get("back") || "/admin/posts/");
  const safeBack = back.startsWith("/admin/") ? back : "/admin/posts/";
  // A row action button sends "trash:12"; the bulk form sends action + checked ids.
  const row = String(form.get("row") ?? "");
  let action = String(form.get("action") ?? "");
  let ids = form.getAll("ids").map(Number).filter(Boolean);
  if (row) {
    const [a, i] = row.split(":");
    action = a;
    ids = [Number(i)].filter(Boolean);
  }
  if (!ids.length || !action || action === "-1") redirect(safeBack);

  // Authors can only act on their own posts; anything else in the selection is skipped.
  const owned = await db.select({ id: posts.id, type: posts.type, authorId: posts.authorId }).from(posts).where(inArray(posts.id, ids));
  const allowed = owned.filter((r) => canEditItem(session, r)).map((r) => r.id);
  const skipped = ids.length - allowed.length;
  ids = allowed;
  if (!ids.length) {
    const url = new URL(safeBack, "http://x");
    url.searchParams.set("error", "Sorry, you can only change your own posts.");
    redirect(url.pathname + url.search);
  }

  let message = "";
  if (action === "trash") {
    await db.update(posts).set({ status: "trash", updatedAt: new Date() }).where(inArray(posts.id, ids));
    message = `${ids.length} item${ids.length === 1 ? "" : "s"} moved to the Trash.`;
  } else if (action === "restore") {
    await db.update(posts).set({ status: "draft", updatedAt: new Date() }).where(and(inArray(posts.id, ids), eq(posts.status, "trash")));
    message = `${ids.length} item${ids.length === 1 ? "" : "s"} restored from the Trash as draft${ids.length === 1 ? "" : "s"}.`;
  } else if (action === "delete") {
    await db.delete(posts).where(and(inArray(posts.id, ids), eq(posts.status, "trash")));
    message = `${ids.length} item${ids.length === 1 ? "" : "s"} permanently deleted.`;
  } else if (action === "draft") {
    await db.update(posts).set({ status: "draft", updatedAt: new Date() }).where(inArray(posts.id, ids));
    message = `${ids.length} item${ids.length === 1 ? "" : "s"} switched to draft.`;
  } else if (action === "add_cat" || action === "remove_cat" || action === "set_cat") {
    // Bulk category edits (WordPress's Bulk Edit → Categories).
    const catId = Number(form.get("bulk_cat"));
    const [c] = catId ? await db.select().from(categories).where(eq(categories.id, catId)).limit(1) : [];
    if (!c) {
      const url = new URL(safeBack, "http://x");
      url.searchParams.set("error", "Choose a category next to the Bulk actions menu, then Apply.");
      redirect(url.pathname + url.search);
    }
    const postIds = owned.filter((r) => r.type === "post" && ids.includes(r.id)).map((r) => r.id);
    if (action === "remove_cat") {
      await db.delete(postCategories).where(and(inArray(postCategories.postId, postIds), eq(postCategories.categoryId, c.id)));
      message = `Removed “${c.name}” from ${postIds.length} post${postIds.length === 1 ? "" : "s"}.`;
    } else {
      if (action === "set_cat") await db.delete(postCategories).where(inArray(postCategories.postId, postIds));
      if (postIds.length) await db.insert(postCategories).values(postIds.map((postId) => ({ postId, categoryId: c.id }))).onConflictDoNothing();
      message = action === "set_cat"
        ? `${postIds.length} post${postIds.length === 1 ? " is" : "s are"} now only in “${c.name}”.`
        : `Added ${postIds.length} post${postIds.length === 1 ? "" : "s"} to “${c.name}”.`;
    }
  }
  if (skipped) message += ` ${skipped} item${skipped === 1 ? " was" : "s were"} skipped because ${skipped === 1 ? "it isn't" : "they aren't"} yours.`;
  revalidatePath("/", "layout");
  const url = new URL(safeBack, "http://x");
  url.searchParams.set("message", message);
  redirect(url.pathname + url.search);
}

export async function trashFromEditor(form: FormData) {
  const session = await requireAction("edit_posts");
  const id = Number(form.get("id"));
  const type = form.get("type") === "page" ? "page" : "post";
  const [item] = id ? await db.select({ type: posts.type, authorId: posts.authorId }).from(posts).where(eq(posts.id, id)).limit(1) : [];
  if (!item || !canEditItem(session, item)) throw new Error("Not authorized");
  if (id) await db.update(posts).set({ status: "trash", updatedAt: new Date() }).where(eq(posts.id, id));
  revalidatePath("/", "layout");
  redirect(`${listPath(type)}?message=${encodeURIComponent("1 item moved to the Trash.")}`);
}

/* ---------- Dashboard: Quick Draft ---------- */

export async function quickDraft(form: FormData) {
  const session = await requireAction("edit_posts");
  const title = String(form.get("title") ?? "").trim();
  const content = String(form.get("content") ?? "");
  if (!title && !content.trim()) redirect("/admin/");
  let base = slugify(title || "draft") || "draft";
  if (RESERVED.has(base)) base = `${base}-post`;
  let slug = base;
  for (let n = 2; ; n++) {
    const [row] = await db.select({ id: posts.id }).from(posts).where(eq(posts.slug, slug)).limit(1);
    if (!row) break;
    slug = `${base}-${n}`;
  }
  await db.insert(posts).values({ title: title || "(no title)", slug, content, type: "post", status: "draft", authorId: session.user.id });
  revalidatePath("/admin/");
  redirect(`/admin/?message=${encodeURIComponent("Draft saved.")}`);
}

/* ---------- Categories ---------- */

export async function saveCategory(form: FormData) {
  await requireAction("manage_categories");
  const id = Number(form.get("id")) || null;
  const name = String(form.get("name") ?? "").trim();
  const slug = slugify(String(form.get("slug") ?? "") || name);
  const description = String(form.get("description") ?? "").trim();
  const parent = String(form.get("parent") ?? "");
  const back = id ? `/admin/categories/?edit=${id}` : "/admin/categories/";
  if (!name || !slug) redirect(`${back}${back.includes("?") ? "&" : "?"}error=${encodeURIComponent("A name is required.")}`);
  const [clash] = await db.select({ id: categories.id }).from(categories).where(eq(categories.slug, slug)).limit(1);
  const [clashPost] = await db.select({ id: posts.id }).from(posts).where(eq(posts.slug, slug)).limit(1);
  if ((clash && clash.id !== id) || clashPost || RESERVED.has(slug)) {
    redirect(`${back}${back.includes("?") ? "&" : "?"}error=${encodeURIComponent(`The slug “${slug}” is already in use.`)}`);
  }
  const parentSlug = parent && parent !== slug ? parent : null;
  if (id) {
    await db.update(categories).set({ name, slug, description, parentSlug }).where(eq(categories.id, id));
  } else {
    const all = await db.select({ sortOrder: categories.sortOrder }).from(categories);
    const sortOrder = all.reduce((m, c) => Math.max(m, c.sortOrder), 0) + 1;
    await db.insert(categories).values({ name, slug, description, parentSlug, sortOrder });
  }
  revalidatePath("/", "layout");
  redirect(`/admin/categories/?message=${encodeURIComponent(id ? "Category updated." : "Category added.")}`);
}

export async function deleteCategories(form: FormData) {
  await requireAction("manage_categories");
  const row = String(form.get("row") ?? "");
  const ids = row ? [Number(row)] : form.getAll("ids").map(Number).filter(Boolean);
  if (form.get("action") !== "delete" && !row) redirect("/admin/categories/");
  if (ids.length) {
    const rows = await db.select({ slug: categories.slug }).from(categories).where(inArray(categories.id, ids));
    await db.delete(categories).where(inArray(categories.id, ids));
    // Children of a deleted category move up to the top level, like WordPress.
    for (const r of rows) await db.update(categories).set({ parentSlug: null }).where(eq(categories.parentSlug, r.slug));
  }
  revalidatePath("/", "layout");
  redirect(`/admin/categories/?message=${encodeURIComponent(`${ids.length} categor${ids.length === 1 ? "y" : "ies"} deleted.`)}`);
}

/* ---------- Settings ---------- */

export async function saveSeoSettings(form: FormData) {
  await requireAction("manage_options");
  const n = Math.round(Number(form.get("minScore")));
  const min = Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 80;
  await setOption("seo_min_publish_score", String(min));
  await setOption("seo_publish_mode", form.get("mode") === "warn" ? "warn" : "block");
  revalidatePath("/admin/", "layout");
  redirect(`/admin/settings/?tab=seo&message=${encodeURIComponent("Settings saved.")}`);
}

export async function saveReadingSettings(form: FormData) {
  await requireAction("manage_options");
  const min = Math.round(Number(form.get("minHeadings")));
  await setOption("toc_enabled", form.get("enabled") === "on" ? "1" : "0");
  await setOption("toc_title", String(form.get("title") ?? "").trim().slice(0, 60) || "In this article");
  await setOption("toc_min_headings", String(Number.isFinite(min) ? Math.max(1, Math.min(20, min)) : 3));
  await setOption("toc_include_h3", form.get("includeH3") === "on" ? "1" : "0");
  await setOption("toc_collapsed", form.get("collapsed") === "on" ? "1" : "0");
  revalidatePath("/", "layout");
  redirect(`/admin/settings/?tab=reading&message=${encodeURIComponent("Settings saved.")}`);
}
