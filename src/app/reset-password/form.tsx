"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = "mt-1 w-full rounded-xl border border-leaf-200 bg-white px-3 py-2.5 outline-none focus:border-leaf-500 focus:ring-2 focus:ring-leaf-200";

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const pw = String(f.get("password"));
    if (pw !== String(f.get("confirm"))) return setError("The passwords don't match.");
    setBusy(true);
    setError(null);
    const res = await authClient.resetPassword({ newPassword: pw, token });
    setBusy(false);
    if (res.error) setError(res.error.code === "INVALID_TOKEN" ? "This link has expired or was already used. Ask for a new one." : (res.error.message ?? "Something went wrong."));
    else setDone(true);
  }

  return (
    <main className="flex flex-1 items-center justify-center bg-leaf-50 px-4 py-16">
      <div className="w-full max-w-sm rounded-3xl bg-white p-8 shadow-sm ring-1 ring-leaf-100">
        <Image src="/uploads/2022/10/Green-Juice-02.png" alt="Green Juice" width={160} height={55} className="mx-auto h-10 w-auto" />
        <h1 className="mt-6 text-center font-display text-2xl font-black">Choose a new password</h1>
        {!token ? (
          <p className="mt-4 text-sm text-ink/80">This link is missing its code. Open the full link from your email, or <Link href="/lost-password/" className="text-leaf-700 underline">ask for a new one</Link>.</p>
        ) : done ? (
          <p className="mt-4 rounded-lg bg-leaf-50 p-3 text-sm text-leaf-800" role="status">
            Your password has been changed. <Link href="/sign-in/" className="font-semibold underline">Sign in</Link>
          </p>
        ) : (
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <label className="block text-sm font-semibold">
              New password
              <input name="password" type="password" required minLength={12} className={input} autoComplete="new-password" />
              <span className="mt-1 block text-xs font-normal text-ink/60">At least 12 characters.</span>
            </label>
            <label className="block text-sm font-semibold">
              Confirm new password
              <input name="confirm" type="password" required minLength={12} className={input} autoComplete="new-password" />
            </label>
            {error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
            <button disabled={busy} className="w-full rounded-full bg-leaf-600 py-2.5 font-semibold text-white transition hover:bg-leaf-700 disabled:opacity-60">
              {busy ? "Please wait…" : "Save Password"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
