import type { Metadata } from "next";
import { ROLE_LABEL } from "@/lib/auth";
import { requirePage } from "@/lib/permissions";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const s = await requirePage("edit_posts");
  return (
    <>
      <div className="wa-head"><h1 className="wa-h1">Profile</h1></div>
      <ProfileForm name={s.user.name} email={s.user.email} role={ROLE_LABEL[s.role]} />
    </>
  );
}
