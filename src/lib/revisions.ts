import "server-only";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { postRevisions, posts } from "@/db/schema";

/** Like WP_POST_REVISIONS: how many saved versions to keep per post. The oldest are removed first. */
export const MAX_REVISIONS = 30;

export type RevisionFields = {
  title: string;
  content: string;
  excerpt: string;
  seoTitle: string | null;
  seoDescription: string | null;
  focusKeyword: string | null;
};

export const REVISION_FIELDS: { key: keyof RevisionFields; label: string }[] = [
  { key: "title", label: "Title" },
  { key: "content", label: "Content" },
  { key: "excerpt", label: "Excerpt" },
  { key: "seoTitle", label: "SEO title" },
  { key: "seoDescription", label: "Meta description" },
  { key: "focusKeyword", label: "Focus keyword" },
];

function pick(f: RevisionFields): RevisionFields {
  return {
    title: f.title,
    content: f.content,
    excerpt: f.excerpt,
    seoTitle: f.seoTitle,
    seoDescription: f.seoDescription,
    focusKeyword: f.focusKeyword,
  };
}

export function sameFields(a: RevisionFields, b: RevisionFields) {
  const norm = (v: string | null) => (v ?? "").replace(/\r\n/g, "\n");
  return REVISION_FIELDS.every(({ key }) => norm(a[key]) === norm(b[key]));
}

/**
 * Called on every save. Before the first saved revision of a post that existed before revisions
 * did, it also keeps the version being replaced, so the very first save can be undone too.
 */
export async function recordRevision(postId: number, before: RevisionFields | null, after: RevisionFields, author: string) {
  const [latest] = await db
    .select()
    .from(postRevisions)
    .where(and(eq(postRevisions.postId, postId), eq(postRevisions.kind, "revision")))
    .orderBy(desc(postRevisions.createdAt), desc(postRevisions.id))
    .limit(1);

  const rows: (RevisionFields & { postId: number; author: string; createdAt?: Date })[] = [];
  if (!latest && before && !sameFields(before, after)) {
    rows.push({ ...pick(before), postId, author: "", createdAt: new Date(Date.now() - 1000) });
  }
  if (!latest || !sameFields(latest, after)) rows.push({ ...pick(after), postId, author });
  if (rows.length) await db.insert(postRevisions).values(rows);

  // A real save replaces the autosave.
  await db.delete(postRevisions).where(and(eq(postRevisions.postId, postId), eq(postRevisions.kind, "autosave")));

  // Keep the newest MAX_REVISIONS.
  const old = await db
    .select({ id: postRevisions.id })
    .from(postRevisions)
    .where(and(eq(postRevisions.postId, postId), eq(postRevisions.kind, "revision")))
    .orderBy(desc(postRevisions.createdAt), desc(postRevisions.id))
    .offset(MAX_REVISIONS);
  if (old.length) await db.delete(postRevisions).where(inArray(postRevisions.id, old.map((r) => r.id)));
}

export async function saveAutosave(postId: number, fields: RevisionFields, author: string) {
  const [existing] = await db
    .select({ id: postRevisions.id })
    .from(postRevisions)
    .where(and(eq(postRevisions.postId, postId), eq(postRevisions.kind, "autosave")))
    .limit(1);
  if (existing) {
    await db.update(postRevisions).set({ ...pick(fields), author, createdAt: new Date() }).where(eq(postRevisions.id, existing.id));
  } else {
    await db.insert(postRevisions).values({ ...pick(fields), postId, kind: "autosave", author });
  }
}

/** The autosave, if it's newer than the post and differs from it (what WordPress offers to restore). */
export async function pendingAutosave(post: RevisionFields & { id: number; updatedAt: Date }) {
  const [a] = await db
    .select()
    .from(postRevisions)
    .where(and(eq(postRevisions.postId, post.id), eq(postRevisions.kind, "autosave")))
    .limit(1);
  if (!a || a.createdAt <= post.updatedAt || sameFields(a, post)) return null;
  return a;
}

export async function revisionCount(postId: number) {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(postRevisions)
    .where(and(eq(postRevisions.postId, postId), eq(postRevisions.kind, "revision")));
  return r?.n ?? 0;
}

export async function listRevisions(postId: number) {
  return db
    .select()
    .from(postRevisions)
    .where(eq(postRevisions.postId, postId))
    .orderBy(desc(postRevisions.createdAt), desc(postRevisions.id));
}

export async function getPostFields(postId: number) {
  const [p] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1);
  return p ?? null;
}
