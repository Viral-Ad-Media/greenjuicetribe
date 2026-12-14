import { OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og";
import { slugShareCard } from "@/lib/og-routes";

// The X (Twitter) card for a post, page or category. Same picture as opengraph-image.
export const revalidate = 86400;
export const alt = "Green Juice Tribe";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return slugShareCard(slug);
}
