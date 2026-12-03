"use server";

import { revalidatePath } from "next/cache";
import { requireAction } from "@/lib/permissions";
import { parseJsonExport, parseWxr, runImport, type ImportReport } from "@/lib/transfer";

export type ImportState = { error?: string; report?: ImportReport; source?: string };

const MAX = 4 * 1024 * 1024;

export async function importFile(_: ImportState, form: FormData): Promise<ImportState> {
  const s = await requireAction("manage_options");
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file to import." };
  if (file.size > MAX) return { error: "That file is larger than 4 MB. Export posts and pages separately, or split the WordPress export by date." };
  const text = await file.text();
  let data;
  let source: string;
  try {
    if (/^\s*[{[]/.test(text)) {
      data = parseJsonExport(text);
      source = "export file";
    } else if (/<rss[\s>]/.test(text.slice(0, 5000)) && text.includes("wordpress.org/export")) {
      data = parseWxr(text);
      source = "WordPress export";
    } else {
      return { error: "Choose a JSON file from Tools › Export, or a WordPress export (.xml) file." };
    }
  } catch (e) {
    return { error: (e as Error).message };
  }
  try {
    const report = await runImport(data, { overwrite: form.get("overwrite") === "on", chrome: form.get("chrome") === "on", authorId: s.user.id });
    revalidatePath("/", "layout");
    return { report, source };
  } catch (e) {
    return { error: `The import stopped partway: ${(e as Error).message}. Anything listed before the error was saved.` };
  }
}
