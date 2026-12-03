import "server-only";
import { redirect } from "next/navigation";
import { can, getSessionWith, getStaffSession, type Capability } from "@/lib/auth";

export type StaffSession = NonNullable<Awaited<ReturnType<typeof getStaffSession>>>;

/** For admin pages: sends people without the capability to the dashboard with a notice. */
export async function requirePage(cap: Capability): Promise<StaffSession> {
  const s = await getStaffSession();
  if (!s) redirect("/sign-in/");
  if (!can(s.role, cap)) redirect(`/admin/?error=${encodeURIComponent("Sorry, you aren't allowed to open that screen. Ask an administrator if you need it.")}`);
  return s;
}

/** For server actions: throws without the capability. */
export async function requireAction(cap: Capability): Promise<StaffSession> {
  const s = await getSessionWith(cap);
  if (!s) throw new Error("Not authorized");
  return s;
}

/** Authors may only touch their own posts (and never pages); editors and administrators may touch any. */
export function canEditItem(s: StaffSession, item: { type: string; authorId: string | null }) {
  if (item.type === "page") return can(s.role, "edit_pages");
  if (can(s.role, "edit_others_posts")) return true;
  return can(s.role, "edit_posts") && item.authorId === s.user.id;
}
