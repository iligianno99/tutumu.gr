// First non-direct touch for sign-up attribution (browser only). Kept in localStorage for 30 days: channel, source,
// campaign, landing page and time; no identifier. VisitTracker records it, SignUpForm sends it as `src` (see signup_sources).
import { classify } from "@/lib/channels";

const KEY = "tutumu-src";
const DAYS30 = 30 * 864e5;
// f/ft: the last Meta ad click id (fbclid) and when it was first seen, kept 7 days (Meta's click window) even when the
// first touch itself is older; sent with the sign-up so the app can report it to Meta as `fbc` (migration 145).
export type Touch = { c: string; s: string | null; m: string | null; l: string; t: number; f?: string; ft?: number };
const DAYS7 = 7 * 864e5;
const FBCLID = /^[A-Za-z0-9_-]{10,500}$/;

export function readTouch(): Touch | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Touch | null;
    if (!v || typeof v.c !== "string" || Date.now() - v.t >= DAYS30) return null;
    if (v.f && !(typeof v.ft === "number" && Date.now() - v.ft < DAYS7 && FBCLID.test(v.f))) { delete v.f; delete v.ft; }
    return v;
  } catch { return null; }
}

/** Records this page load's touch unless a non-direct one from the last 30 days is already kept. */
export function rememberTouch(referrer: string, query: string, path: string) {
  try {
    const cur = readTouch();
    const { channel, source, campaign } = classify(referrer, query);
    const fb = (new URLSearchParams(query.slice(0, 2000)).get("fbclid") ?? "").trim();
    const click = FBCLID.test(fb) ? { f: fb, ft: cur?.f === fb && cur.ft ? cur.ft : Date.now() } : cur?.f ? { f: cur.f, ft: cur.ft } : {};
    if (cur && (cur.c !== "direct" || channel === "direct")) {
      if (click.f && click.f !== cur.f) localStorage.setItem(KEY, JSON.stringify({ ...cur, ...click }));
      return;
    }
    localStorage.setItem(KEY, JSON.stringify({ c: channel, s: source, m: campaign, l: path, t: Date.now(), ...click } satisfies Touch));
  } catch { /* storage blocked: the same-day session still counts */ }
}

/** The kept touch as a short URL value, so it survives a switch of browser (see components/GoogleButton). */
export function touchParam(): string {
  const t = readTouch();
  if (!t || t.c === "direct") return "";
  try { return btoa(unescape(encodeURIComponent(JSON.stringify(t)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); } catch { return ""; }
}

/** A page opened with `?t=` (from an in-app browser that cannot sign in with Google): keep that touch unless a non-direct one is already here. */
export function importTouch(query: string) {
  try {
    const raw = new URLSearchParams(query).get("t");
    if (!raw || raw.length > 1500) return;
    const v = JSON.parse(decodeURIComponent(escape(atob(raw.replace(/-/g, "+").replace(/_/g, "/"))))) as Touch;
    if (typeof v?.c !== "string" || v.c === "direct" || typeof v.t !== "number" || Date.now() - v.t > DAYS30 || v.t > Date.now() + 864e5) return;
    const cur = readTouch();
    if (cur && cur.c !== "direct") return;
    const str = (x: unknown, n: number) => (typeof x === "string" ? x.slice(0, n) : null);
    localStorage.setItem(KEY, JSON.stringify({ c: v.c.slice(0, 20), s: str(v.s, 60), m: str(v.m, 80), l: str(v.l, 200) ?? "/", t: v.t,
      ...(typeof v.f === "string" && FBCLID.test(v.f) && typeof v.ft === "number" ? { f: v.f, ft: v.ft } : {}) } satisfies Touch));
  } catch { /* bad value: ignore */ }
}
