"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { redirects } from "@/db/schema";
import { siteHost } from "@/lib/admin";
import { getAdminSession } from "@/lib/auth";
import { normalizeDestination, normalizeSource } from "@/lib/redirects";

const BASE = "/admin/redirects/";

function back(params: Record<string, string>) {
  return `${BASE}?${new URLSearchParams(params).toString()}`;
}

export async function saveRedirect(form: FormData) {
  if (!(await getAdminSession())) throw new Error("Not authorized");
  const id = Number(form.get("id")) || null;
  const rawSource = String(form.get("source") ?? "");
  const rawDest = String(form.get("destination") ?? "");
  const keep = { ...(id ? { edit: String(id) } : {}), source: rawSource, destination: rawDest };

  const source = normalizeSource(rawSource, siteHost);
  if (!source) redirect(back({ ...keep, error: "Enter the old URL as a path on this site, like /old-post/. Admin and API paths can't be redirected." }));
  const destination = normalizeDestination(rawDest, siteHost);
  if (!destination) redirect(back({ ...keep, error: "Enter where to send visitors: a path like /new-post/ or a full https:// address." }));
  if (destination.split("?")[0] === source) redirect(back({ ...keep, error: "The old and new URLs are the same, which would loop forever." }));

  // Follow the chain from the destination; if it comes back to the source, it's a loop.
  const all = await db.select({ id: redirects.id, source: redirects.source, destination: redirects.destination }).from(redirects);
  const bySource = new Map(all.filter((r) => r.id !== id).map((r) => [r.source, r.destination]));
  let hop = destination.split("?")[0];
  for (let i = 0; i < 20 && bySource.has(hop); i++) {
    hop = bySource.get(hop)!.split("?")[0];
    if (hop === source) redirect(back({ ...keep, error: `That would create a redirect loop: ${destination} already leads back to ${source}.` }));
  }

  const [clash] = await db.select({ id: redirects.id }).from(redirects).where(eq(redirects.source, source)).limit(1);
  if (clash && clash.id !== id) redirect(back({ ...keep, error: `There's already a redirect from ${source}. Edit that one instead.` }));

  const values = {
    source,
    destination,
    permanent: form.get("permanent") !== "0",
    note: String(form.get("note") ?? "").trim().slice(0, 200),
    updatedAt: new Date(),
  };
  let oldSource: string | null = null;
  if (id) {
    const [old] = await db.select({ source: redirects.source }).from(redirects).where(eq(redirects.id, id)).limit(1);
    oldSource = old?.source ?? null;
    await db.update(redirects).set(values).where(eq(redirects.id, id));
  } else {
    await db.insert(redirects).values(values);
  }
  // Pages are cached, so refresh the old URLs right away.
  revalidatePath(source);
  if (oldSource && oldSource !== source) revalidatePath(oldSource);
  redirect(back({ message: id ? "Redirect updated." : `Redirect added. ${source} now goes to ${destination}.` }));
}

export async function deleteRedirects(form: FormData) {
  if (!(await getAdminSession())) throw new Error("Not authorized");
  const ids = form.getAll("ids").map(Number).filter(Boolean);
  const single = Number(form.get("delete")) || null;
  const list = single ? [single] : form.get("action") === "delete" ? ids : [];
  if (!list.length) redirect(BASE);
  const gone = await db.delete(redirects).where(inArray(redirects.id, list)).returning({ source: redirects.source });
  for (const g of gone) revalidatePath(g.source);
  redirect(back({ message: `${gone.length} redirect${gone.length === 1 ? "" : "s"} deleted.` }));
}
