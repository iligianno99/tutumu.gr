import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Photos are shrunk in the browser before upload; this leaves room for a few per job.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  // The old clickable prototype is copied to public/prototype at build time.
  async redirects() {
    return [
      // The production Vercel address is a copy of the site: send it to the real domain (308), path and query kept.
      // Only this exact host, so preview deployments (other *.vercel.app names) keep working.
      { source: "/:path*", has: [{ type: "host", value: "tutumugr.vercel.app" }], destination: "https://tutumu.gr/:path*", permanent: true },
      // Short link printed as a QR code on the flyer for businesses (channel «Έντυπα / QR»).
      { source: "/f", destination: "/gia-epixeiriseis?utm_source=flyer&utm_medium=print&utm_campaign=biz-flyer", permanent: false },
      { source: "/prototype", destination: "/prototype/index.html", permanent: false },
    ];
  },
};

export default nextConfig;
