import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev-only badge; bottom-left covered the sidebar's Sign in button.
  devIndicators: { position: "bottom-right" },
  cacheComponents: true,
  // Home used to live at /home; old links and bookmarks land on the new address
  async redirects() {
    return [{ source: "/home", destination: "/", permanent: true }];
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
