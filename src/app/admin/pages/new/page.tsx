import type { Metadata } from "next";
import { EditorPage } from "../../editor/editor-page";

export const metadata: Metadata = { title: "Add New Page" };

export default function NewPage() {
  return <EditorPage type="page" />;
}
