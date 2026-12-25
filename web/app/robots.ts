import type { MetadataRoute } from "next";

import { SITE } from "@/lib/site";

// "/epixeirisi" alone would also block the public "/epixeiriseis" (robots rules are prefixes).
const PRIVATE = ["/garage", "/epixeirisi$", "/epixeirisi/", "/diaxeirisi", "/logariasmos", "/eidopoiiseis", "/neos-kodikos", "/ti-neo", "/ksexasa-kodiko", "/rantevou", "/prosklisi", "/selida", "/apegrafi", "/auth", "/api", "/prototype"];
// AI search crawlers are named on purpose: the site wants to be found and quoted by ChatGPT, Perplexity, Claude and Gemini.
// A named agent ignores the "*" group, so it gets the same private paths.
const AI_BOTS = ["OAI-SearchBot", "ChatGPT-User", "GPTBot", "PerplexityBot", "Perplexity-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "Google-Extended", "Applebot-Extended"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: PRIVATE }, { userAgent: AI_BOTS, allow: "/", disallow: PRIVATE }],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
