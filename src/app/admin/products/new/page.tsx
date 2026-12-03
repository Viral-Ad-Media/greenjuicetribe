import type { Metadata } from "next";
import { ProductPage } from "../product-page";
import { requirePage } from "@/lib/permissions";

export const metadata: Metadata = { title: "Add New Product" };

export default async function NewProduct({ searchParams }: PageProps<"/admin/products/new">) {
  await requirePage("manage_products");
  return <ProductPage searchParams={searchParams} />;
}
