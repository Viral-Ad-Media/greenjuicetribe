import type { Metadata } from "next";
import { EditorPage } from "../../../editor/editor-page";
import { requirePage } from "@/lib/permissions";

export const metadata: Metadata = { title: "Edit Page" };

export default async function EditPage({ params, searchParams }: PageProps<"/admin/pages/edit/[id]">) {
  await requirePage("edit_pages");
  const { id } = await params;
  return <EditorPage type="page" id={id} searchParams={searchParams} />;
}
