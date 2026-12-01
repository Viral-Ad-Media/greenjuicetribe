import type { Metadata } from "next";
import { EditorPage } from "../../../editor/editor-page";

export const metadata: Metadata = { title: "Edit Page" };

export default async function EditPage({ params, searchParams }: PageProps<"/admin/pages/edit/[id]">) {
  const { id } = await params;
  return <EditorPage type="page" id={id} searchParams={searchParams} />;
}
