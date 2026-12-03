"use server";

import { del } from "@vercel/blob";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { media } from "@/db/schema";
import { requireAction } from "@/lib/permissions";

/** Records a file the browser just uploaded to Vercel Blob, so it shows in the Media Library. */
export async function registerMedia(input: { url: string; name: string; bytes: number; width?: number; height?: number; alt?: string }) {
  const s = await requireAction("upload_files");
  const url = String(input?.url ?? "");
  // Only URLs from this project's Blob store (the upload route issues the tokens).
  if (!/^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\//i.test(url)) throw new Error("Unexpected file URL");
  const int = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : null);
  const [row] = await db
    .insert(media)
    .values({
      url,
      name: String(input.name ?? "image").slice(0, 200),
      bytes: int(input.bytes) ?? 0,
      width: int(input.width),
      height: int(input.height),
      alt: String(input.alt ?? "").slice(0, 300),
      uploadedBy: s.user.name || s.user.email,
    })
    .onConflictDoNothing()
    .returning();
  revalidatePath("/admin/media/");
  return row ?? null;
}

export async function updateMediaAlt(id: number, alt: string) {
  await requireAction("upload_files");
  await db.update(media).set({ alt: String(alt).slice(0, 300) }).where(eq(media.id, Number(id)));
}

/** Deletes an uploaded file. Files that shipped with the site (public/uploads) can't be deleted here. */
export async function deleteMedia(id: number) {
  await requireAction("manage_categories"); // editors and administrators, like WordPress's delete_others_posts
  const [row] = await db.select().from(media).where(eq(media.id, Number(id))).limit(1);
  if (!row) return { ok: false };
  try {
    await del(row.url);
  } catch {}
  await db.delete(media).where(eq(media.id, row.id));
  revalidatePath("/admin/media/");
  return { ok: true };
}
