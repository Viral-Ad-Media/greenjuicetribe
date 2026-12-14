import { getCategory } from "@/lib/content";
import { OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og";
import { categoryShareCard } from "@/lib/og-routes";

// The X (Twitter) card for a child category. Same picture as opengraph-image.
export const revalidate = 86400;
export const alt = "Green Juice Tribe";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image({ params }: { params: Promise<{ slug: string; child: string }> }) {
  const { slug, child } = await params;
  return categoryShareCard(await getCategory(child, slug));
}
