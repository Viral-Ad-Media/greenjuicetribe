import "server-only";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { media } from "@/db/schema";
import staticMedia from "@/generated/media.json";

export type LibraryItem = { src: string; name: string; bytes: number; folder: string; id?: number; width?: number | null; height?: number | null; alt?: string };

const folderOf = (d: Date) => `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;

/** Uploaded files (newest first) followed by the files that shipped in public/uploads. */
export async function getMediaLibrary(): Promise<LibraryItem[]> {
  const rows = await db.select().from(media).orderBy(desc(media.createdAt));
  return [
    ...rows.map((r) => ({ id: r.id, src: r.url, name: r.name, bytes: r.bytes, folder: folderOf(r.createdAt), width: r.width, height: r.height, alt: r.alt })),
    ...staticMedia,
  ];
}

export const canUpload = () => !!process.env.BLOB_READ_WRITE_TOKEN;
