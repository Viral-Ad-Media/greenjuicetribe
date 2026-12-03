import type { Metadata } from "next";
import Link from "next/link";
import { getSeoSettings, siteUrl } from "@/lib/admin";
import { getTocSettings } from "@/lib/content";
import { saveReadingSettings, saveSeoSettings } from "../actions";
import { FlashNotices } from "../_components/ui";
import { requirePage } from "@/lib/permissions";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: PageProps<"/admin/settings">) {
  await requirePage("manage_options");
  const q = await searchParams;
  const tab = q.tab === "seo" ? "seo" : q.tab === "reading" ? "reading" : "general";
  const [seo, toc] = await Promise.all([getSeoSettings(), getTocSettings()]);
  const heading = { general: "General Settings", reading: "Reading Settings", seo: "SEO Settings" }[tab];

  return (
    <>
      <div className="wa-head"><h1 className="wa-h1">{heading}</h1></div>
      <FlashNotices searchParams={searchParams} />
      <ul className="wa-subsubsub">
        <li><Link href="/admin/settings/" className={tab === "general" ? "is-current" : undefined}>General</Link></li>
        <li><Link href="/admin/settings/?tab=reading" className={tab === "reading" ? "is-current" : undefined}>Reading</Link></li>
        <li><Link href="/admin/settings/?tab=seo" className={tab === "seo" ? "is-current" : undefined}>SEO</Link></li>
      </ul>

      {tab === "general" ? (
        <table className="wa-form-table" role="presentation">
          <tbody>
            <tr>
              <th scope="row">Site Title</th>
              <td><input type="text" className="regular-text" value="Green Juice Tribe" readOnly /></td>
            </tr>
            <tr>
              <th scope="row">Site Address (URL)</th>
              <td>
                <input type="url" className="regular-text" value={siteUrl} readOnly />
                <p className="description">Set by the <code>NEXT_PUBLIC_SITE_URL</code> environment variable in Vercel.</p>
              </td>
            </tr>
            <tr>
              <th scope="row">Administration Email Addresses</th>
              <td>
                <p className="description" style={{ marginTop: 0 }}>Set by the <code>ADMIN_EMAILS</code> environment variable in Vercel. See <Link href="/admin/users/">Users</Link>.</p>
              </td>
            </tr>
            <tr>
              <th scope="row">Permalink structure</th>
              <td>
                <code>{siteUrl}/sample-post/</code>
                <p className="description">Post name, with a trailing slash, the same as the old WordPress site so links and rankings carry over.</p>
              </td>
            </tr>
          </tbody>
        </table>
      ) : tab === "reading" ? (
        <form action={saveReadingSettings}>
          <h2 className="wa-h2">Table of contents</h2>
          <p className="wa-muted" style={{ maxWidth: 720 }}>
            A numbered list of the article&apos;s headings. On wide screens it sits beside the article and stays in view while
            reading, highlighting the current section. On phones it&apos;s a box at the top that opens and closes. Each post can
            override this in the editor&apos;s <strong>Table of Contents</strong> box.
          </p>
          <table className="wa-form-table" role="presentation">
            <tbody>
              <tr>
                <th scope="row">Table of contents</th>
                <td>
                  <label className="wa-check"><input type="checkbox" name="enabled" defaultChecked={toc.enabled} /> Show a table of contents on blog posts</label>
                </td>
              </tr>
              <tr>
                <th scope="row"><label htmlFor="toc-title">Heading</label></th>
                <td><input id="toc-title" name="title" type="text" className="regular-text" defaultValue={toc.title} /></td>
              </tr>
              <tr>
                <th scope="row"><label htmlFor="toc-min">Show when a post has at least</label></th>
                <td>
                  <input id="toc-min" name="minHeadings" type="number" min={1} max={20} className="small-text" defaultValue={toc.minHeadings} /> headings
                  <p className="description">Short posts with only a couple of sections don&apos;t need one.</p>
                </td>
              </tr>
              <tr>
                <th scope="row">Headings to include</th>
                <td>
                  <label className="wa-check"><input type="checkbox" name="includeH3" defaultChecked={toc.includeH3} /> Include sub-headings (H3) as well as H2</label>
                </td>
              </tr>
              <tr>
                <th scope="row">On phones</th>
                <td>
                  <label className="wa-check"><input type="checkbox" name="collapsed" defaultChecked={toc.collapsed} /> Start closed (tap to open)</label>
                </td>
              </tr>
            </tbody>
          </table>
          <p><button className="wa-btn wa-btn-primary">Save Changes</button></p>
        </form>
      ) : (
        <form action={saveSeoSettings}>
          <table className="wa-form-table" role="presentation">
            <tbody>
              <tr>
                <th scope="row"><label htmlFor="minScore">Minimum SEO score to publish</label></th>
                <td>
                  <input id="minScore" name="minScore" type="number" min={0} max={100} className="small-text" defaultValue={seo.minScore} /> / 100
                  <p className="description">Blog posts below this score can&apos;t be published or updated while live. 80 is the score where the badge turns green; the content pipeline aims for 90.</p>
                </td>
              </tr>
              <tr>
                <th scope="row">When a post is below the minimum</th>
                <td>
                  <fieldset>
                    <legend className="screen-reader-text">When a post is below the minimum</legend>
                    <label className="wa-check"><input type="radio" name="mode" value="block" defaultChecked={seo.mode === "block"} /> Block publishing (recommended)</label>
                    <label className="wa-check"><input type="radio" name="mode" value="warn" defaultChecked={seo.mode === "warn"} /> Warn, but allow publishing</label>
                  </fieldset>
                  <p className="description">Pages aren&apos;t gated, only blog posts.</p>
                </td>
              </tr>
            </tbody>
          </table>
          <p><button className="wa-btn wa-btn-primary">Save Changes</button></p>
        </form>
      )}
    </>
  );
}
