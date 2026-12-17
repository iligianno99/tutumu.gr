import Icon, { type IconName } from "@/components/Icon";

// Icon for a visit channel (keys of CHANNELS in lib/channels.ts) or a traffic source name, in the brand colour when known.
const CHANNEL: Record<string, IconName> = {
  organic_search: "search", direct: "arrow", organic_social: "users", referral: "link", ai: "spark", email: "mail",
  paid_search: "search", paid_social: "tag", display: "eye", video: "youtube", sms: "chat", other: "globe",
  invite: "store", friend: "userplus", print: "note",
};
const SOURCE: [RegExp, IconName][] = [
  [/facebook|^fb$|messenger/, "facebook"], [/instagram|^ig$/, "instagram"], [/tiktok/, "tiktok"], [/youtube|youtu\.be/, "youtube"],
  [/whatsapp/, "whatsapp"], [/viber/, "viber"], [/linkedin|lnkd/, "linkedin"], [/^(x|twitter|t\.co)$/, "xlogo"],
  [/google|gmail/, "google"], [/chatgpt|openai|claude|perplexity|gemini|copilot/, "spark"], [/bing|duckduckgo|yahoo|ecosia/, "search"],
  [/mail|newsletter|brevo/, "mail"], [/flyer|print|qr/, "note"], [/sms/, "chat"],
];

export function sourceIcon(src: string, channel?: string): IconName {
  const s = src.toLowerCase();
  return SOURCE.find(([re]) => re.test(s))?.[1] ?? (channel ? CHANNEL[channel] : undefined) ?? "globe";
}

export default function SourceIcon({ source, channel, s = 18 }: { source?: string | null; channel?: string; s?: number }) {
  const n = source ? sourceIcon(source, channel) : CHANNEL[channel ?? ""] ?? "globe";
  return <span className={`src-ic src-${n}`}><Icon n={n} s={s} /></span>;
}
