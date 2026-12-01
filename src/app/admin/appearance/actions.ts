"use server";

import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/auth";
import { setOption } from "@/lib/admin";
import { cleanMenus, cleanWidgets } from "@/lib/site-chrome";

export type ChromeSaveState = { ok?: boolean; error?: string; savedAt?: number };

function parse(form: FormData) {
  try {
    return JSON.parse(String(form.get("config") ?? ""));
  } catch {
    return null;
  }
}

export async function saveMenus(_: ChromeSaveState, form: FormData): Promise<ChromeSaveState> {
  if (!(await getAdminSession())) return { error: "Your session expired. Sign in again." };
  const raw = parse(form);
  if (!raw) return { error: "Couldn't read the menus. Reload the page and try again." };
  await setOption("menus", JSON.stringify(cleanMenus(raw)));
  revalidatePath("/", "layout");
  return { ok: true, savedAt: Date.now() };
}

export async function saveWidgets(_: ChromeSaveState, form: FormData): Promise<ChromeSaveState> {
  if (!(await getAdminSession())) return { error: "Your session expired. Sign in again." };
  const raw = parse(form);
  if (!raw) return { error: "Couldn't read the widgets. Reload the page and try again." };
  await setOption("widgets", JSON.stringify(cleanWidgets(raw)));
  revalidatePath("/", "layout");
  return { ok: true, savedAt: Date.now() };
}
