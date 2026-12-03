import type { Metadata } from "next";
import { ProductPage } from "../../product-page";
import { requirePage } from "@/lib/permissions";

export const metadata: Metadata = { title: "Edit Product" };

export default async function EditProduct({ params, searchParams }: PageProps<"/admin/products/edit/[id]">) {
  await requirePage("manage_products");
  const { id } = await params;
  return <ProductPage id={id} searchParams={searchParams} />;
}
