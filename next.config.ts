import type { NextConfig } from "next";
import { POSTHOG_ASSETS, POSTHOG_HOST } from "./lib/analytics";
import { LARGE_WIDTHS, SMALL_WIDTHS } from "./lib/image-sizes.mjs";

const nextConfig: NextConfig = {
  // Two root layouts (English, and /de /fr /ja) need one 404 page for unmatched URLs: app/global-not-found.tsx.
  experimental: { globalNotFound: true },
  // Every app that reads a link's preview gets the title and picture in <head>. Next only does that
  // for a fixed list of them, and Telegram and Viber aren't on it.
  htmlLimitedBots: /.*/,
  // "Add a card for R2" became part of "Turn on R2".
  // PostHog through our own domain (/ingest), so ad blockers don't hide visits.
  async rewrites() {
    return [
      { source: "/ingest/static/:path*", destination: `${POSTHOG_ASSETS}/static/:path*` },
      { source: "/ingest/array/:path*", destination: `${POSTHOG_ASSETS}/array/:path*` },
      { source: "/ingest/:path*", destination: `${POSTHOG_HOST}/:path*` },
    ];
  },
  skipTrailingSlashRedirect: true,
  images: { loader: "custom", loaderFile: "./lib/image-loader.ts", deviceSizes: LARGE_WIDTHS, imageSizes: SMALL_WIDTHS },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "geolocation=(), usb=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
        ],
      },
      { source: "/_img/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000" }] },
      // Embeds may play full screen. (No frame-ancestors rule: any page may show them, including a
      // local .html file, which "frame-ancestors *" would refuse.)
      {
        source: "/embed/:path*",
        headers: [{ key: "Permissions-Policy", value: "geolocation=(), usb=(), fullscreen=*, autoplay=*, picture-in-picture=*" }],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/guide/add-card", destination: "/guide/turn-on-r2", permanent: true },
      { source: "/guide/team/who-can-see", destination: "/guide/team/who-can-watch", permanent: true },
    ];
  },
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
