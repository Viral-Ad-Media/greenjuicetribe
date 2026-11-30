import type { Metadata } from "next";
import { PostList } from "../_components/post-list";

export const metadata: Metadata = { title: "Posts" };

export default function PostsPage({ searchParams }: PageProps<"/admin/posts">) {
  return <PostList type="post" searchParams={searchParams} />;
}
