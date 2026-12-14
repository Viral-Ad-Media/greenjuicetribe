import { OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og";
import { slugShareCard } from "@/lib/og-routes";

// Each post, page and category gets a branded share card built from its title and featured image.
// Like the page itself it is rendered on first request, then cached until the content is saved again.
export const revalidate = 86400;
export const alt = "Green Juice Tribe";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return slugShareCard(slug);
}
