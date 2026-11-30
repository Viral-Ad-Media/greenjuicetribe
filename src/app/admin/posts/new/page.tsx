import type { Metadata } from "next";
import { EditorPage } from "../../editor/editor-page";

export const metadata: Metadata = { title: "Add New Post" };

export default function NewPost() {
  return <EditorPage type="post" />;
}
