import type { Metadata } from "next";
import { EditorPage } from "../../../editor/editor-page";

export const metadata: Metadata = { title: "Edit Post" };

export default async function EditPost({ params, searchParams }: PageProps<"/admin/posts/edit/[id]">) {
  const { id } = await params;
  return <EditorPage type="post" id={id} searchParams={searchParams} />;
}
