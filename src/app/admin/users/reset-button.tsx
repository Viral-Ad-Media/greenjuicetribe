"use client";

import { useActionState, useState } from "react";
import { resetPasswordFor, type ResetState } from "./actions";

/** Row action that emails a reset link, or (without email set up) shows one to copy. */
export function ResetPasswordButton({ email, emailReady }: { email: string; emailReady: boolean }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(resetPasswordFor, {});
  const [copied, setCopied] = useState(false);
  return (
    <form action={action} style={{ display: "inline" }}>
      <input type="hidden" name="email" value={email} />
      <button name="mode" value={emailReady ? "email" : "link"} disabled={pending}>
        {pending ? "Working…" : emailReady ? "Send password reset" : "Get password reset link"}
      </button>
      {emailReady && <> | <button name="mode" value="link" disabled={pending}>Copy reset link</button></>}
      {state.error && <div className="wa-gate" style={{ marginTop: 4 }}>{state.error}</div>}
      {state.message && (
        <div className="wa-reset-box">
          <div>{state.message}</div>
          {state.link && (
            <div style={{ display: "flex", gap: 4, marginTop: 4 }}>
              <input type="text" readOnly value={state.link} onFocus={(e) => e.currentTarget.select()} style={{ flex: 1, minWidth: 0 }} aria-label="Password reset link" />
              <button type="button" className="wa-btn" onClick={() => { navigator.clipboard?.writeText(state.link!); setCopied(true); }}>{copied ? "Copied!" : "Copy"}</button>
            </div>
          )}
        </div>
      )}
    </form>
  );
}
