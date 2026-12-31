import type { NextConfig } from "next";

// Security headers on every response (HSTS comes from Vercel). frame-ancestors / X-Frame-Options stop other sites
// from framing Tutumu (clickjacking); no camera/mic/location from the browser (photos use the file picker).
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), browsing-topics=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The Google Maps browser key (Vercel: GOOGLE_MAPS_KEY, restricted to tutumu.gr) for the business address picker.
  env: { NEXT_PUBLIC_GOOGLE_MAPS_KEY: process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || process.env.GOOGLE_MAPS_KEY || "" },
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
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
