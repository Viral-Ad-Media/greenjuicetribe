import type { Metadata } from "next";
import Link from "next/link";
import { getSeoSettings, siteUrl } from "@/lib/admin";
import { saveSeoSettings } from "../actions";
import { FlashNotices } from "../_components/ui";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: PageProps<"/admin/settings">) {
  const q = await searchParams;
  const tab = q.tab === "seo" ? "seo" : "general";
  const seo = await getSeoSettings();

  return (
    <>
      <div className="wa-head"><h1 className="wa-h1">{tab === "seo" ? "SEO Settings" : "General Settings"}</h1></div>
      <FlashNotices searchParams={searchParams} />
      <ul className="wa-subsubsub">
        <li><Link href="/admin/settings/" className={tab === "general" ? "is-current" : undefined}>General</Link></li>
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
