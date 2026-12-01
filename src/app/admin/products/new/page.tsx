import type { Metadata } from "next";
import { ProductPage } from "../product-page";

export const metadata: Metadata = { title: "Add New Product" };

export default function NewProduct({ searchParams }: PageProps<"/admin/products/new">) {
  return <ProductPage searchParams={searchParams} />;
}
