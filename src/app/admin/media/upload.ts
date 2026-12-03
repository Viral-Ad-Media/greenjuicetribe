"use client";

import { registerMedia } from "./actions";

function imageSize(file: Blob): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve(null);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

/**
 * Uploads an image straight from the browser to Vercel Blob (up to 25 MB, no 4.5 MB function limit)
 * and adds it to the Media Library.
 */
export async function uploadImage(file: File, folder = "uploads", onProgress?: (pct: number) => void) {
  const { upload } = await import("@vercel/blob/client");
  const d = new Date();
  const path = `${folder}/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${file.name.replace(/[^\w.-]+/g, "-")}`;
  const [blob, size] = await Promise.all([
    upload(path, file, { access: "public", handleUploadUrl: "/api/admin/upload", onUploadProgress: (e) => onProgress?.(e.percentage) }),
    imageSize(file),
  ]);
  await registerMedia({ url: blob.url, name: file.name, bytes: file.size, width: size?.width, height: size?.height });
  return blob.url;
}
