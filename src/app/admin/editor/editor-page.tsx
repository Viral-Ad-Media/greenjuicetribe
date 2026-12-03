import { and, eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { desc } from "drizzle-orm";
import { posts, products } from "@/db/schema";
import { getTocSettings } from "@/lib/content";
import { getSeoSettings, otherFocusKeywords, siteUrl } from "@/lib/admin";
import { pendingAutosave, revisionCount } from "@/lib/revisions";
import { canEditItem, requirePage } from "@/lib/permissions";
import { editPath } from "@/lib/admin-paths";
import { canUpload, getMediaLibrary } from "@/lib/media";
import { categoriesForEditor, categoryIdsFor } from "../_components/post-list";
import { PostEditor } from "./post-editor";

/** Server part of the Add New / Edit screens: loads the post and everything the editor needs. */
export async function EditorPage({ type, id, searchParams }: { type: "post" | "page"; id?: string; searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requirePage(type === "page" ? "edit_pages" : "edit_posts");
  const postId = id ? Number(id) : null;
  if (id && !postId) notFound();
  const [rows, categories, selected, settings, others, productRows, toc, media] = await Promise.all([
    postId ? db.select().from(posts).where(and(eq(posts.id, postId))).limit(1) : Promise.resolve([]),
    categoriesForEditor(),
    postId ? categoryIdsFor(postId) : Promise.resolve([] as number[]),
    getSeoSettings(),
    otherFocusKeywords(postId),
    db.select().from(products).orderBy(desc(products.updatedAt)),
    getTocSettings(),
    getMediaLibrary(),
  ]);
  const post = rows[0];
  if (postId && !post) notFound();
  if (post && post.type !== type) redirect(editPath(post.type, post.id));
  if (post && !canEditItem(session, post)) redirect(`/admin/posts/?error=${encodeURIComponent("Sorry, you can only edit your own posts.")}`);
  if (post?.status === "trash") redirect(`${type === "page" ? "/admin/pages/" : "/admin/posts/"}?post_status=trash&error=${encodeURIComponent("You can't edit an item in the Trash. Restore it first.")}`);
  const [revisions, autosave] = post ? await Promise.all([revisionCount(post.id), pendingAutosave(post)]) : [0, null];
  const q = searchParams ? await searchParams : {};
  const flash = typeof q.message === "string" ? q.message : undefined;

  return (
    <PostEditor
      key={post?.id ?? "new"}
      type={type}
      post={post}
      categories={categories}
      selectedCategories={selected}
      media={media}
      canUpload={canUpload()}
      otherKeywords={others}
      siteUrl={siteUrl}
      settings={settings}
      flash={flash}
      products={productRows}
      tocDefault={toc.enabled}
      revisions={revisions}
      autosave={
        autosave && {
          savedAt: autosave.createdAt,
          title: autosave.title,
          content: autosave.content,
          excerpt: autosave.excerpt,
          seoTitle: autosave.seoTitle ?? "",
          seoDescription: autosave.seoDescription ?? "",
          focusKeyword: autosave.focusKeyword ?? "",
        }
      }
    />
  );
}
