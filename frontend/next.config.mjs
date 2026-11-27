// The Express backend (../backend). The browser reaches it through /api of this website, so cookies stay on one address.
const BACKEND = (process.env.BACKEND_URL || "http://127.0.0.1:4000").replace(/\/$/, "");

// Demo site (set by ../scripts/demo/server.mjs): hidden from search engines, and pages that are not rebuilt yet
// answer with a "coming soon" page.
const DEMO = process.env.DEMO_SITE === "1";
const NOT_REBUILT = ["register-location", "register-brand", "edit-location", "wp-login.php", "meeting-scheduler", "payment-successful", "author/:slug"];

/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  async headers() {
    return DEMO ? [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }] : [];
  },
  async redirects() {
    return DEMO ? NOT_REBUILT.map((path) => ({ source: `/${path}`, destination: "/coming-soon", permanent: false })) : [];
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${BACKEND}/api/:path*` }];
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
