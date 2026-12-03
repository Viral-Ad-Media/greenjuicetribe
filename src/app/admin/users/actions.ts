"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { session as sessions, staff, user } from "@/db/schema";
import { auth, createResetLink, isAdminEmail } from "@/lib/auth";
import { emailConfigured } from "@/lib/email";
import { requireAction } from "@/lib/permissions";

const ROLES = ["editor", "author"] as const;
const back = (q: Record<string, string>) => `/admin/users/?${new URLSearchParams(q)}`;

export async function addUser(form: FormData) {
  await requireAction("manage_options");
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const role = ROLES.find((r) => r === form.get("role")) ?? "author";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect(`/admin/users/new/?error=${encodeURIComponent("Enter a valid email address.")}`);
  if (isAdminEmail(email)) redirect(`/admin/users/new/?error=${encodeURIComponent("That person is already an administrator (set in ADMIN_EMAILS).")}`);
  await db.insert(staff).values({ email, role }).onConflictDoUpdate({ target: staff.email, set: { role } });
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
  revalidatePath("/admin/users/");
  redirect(
    back({
      message: existing
        ? `${email} is now an ${role === "editor" ? "Editor" : "Author"}.`
        : `${email} can now create an account as an ${role === "editor" ? "Editor" : "Author"}. Send them to /sign-in/ and ask them to choose “Create an account”.`,
    }),
  );
}

export async function changeRole(form: FormData) {
  await requireAction("manage_options");
  const email = String(form.get("email") ?? "").toLowerCase();
  const role = String(form.get("role") ?? "");
  if (isAdminEmail(email)) redirect(back({ error: "Administrators are set in ADMIN_EMAILS and can't be changed here." }));
  if (role === "none") {
    await db.delete(staff).where(eq(staff.email, email));
    // Sign them out everywhere right away.
    const [u] = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
    if (u) await db.delete(sessions).where(eq(sessions.userId, u.id));
    revalidatePath("/admin/users/");
    redirect(back({ message: `${email} no longer has access. Their posts stay on the site.` }));
  }
  const r = ROLES.find((x) => x === role);
  if (!r) redirect(back({}));
  await db.insert(staff).values({ email, role: r }).onConflictDoUpdate({ target: staff.email, set: { role: r } });
  revalidatePath("/admin/users/");
  redirect(back({ message: `${email} is now an ${r === "editor" ? "Editor" : "Author"}.` }));
}

export type ResetState = { message?: string; link?: string; error?: string };

/** "Send password reset": emails the link when email is set up; otherwise returns it so the admin can pass it on. */
export async function resetPasswordFor(_: ResetState, form: FormData): Promise<ResetState> {
  await requireAction("manage_options");
  const email = String(form.get("email") ?? "").toLowerCase();
  const [u] = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
  if (!u) return { error: "That person hasn't created an account yet." };
  if (emailConfigured() && form.get("mode") !== "link") {
    await auth.api.requestPasswordReset({ body: { email } });
    return { message: `Password reset email sent to ${email}.` };
  }
  const link = await createResetLink(email);
  if (!link) return { error: "Couldn't create a reset link. Try again." };
  return { message: `Send this link to ${email}. It works once, for 24 hours.`, link };
}
