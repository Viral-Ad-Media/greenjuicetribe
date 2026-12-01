import type { Metadata } from "next";
import { ProductPage } from "../../product-page";

export const metadata: Metadata = { title: "Edit Product" };

export default async function EditProduct({ params, searchParams }: PageProps<"/admin/products/edit/[id]">) {
  const { id } = await params;
  return <ProductPage id={id} searchParams={searchParams} />;
}
