import type { MetadataRoute } from "next";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://tutumugr.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/garage", "/epixeirisi", "/diaxeirisi", "/logariasmos", "/eidopoiiseis", "/neos-kodikos", "/auth", "/prototype"] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
