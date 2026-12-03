"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { products } from "@/db/schema";
import { safeColor } from "@/lib/affiliate";
import { getSessionWith } from "@/lib/auth";

async function requireAdmin() {
  if (!(await getSessionWith("manage_products"))) throw new Error("Not authorized");
}

const pick = <T extends string>(v: FormDataEntryValue | null, allowed: readonly T[], fallback: T): T =>
  allowed.includes(String(v) as T) ? (String(v) as T) : fallback;

const str = (form: FormData, k: string, max = 2000) => String(form.get(k) ?? "").trim().slice(0, max);

export type ProductSaveState = { error?: string };

export async function saveProduct(_prev: ProductSaveState, form: FormData): Promise<ProductSaveState> {
  await requireAdmin();
  const id = Number(form.get("id")) || null;
  const name = str(form, "name", 200);
  if (!name) return { error: "Please give the product a name." };
  const url = str(form, "url", 2000);
  if (url && !/^(amazon:|https?:\/\/)/i.test(url)) return { error: "The product URL should start with https:// (or amazon: followed by the product name)." };
  const imageUrl = str(form, "imageUrl", 2000);
  if (imageUrl && !/^(\/|https:\/\/)/.test(imageUrl)) return { error: "The image URL should start with https:// or be a path like /uploads/…" };
  const rating = str(form, "rating", 4);
  if (rating && !(Number(rating) >= 0 && Number(rating) <= 5)) return { error: "Rating should be a number from 0 to 5." };

  const values = {
    name,
    url,
    imageUrl: imageUrl || null,
    imageAlt: str(form, "imageAlt", 300),
    badge: str(form, "badge", 40),
    description: str(form, "description", 1000),
    price: str(form, "price", 40),
    rating,
    pros: str(form, "pros", 2000),
    cons: str(form, "cons", 2000),
    buttonText: str(form, "buttonText", 60),
    layout: pick(form.get("layout"), ["horizontal", "card", "compact"] as const, "horizontal"),
    buttonColor: safeColor(str(form, "buttonColor"), "#f0c14b"),
    buttonTextColor: safeColor(str(form, "buttonTextColor"), "#1f2a1a"),
    accentColor: safeColor(str(form, "accentColor"), "#5a9137"),
    frame: pick(form.get("frame"), ["shadow", "outline", "none"] as const, "shadow"),
    imageFit: pick(form.get("imageFit"), ["contain", "cover"] as const, "contain"),
    openInNewTab: form.get("openInNewTab") === "on",
    updatedAt: new Date(),
  };

  let savedId = id;
  if (id) {
    await db.update(products).set(values).where(eq(products.id, id));
  } else {
    [{ id: savedId }] = await db.insert(products).values(values).returning({ id: products.id }) as [{ id: number }];
  }
  // Product boxes render inside articles, so refresh the cached pages.
  revalidatePath("/", "layout");
  redirect(`/admin/products/edit/${savedId}/?message=${encodeURIComponent(id ? "Product updated." : "Product saved. Paste its shortcode into any post.")}`);
}

export async function deleteProducts(form: FormData) {
  await requireAdmin();
  const row = String(form.get("row") ?? "");
  const ids = row ? [Number(row)] : form.getAll("ids").map(Number).filter(Boolean);
  if (!row && form.get("action") !== "delete") redirect("/admin/products/");
  if (ids.length) await db.delete(products).where(inArray(products.id, ids));
  revalidatePath("/", "layout");
  redirect(`/admin/products/?message=${encodeURIComponent(`${ids.length} product${ids.length === 1 ? "" : "s"} deleted. Shortcodes for deleted products show nothing.`)}`);
}
