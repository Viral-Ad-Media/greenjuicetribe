import type { ContentSegment } from "@/lib/affiliate";
import { ProductBoxes, type ProductBoxData } from "./product-box";

/**
 * Renders an article body split by splitShortcodes(). Used on the site (server) and in the
 * editor's Preview tab (client); each passes its own Markdown renderer.
 */
export function ContentBlocks({
  segments,
  render,
  products,
  className = "article",
}: {
  segments: ContentSegment[];
  render: (md: string) => string;
  products: Map<number, ProductBoxData>;
  className?: string;
}) {
  return (
    <>
      {segments.map((seg, i) => {
        switch (seg.kind) {
          case "markdown":
            return <div key={i} className={className} dangerouslySetInnerHTML={{ __html: render(seg.text) }} />;
          case "products":
            return <ProductBoxes key={i} items={seg.ids.map((id) => products.get(id)).filter((p): p is ProductBoxData => !!p)} />;
          case "gallery":
            return (
              <div key={i} className="gjt-gallery" style={{ "--gjt-cols": seg.columns } as React.CSSProperties}>
                {seg.images.map((img, j) => (
                  <figure key={j}>
                    <a href={img.src} target="_blank" rel="noopener">
                      {/* eslint-disable-next-line @next/next/no-img-element -- gallery images can come from any host */}
                      <img src={img.src} alt={img.alt} loading="lazy" />
                    </a>
                    {img.alt && <figcaption>{img.alt}</figcaption>}
                  </figure>
                ))}
              </div>
            );
          case "columns":
            return (
              <div key={i} className="gjt-columns" style={{ "--gjt-cols": seg.cols.length } as React.CSSProperties}>
                {seg.cols.map((c, j) => (
                  <div key={j} className={className} dangerouslySetInnerHTML={{ __html: render(c) }} />
                ))}
              </div>
            );
          case "button": {
            const external = /^https?:\/\//i.test(seg.href);
            return (
              <p key={i} className={`gjt-button-wrap is-${seg.align}`}>
                <a
                  href={seg.href}
                  className={`gjt-button is-${seg.style}`}
                  {...(external ? { target: "_blank", rel: seg.href.includes("amazon.") ? "nofollow sponsored noopener" : "noopener" } : {})}
                >
                  {seg.label}
                </a>
              </p>
            );
          }
        }
      })}
    </>
  );
}
