import { eq, like, ne, and } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { posts, products } from "@/db/schema";
import { getMediaLibrary } from "@/lib/media";
import { editPath } from "@/lib/admin-paths";
import { productIdsIn } from "@/lib/affiliate";
import { FlashNotices } from "../_components/ui";
import { ProductEditor, type ProductFormValues } from "./product-editor";

const BLANK: ProductFormValues = {
  id: null, name: "", url: "", imageUrl: null, imageAlt: "", badge: "", description: "", price: "", rating: "",
  pros: "", cons: "", buttonText: "Check price on Amazon", layout: "horizontal", buttonColor: "#f0c14b",
  buttonTextColor: "#1f2a1a", accentColor: "#5a9137", frame: "shadow", imageFit: "contain", openInNewTab: true,
};

/** Posts whose content has a [product …] shortcode that includes this id. */
export async function postsUsingProduct(id: number) {
  const rows = await db
    .select({ id: posts.id, title: posts.title, type: posts.type, content: posts.content })
    .from(posts)
    .where(and(ne(posts.status, "trash"), like(posts.content, "%[product%")));
  return rows.filter((r) => productIdsIn(r.content).includes(id)).map((r) => ({ id: r.id, title: r.title, editHref: editPath(r.type, r.id) }));
}

export async function ProductPage({ id, searchParams }: { id?: string; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const productId = id ? Number(id) : null;
  if (id && !productId) notFound();
  const [row] = productId ? await db.select().from(products).where(eq(products.id, productId)).limit(1) : [];
  if (productId && !row) notFound();
  const [usedIn, media] = await Promise.all([productId ? postsUsingProduct(productId) : Promise.resolve([]), getMediaLibrary()]);
  const initial: ProductFormValues = row ? { ...row } : BLANK;

  return (
    <>
      <div className="wa-head">
        <h1 className="wa-h1">{row ? "Edit Product" : "Add New Product"}</h1>
        {row && <Link href="/admin/products/new/" className="wa-btn wa-page-action">Add New Product</Link>}
      </div>
      <FlashNotices searchParams={searchParams} />
      <ProductEditor key={row?.id ?? "new"} initial={initial} media={media} canUpload={!!process.env.BLOB_READ_WRITE_TOKEN} usedIn={usedIn} />
    </>
  );
}
