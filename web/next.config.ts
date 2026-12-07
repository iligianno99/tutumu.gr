import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Photos are shrunk in the browser before upload; this leaves room for a few per job.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  // The old clickable prototype is copied to public/prototype at build time.
  async redirects() {
    return [{ source: "/prototype", destination: "/prototype/index.html", permanent: false }];
  },
};

export default nextConfig;
