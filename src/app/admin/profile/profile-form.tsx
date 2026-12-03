"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function ProfileForm({ name, email, role }: { name: string; email: string; role: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function saveName(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const res = await authClient.updateUser({ name: String(new FormData(e.currentTarget).get("name") ?? "").trim() });
    setBusy(false);
    setMsg(res.error ? { kind: "error", text: res.error.message ?? "Couldn't save." } : { kind: "success", text: "Profile updated." });
    router.refresh();
  }

  async function savePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const next = String(f.get("new") ?? "");
    if (next !== String(f.get("confirm") ?? "")) return setMsg({ kind: "error", text: "The new passwords don't match." });
    setBusy(true);
    const res = await authClient.changePassword({ currentPassword: String(f.get("current") ?? ""), newPassword: next, revokeOtherSessions: true });
    setBusy(false);
    if (res.error) return setMsg({ kind: "error", text: res.error.message ?? "Couldn't change the password." });
    form.reset();
    setMsg({ kind: "success", text: "Password changed. You've been signed out on other devices." });
  }

  return (
    <>
      {msg && <div className={`wa-notice wa-notice-${msg.kind}`} role={msg.kind === "error" ? "alert" : "status"}><p>{msg.text}</p></div>}
      <h2 className="wa-h2">About you</h2>
      <form onSubmit={saveName} style={{ maxWidth: 520 }}>
        <div className="wa-form-field">
          <label htmlFor="pf-email">Email</label>
          <input id="pf-email" type="email" value={email} readOnly disabled style={{ width: "100%" }} />
        </div>
        <div className="wa-form-field">
          <label htmlFor="pf-role">Role</label>
          <input id="pf-role" type="text" value={role} readOnly disabled style={{ width: "100%" }} />
        </div>
        <div className="wa-form-field">
          <label htmlFor="pf-name">Display name</label>
          <input id="pf-name" name="name" type="text" defaultValue={name} required style={{ width: "100%" }} />
        </div>
        <button className="wa-btn wa-btn-primary" disabled={busy}>Update Profile</button>
      </form>

      <h2 className="wa-h2" style={{ marginTop: 32 }}>Account Management</h2>
      <form onSubmit={savePassword} style={{ maxWidth: 520 }}>
        <div className="wa-form-field">
          <label htmlFor="pf-cur">Current password</label>
          <input id="pf-cur" name="current" type="password" required autoComplete="current-password" style={{ width: "100%" }} />
        </div>
        <div className="wa-form-field">
          <label htmlFor="pf-new">New password</label>
          <input id="pf-new" name="new" type="password" required minLength={12} autoComplete="new-password" style={{ width: "100%" }} />
          <p className="description">At least 12 characters.</p>
        </div>
        <div className="wa-form-field">
          <label htmlFor="pf-confirm">Confirm new password</label>
          <input id="pf-confirm" name="confirm" type="password" required minLength={12} autoComplete="new-password" style={{ width: "100%" }} />
        </div>
        <button className="wa-btn" disabled={busy}>Set New Password</button>
      </form>
    </>
  );
}
