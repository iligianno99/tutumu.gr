import { NextResponse } from "next/server";
import { GUIDES } from "@/lib/guides";
import { INDEXNOW_KEY } from "@/lib/indexnow";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

// Daily Vercel cron (vercel.json): guides published or updated today (Athens date) go to IndexNow, with the guides index.
// Scheduled guides go live at midnight without a deploy, so this is what tells Bing the same morning.
// With CRON_SECRET set in Vercel, only the cron (Authorization: Bearer <secret>) may call it.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ ok: false }, { status: 401 });
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens" }).format(new Date());
  const fresh = GUIDES.filter((g) => g.published <= today && (g.published === today || g.updated === today));
  if (!fresh.length) return NextResponse.json({ ok: true, sent: 0 });
  const urlList = [...fresh.map((g) => `${SITE}/chrisima/${g.slug}`), `${SITE}/chrisima`];
  const host = new URL(SITE).host;
  const r = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST", headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`, urlList }),
  });
  return NextResponse.json({ ok: r.ok, status: r.status, sent: urlList.length, urlList });
}
