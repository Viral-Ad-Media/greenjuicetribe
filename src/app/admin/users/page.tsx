import type { Metadata } from "next";
import Link from "next/link";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { staff, user } from "@/db/schema";
import { isAdminEmail } from "@/lib/auth";
import { emailConfigured } from "@/lib/email";
import { requirePage } from "@/lib/permissions";
import { FlashNotices, Notice, wpDate } from "../_components/ui";
import { changeRole } from "./actions";
import { ResetPasswordButton } from "./reset-button";

export const metadata: Metadata = { title: "Users" };

type Row = { key: string; email: string; name: string; role: "administrator" | "editor" | "author" | null; registered: Date | null; you: boolean };

export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  const session = await requirePage("manage_options");
  const q = await searchParams;
  const filter = typeof q.role === "string" ? q.role : "";
  const [accounts, roles] = await Promise.all([db.select().from(user).orderBy(asc(user.createdAt)), db.select().from(staff)]);
  const roleOf = new Map(roles.map((r) => [r.email, r.role]));
  const rows: Row[] = accounts.map((u) => ({
    key: u.id,
    email: u.email,
    name: u.name,
    role: isAdminEmail(u.email) ? "administrator" : (roleOf.get(u.email.toLowerCase()) ?? null),
    registered: u.createdAt,
    you: u.id === session.user.id,
  }));
  // People given a role who haven't created their account yet.
  for (const r of roles) if (!accounts.some((a) => a.email.toLowerCase() === r.email)) rows.push({ key: r.email, email: r.email, name: "", role: r.role, registered: null, you: false });
  const count = (role: string) => rows.filter((r) => r.role === role).length;
  const shown = filter ? rows.filter((r) => (filter === "none" ? !r.role : r.role === filter)) : rows;
  const emailReady = emailConfigured();

  const tab = (key: string, label: string, n: number) => (
    <li key={key}>
      <Link href={key ? `/admin/users/?role=${key}` : "/admin/users/"} className={filter === key ? "is-current" : undefined}>
        {label} <span className="count">({n})</span>
      </Link>
    </li>
  );

  return (
    <>
      <div className="wa-head">
        <h1 className="wa-h1">Users</h1>
        <Link href="/admin/users/new/" className="wa-btn wa-page-action">Add New User</Link>
      </div>
      <FlashNotices searchParams={searchParams} />
      {!emailReady && (
        <Notice kind="info">
          <p>
            Email isn&apos;t set up, so password resets give you a link to send yourself. To email them automatically, add <code>RESEND_API_KEY</code> and{" "}
            <code>EMAIL_FROM</code> in Vercel (see the README).
          </p>
        </Notice>
      )}
      <ul className="wa-subsubsub">
        {tab("", "All", rows.length)}
        {tab("administrator", "Administrator", count("administrator"))}
        {tab("editor", "Editor", count("editor"))}
        {tab("author", "Author", count("author"))}
        {rows.some((r) => !r.role) && tab("none", "No role", rows.filter((r) => !r.role).length)}
      </ul>
      <div className="wa-tablenav" />
      <table className="wa-table">
        <thead>
          <tr>
            <th scope="col">Username</th>
            <th scope="col" className="hide-sm">Name</th>
            <th scope="col">Email</th>
            <th scope="col" className="col-small">Role</th>
            <th scope="col" className="col-date hide-sm">Registered</th>
          </tr>
        </thead>
        <tbody>
          {shown.length === 0 && <tr className="no-items"><td colSpan={5}>No users found.</td></tr>}
          {shown.map((u) => (
            <tr key={u.key}>
              <td>
                <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="wa-avatar" style={{ width: 32, height: 32, fontSize: 15 }}>{(u.name || u.email).charAt(0).toUpperCase()}</span>
                  <span>
                    <strong className="row-title">{u.email.split("@")[0]}</strong>
                    {u.you && <span className="wa-muted"> (you)</span>}
                    {!u.registered && <span className="post-state"> — Invited</span>}
                    <span className="row-actions" style={{ display: "block" }}>
                      {u.you ? (
                        <span><Link href="/admin/profile/">Edit profile</Link></span>
                      ) : u.registered ? (
                        <span><ResetPasswordButton email={u.email} emailReady={emailReady} /></span>
                      ) : (
                        <span className="wa-muted">Waiting for them to create their account</span>
                      )}
                    </span>
                  </span>
                </span>
              </td>
              <td className="hide-sm">{u.name || "—"}</td>
              <td style={{ overflowWrap: "anywhere" }}><a href={`mailto:${u.email}`}>{u.email}</a></td>
              <td className="col-small">
                {u.role === "administrator" ? (
                  <span title="Set in ADMIN_EMAILS">Administrator</span>
                ) : (
                  <form action={changeRole} style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                    <input type="hidden" name="email" value={u.email} />
                    <label className="screen-reader-text" htmlFor={`role-${u.key}`}>Role for {u.email}</label>
                    <select id={`role-${u.key}`} name="role" defaultValue={u.role ?? "none"}>
                      <option value="editor">Editor</option>
                      <option value="author">Author</option>
                      <option value="none">No access</option>
                    </select>
                    <button className="wa-btn wa-btn-sm">Change</button>
                  </form>
                )}
              </td>
              <td className="col-date hide-sm">{u.registered ? wpDate(u.registered) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="wa-muted" style={{ fontSize: 12, maxWidth: 760 }}>
        <strong>Editors</strong> can write, edit and publish any post or page, and manage categories, products and media. <strong>Authors</strong> can write,
        publish and delete their own posts and upload media. Only administrators (the emails in <code>ADMIN_EMAILS</code>) can change settings, design,
        users and tools.
      </p>
    </>
  );
}
