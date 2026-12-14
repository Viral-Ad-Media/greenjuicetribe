import "server-only";
import { getCategory, getPublishedBySlug } from "./content";
import { clip, loadImage, renderShareCard } from "./og";

/** The share image for /<slug>/: a post or page (its title, category and featured image) or a category. */
export async function slugShareCard(slug: string) {
  const post = await getPublishedBySlug(slug);
  if (post) {
    return renderShareCard({
      title: clip(post.title, 95),
      kicker: post.type === "post" ? (post.categories[0]?.name ?? "Guide") : null,
      image: await loadImage(post.featuredImage),
    });
  }
  return categoryShareCard(await getCategory(slug, null));
}

export async function categoryShareCard(category: Awaited<ReturnType<typeof getCategory>>) {
  return renderShareCard({
    title: category?.name ?? "Green Juice Tribe",
    kicker: category ? "Category" : null,
    subtitle: clip(category?.description, 110) || "Juicer and blender guides, green juice recipes and smoothie tips.",
  });
}
