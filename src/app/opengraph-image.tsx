import { loadImage, OG_CONTENT_TYPE, OG_SIZE, renderShareCard } from "@/lib/og";

// The site-wide share image, used by the homepage and any page without its own.
export const alt = "Green Juice Tribe: juicer and blender reviews, green juice recipes";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image() {
  return renderShareCard({
    title: "Find the right juicer. Make the perfect green juice.",
    subtitle: "Honest juicer and blender guides, plus simple green juice recipes.",
    image: await loadImage("/uploads/2022/09/young-woman-working-at-a-juice-bar-PR4JUKR.jpg"),
  });
}
