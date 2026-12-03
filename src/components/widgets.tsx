import Link from "next/link";
import type { RenderedWidget } from "@/lib/content";
import type { MenuItem } from "@/lib/site-chrome";
import { ProductBoxes } from "./product-box";

export function MenuLink({ item, className }: { item: MenuItem; className?: string }) {
  const external = /^(https?:|mailto:|tel:)/i.test(item.href);
  const extra = item.newTab ? { target: "_blank", rel: "noopener" } : {};
  return external || item.href.startsWith("#") ? (
    <a href={item.href} className={className} {...extra}>{item.label}</a>
  ) : (
    <Link href={item.href} className={className} {...extra}>{item.label}</Link>
  );
}

/** Footer widgets. The first column's title uses the display font, like a site name. */
export function FooterWidget({ w, brand }: { w: RenderedWidget; brand?: boolean }) {
  return (
    <div>
      {w.title &&
        (brand ? (
          <p className="font-display text-2xl font-extrabold">{w.title}</p>
        ) : (
          <p className="text-sm font-bold uppercase tracking-wider text-leaf-300">{w.title}</p>
        ))}
      {w.type === "text" && (
        <div className="footer-text mt-3 text-sm leading-relaxed text-leaf-100/80" dangerouslySetInnerHTML={{ __html: w.html }} />
      )}
      {w.type === "links" && (
        <ul className="mt-3 space-y-2 text-sm">
          {w.links.map((l) => (
            <li key={l.id}><MenuLink item={l} className="hover:text-white" /></li>
          ))}
        </ul>
      )}
      {w.type === "product" && (
        <div className="mt-3 text-ink">
          <ProductBoxes items={[{ ...w.product, layout: "card" }]} />
        </div>
      )}
    </div>
  );
}

/** Widgets in the "After each post" area. */
export function AfterPostWidgets({ widgets }: { widgets: RenderedWidget[] }) {
  if (widgets.length === 0) return null;
  return (
    <div className="mt-12 space-y-6">
      {widgets.map((w) => (
        <section key={w.id} className="rounded-2xl border border-leaf-100 bg-white p-6">
          {w.title && <h2 className="font-display text-xl font-extrabold text-ink">{w.title}</h2>}
          {w.type === "text" && <div className="prose prose-sm mt-2 max-w-none" dangerouslySetInnerHTML={{ __html: w.html }} />}
          {w.type === "links" && (
            <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              {w.links.map((l) => (
                <li key={l.id}><MenuLink item={l} className="font-semibold text-leaf-700 hover:text-leaf-900 hover:underline" /></li>
              ))}
            </ul>
          )}
          {w.type === "product" && <ProductBoxes items={[w.product]} />}
        </section>
      ))}
    </div>
  );
}
