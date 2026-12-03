import type { RenderedWidget } from "@/lib/content";
import { FooterWidget } from "./widgets";

/** The footer. Each column and the bottom bar is a widget area (Appearance → Widgets). */
export function SiteFooter({ columns, bottom }: { columns: RenderedWidget[][]; bottom: RenderedWidget[] }) {
  const used = columns.filter((c) => c.length > 0);
  return (
    <footer className="mt-24 bg-leaf-900 text-leaf-50">
      {used.length > 0 && (
        <div className={`mx-auto grid max-w-6xl gap-10 px-4 py-14 ${used.length >= 3 ? "sm:grid-cols-3" : used.length === 2 ? "sm:grid-cols-2" : ""}`}>
          {columns.map((col, i) =>
            col.length ? (
              <div key={i} className="space-y-8">
                {col.map((w, j) => <FooterWidget key={w.id} w={w} brand={i === 0 && j === 0} />)}
              </div>
            ) : null,
          )}
        </div>
      )}
      {bottom.length > 0 && (
        <div className="border-t border-white/10">
          <div className="footer-text mx-auto max-w-6xl space-y-2 px-4 py-5 text-xs text-leaf-100/70">
            {bottom.map((w) => (
              <div key={w.id}>
                {w.title && <p className="font-semibold text-leaf-100">{w.title}</p>}
                {w.type === "text" && <div dangerouslySetInnerHTML={{ __html: w.html }} />}
                {w.type === "links" && (
                  <ul className="flex flex-wrap gap-x-4 gap-y-1">
                    {w.links.map((l) => <li key={l.id}><a href={l.href} className="hover:text-white">{l.label}</a></li>)}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </footer>
  );
}
