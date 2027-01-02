// Visit channels, close to Google Analytics 4's default channel grouping. classify() runs in /api/v on the first page view
// of a visit; labels are shown on /diaxeirisi/statistika. Keep the keys in step with the check in site_sessions.channel.
export const CHANNELS = {
  organic_search: "Οργανική αναζήτηση", direct: "Απευθείας", organic_social: "Social", referral: "Παραπομπές",
  ai: "AI βοηθοί", email: "Email", paid_search: "Διαφήμιση αναζήτησης", paid_social: "Διαφήμιση social",
  display: "Display", video: "Video", sms: "SMS", other: "Άλλο", invite: "Πρόσκληση επιχείρησης", friend: "Σύσταση φίλου", print: "Έντυπα / QR",
} as const;
export type Channel = keyof typeof CHANNELS;
export const channelLabel = (k: string) => CHANNELS[k as Channel] ?? k;

const OWN = /(^|\.)(tutumu\.gr|tutumugr\.vercel\.app|localhost)$/;
const AI = /(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|bard\.google\.com|copilot\.microsoft\.com|you\.com|poe\.com|deepseek\.com|meta\.ai|grok\.com)$/;
const MAIL = /(^|\.)(mail\.google\.com|outlook\.(live|office)\.com|mail\.yahoo\.com|webmail\.|mail\.)|com\.google\.android\.gm$/;
const SEARCH = /(^|\.)(google\.[a-z.]+|bing\.com|yahoo\.com|duckduckgo\.com|yandex\.[a-z.]+|ecosia\.org|baidu\.com|startpage\.com|qwant\.com|search\.brave\.com|naver\.com|seznam\.cz)$|googlequicksearchbox$/;
const SOCIAL = /(^|\.)(facebook\.com|fb\.com|fb\.me|instagram\.com|t\.co|twitter\.com|x\.com|linkedin\.com|lnkd\.in|reddit\.com|pinterest\.[a-z.]+|tiktok\.com|threads\.net|threads\.com|snapchat\.com|tumblr\.com|messenger\.com|whatsapp\.com|telegram\.org|t\.me|viber\.com)$|com\.(facebook\.katana|instagram\.android|twitter\.android|linkedin\.android|zhiliaoapp\.musically)$/;
const VIDEO = /(^|\.)(youtube\.com|youtu\.be|vimeo\.com|twitch\.tv|dailymotion\.com)$/;

const kind = (s: string) => AI.test(s) ? "ai" : MAIL.test(s) ? "email" : VIDEO.test(s) ? "video" : SEARCH.test(s) ? "search" : SOCIAL.test(s) ? "social" : null;
const NAMES: [RegExp, string][] = [
  [/^mail\.google\.|com\.google\.android\.gm$/, "gmail"], [/^gemini\.google\./, "gemini"], [/(^|\.)google\.[a-z.]+$|googlequicksearchbox$/, "google"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$|facebook\.katana$/, "facebook"], [/(^|\.)instagram\.com$|instagram\.android$/, "instagram"],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$/, "x"], [/(^|\.)(chatgpt\.com|chat\.openai\.com)$/, "chatgpt"], [/(^|\.)copilot\.microsoft\.com$/, "copilot"], [/(^|\.)perplexity\.ai$/, "perplexity"], [/(^|\.)claude\.ai$/, "claude"], [/(^|\.)deepseek\.com$/, "deepseek"], [/(^|\.)grok\.com$/, "grok"], [/(^|\.)bing\.com$/, "bing"], [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
];
const short = (h: string) => NAMES.find(([re]) => re.test(h))?.[1] ?? h.replace(/^(www|m|l|lm|mobile)\./, "");

