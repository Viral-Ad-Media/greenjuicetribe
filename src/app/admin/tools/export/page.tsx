import type { Metadata } from "next";
import { requirePage } from "@/lib/permissions";

export const metadata: Metadata = { title: "Export" };

export default async function ExportPage() {
  await requirePage("manage_options");
  return (
    <>
      <div className="wa-head"><h1 className="wa-h1">Export</h1></div>
      <p>When you click the button below, the site creates a JSON file for you to save to your computer.</p>
      <p>It holds your posts, pages, categories, affiliate products, redirects, menus and widgets. Use it as a backup, or load it into another copy of this site with <strong>Tools › Import</strong>. Images aren&apos;t included; the file keeps their URLs.</p>
      <form method="get" action="/admin/tools/export/download/" className="wa-postbox" style={{ maxWidth: 560 }}>
        <div className="wa-postbox-in">
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ fontWeight: 600, fontSize: 14, marginBottom: 8 }}>Choose what to export</legend>
            <p style={{ margin: "6px 0" }}><label><input type="radio" name="content" value="all" defaultChecked /> All content</label></p>
            <p className="description" style={{ margin: "0 0 8px 24px" }}>Posts, pages, categories, products, redirects, menus and widgets.</p>
            <p style={{ margin: "6px 0" }}><label><input type="radio" name="content" value="post" /> Posts</label></p>
            <p style={{ margin: "6px 0" }}><label><input type="radio" name="content" value="page" /> Pages</label></p>
          </fieldset>
          <p style={{ marginBottom: 0 }}><button type="submit" className="wa-btn wa-btn-primary">Download Export File</button></p>
        </div>
      </form>
    </>
  );
}
