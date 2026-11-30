import type { Metadata } from "next";
import { ne } from "drizzle-orm";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { db } from "@/db";
import { posts } from "@/db/schema";
import { analyzeMany, getSeoSettings } from "@/lib/admin";
import { getAdminSession } from "@/lib/auth";
import { AdminShell } from "./_components/shell";
import "./admin.css";

export const metadata: Metadata = {
  title: { default: "Dashboard ‹ Green Juice Tribe", template: "%s ‹ Green Juice Tribe" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const session = await getAdminSession();
  if (!session) redirect("/sign-in/");

  // Badge on the "SEO Report" menu: published posts under the publishing threshold.
  const [rows, settings] = await Promise.all([db.select().from(posts).where(ne(posts.status, "trash")), getSeoSettings()]);
  const blogPosts = rows.filter((r) => r.type === "post");
  const scores = analyzeMany(blogPosts);
  const alerts = blogPosts.filter((p) => p.status === "published" && (scores.get(p.id)?.score ?? 0) < settings.minScore).length;

  return (
    <Suspense>
      <AdminShell user={{ name: session.user.name, email: session.user.email }} seoAlerts={alerts}>
        {children}
      </AdminShell>
    </Suspense>
  );
}
