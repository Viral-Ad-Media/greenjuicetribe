import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getSiteChrome } from "@/lib/content";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { header, areas } = await getSiteChrome();
  return (
    <>
      <SiteHeader items={header} />
      <main className="flex-1">{children}</main>
      <SiteFooter columns={[areas["footer-1"], areas["footer-2"], areas["footer-3"]]} bottom={areas["footer-bottom"]} />
    </>
  );
}
