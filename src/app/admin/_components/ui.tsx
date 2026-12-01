import { scoreColor } from "@/lib/seo/analyze";

export function SeoBadge({ score, title }: { score: number | null; title?: string }) {
  if (score === null) return <span className="wa-score none" title={title}>N/A</span>;
  return (
    <span className={`wa-score ${scoreColor(score)}`} title={title ?? "SEO score"}>
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 13h3v4H3v-4zm5-4h3v8H8V9zm5-5h3v13h-3V4z" /></svg>
      {score} / 100
    </span>
  );
}

export function Notice({ kind = "success", children }: { kind?: "success" | "error" | "warning" | "info"; children: React.ReactNode }) {
  return (
    <div className={`wa-notice wa-notice-${kind}`} role={kind === "error" ? "alert" : "status"}>
      {children}
    </div>
  );
}

/** Shows ?message= and ?error= from redirects, like WordPress's "Post updated." notices. */
export async function FlashNotices({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  const msg = typeof q.message === "string" ? q.message : null;
  const err = typeof q.error === "string" ? q.error : null;
  return (
    <>
      {msg && <Notice><p>{msg}</p></Notice>}
      {err && <Notice kind="error"><p>{err}</p></Notice>}
    </>
  );
}

const dateFmt = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "UTC" });
const timeFmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });

/** "2026/09/03 at 12:00 pm", the way WordPress list tables show dates. */
export function wpDate(d: Date | null | undefined) {
  if (!d) return "—";
  const [m, day, y] = dateFmt.format(d).split("/");
  return `${y}/${m}/${day} at ${timeFmt.format(d).toLowerCase()}`;
}
