import "server-only";

// «Social» in Στατιστικά: organic Facebook Page and Instagram numbers from the Meta Graph API, read on the server only.
// Token: META_INSIGHTS_TOKEN (system user token, never expires) or else META_PAGE_TOKEN. A user/system-user token is
// swapped for the Page token through /me/accounts (META_PAGE_ID picks the Page when there are several). Nothing is
// written to Meta. Responses are cached for 30 minutes. Meta renames insight metrics now and then, so every metric
// set has fallbacks and a failing part shows its own error instead of breaking the page.
const GRAPH = "https://graph.facebook.com/v21.0";
const TTL = 1800;

export type SocialPost = {
  id: string; net: "fb" | "ig" | "tt"; at: string; text: string; url: string | null; img: string | null; kind: string;
  reach: number | null; views: number | null; clicks: number | null; likes: number; comments: number; shares: number; saved: number | null;
  campaign: string | null;
};
export type SocialErr = { part: string; msg: string; code?: number };
export type SocialData = {
  token: "insights" | "page" | null; at: string;
  page: { id: string; name: string; followers: number | null } | null;
  ig: { id: string; username: string; followers: number | null; media: number | null } | null;
  posts: SocialPost[]; errors: SocialErr[];
};

type GErr = { error?: { message?: string; code?: number } };
async function g<T>(path: string, token: string): Promise<{ ok: true; d: T } | { ok: false; msg: string; code?: number }> {
  try {
    const sep = path.includes("?") ? "&" : "?";
    const r = await fetch(`${GRAPH}/${path}${sep}access_token=${encodeURIComponent(token)}`, { next: { revalidate: TTL }, signal: AbortSignal.timeout(8000) });
    const j = (await r.json()) as T & GErr;
    if (!r.ok || j.error) return { ok: false, msg: j.error?.message ?? `HTTP ${r.status}`, code: j.error?.code };
    return { ok: true, d: j };
  } catch (e) {
    return { ok: false, msg: e instanceof Error ? e.message : "σφάλμα δικτύου" };
  }
}
// First variant that Meta accepts.
async function first<T>(paths: string[], token: string) {
  let last: { ok: false; msg: string; code?: number } = { ok: false, msg: "—" };
  for (const p of paths) { const r = await g<T>(p, token); if (r.ok) return r; last = r; }
  return last;
}

type Ins = { data?: { name: string; values?: { value?: number | Record<string, number> }[]; total_value?: { value?: number } }[] };
function metric(ins: Ins | undefined, ...names: string[]): number | null {
  for (const n of names) {
    const m = ins?.data?.find((x) => x.name === n);
    const v = m?.total_value?.value ?? m?.values?.[0]?.value;
    if (typeof v === "number") return v;
    if (v && typeof v === "object") return Object.values(v).reduce((a, b) => a + (Number(b) || 0), 0);
  }
  return null;
}
const campaignOf = (s: string) => s.match(/utm_campaign=([\w.-]+)/)?.[1] ?? null;

export function socialToken(): { token: string; kind: "insights" | "page" } | null {
  if (process.env.META_INSIGHTS_TOKEN) return { token: process.env.META_INSIGHTS_TOKEN, kind: "insights" };
  if (process.env.META_PAGE_TOKEN) return { token: process.env.META_PAGE_TOKEN, kind: "page" };
  return null;
}

