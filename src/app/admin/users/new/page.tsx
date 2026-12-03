import type { Metadata } from "next";
import Link from "next/link";
import { requirePage } from "@/lib/permissions";
import { FlashNotices } from "../../_components/ui";
import { addUser } from "../actions";

export const metadata: Metadata = { title: "Add New User" };

export default async function AddUserPage({ searchParams }: PageProps<"/admin/users/new">) {
  await requirePage("manage_options");
  return (
    <>
      <div className="wa-head"><h1 className="wa-h1">Add New User</h1></div>
      <FlashNotices searchParams={searchParams} />
      <p style={{ maxWidth: 640 }}>
        Give someone a role, then send them to <code>/sign-in/</code> to create their account with this email. Nobody else can sign up.
      </p>
      <form action={addUser} style={{ maxWidth: 520 }}>
        <div className="wa-form-field">
          <label htmlFor="nu-email">Email <span className="wa-muted">(required)</span></label>
          <input id="nu-email" name="email" type="email" required style={{ width: "100%" }} autoComplete="off" />
        </div>
        <fieldset className="wa-form-field wa-stack">
          <legend>Role</legend>
          <label className="wa-check"><input type="radio" name="role" value="author" defaultChecked /> <span><strong>Author</strong>: writes and publishes their own posts</span></label>
          <label className="wa-check"><input type="radio" name="role" value="editor" /> <span><strong>Editor</strong>: manages all posts, pages, categories and products</span></label>
        </fieldset>
        <p className="description">Administrators are set with the <code>ADMIN_EMAILS</code> setting in Vercel.</p>
        <p style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <button className="wa-btn wa-btn-primary">Add New User</button>
          <Link href="/admin/users/">Cancel</Link>
        </p>
      </form>
    </>
  );
}
