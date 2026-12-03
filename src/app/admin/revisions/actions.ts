"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { postRevisions, posts } from "@/db/schema";
import { getSeoSettings, otherFocusKeywords, siteHost } from "@/lib/admin";
import { editPath } from "@/lib/admin-paths";
import { getSessionWith } from "@/lib/auth";
import { canEditItem } from "@/lib/permissions";
import { recordRevision, saveAutosave } from "@/lib/revisions";
import { analyzeSeo } from "@/lib/seo/analyze";

const str = (v: unknown) => (typeof v === "string" ? v : "");
const orNull = (v: unknown) => str(v).trim() || null;

/** Called by the editor about once a minute while there are unsaved changes. Never changes the live post. */
export async function autosavePost(input: {
  id: number;
  title: string;
  content: string;
  excerpt: string;
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
}): Promise<{ ok: boolean; at?: number }> {
  const session = await getSessionWith("edit_posts");
  if (!session) return { ok: false };
  const id = Number(input?.id);
  if (!id) return { ok: false };
  const [exists] = await db.select({ id: posts.id, type: posts.type, authorId: posts.authorId }).from(posts).where(eq(posts.id, id)).limit(1);
  if (!exists || !canEditItem(session, exists)) return { ok: false };
  await saveAutosave(
    id,
    {
      title: str(input.title).slice(0, 500),
      content: str(input.content),
      excerpt: str(input.excerpt),
      seoTitle: orNull(input.seoTitle),
      seoDescription: orNull(input.seoDescription),
      focusKeyword: orNull(input.focusKeyword),
    },
    session.user.name || session.user.email,
  );
  return { ok: true, at: Date.now() };
}

/** "Restore This Revision": copies a saved version back onto the post and records that as a new revision. */
export async function restoreRevision(form: FormData) {
  const session = await getSessionWith("edit_posts");
  if (!session) throw new Error("Not authorized");
  const revId = Number(form.get("revision"));
  const [rev] = await db.select().from(postRevisions).where(eq(postRevisions.id, revId)).limit(1);
  if (!rev) redirect("/admin/posts/");
  const [post] = await db.select().from(posts).where(eq(posts.id, rev.postId)).limit(1);
  if (!post) redirect("/admin/posts/");
  if (!canEditItem(session, post)) throw new Error("Not authorized");
  const back = `/admin/revisions/${post.id}/?revision=${rev.id}`;

  const restored = {
    title: rev.title,
    content: rev.content,
    excerpt: rev.excerpt,
    seoTitle: rev.seoTitle,
    seoDescription: rev.seoDescription,
    focusKeyword: rev.focusKeyword,
  };

  // The same SEO rule as the editor: a live blog post can't be rolled back below the publishing score.
  if (post.type === "post" && post.status === "published") {
    const settings = await getSeoSettings();
    const r = analyzeSeo({ ...post, ...restored, otherFocusKeywords: await otherFocusKeywords(post.id), siteHost });
    if (settings.mode === "block" && r.score < settings.minScore) {
      redirect(
        `${back}&error=${encodeURIComponent(`That version scores ${r.score}/100 for SEO and live posts need ${settings.minScore}. Switch the post to a draft first, or restore it in the editor and fix the SEO items.`)}`,
      );
    }
  }

  await db.update(posts).set({ ...restored, updatedAt: new Date() }).where(eq(posts.id, post.id));
  await recordRevision(post.id, post, restored, session.user.name || session.user.email);
  revalidatePath("/", "layout");
  redirect(`${editPath(post.type, post.id)}?message=${encodeURIComponent(`Restored the version from ${rev.createdAt.toUTCString().replace(" GMT", " UTC")}.`)}`);
}

/** Discards the autosave (the "Dismiss" link on the editor notice). */
export async function discardAutosave(postId: number) {
  const session = await getSessionWith("edit_posts");
  if (!session) return;
  const [p] = await db.select({ type: posts.type, authorId: posts.authorId }).from(posts).where(eq(posts.id, Number(postId))).limit(1);
  if (!p || !canEditItem(session, p)) return;
  await db.delete(postRevisions).where(and(eq(postRevisions.postId, Number(postId)), eq(postRevisions.kind, "autosave")));
}