/** Channel and source from the referrer and the landing page's query string. */
export const cleanCampaign = (v: string | null | undefined) => {
  const t = (v ?? "").trim();
  return (/^[A-Za-z0-9_.-]+/.exec(t)?.[0] ?? t) || null;
};
export function classify(referrer: string, query: string): { channel: Channel; source: string | null; campaign: string | null } {
  const q = new URLSearchParams(query.slice(0, 1000));
  // A friend's share link (?ref=<profiles.ref_code>): the code is the source.
  const ref = (q.get("ref") ?? "").toLowerCase();
  if (/^[0-9a-f]{8}$/.test(ref)) return { channel: "friend", source: ref, campaign: null };
  let host = "";
  try { const u = new URL(referrer); host = u.protocol === "android-app:" ? u.hostname || u.pathname.replace(/^\/\//, "").split("/")[0] : u.hostname; } catch {}
  host = host.toLowerCase();
  if (OWN.test(host)) host = "";
  // Instagram adds utm_source=ig to links shared from its app (Facebook sometimes fb): one name per network.
  const src = ((v: string) => ({ ig: "instagram", fb: "facebook" } as Record<string, string>)[v] ?? (v.includes(".") ? short(v) : v))((q.get("utm_source") ?? "").toLowerCase().trim());
  const med = (q.get("utm_medium") ?? "").toLowerCase().trim();
  // Keep only the slug: when a link is pasted, apps sometimes glue the next word to it (fb-omadesΕίναι).
  const campaign = cleanCampaign(q.get("utm_campaign"));
  const source = src || (host ? short(host) : null);
  const sk = kind(src) ?? (/^(google|bing|yahoo|duckduckgo|ecosia)$/.test(src) ? "search" : /^(facebook|fb|instagram|ig|twitter|x|linkedin|tiktok|reddit|pinterest|threads|messenger|whatsapp|viber|telegram)$/.test(src) ? "social" : /^(youtube|vimeo)$/.test(src) ? "video" : /^(chatgpt|openai|perplexity|claude|gemini|copilot)$/.test(src) ? "ai" : null) ?? kind(host);
  const out = (channel: Channel) => ({ channel, source: source ?? (channel === "paid_search" ? "google" : channel === "organic_social" && q.has("fbclid") ? "facebook" : null), campaign });

  // Printed flyers (QR codes): /f redirects with utm_medium=print.
  if (/^(print|qr|flyer|offline)$/.test(med)) return out("print");
  if (q.has("gclid") || q.has("gbraid") || q.has("wbraid") || q.has("msclkid") || q.has("gad_source")) return out(sk === "social" ? "paid_social" : sk === "video" ? "video" : "paid_search");
  if (med) {
    if (/^(.*cp.*|ppc|retargeting|paid.*)$/.test(med)) return out(sk === "social" ? "paid_social" : sk === "search" ? "paid_search" : sk === "video" ? "video" : "display");
    if (/^(display|banner|expandable|interstitial|cpm)$/.test(med)) return out("display");
    if (/^(e[-_ ]?mail|newsletter)$/.test(med) || src === "email" || src === "newsletter") return out("email");
    if (med === "sms" || src === "sms") return out("sms");
    if (/^(social|social[-_ ]?(network|media)|sm|organic[-_ ]?social)$/.test(med)) return out("organic_social");
    if (med === "organic") return out(sk === "ai" ? "ai" : "organic_search");
    if (med === "video") return out("video");
    if (/^(referral|app|link)$/.test(med)) return out(sk === "search" ? "organic_search" : sk === "social" ? "organic_social" : sk === "ai" ? "ai" : "referral");
  }
  if (src && sk) return out(sk === "search" ? "organic_search" : sk === "social" ? "organic_social" : sk as Channel);
  if (src || med || campaign) return out(host && kind(host) ? ({ search: "organic_search", social: "organic_social" } as Record<string, Channel>)[kind(host)!] ?? (kind(host) as Channel) : "other");
  if (!host) return out(q.has("fbclid") ? "organic_social" : "direct");
  const hk = kind(host);
  return out(hk === "search" ? "organic_search" : hk === "social" ? "organic_social" : hk ? (hk as Channel) : "referral");
}
