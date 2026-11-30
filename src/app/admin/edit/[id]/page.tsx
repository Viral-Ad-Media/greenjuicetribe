import { eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { posts } from "@/db/schema";
import { editPath } from "@/lib/admin-paths";

// Old edit URL. Sends you to /admin/posts/edit/<id>/ or /admin/pages/edit/<id>/.
export default async function LegacyEdit({ params }: PageProps<"/admin/edit/[id]">) {
  const id = Number((await params).id);
  const [row] = id ? await db.select({ type: posts.type }).from(posts).where(eq(posts.id, id)).limit(1) : [];
  if (!row) notFound();
  redirect(editPath(row.type, id));
}
