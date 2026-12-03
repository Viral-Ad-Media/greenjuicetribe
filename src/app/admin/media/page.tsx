import type { Metadata } from "next";
import { ne } from "drizzle-orm";
import { db } from "@/db";
import { posts } from "@/db/schema";
import { getMediaLibrary, canUpload } from "@/lib/media";
import { can } from "@/lib/auth";
import { requirePage } from "@/lib/permissions";
import { Notice } from "../_components/ui";
import { MediaLibrary } from "./library";

export const metadata: Metadata = { title: "Media Library" };

export default async function MediaPage() {
  const session = await requirePage("upload_files");
  const [rows, media] = await Promise.all([
    db.select({ title: posts.title, content: posts.content, featuredImage: posts.featuredImage }).from(posts).where(ne(posts.status, "trash")),
    getMediaLibrary(),
  ]);
  const usage: Record<string, string[]> = {};
  for (const m of media) {
    const used = rows.filter((r) => r.featuredImage === m.src || r.content.includes(m.src)).map((r) => r.title);
    if (used.length) usage[m.src] = used;
  }
  const uploads = canUpload();
  return (
    <>
      <div className="wa-head"><h1 className="wa-h1">Media Library</h1></div>
      {!uploads && (
        <Notice kind="warning">
          <p>Uploading is switched off because no file storage is connected. Connect a Vercel Blob store to this project (it adds <code>BLOB_READ_WRITE_TOKEN</code>) and redeploy to upload, edit and delete images here.</p>
        </Notice>
      )}
      <MediaLibrary media={media} usage={usage} canUpload={uploads} canDelete={can(session.role, "manage_categories")} />
    </>
  );
}
