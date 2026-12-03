"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function LostPasswordForm({ emailReady }: { emailReady: boolean }) {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = "mt-1 w-full rounded-xl border border-leaf-200 bg-white px-3 py-2.5 outline-none focus:border-leaf-500 focus:ring-2 focus:ring-leaf-200";

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const email = String(new FormData(e.currentTarget).get("email"));
    const res = await authClient.requestPasswordReset({ email });
    setBusy(false);
    // The same message whether or not the account exists, so the form can't be used to find accounts.
    if (res.error && res.error.status !== 404) setError(res.error.message ?? "Something went wrong. Try again.");
    else setSent(true);
  }

  return (
    <main className="flex flex-1 items-center justify-center bg-leaf-50 px-4 py-16">
      <div className="w-full max-w-sm rounded-3xl bg-white p-8 shadow-sm ring-1 ring-leaf-100">
        <Image src="/uploads/2022/10/Green-Juice-02.png" alt="Green Juice" width={160} height={55} className="mx-auto h-10 w-auto" />
        <h1 className="mt-6 text-center font-display text-2xl font-black">Lost your password?</h1>
        {!emailReady ? (
          <p className="mt-4 text-sm leading-relaxed text-ink/80">
            Ask an administrator for a password reset link. They can create one from <strong>Users</strong> in the admin.
          </p>
        ) : sent ? (
          <p className="mt-4 rounded-lg bg-leaf-50 p-3 text-sm text-leaf-800" role="status">
            If that email has an account, a reset link is on its way. It works for 24 hours. Check your spam folder if it doesn&apos;t arrive in a few minutes.
          </p>
        ) : (
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <p className="text-sm text-ink/80">Enter your email and we&apos;ll send you a link to choose a new password.</p>
            <label className="block text-sm font-semibold">
              Email
              <input name="email" type="email" required className={input} autoComplete="email" />
            </label>
            {error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
            <button disabled={busy} className="w-full rounded-full bg-leaf-600 py-2.5 font-semibold text-white transition hover:bg-leaf-700 disabled:opacity-60">
              {busy ? "Please wait…" : "Get New Password"}
            </button>
          </form>
        )}
        <p className="mt-4 text-center text-sm"><Link href="/sign-in/" className="text-leaf-700 hover:underline">← Back to sign in</Link></p>
      </div>
    </main>
  );
}
