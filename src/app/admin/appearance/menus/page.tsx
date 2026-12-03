import type { Metadata } from "next";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { posts } from "@/db/schema";
import { categoryHref, getAllCategories, getMenusConfig } from "@/lib/content";
import { MenuEditor } from "./menu-editor";
import { requirePage } from "@/lib/permissions";

export const metadata: Metadata = { title: "Menus" };

export default async function MenusPage() {
  await requirePage("manage_options");
  const [config, rows, cats] = await Promise.all([
    getMenusConfig(),
    db.select({ slug: posts.slug, title: posts.title, type: posts.type }).from(posts).where(and(eq(posts.status, "published"))).orderBy(desc(posts.publishedAt)),
    getAllCategories(),
  ]);
  return (
    <>
      <div className="wa-head">
        <h1 className="wa-h1">Menus</h1>
      </div>
      <MenuEditor
        initial={config}
        sources={{
          pages: rows.filter((r) => r.type === "page").map((r) => ({ label: r.title, href: `/${r.slug}/` })),
          posts: rows.filter((r) => r.type === "post").map((r) => ({ label: r.title, href: `/${r.slug}/` })),
          categories: [{ label: "Blog", href: "/blog/" }, ...cats.map((c) => ({ label: c.name, href: categoryHref(c) }))],
        }}
      />
    </>
  );
}
