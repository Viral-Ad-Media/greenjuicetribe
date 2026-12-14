import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";

// The web app manifest: the name and icons used when someone adds the site to their home screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: BRAND.name,
    short_name: BRAND.shortName,
    description: "Juicer and blender reviews, green juice recipes and smoothie tips.",
    start_url: "/",
    display: "standalone",
    background_color: BRAND.cream,
    theme_color: BRAND.leaf600,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
