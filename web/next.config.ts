import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The old clickable prototype is copied to public/prototype at build time.
  async redirects() {
    return [{ source: "/prototype", destination: "/prototype/index.html", permanent: false }];
  },
};

export default nextConfig;
