// The Express backend (../backend). The browser reaches it through /api of this website, so cookies stay on one address.
const BACKEND = (process.env.BACKEND_URL || "http://127.0.0.1:4000").replace(/\/$/, "");

/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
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
