import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Vercel bills each generated image variant. Keep a variant for 31 days once it has
    // been made. The default is far shorter, so the same images were regenerated all month.
    minimumCacheTTL: 2678400,
  },
  // WordPress used trailing slashes; keep the same URLs so existing links and rankings carry over.
  // Links render with a trailing slash. The redirect itself is the first entry in redirects() below,
  // which skips /api (Better Auth's endpoints don't use trailing slashes).
  trailingSlash: true,
  skipTrailingSlashRedirect: true,
  experimental: {
    // Tools > Import sends the export file to a server action. Vercel caps request bodies at 4.5 MB.
    serverActions: { bodySizeLimit: "4mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      // Add the trailing slash to page URLs requested without one. This is a config redirect
      // rather than a Proxy because a Proxy runs a function on every request, including pages
      // served from the CDN. Skips files (a dot in the last segment), the Better Auth API
      // (its client calls paths without a slash), static assets and the generated share images
      // (…/opengraph-image-abc123), whose URLs Next writes into og:image without a slash.
      {
        source: "/:path((?!api/|_next/|uploads/)(?!(?:[^/]+/)*(?:opengraph|twitter)-image(?:-\\w+)?$)(?:[^/]+/)*[^/.]+(?!/))",
        destination: "/:path/",
        permanent: true,
      },
      // URLs the attacker created on the old site. Send any visitors or links to the real articles.
      { source: "/best-centrifugal-juicers-2026/", destination: "/best-centrifugal-juicers-2023/", permanent: true },
      { source: "/2022/10/07/best-centrifugal-juicers-2026/", destination: "/best-centrifugal-juicers-2023/", permanent: true },
      { source: "/2026/04/22/how-to-store-smoothies-overnight/", destination: "/how-to-store-smoothies-overnight/", permanent: true },
      { source: "/2026/05/06/how-to-clean-juicer/", destination: "/how-to-clean-juicer/", permanent: true },
      // Old WordPress paths
      { source: "/category/:slug/", destination: "/:slug/", permanent: true },
      { source: "/wp-admin/:path*", destination: "/admin/", permanent: false },
      { source: "/wp-login.php", destination: "/sign-in/", permanent: false },
      { source: "/feed/", destination: "/blog/", permanent: false },
    ];
  },
};

export default nextConfig;
