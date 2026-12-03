import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, like, ne } from "drizzle-orm";
import { db } from "@/db";
import { posts, products } from "@/db/schema";
import { productIdsIn } from "@/lib/affiliate";
import { CheckAll, ConfirmButton } from "../_components/check-all";
import { FlashNotices } from "../_components/ui";
import { deleteProducts } from "./actions";
import { requirePage } from "@/lib/permissions";

export const metadata: Metadata = { title: "Affiliate Products" };

const LAYOUT_LABEL = { horizontal: "Horizontal", card: "Card", compact: "Compact" } as const;

export default async function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  await requirePage("manage_products");
  const q = await searchParams;
  const s = typeof q.s === "string" ? q.s.trim() : "";
  const [rows, withShortcodes] = await Promise.all([
    db.select().from(products).orderBy(desc(products.updatedAt)),
    db.select({ content: posts.content }).from(posts).where(and(ne(posts.status, "trash"), like(posts.content, "%[product%"))),
  ]);
  const uses = new Map<number, number>();
  for (const p of withShortcodes) for (const id of productIdsIn(p.content)) uses.set(id, (uses.get(id) ?? 0) + 1);
  const shown = s ? rows.filter((r) => r.name.toLowerCase().includes(s.toLowerCase())) : rows;

  return (
    <>
      <div className="wa-head">
        <h1 className="wa-h1">Affiliate Products</h1>
        <Link href="/admin/products/new/" className="wa-btn wa-page-action">Add New Product</Link>
        {s && <span className="wa-subtitle">Search results for: <strong>{s}</strong></span>}
      </div>
      <FlashNotices searchParams={searchParams} />
      <p className="wa-muted" style={{ maxWidth: 760 }}>
        Each product is a reusable box with an image, a link, pros and cons and a buy button, in the design you choose. Add one to any post with its
        shortcode, or with the <strong>product</strong> button in the post editor. Edit a product here and every post that uses it updates.
      </p>

      <div className="wa-tablenav">
        <div className="wa-tablenav-left">
          <label className="screen-reader-text" htmlFor="pr-action">Select bulk action</label>
          <select id="pr-action" name="action" form="wa-products" defaultValue="-1">
            <option value="-1">Bulk actions</option>
            <option value="delete">Delete</option>
          </select>
          <ConfirmButton className="wa-btn" form="wa-products" message="Delete the selected products? Their boxes disappear from any posts that use them.">Apply</ConfirmButton>
        </div>
        <form method="get" action="/admin/products/" className="wa-search" role="search">
          <label className="screen-reader-text" htmlFor="pr-search">Search products</label>
          <input type="search" id="pr-search" name="s" defaultValue={s} />
          <button className="wa-btn">Search Products</button>
        </form>
      </div>

      <form id="wa-products" action={deleteProducts}>
        <table className="wa-table">
          <thead>
            <tr>
              <td className="check-column"><CheckAll form="wa-products" /></td>
              <th scope="col" style={{ width: 64 }}><span className="screen-reader-text">Image</span></th>
              <th scope="col">Product</th>
              <th scope="col" className="hide-sm">Shortcode</th>
              <th scope="col" className="col-small hide-sm">Design</th>
              <th scope="col" className="col-small">Used in</th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr className="no-items">
                <td colSpan={6}>
                  {s ? "No products found." : <>No products yet. <Link href="/admin/products/new/">Add your first product</Link>.</>}
                </td>
              </tr>
            )}
            {shown.map((r) => {
              const href = `/admin/products/edit/${r.id}/`;
              const n = uses.get(r.id) ?? 0;
              return (
                <tr key={r.id}>
                  <th scope="row" className="check-column">
                    <label className="screen-reader-text" htmlFor={`cb-${r.id}`}>Select {r.name}</label>
                    <input id={`cb-${r.id}`} type="checkbox" name="ids" value={r.id} />
                  </th>
                  <td>
                    {r.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- thumbnails from any host
                      <img src={r.imageUrl} alt="" className="wa-thumb" />
                    ) : (
                      <span className="wa-thumb" style={{ display: "inline-block" }} />
                    )}
                  </td>
                  <td>
                    <strong><Link className="row-title" href={href}>{r.name}</Link></strong>
                    {r.badge && <span className="post-state"> — {r.badge}</span>}
                    <div className="wa-muted" style={{ fontSize: 12 }}>{[r.price, r.rating && `${r.rating}★`].filter(Boolean).join(" · ") || " "}</div>
                    <div className="row-actions">
                      <span><Link href={href}>Edit</Link></span>
                      <span className="delete">
                        <ConfirmButton name="row" value={String(r.id)} message={`Delete “${r.name}”? Its box disappears from any posts that use it.`}>Delete</ConfirmButton>
                      </span>
                    </div>
                  </td>
                  <td className="hide-sm"><code className="wa-code">[product id=&quot;{r.id}&quot;]</code></td>
                  <td className="col-small hide-sm">
                    <span title="Button color" style={{ display: "inline-block", width: 12, height: 12, borderRadius: 6, background: r.buttonColor, verticalAlign: "-1px", marginRight: 6, border: "1px solid rgba(0,0,0,.15)" }} />
                    {LAYOUT_LABEL[r.layout]}
                  </td>
                  <td className="col-small">{n === 0 ? "—" : `${n} post${n === 1 ? "" : "s"}`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </form>
    </>
  );
}
