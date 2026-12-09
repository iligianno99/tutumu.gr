// First non-direct touch for sign-up attribution (browser only). Kept in localStorage for 30 days: channel, source,
// campaign, landing page and time; no identifier. VisitTracker records it, SignUpForm sends it as `src` (see signup_sources).
import { classify } from "@/lib/channels";

const KEY = "tutumu-src";
const DAYS30 = 30 * 864e5;
export type Touch = { c: string; s: string | null; m: string | null; l: string; t: number };

export function readTouch(): Touch | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Touch | null;
    return v && typeof v.c === "string" && Date.now() - v.t < DAYS30 ? v : null;
  } catch { return null; }
}

/** Records this page load's touch unless a non-direct one from the last 30 days is already kept. */
export function rememberTouch(referrer: string, query: string, path: string) {
  try {
    const cur = readTouch();
    const { channel, source, campaign } = classify(referrer, query);
    if (cur && (cur.c !== "direct" || channel === "direct")) return;
    localStorage.setItem(KEY, JSON.stringify({ c: channel, s: source, m: campaign, l: path, t: Date.now() } satisfies Touch));
  } catch { /* storage blocked: the same-day session still counts */ }
}