export async function loadSocial(): Promise<SocialData> {
  const t = socialToken();
  const out: SocialData = { token: t?.kind ?? null, at: new Date().toISOString(), page: null, ig: null, posts: [], errors: [] };
  if (!t) return out;
  let token = t.token;

  // User or system-user token → Page token. With a Page token /me/accounts fails, and that is fine.
  const acc = await g<{ data?: { id: string; name: string; access_token?: string }[] }>("me/accounts?fields=id,name,access_token&limit=50", token);
  if (acc.ok && acc.d.data?.length) {
    const want = process.env.META_PAGE_ID;
    const p = acc.d.data.find((x) => x.id === want) ?? acc.d.data.find((x) => /tutumu/i.test(x.name)) ?? acc.d.data[0];
    if (p.access_token) token = p.access_token;
  }

  const me = await first<{ id: string; name: string; followers_count?: number; fan_count?: number; instagram_business_account?: { id: string; username?: string; followers_count?: number; media_count?: number } }>([
    "me?fields=id,name,followers_count,fan_count,instagram_business_account{id,username,followers_count,media_count}",
    "me?fields=id,name,instagram_business_account",
  ], token);
  if (!me.ok) { out.errors.push({ part: "Σελίδα Facebook", msg: me.msg, code: me.code }); return out; }
  out.page = { id: me.d.id, name: me.d.name, followers: me.d.followers_count ?? me.d.fan_count ?? null };
  const iga = me.d.instagram_business_account;
  if (iga) out.ig = { id: iga.id, username: iga.username ?? "", followers: iga.followers_count ?? null, media: iga.media_count ?? null };

  // Facebook posts: engagement from the post fields, reach/views/clicks from post insights (names changed in 2025).
  type FbPost = { id: string; message?: string; created_time: string; permalink_url?: string; full_picture?: string; status_type?: string;
    shares?: { count?: number }; reactions?: { summary?: { total_count?: number } }; comments?: { summary?: { total_count?: number } };
    attachments?: { data?: { media_type?: string; unshimmed_url?: string }[] } };
  const fb = await first<{ data?: FbPost[] }>([
    `${me.d.id}/published_posts?fields=id,message,created_time,permalink_url,full_picture,status_type,shares,reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0),attachments{media_type,unshimmed_url}&limit=20`,
    `${me.d.id}/published_posts?fields=id,message,created_time,permalink_url,full_picture,shares&limit=20`,
  ], token);
  if (!fb.ok) out.errors.push({ part: "Posts Facebook", msg: fb.msg, code: fb.code });
  else {
    let insErr: SocialErr | null = null;
    await Promise.all((fb.d.data ?? []).map(async (p) => {
      const ins = await first<Ins>([
        `${p.id}/insights?metric=post_total_media_view_unique,post_media_view,post_clicks`,
        `${p.id}/insights?metric=post_impressions_unique,post_impressions,post_clicks`,
        `${p.id}/insights?metric=post_clicks`,
      ], token);
      if (!ins.ok && !insErr) insErr = { part: "Insights posts Facebook", msg: ins.msg, code: ins.code };
      const d = ins.ok ? ins.d : undefined;
      const att = p.attachments?.data?.[0];
      const text = p.message ?? "";
      out.posts.push({
        id: p.id, net: "fb", at: p.created_time, text, url: p.permalink_url ?? null, img: p.full_picture ?? null,
        kind: att?.media_type === "video" || p.status_type === "added_video" ? "Βίντεο" : att?.media_type === "album" ? "Άλμπουμ" : p.full_picture ? "Εικόνα + link" : "Κείμενο",
        reach: metric(d, "post_total_media_view_unique", "post_impressions_unique"), views: metric(d, "post_media_view", "post_impressions"), clicks: metric(d, "post_clicks"),
        likes: p.reactions?.summary?.total_count ?? 0, comments: p.comments?.summary?.total_count ?? 0, shares: p.shares?.count ?? 0, saved: null,
        campaign: campaignOf(text) ?? campaignOf(att?.unshimmed_url ?? ""),
      });
    }));
    if (insErr) out.errors.push(insErr);
  }

  // Instagram media: likes/comments from the media, reach/views/saved/shares from media insights.
  if (out.ig) {
    type IgMedia = { id: string; caption?: string; media_type?: string; media_product_type?: string; timestamp: string; permalink?: string; media_url?: string; thumbnail_url?: string; like_count?: number; comments_count?: number };
    const ig = await g<{ data?: IgMedia[] }>(`${out.ig.id}/media?fields=id,caption,media_type,media_product_type,timestamp,permalink,media_url,thumbnail_url,like_count,comments_count&limit=20`, token);
    if (!ig.ok) out.errors.push({ part: "Posts Instagram", msg: ig.msg, code: ig.code });
    else {
      let insErr: SocialErr | null = null;
      await Promise.all((ig.d.data ?? []).map(async (m) => {
        const ins = await first<Ins>([
          `${m.id}/insights?metric=reach,views,saved,shares`,
          `${m.id}/insights?metric=reach,saved,shares`,
          `${m.id}/insights?metric=reach`,
        ], token);
        if (!ins.ok && !insErr) insErr = { part: "Insights Instagram", msg: ins.msg, code: ins.code };
        const d = ins.ok ? ins.d : undefined;
        out.posts.push({
          id: m.id, net: "ig", at: m.timestamp, text: m.caption ?? "", url: m.permalink ?? null, img: m.thumbnail_url ?? (m.media_type === "VIDEO" ? null : m.media_url ?? null),
          kind: m.media_product_type === "REELS" ? "Reel" : m.media_type === "CAROUSEL_ALBUM" ? "Carousel" : m.media_type === "VIDEO" ? "Βίντεο" : "Εικόνα",
          reach: metric(d, "reach"), views: metric(d, "views"), clicks: null,
          likes: m.like_count ?? 0, comments: m.comments_count ?? 0, shares: metric(d, "shares") ?? 0, saved: metric(d, "saved"),
          campaign: campaignOf(m.caption ?? ""),
        });
      }));
      if (insErr) out.errors.push(insErr);
    }
  }
  out.posts.sort((a, b) => b.at.localeCompare(a.at));
  return out;
}
