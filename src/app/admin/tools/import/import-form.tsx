"use client";

import Link from "next/link";
import { useActionState } from "react";
import { importFile, type ImportState } from "./actions";

export function ImportForm() {
  const [state, action, pending] = useActionState<ImportState, FormData>(importFile, {});
  const r = state.report;
  return (
    <>
      {state.error && <div className="wa-notice wa-notice-error" role="alert"><p>{state.error}</p></div>}
      {r && (
        <div className="wa-notice wa-notice-success" role="status">
          <p><strong>Import finished from the {state.source}.</strong></p>
          <ul style={{ margin: "4px 0 8px 18px", listStyle: "disc" }}>
            <li>Posts and pages: {r.posts.created} added{r.posts.updated ? `, ${r.posts.updated} replaced` : ""}, {r.posts.skipped} skipped because the slug already exists</li>
            <li>Categories: {r.categories.created} added, {r.categories.skipped} already existed</li>
            {r.products.created + r.products.skipped > 0 && <li>Products: {r.products.created} added, {r.products.skipped} already existed</li>}
            {r.redirects.created + r.redirects.skipped > 0 && <li>Redirects: {r.redirects.created} added, {r.redirects.skipped} skipped</li>}
            {(r.menus || r.widgets) && <li>Replaced: {[r.menus && "menus", r.widgets && "widgets"].filter(Boolean).join(" and ")}</li>}
          </ul>
          {r.posts.drafted.length > 0 && (
            <>
              <p>These posts were saved as drafts because their SEO score is below the publishing minimum. Open them, fix the items in the SEO box, then publish:</p>
              <ul style={{ margin: "4px 0 8px 18px", listStyle: "disc" }}>{r.posts.drafted.map((t) => <li key={t}>{t}</li>)}</ul>
            </>
          )}
          <p><Link href="/admin/posts/">Go to Posts</Link></p>
        </div>
      )}
      <form action={action} className="wa-postbox" style={{ maxWidth: 640 }}>
        <div className="wa-postbox-in">
          <label className="wa-field-label" htmlFor="import-file">Choose a file from your computer (maximum size: 4 MB)</label>
          <input id="import-file" name="file" type="file" accept=".json,.xml,application/json,text/xml,application/xml" required />
          <p style={{ margin: "14px 0 6px" }}><label><input type="checkbox" name="overwrite" /> Replace posts and pages that already exist (matched by slug)</label></p>
          <p className="description" style={{ margin: "0 0 8px 24px" }}>Left unticked, existing posts are kept and those in the file are skipped.</p>
          <p style={{ margin: "6px 0" }}><label><input type="checkbox" name="chrome" /> Replace the header menu and widgets with the ones in the file</label></p>
          <p style={{ marginBottom: 0 }}><button type="submit" className="wa-btn wa-btn-primary" disabled={pending}>{pending ? "Importing…" : "Upload file and import"}</button></p>
        </div>
      </form>
    </>
  );
}
