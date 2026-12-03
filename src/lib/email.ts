import "server-only";

/**
 * Sends email through Resend's HTTP API when RESEND_API_KEY and EMAIL_FROM are set
 * (EMAIL_FROM must be an address on a domain verified in Resend). Returns false when email
 * isn't set up, so callers can fall back (password reset links can be copied by an administrator).
 */
export function emailConfigured() {
  return !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

export async function sendEmail({ to, subject, text, html }: { to: string; subject: string; text: string; html?: string }) {
  if (!emailConfigured()) return false;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text, html }),
  });
  if (!res.ok) {
    console.error("Email failed", res.status, await res.text().catch(() => ""));
    return false;
  }
  return true;
}
