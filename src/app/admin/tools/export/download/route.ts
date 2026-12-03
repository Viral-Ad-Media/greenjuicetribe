import { getSessionWith } from "@/lib/auth";
import { siteUrl } from "@/lib/admin";
import { buildExport, type ExportContent } from "@/lib/transfer";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await getSessionWith("manage_options"))) return new Response("Not authorized", { status: 403 });
  const q = new URL(req.url).searchParams.get("content");
  const content: ExportContent = q === "post" || q === "page" ? q : "all";
  const data = await buildExport(content, siteUrl);
  const day = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="greenjuicetribe-${content === "all" ? "site" : `${content}s`}-${day}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
