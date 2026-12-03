import type { Metadata } from "next";
import { PostList } from "../_components/post-list";
import { requirePage } from "@/lib/permissions";

export const metadata: Metadata = { title: "Pages" };

export default async function PagesPage({ searchParams }: PageProps<"/admin/pages">) {
  await requirePage("edit_pages");
  return <PostList type="page" searchParams={searchParams} />;
}
