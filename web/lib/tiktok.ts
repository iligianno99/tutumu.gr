import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { SocialPost, SocialErr } from "@/lib/metaSocial";

// TikTok in Στατιστικά → Social (owner 01/01/2027): Tutumu's own account, connected once through Login Kit
// (/api/tiktok/start → /api/tiktok/callback). Tokens live in `tiktok_auth` (admin functions only); the access token
// lasts a day and is refreshed here with the refresh token (a year). Read only: profile stats and the last 20 videos.
const API = "https://open.tiktokapis.com/v2";
export const TT_SCOPES = "user.info.basic,user.info.stats,video.list";
export const ttRedirect = () => `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://tutumu.gr"}/api/tiktok/callback`;
export const ttConfigured = () => !!(process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET);

type Tok = { access_token?: string; refresh_token?: string; open_id?: string; expires_in?: number; refresh_expires_in?: number; scope?: string; error?: string; error_description?: string };

export async function ttToken(body: Record<string, string>): Promise<Tok> {
  const r = await fetch(`${API}/oauth/token/`, {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(10000),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_key: process.env.TIKTOK_CLIENT_KEY ?? "", client_secret: process.env.TIKTOK_CLIENT_SECRET ?? "", ...body }),
  });
  return (await r.json().catch(() => ({ error: `HTTP ${r.status}` }))) as Tok;
}

export type TikTokData = {
  configured: boolean; connected: boolean;
  user: { name: string; avatar: string | null; followers: number | null; likes: number | null; videos: number | null } | null;
  posts: SocialPost[]; errors: SocialErr[];
};

type Row = { access_token: string; refresh_token: string; access_expires: string; refresh_expires: string };
type ApiErr = { error?: { code?: string; message?: string } };

export async function loadTikTok(): Promise<TikTokData> {
  const out: TikTokData = { configured: ttConfigured(), connected: false, user: null, posts: [], errors: [] };
  if (!out.configured) return out;
  const supabase = await createClient();
  const { data: row } = await supabase.rpc("tiktok_auth_get");
  const r = row as Row | null;
  if (!r) return out;
  out.connected = true;
  let token = r.access_token;

  if (new Date(r.access_expires).getTime() - Date.now() < 5 * 60_000) {
    if (new Date(r.refresh_expires).getTime() < Date.now()) {
      out.errors.push({ part: "TikTok", msg: "Η σύνδεση έληξε: πάτα «Σύνδεση TikTok» ξανά." });
      return out;
    }
    const t = await ttToken({ grant_type: "refresh_token", refresh_token: r.refresh_token });
    if (!t.access_token) { out.errors.push({ part: "TikTok", msg: t.error_description || t.error || "Η ανανέωση της σύνδεσης απέτυχε." }); return out; }
    await supabase.rpc("tiktok_auth_save", { p: t });
    token = t.access_token;
  }
  const h = { Authorization: `Bearer ${token}` };

  try {
    const u = await fetch(`${API}/user/info/?fields=open_id,display_name,avatar_url,follower_count,likes_count,video_count`, { headers: h, cache: "no-store", signal: AbortSignal.timeout(8000) });
    const j = (await u.json()) as ApiErr & { data?: { user?: { display_name?: string; avatar_url?: string; follower_count?: number; likes_count?: number; video_count?: number } } };
    if (j.error?.code && j.error.code !== "ok") out.errors.push({ part: "Λογαριασμός TikTok", msg: j.error.message || j.error.code });
    const x = j.data?.user;
    if (x) out.user = { name: x.display_name ?? "TikTok", avatar: x.avatar_url ?? null, followers: x.follower_count ?? null, likes: x.likes_count ?? null, videos: x.video_count ?? null };
  } catch (e) { out.errors.push({ part: "Λογαριασμός TikTok", msg: e instanceof Error ? e.message : "σφάλμα δικτύου" }); }

  try {
    const v = await fetch(`${API}/video/list/?fields=id,title,video_description,create_time,cover_image_url,share_url,view_count,like_count,comment_count,share_count`, {
      method: "POST", headers: { ...h, "Content-Type": "application/json" }, body: JSON.stringify({ max_count: 20 }), cache: "no-store", signal: AbortSignal.timeout(8000),
    });
    const j = (await v.json()) as ApiErr & { data?: { videos?: { id: string; title?: string; video_description?: string; create_time?: number; cover_image_url?: string; share_url?: string; view_count?: number; like_count?: number; comment_count?: number; share_count?: number }[] } };
    if (j.error?.code && j.error.code !== "ok") out.errors.push({ part: "Βίντεο TikTok", msg: j.error.message || j.error.code });
    for (const x of j.data?.videos ?? []) {
      const text = x.title || x.video_description || "";
      out.posts.push({
        id: `tt_${x.id}`, net: "tt", at: new Date((x.create_time ?? 0) * 1000).toISOString(), text, url: x.share_url ?? null, img: x.cover_image_url ?? null, kind: "Βίντεο",
        reach: null, views: x.view_count ?? null, clicks: null, likes: x.like_count ?? 0, comments: x.comment_count ?? 0, shares: x.share_count ?? 0, saved: null,
        campaign: text.match(/utm_campaign=([\w.-]+)/)?.[1] ?? null,
      });
    }
  } catch (e) { out.errors.push({ part: "Βίντεο TikTok", msg: e instanceof Error ? e.message : "σφάλμα δικτύου" }); }
  return out;
}
