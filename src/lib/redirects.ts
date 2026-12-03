import "server-only";
import { eq } from "drizzle-orm";
import { permanentRedirect, redirect } from "next/navigation";
import { db } from "@/db";
import { redirects } from "@/db/schema";

/**
 * Turns what an admin types ("old-post", "/old-post", "https://greenjuicetribe.com/old-post/?x=1")
 * into the stored form "/old-post/". Returns null for something that can't be a path on this site.
 */
export function normalizeSource(input: string, siteHost: string): string | null {
  let s = input.trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      if (u.hostname.replace(/^www\./, "") !== siteHost.replace(/^www\./, "")) return null;
      s = u.pathname;
    } catch {
      return null;
    }
  }
  s = s.split(/[?#]/)[0];
  try {
    s = decodeURI(s);
  } catch {}
  s = "/" + s.replace(/^\/+|\/+$/g, "");
  if (s === "/") return null;
  if (/^\/(admin|api|_next|sign-in)(\/|$)/.test(s)) return null;
  return s.toLowerCase() + "/";
}

/** A destination is either a path on this site (stored like a source) or a full http(s) URL. */
export function normalizeDestination(input: string, siteHost: string): string | null {
  const s = input.trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      if (u.hostname.replace(/^www\./, "") === siteHost.replace(/^www\./, "")) {
        return ("/" + u.pathname.replace(/^\/+|\/+$/g, "") + "/").replace(/^\/\/$/, "/") + u.search;
      }
      return u.toString();
    } catch {
      return null;
    }
  }
  if (s === "/") return "/";
  const [path, query = ""] = s.split("?");
  return "/" + path.replace(/^\/+|\/+$/g, "") + "/" + (query ? `?${query}` : "");
}

/** Sends the visitor on if a redirect exists for this path. Called before a page would 404. */
export async function followRedirect(path: string) {
  const source = "/" + path.replace(/^\/+|\/+$/g, "").toLowerCase() + "/";
  const [r] = await db.select().from(redirects).where(eq(redirects.source, source)).limit(1);
  if (!r) return;
  if (r.permanent) permanentRedirect(r.destination);
  redirect(r.destination);
}

/** When a published post's slug changes, keep the old URL working (and update older redirects that pointed at it). */
export async function redirectOldSlug(oldSlug: string, newSlug: string) {
  const from = `/${oldSlug}/`;
  const to = `/${newSlug}/`;
  // The new URL is a real page now, so a redirect away from it would hide it.
  await db.delete(redirects).where(eq(redirects.source, to));
  // Avoid chains: anything that pointed at the old URL now points at the new one.
  await db.update(redirects).set({ destination: to, updatedAt: new Date() }).where(eq(redirects.destination, from));
  await db
    .insert(redirects)
    .values({ source: from, destination: to, permanent: true, note: "Added automatically when the permalink changed" })
    .onConflictDoUpdate({ target: redirects.source, set: { destination: to, permanent: true, updatedAt: new Date() } });
}
