import type { Metadata } from "next";
import { EditorPage } from "../../editor/editor-page";
import { requirePage } from "@/lib/permissions";

export const metadata: Metadata = { title: "Add New Page" };

export default async function NewPage() {
  await requirePage("edit_pages");
  return <EditorPage type="page" />;
}
