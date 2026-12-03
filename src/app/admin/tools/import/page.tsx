import type { Metadata } from "next";
import { requirePage } from "@/lib/permissions";
import { ImportForm } from "./import-form";

export const metadata: Metadata = { title: "Import" };

export default async function ImportPage() {
  await requirePage("manage_options");
  return (
    <>
      <div className="wa-head"><h1 className="wa-h1">Import</h1></div>
      <p>Bring in content from another site. Two kinds of file work here:</p>
      <ul style={{ margin: "0 0 14px 18px", listStyle: "disc" }}>
        <li><strong>An export file from this admin</strong> (Tools › Export, a <code>.json</code> file). It brings posts, pages, categories, affiliate products, redirects, menus and widgets.</li>
        <li><strong>A WordPress export</strong> (in WordPress, Tools › Export, a <code>.xml</code> file). It brings posts, pages and categories, with Rank Math or Yoast SEO titles, descriptions and focus keywords.</li>
      </ul>
      <p className="description">Published posts still go through the SEO check. Any that score below the minimum come in as drafts. Images aren&apos;t copied; links to <code>/wp-content/uploads/</code> on the old site are pointed at <code>/uploads/</code> here.</p>
      <ImportForm />
    </>
  );
}
