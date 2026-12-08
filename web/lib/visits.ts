import "server-only";
import { headers } from "next/headers";

// Anonymous visitor fingerprint (IP + browser). Never stored: the database hashes it with a salt that changes daily.
export async function visitFp() {
  const h = await headers();
  const ua = h.get("user-agent") ?? "";
  if (!ua || /bot|crawl|spider|slurp|preview|headless|lighthouse|vercel|curl|wget|python|node-fetch/i.test(ua)) return null;
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "";
  return `${ip}|${ua}`;
}
