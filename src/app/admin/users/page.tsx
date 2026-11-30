import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { getAdminSession, isAdminEmail } from "@/lib/auth";
import { Notice, wpDate } from "../_components/ui";

export const metadata: Metadata = { title: "Users" };

export default async function UsersPage() {
  const [rows, session] = await Promise.all([db.select().from(user).orderBy(asc(user.createdAt)), getAdminSession()]);
  return (
    <>
      <div className="wa-head"><h1 className="wa-h1">Users</h1></div>
      <Notice kind="info">
        <p>Only emails listed in the <code>ADMIN_EMAILS</code> environment variable (in Vercel) can create an account and sign in. To add someone, add their email there, then have them choose “Create the admin account” on the sign-in page.</p>
      </Notice>
      <ul className="wa-subsubsub">
        <li><span style={{ color: "#000", fontWeight: 600 }}>All <span className="count">({rows.length})</span></span></li>
        <li>Administrator <span className="count">({rows.filter((u) => isAdminEmail(u.email)).length})</span></li>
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
          {rows.map((u) => (
            <tr key={u.id}>
              <td>
                <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="wa-avatar" style={{ width: 32, height: 32, fontSize: 15 }}>{(u.name || u.email).charAt(0).toUpperCase()}</span>
                  <strong className="row-title">{u.email.split("@")[0]}</strong>
                  {session?.user.id === u.id && <span className="wa-muted">(you)</span>}
                </span>
              </td>
              <td className="hide-sm">{u.name}</td>
              <td><a href={`mailto:${u.email}`}>{u.email}</a></td>
              <td className="col-small">{isAdminEmail(u.email) ? "Administrator" : "None (no access)"}</td>
              <td className="col-date hide-sm">{wpDate(u.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
