import { lines, productHref, safeColor } from "@/lib/affiliate";
import type { Product } from "@/db/schema";

/** The fields a product box needs. The admin's live preview passes unsaved form values. */
export type ProductBoxData = Pick<
  Product,
  | "name" | "url" | "imageUrl" | "imageAlt" | "badge" | "description" | "price" | "rating" | "pros" | "cons"
  | "buttonText" | "layout" | "buttonColor" | "buttonTextColor" | "accentColor" | "frame" | "imageFit" | "openInNewTab"
>;

function Stars({ rating }: { rating: string }) {
  const r = Math.max(0, Math.min(5, Number(rating)));
  if (!rating.trim() || Number.isNaN(r)) return null;
  return (
    <span className="pbox-stars" aria-label={`Rated ${r} out of 5`}>
      <span className="pbox-stars-row" aria-hidden="true">
        <span className="pbox-stars-track">★★★★★</span>
        <span className="pbox-stars-fill" style={{ width: `${(r / 5) * 100}%` }}>★★★★★</span>
      </span>
      <span className="pbox-stars-num">{r.toFixed(1)}</span>
    </span>
  );
}

/**
 * An affiliate product box. Plain CSS (product-box.css) so it looks identical on the site
 * and in the admin preview. The image, the name and the button all link to the product URL.
 */
export function ProductBox({ p }: { p: ProductBoxData }) {
  const href = productHref(p.url);
  const linkProps = href
    ? { href, rel: "nofollow sponsored noopener", ...(p.openInNewTab ? { target: "_blank" } : {}) }
    : null;
  const pros = lines(p.pros);
  const cons = lines(p.cons);
  const style = {
    "--pbox-accent": safeColor(p.accentColor, "#5a9137"),
    "--pbox-btn": safeColor(p.buttonColor, "#f0c14b"),
    "--pbox-btn-text": safeColor(p.buttonTextColor, "#1f2a1a"),
  } as React.CSSProperties;

  const image = p.imageUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- product images can come from any host
    <img src={p.imageUrl} alt={p.imageAlt || p.name} loading="lazy" className={`pbox-img is-${p.imageFit}`} />
  ) : (
    <span className="pbox-img pbox-img-empty" aria-hidden="true">No image</span>
  );

  return (
    <div className={`pbox is-${p.layout} frame-${p.frame}`} style={style}>
      {p.badge && <span className="pbox-badge">{p.badge}</span>}
      <div className="pbox-media">{linkProps ? <a {...linkProps} tabIndex={-1}>{image}</a> : image}</div>
      <div className="pbox-body">
        <p className="pbox-name">{linkProps ? <a {...linkProps}>{p.name || "Product name"}</a> : p.name || "Product name"}</p>
        <Stars rating={p.rating} />
        {p.description && p.layout !== "compact" && <p className="pbox-desc">{p.description}</p>}
        {p.layout !== "compact" && (pros.length > 0 || cons.length > 0) && (
          <div className="pbox-pc">
            {pros.length > 0 && (
              <ul className="pbox-pros" aria-label="Pros">
                {pros.map((x, i) => <li key={i}>{x}</li>)}
              </ul>
            )}
            {cons.length > 0 && (
              <ul className="pbox-cons" aria-label="Cons">
                {cons.map((x, i) => <li key={i}>{x}</li>)}
              </ul>
            )}
          </div>
        )}
        <div className="pbox-buy">
          {p.price && <span className="pbox-price">{p.price}</span>}
          {linkProps && p.buttonText && <a {...linkProps} className="pbox-btn">{p.buttonText}</a>}
        </div>
      </div>
    </div>
  );
}

/** One product, or several side by side (from [product id="1,2,3"]). */
export function ProductBoxes({ items }: { items: ProductBoxData[] }) {
  if (items.length === 0) return null;
  if (items.length === 1) return <div className="pbox-wrap"><ProductBox p={items[0]} /></div>;
  return (
    <div className="pbox-wrap pbox-row" style={{ "--pbox-cols": Math.min(items.length, 3) } as React.CSSProperties}>
      {items.map((p, i) => <ProductBox key={i} p={{ ...p, layout: "card" }} />)}
    </div>
  );
}
