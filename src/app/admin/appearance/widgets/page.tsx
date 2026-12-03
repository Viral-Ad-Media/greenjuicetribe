import type { Metadata } from "next";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { products } from "@/db/schema";
import { getMenusConfig, getWidgetsConfig } from "@/lib/content";
import { WidgetEditor } from "./widget-editor";
import { requirePage } from "@/lib/permissions";

export const metadata: Metadata = { title: "Widgets" };

export default async function WidgetsPage() {
  await requirePage("manage_options");
  const [widgets, menus, prods] = await Promise.all([
    getWidgetsConfig(),
    getMenusConfig(),
    db.select({ id: products.id, name: products.name }).from(products).orderBy(desc(products.updatedAt)),
  ]);
  return (
    <>
      <div className="wa-head">
        <h1 className="wa-h1">Widgets</h1>
      </div>
      <WidgetEditor initial={widgets} menus={menus.menus.map((m) => ({ id: m.id, name: m.name }))} products={prods} />
    </>
  );
}
