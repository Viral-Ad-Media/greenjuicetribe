import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { editPath } from "@/lib/admin-paths";
import { diffLines, withContext } from "@/lib/diff";
import { canEditItem, requirePage } from "@/lib/permissions";
import { getPostFields, listRevisions, REVISION_FIELDS, sameFields, type RevisionFields } from "@/lib/revisions";
import { ConfirmButton } from "../../_components/check-all";
import { FlashNotices, wpDate } from "../../_components/ui";
import { restoreRevision } from "../actions";

export const metadata: Metadata = { title: "Revisions" };

function ago(d: Date) {
  const s = Math.max(1, Math.round((Date.now() - d.getTime()) / 1000));
  if (s < 60) return `${s} seconds ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} minute${m === 1 ? "" : "s"} ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const days = Math.round(h / 24);
  return `${days} days ago`;
}

function FieldDiff({ label, before, after }: { label: string; before: string; after: string }) {
  if (before === after) return null;
  const rows = withContext(diffLines(before, after));
  return (
    <div className="wa-diff">
      <h3 className="wa-diff-h">{label}</h3>
      <table className="wa-diff-table">
        <tbody>
          {rows.map((r, i) =>
            r.op === "skip" ? (
              <tr key={i} className="skip"><td className="sign" /><td>⋯ {r.count} unchanged line{r.count === 1 ? "" : "s"}</td></tr>
            ) : (
              <tr key={i} className={r.op}>
                <td className="sign" aria-label={r.op === "add" ? "Added" : r.op === "del" ? "Removed" : undefined}>{r.op === "add" ? "+" : r.op === "del" ? "−" : ""}</td>
                <td>{r.text || " "}</td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}

export default async function RevisionsPage({ params, searchParams }: PageProps<"/admin/revisions/[id]">) {
  const { id } = await params;
  const q = await searchParams;
  const session = await requirePage("edit_posts");
  const post = await getPostFields(Number(id));
  if (!post) notFound();
  if (!canEditItem(session, post)) notFound();
  const all = await listRevisions(post.id);
  const autosave = all.find((r) => r.kind === "autosave");
  const revisions = all.filter((r) => r.kind === "revision");
  const list = autosave ? [autosave, ...revisions] : revisions;
  const noun = post.type === "page" ? "page" : "post";

  // Default to the newest version that differs from what's live, which is the usual "undo".
  const selected =
    list.find((r) => String(r.id) === q.revision) ?? list.find((r) => !sameFields(r, post)) ?? list[0];
  const mode = q.compare === "previous" ? "previous" : "current";
  const idx = revisions.findIndex((r) => r.id === selected?.id);
  const previous: RevisionFields | null = selected?.kind === "revision" ? (revisions[idx + 1] ?? null) : revisions[0] ?? null;
  const base: RevisionFields | null = mode === "current" ? post : previous;
  const isCurrent = selected ? sameFields(selected, post) : true;

  const href = (rev: number, compare = mode) => `/admin/revisions/${post.id}/?revision=${rev}${compare === "previous" ? "&compare=previous" : ""}`;

  return (
    <>
      <div className="wa-head">
        <h1 className="wa-h1">Compare Revisions of “<Link href={editPath(post.type, post.id)}>{post.title}</Link>”</h1>
      </div>
      <p style={{ marginTop: 0 }}><Link href={editPath(post.type, post.id)}>← Go to editor</Link></p>
      <FlashNotices searchParams={searchParams} />

      {list.length === 0 ? (
        <div className="wa-postbox"><div className="wa-postbox-in"><p>No revisions yet. A revision is saved every time you save this {noun}.</p></div></div>
      ) : (
        <div className="wa-rev">
          <nav className="wa-rev-list" aria-label="Revisions">
            <p className="wa-rev-list-h">{revisions.length} revision{revisions.length === 1 ? "" : "s"}{autosave ? " + autosave" : ""}</p>
            <ol>
              {list.map((r) => {
                const current = sameFields(r, post) && r.kind === "revision" && r.id === revisions[0]?.id;
                return (
                  <li key={r.id}>
                    <Link href={href(r.id)} className={r.id === selected?.id ? "is-on" : undefined} aria-current={r.id === selected?.id ? "true" : undefined}>
                      <span className="wa-rev-when">{ago(r.createdAt)}</span>
                      <span className="wa-rev-meta">
                        {wpDate(r.createdAt)}
                        {r.author ? ` · ${r.author}` : ""}
                      </span>
                      {r.kind === "autosave" && <span className="wa-rev-tag">Autosave</span>}
                      {current && <span className="wa-rev-tag is-current">Current</span>}
                    </Link>
                  </li>
                );
              })}
            </ol>
          </nav>

          {selected && (
            <div className="wa-rev-main">
              <div className="wa-rev-bar">
                <div>
                  <strong>{selected.kind === "autosave" ? "Autosave" : "Revision"}</strong> by {selected.author || "an earlier editor"}, {ago(selected.createdAt)}
                  <span className="wa-muted"> ({wpDate(selected.createdAt)} UTC)</span>
                </div>
                {isCurrent ? (
                  <span className="wa-muted">This is the current version.</span>
                ) : (
                  <form action={restoreRevision}>
                    <input type="hidden" name="revision" value={selected.id} />
                    <ConfirmButton className="wa-btn wa-btn-primary" message={`Replace the ${noun}'s title, content, excerpt and SEO fields with this version? The current version stays in the list, so you can switch back.`}>
                      Restore This {selected.kind === "autosave" ? "Autosave" : "Revision"}
                    </ConfirmButton>
                  </form>
                )}
              </div>
              <div className="wa-rev-compare" role="group" aria-label="Compare with">
                Compare with:{" "}
                {mode === "current" ? <b>the current {noun}</b> : <Link href={href(selected.id, "current")}>the current {noun}</Link>}
                {" · "}
                {previous ? (
                  mode === "previous" ? <b>the version before it</b> : <Link href={href(selected.id, "previous")}>the version before it</Link>
                ) : (
                  <span className="wa-muted">the version before it (none)</span>
                )}
              </div>
              <div className="wa-diff-legend">
                <span className="del">− {mode === "current" ? `only in the current ${noun}` : "removed in this version"}</span>
                <span className="add">+ {mode === "current" ? "only in this version" : "added in this version"}</span>
              </div>
              {base && REVISION_FIELDS.every(({ key }) => (base[key] ?? "") === (selected[key] ?? "")) ? (
                <p className="wa-muted">No differences{mode === "current" ? ` from the current ${noun}` : ""}.</p>
              ) : (
                REVISION_FIELDS.map(({ key, label }) => (
                  <FieldDiff key={key} label={label} before={base?.[key] ?? ""} after={selected[key] ?? ""} />
                ))
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
