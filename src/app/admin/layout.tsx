import type { Metadata } from "next";
import { ne } from "drizzle-orm";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { db } from "@/db";
import { posts } from "@/db/schema";
import { analyzeMany, getSeoSettings } from "@/lib/admin";
import { can, getStaffSession, ROLE_LABEL, type Capability } from "@/lib/auth";
import { AdminShell } from "./_components/shell";
import "./admin.css";

export const metadata: Metadata = {
  title: { default: "Dashboard ‹ Green Juice Tribe", template: "%s ‹ Green Juice Tribe" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const session = await getStaffSession();
  if (!session) redirect("/sign-in/");
  const caps = (["edit_posts", "edit_others_posts", "edit_pages", "manage_categories", "manage_products", "upload_files", "manage_options"] as Capability[]).filter((c) => can(session.role, c));

  // Badge on the "SEO Report" menu: published posts under the publishing threshold.
  const [rows, settings] = await Promise.all([db.select().from(posts).where(ne(posts.status, "trash")), getSeoSettings()]);
  const blogPosts = rows.filter((r) => r.type === "post");
  const scores = analyzeMany(blogPosts);
  const alerts = blogPosts.filter((p) => p.status === "published" && (scores.get(p.id)?.score ?? 0) < settings.minScore).length;

  return (
    <Suspense>
      <AdminShell user={{ name: session.user.name, email: session.user.email, role: ROLE_LABEL[session.role] }} caps={caps} seoAlerts={alerts}>
        {children}
      </AdminShell>
    </Suspense>
  );
}
