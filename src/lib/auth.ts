import "server-only";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { AsyncLocalStorage } from "node:async_hooks";
import { headers } from "next/headers";
import { cache } from "react";
import { db, schema } from "@/db";
import { staff } from "@/db/schema";
import { sendEmail } from "@/lib/email";

/**
 * Only emails listed in ADMIN_EMAILS (comma-separated) can create an account.
 * This keeps the admin area closed even though sign-up is technically enabled.
 */
const adminEmails = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export function isAdminEmail(email: string | null | undefined) {
  return !!email && adminEmails.includes(email.toLowerCase());
}

export type Role = "administrator" | "editor" | "author";
export const ROLE_LABEL: Record<Role, string> = { administrator: "Administrator", editor: "Editor", author: "Author" };

/** Administrators come from ADMIN_EMAILS; editors and authors from Users → Add New (the staff table). */
export async function roleForEmail(email: string | null | undefined): Promise<Role | null> {
  if (!email) return null;
  if (isAdminEmail(email)) return "administrator";
  const [row] = await db.select({ role: staff.role }).from(staff).where(eq(staff.email, email.toLowerCase())).limit(1);
  return row?.role ?? null;
}

/**
 * What each role can do, modeled on WordPress:
 * - Administrator: everything.
 * - Editor: all posts and pages (anyone's), categories, products, media. No settings, design, users or tools.
 * - Author: writes, publishes and deletes their own posts, and uploads media.
 */
export type Capability =
  | "edit_posts" | "edit_others_posts" | "edit_pages" | "manage_categories" | "manage_products" | "upload_files" | "manage_options";

const CAPS: Record<Role, Capability[]> = {
  administrator: ["edit_posts", "edit_others_posts", "edit_pages", "manage_categories", "manage_products", "upload_files", "manage_options"],
  editor: ["edit_posts", "edit_others_posts", "edit_pages", "manage_categories", "manage_products", "upload_files"],
  author: ["edit_posts", "upload_files"],
};

export function can(role: Role | null | undefined, cap: Capability) {
  return !!role && CAPS[role].includes(cap);
}

// A password reset requested by an administrator ("Copy reset link") is captured here instead of emailed.
const resetCapture = new AsyncLocalStorage<{ url?: string }>();

// BETTER_AUTH_URL wins; on Vercel fall back to the production domain so sign-in still works.
const baseURL =
  process.env.BETTER_AUTH_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined);

export const auth = betterAuth({
  baseURL,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 12,
    resetPasswordTokenExpiresIn: 60 * 60 * 24, // one day
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, token }) => {
      const site = (baseURL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
      const url = `${site}/reset-password/?token=${encodeURIComponent(token)}`;
      const capture = resetCapture.getStore();
      if (capture) {
        capture.url = url;
        return;
      }
      await sendEmail({
        to: user.email,
        subject: "Reset your Green Juice Tribe password",
        text: `Someone asked to reset the password for ${user.email}.\n\nChoose a new password here (the link works for 24 hours):\n${url}\n\nIf this wasn't you, ignore this email and your password stays the same.`,
      });
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          if (!(await roleForEmail(user.email))) {
            throw new APIError("FORBIDDEN", { message: "Sign-ups are closed." });
          }
          return { data: user };
        },
      },
    },
  },
  plugins: [nextCookies()],
});

/** The signed-in administrator, editor or author with their role, or null. Cached per request. */
export const getStaffSession = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const role = await roleForEmail(session.user.email);
  if (!role) return null;
  return { ...session, role };
});

/** The signed-in administrator, or null. */
export async function getAdminSession() {
  const s = await getStaffSession();
  return s?.role === "administrator" ? s : null;
}

/** The signed-in user if their role has this capability, or null. */
export async function getSessionWith(cap: Capability) {
  const s = await getStaffSession();
  return s && can(s.role, cap) ? s : null;
}

/** Creates a password reset link without emailing it, for an administrator to pass on. */
export async function createResetLink(email: string) {
  const store: { url?: string } = {};
  await resetCapture.run(store, () => auth.api.requestPasswordReset({ body: { email } }));
  return store.url ?? null;
}
