import type { MetadataRoute } from "next";

import { SITE } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // "/epixeirisi" alone would also block the public "/epixeiriseis" (robots rules are prefixes).
    rules: { userAgent: "*", allow: "/", disallow: ["/garage", "/epixeirisi$", "/epixeirisi/", "/diaxeirisi", "/logariasmos", "/eidopoiiseis", "/neos-kodikos", "/ksexasa-kodiko", "/rantevou", "/prosklisi", "/apegrafi", "/auth", "/api", "/prototype"] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
