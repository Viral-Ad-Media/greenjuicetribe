import type { Metadata, Viewport } from "next";
import { Inter, Nunito } from "next/font/google";
import "./globals.css";
import "./product-box.css";
import { BRAND, SITE_URL } from "@/lib/brand";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["700", "800", "900"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: BRAND.name,
  title: {
    default: "Green Juice Tribe: Juicer & Blender Reviews, Green Juice Recipes",
    template: "%s | Green Juice Tribe",
  },
  description:
    "Honest juicer and blender buying guides, easy green juice recipes and smoothie tips from Green Juice Tribe.",
  // Icons, the manifest and the share images come from the file conventions in this folder
  // (favicon.ico, icon.svg, apple-icon.png, manifest.ts, opengraph-image.tsx, twitter-image.tsx).
  openGraph: { siteName: BRAND.name, type: "website", locale: "en_US" },
  twitter: { card: "summary_large_image" },
  appleWebApp: { title: BRAND.shortName, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: BRAND.leaf600,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${nunito.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
