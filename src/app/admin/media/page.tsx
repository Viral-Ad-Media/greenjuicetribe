import type { Metadata } from "next";
import { ne } from "drizzle-orm";
import { db } from "@/db";
import { posts } from "@/db/schema";
import media from "@/generated/media.json";
import { Notice } from "../_components/ui";
import { MediaLibrary } from "./library";

export const metadata: Metadata = { title: "Media Library" };

export default async function MediaPage() {
  const rows = await db.select({ title: posts.title, content: posts.content, featuredImage: posts.featuredImage }).from(posts).where(ne(posts.status, "trash"));
  const usage: Record<string, string[]> = {};
  for (const m of media) {
    const used = rows.filter((r) => r.featuredImage === m.src || r.content.includes(m.src)).map((r) => r.title);
    if (used.length) usage[m.src] = used;
  }
  return (
    <>
      <div className="wa-head"><h1 className="wa-h1">Media Library</h1></div>
      <Notice kind="info">
        <p>These are the images in <code>public/uploads/</code>. Click one to copy its URL, or use <strong>Add Media</strong> in the post editor to insert it. Uploading new files from here is coming in a later update.</p>
      </Notice>
      <MediaLibrary media={media} usage={usage} />
    </>
  );
}
