// Public site address for canonical URLs, sitemap and structured data. Set NEXT_PUBLIC_SITE_URL when the domain changes.
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://tutumugr.vercel.app").replace(/\/$/, "");

/** JSON-LD script body, safe to inline. */
export const ldJson = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });

/** BreadcrumbList for a path of [name, path] pairs (path relative to the site root). */
export const crumbs = (items: [string, string][]) => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE}${path}` })),
});

/** ItemList of business pages (directory, type and area pages), for search and AI answers. */
export const itemList = (name: string, items: { name: string; slug: string }[]) => ({
  "@context": "https://schema.org", "@type": "ItemList", name, numberOfItems: items.length,
  itemListElement: items.slice(0, 50).map((b, i) => ({ "@type": "ListItem", position: i + 1, name: b.name, url: `${SITE}/epixeiriseis/${b.slug}` })),
});

/** Tutumu's own social profiles (Organization sameAs, /llms.txt). */
export const SOCIAL = { Facebook: "https://www.facebook.com/tutumuappgr", Instagram: "https://www.instagram.com/tutumu.gr/", TikTok: "https://www.tiktok.com/@tutumu.gr" };
