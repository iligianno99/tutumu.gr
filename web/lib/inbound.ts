import "server-only";
import { SITE } from "@/lib/site";

// Email in the CRM: Brevo inbound parsing for crm.tutumu.gr posts to /api/inbound/<secret> (see migration 112).
// The webhook must point at the real domain: the vercel.app host redirects, and a redirect loses the POST.
export const INBOUND_BASE = SITE.includes("vercel.app") ? "https://tutumu.gr" : SITE;
export const INBOUND_DOMAIN = "crm.tutumu.gr";
export const brevo = (path: string, init?: RequestInit) => fetch(`https://api.brevo.com/v3${path}`, { ...init, cache: "no-store", headers: { "api-key": process.env.BREVO_API_KEY ?? "", accept: "application/json", "content-type": "application/json" } });

/** The inbound webhook Brevo has for crm.tutumu.gr, if any (url hidden: it carries the secret). */
export async function inboundHook(): Promise<{ ok: boolean; id?: number; error?: string }> {
  if (!process.env.BREVO_API_KEY) return { ok: false, error: "Λείπει το BREVO_API_KEY." };
  const r = await brevo("/webhooks?type=inbound");
  if (!r.ok) return { ok: false, error: `Brevo ${r.status}` };
  const j = (await r.json()) as { webhooks?: { id: number; domain?: string; url?: string }[] };
  const h = (j.webhooks ?? []).find((w) => w.domain === INBOUND_DOMAIN && w.url?.startsWith(`${INBOUND_BASE}/api/inbound/`));
  return h ? { ok: true, id: h.id } : { ok: false };
}


/** The transactional SMS webhook (delivery reports) Brevo has for /api/sms/<secret>, if any. */
export async function smsHook(): Promise<{ ok: boolean; error?: string }> {
  if (!process.env.BREVO_API_KEY) return { ok: false, error: "Λείπει το BREVO_API_KEY." };
  const r = await brevo("/webhooks?type=transactional");
  if (!r.ok) return { ok: false, error: `Brevo ${r.status}` };
  const j = (await r.json()) as { webhooks?: { url?: string }[] };
  return { ok: (j.webhooks ?? []).some((w) => w.url?.startsWith(`${INBOUND_BASE}/api/sms/`)) };
}
