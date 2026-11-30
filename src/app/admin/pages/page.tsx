import type { Metadata } from "next";
import { PostList } from "../_components/post-list";

export const metadata: Metadata = { title: "Pages" };

export default function PagesPage({ searchParams }: PageProps<"/admin/pages">) {
  return <PostList type="page" searchParams={searchParams} />;
}
