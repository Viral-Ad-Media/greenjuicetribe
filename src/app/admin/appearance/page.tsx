import type { Metadata } from "next";
import Link from "next/link";
import { requirePage } from "@/lib/permissions";

export const metadata: Metadata = { title: "Themes" };

export default async function ThemesPage() {
  await requirePage("manage_options");
  return (
    <>
      <div className="wa-head">
        <h1 className="wa-h1">Themes</h1>
        <span className="wa-subtitle" style={{ background: "#dcdcde", borderRadius: 10, padding: "0 8px", fontSize: 13 }}>1</span>
      </div>
      <div className="wa-themes">
        <div className="wa-theme is-active">
          <div className="wa-theme-shot">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/admin-theme-screenshot.jpg" alt="Green Juice Tribe homepage" />
          </div>
          <div className="wa-theme-bar">
            <h3><span>Active:</span>Green Juice Tribe</h3>
            <a className="wa-btn wa-btn-primary" href="/" target="_blank" rel="noopener">View site</a>
          </div>
        </div>
      </div>
      <p className="wa-muted" style={{ marginTop: 16, maxWidth: 640 }}>
        The site&apos;s design is built into the Next.js code (Tailwind CSS), so there are no other themes to switch to.
        You can change the header and footer links under <Link href="/admin/appearance/menus/">Menus</Link>, and the footer blocks under{" "}
        <Link href="/admin/appearance/widgets/">Widgets</Link>.
      </p>
    </>
  );
}
