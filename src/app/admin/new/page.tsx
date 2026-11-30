import { redirect } from "next/navigation";

export default function LegacyNew() {
  redirect("/admin/posts/new/");
}
