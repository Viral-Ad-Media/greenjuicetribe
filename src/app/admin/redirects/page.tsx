import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, posts, redirects } from "@/db/schema";
import { siteUrl } from "@/lib/admin";
import { categoryHref } from "@/lib/content";
import { CheckAll, ConfirmButton } from "../_components/check-all";
import { FlashNotices, wpDate } from "../_components/ui";
import { deleteRedirects, saveRedirect } from "./actions";
import { requirePage } from "@/lib/permissions";

export const metadata: Metadata = { title: "Redirects" };

const BUILT_IN = new Set(["/", "/blog/"]);

export default async function RedirectsPage({ searchParams }: PageProps<"/admin/redirects">) {
  await requirePage("manage_options");
  const q = await searchParams;
  const s = typeof q.s === "string" ? q.s.trim().toLowerCase() : "";
  const editId = Number(q.edit) || null;
  const [rows, live, cats] = await Promise.all([
    db.select().from(redirects).orderBy(desc(redirects.updatedAt)),
    db.select({ slug: posts.slug, title: posts.title, type: posts.type }).from(posts).where(eq(posts.status, "published")),
    db.select().from(categories),
  ]);
  const internal = new Map<string, string>([["/", "Home"], ["/blog/", "Blog"]]);
  for (const p of live) internal.set(`/${p.slug}/`, p.title);
  for (const c of cats) internal.set(categoryHref(c), `Category: ${c.name}`);

  const editing = editId ? rows.find((r) => r.id === editId) : undefined;
  const draft = {
    source: typeof q.source === "string" ? q.source : (editing?.source ?? ""),
    destination: typeof q.destination === "string" ? q.destination : (editing?.destination ?? ""),
  };
  const shown = s ? rows.filter((r) => r.source.includes(s) || r.destination.toLowerCase().includes(s) || r.note.toLowerCase().includes(s)) : rows;

  function destWarning(dest: string) {
    if (/^https?:\/\//.test(dest)) return null;
    const path = dest.split("?")[0];
    return internal.has(path) || BUILT_IN.has(path) ? null : "No published page at this address";
  }

  return (
    <>
      <div className="wa-head">
        <h1 className="wa-h1">Redirects</h1>
        {s && <span className="wa-subtitle">Search results for: <strong>{s}</strong></span>}
      </div>
      <FlashNotices searchParams={searchParams} />
      <p className="wa-muted" style={{ maxWidth: 760 }}>
        Send visitors and search engines from an old URL to a new one. Use <strong>Permanent (301)</strong> when a page has moved for good, so its
        rankings carry over. Changing a published post&apos;s permalink adds a redirect here automatically.
      </p>

      <div className="wa-col-wrap">
        <div>
          <div>
            <h2 className="wa-h2" style={{ marginTop: 8 }}>{editing ? "Edit Redirect" : "Add New Redirect"}</h2>
            <form action={saveRedirect} key={editing?.id ?? "new"}>
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <div className="wa-form-field">
                <label htmlFor="rd-source">Old URL</label>
                <input id="rd-source" name="source" type="text" defaultValue={draft.source} placeholder="/old-post/" required autoComplete="off" />
                <p className="description">A path on {siteUrl.replace(/^https?:\/\//, "")}, like <code>/old-post/</code> or <code>/2022/10/07/post-name/</code>.</p>
              </div>
              <div className="wa-form-field">
                <label htmlFor="rd-dest">Redirect to</label>
                <input id="rd-dest" name="destination" type="text" list="rd-pages" defaultValue={draft.destination} placeholder="/new-post/" required autoComplete="off" />
                <datalist id="rd-pages">
                  {[...internal].map(([path, title]) => <option key={path} value={path}>{title}</option>)}
                </datalist>
                <p className="description">Start typing to pick a post, page or category, or paste a full https:// address.</p>
              </div>
              <fieldset className="wa-form-field wa-stack">
                <legend>Type</legend>
                <label className="wa-check"><input type="radio" name="permanent" value="1" defaultChecked={editing ? editing.permanent : true} /> Permanent (301): moved for good</label>
                <label className="wa-check"><input type="radio" name="permanent" value="0" defaultChecked={editing ? !editing.permanent : false} /> Temporary (302): coming back later</label>
              </fieldset>
              <div className="wa-form-field">
                <label htmlFor="rd-note">Note <span className="wa-muted">(optional)</span></label>
                <input id="rd-note" name="note" type="text" defaultValue={editing?.note ?? ""} maxLength={200} />
              </div>
              <p style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <button className="wa-btn wa-btn-primary">{editing ? "Update Redirect" : "Add Redirect"}</button>
                {editing && <Link href="/admin/redirects/">Cancel</Link>}
              </p>
            </form>
          </div>
        </div>

        <div>
          <div className="wa-tablenav">
            <div className="wa-tablenav-left">
              <label className="screen-reader-text" htmlFor="rd-action">Select bulk action</label>
              <select id="rd-action" name="action" form="wa-redirects" defaultValue="-1">
                <option value="-1">Bulk actions</option>
                <option value="delete">Delete</option>
              </select>
              <ConfirmButton className="wa-btn" form="wa-redirects" message="Delete the selected redirects? Their old URLs will show “not found”.">Apply</ConfirmButton>
            </div>
            <form method="get" action="/admin/redirects/" className="wa-search" role="search">
              <label className="screen-reader-text" htmlFor="rd-search">Search redirects</label>
              <input type="search" id="rd-search" name="s" defaultValue={s} />
              <button className="wa-btn">Search Redirects</button>
            </form>
          </div>
          <form id="wa-redirects" action={deleteRedirects}>
            <table className="wa-table">
              <thead>
                <tr>
                  <td className="check-column"><CheckAll form="wa-redirects" /></td>
                  <th scope="col">Old URL</th>
                  <th scope="col">Redirects to</th>
                  <th scope="col" className="col-small hide-sm">Type</th>
                  <th scope="col" className="col-small hide-sm">Modified</th>
                </tr>
              </thead>
              <tbody>
                {shown.length === 0 && (
                  <tr className="no-items"><td colSpan={5}>{s ? "No redirects found." : "No redirects yet."}</td></tr>
                )}
                {shown.map((r) => {
                  const warn = destWarning(r.destination);
                  const shadows = internal.has(r.source);
                  return (
                    <tr key={r.id}>
                      <th scope="row" className="check-column">
                        <label className="screen-reader-text" htmlFor={`rd-${r.id}`}>Select {r.source}</label>
                        <input id={`rd-${r.id}`} type="checkbox" name="ids" value={r.id} />
                      </th>
                      <td>
                        <strong><Link href={`/admin/redirects/?edit=${r.id}`} className="row-title" style={{ overflowWrap: "anywhere" }}>{r.source}</Link></strong>
                        {r.note && <div className="wa-muted" style={{ fontSize: 12 }}>{r.note}</div>}
                        {shadows && <div className="wa-gate warn" style={{ marginTop: 4 }}>A published page lives at this URL. The redirect takes over.</div>}
                        <div className="row-actions">
                          <span><Link href={`/admin/redirects/?edit=${r.id}`}>Edit</Link></span>
                          <span><a href={r.source} target="_blank" rel="noopener">Test</a></span>
                          <span className="delete"><ConfirmButton name="delete" value={r.id} message={`Delete the redirect from ${r.source}?`}>Delete</ConfirmButton></span>
                        </div>
                      </td>
                      <td style={{ overflowWrap: "anywhere" }}>
                        {r.destination}
                        {internal.get(r.destination.split("?")[0]) && <div className="wa-muted" style={{ fontSize: 12 }}>{internal.get(r.destination.split("?")[0])}</div>}
                        {warn && <div className="wa-gate warn" style={{ marginTop: 4 }}>{warn}</div>}
                      </td>
                      <td className="hide-sm">{r.permanent ? "301" : "302"}</td>
                      <td className="hide-sm">{wpDate(r.updatedAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </form>
          <p className="wa-muted" style={{ fontSize: 12 }}>
            Built in: old WordPress addresses such as <code>/category/…/</code>, <code>/feed/</code> and <code>/wp-admin/</code> already redirect, so they don&apos;t need entries here.
          </p>
        </div>
      </div>
    </>
  );
}
