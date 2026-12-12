/** @type {import('next').NextConfig} */
const nextConfig = {
  // Coolify builds with BUILD_STANDALONE=true and starts `node .next/standalone/server.js`: only the files the
  // server really needs are loaded, so each container uses less memory. Unset, the build is unchanged (`next start`).
  ...(process.env.BUILD_STANDALONE === "true" ? { output: "standalone" } : {}),
  async headers() {
    return [
      {
        // The push-notification service worker must never be served stale.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
