import { BRAND_LOGOS, brandKey } from "@/lib/brandLogos";

/** Round brand badge: the logo (Simple Icons) on the brand colour, or the initials when there is none. Server-rendered SVG. */
export default function BrandBadge({ brand, size = 34 }: { brand: string; size?: number }) {
  const logo = BRAND_LOGOS[brandKey(brand)];
  const hex = logo ? `#${logo[0]}` : "#5f5c78";
  const n = parseInt(hex.slice(1), 16), lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  const ink = lum > 0.6 ? "#14122b" : "#fff";
  const initials = brand.replace(/[^\p{L}\p{N} -]/gu, "").split(/[\s-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <span className="brb" style={{ width: size, height: size, background: hex, color: ink }} aria-hidden>
      {logo ? <svg viewBox="0 0 24 24" width={size * 0.58} height={size * 0.58} fill="currentColor"><path d={logo[1]} /></svg> : <b style={{ fontSize: size * 0.36 }}>{initials}</b>}
    </span>
  );
}
