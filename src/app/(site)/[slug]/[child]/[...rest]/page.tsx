import { notFound } from "next/navigation";
import { followRedirect } from "@/lib/redirects";

export const revalidate = 86400;

export async function generateStaticParams() {
  return [];
}

// Deeper paths (old WordPress date URLs like /2022/10/07/post-name/) only exist as redirects.
export default async function DeepPath({ params }: PageProps<"/[slug]/[child]/[...rest]">) {
  const { slug, child, rest } = await params;
  await followRedirect([slug, child, ...rest].join("/"));
  notFound();
}
