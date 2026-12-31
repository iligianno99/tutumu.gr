import "server-only";
import { validArea } from "@/lib/biz";
import { createClient } from "@/lib/supabase/server";
import { BIZ_COLS, bizImg, type Business, type Service } from "@/lib/biz";
import { REVIEW_COLS, athens, type Busy, type Review } from "@/lib/bookings";

export type BizPhoto = { id: string; path: string; url: string; position: number };

// The signed-in business's own page with its photos and services (one business per account).
export async function getMyBusiness(ownerId: string) {
  const supabase = await createClient();
  const { data: b } = await supabase.from("businesses").select(BIZ_COLS).eq("owner_id", ownerId).order("created_at").limit(1).maybeSingle();
  if (!b) return null;
  const [{ data: photos }, { data: services }] = await Promise.all([
    supabase.from("photos").select("id, path, position").eq("business_id", b.id).order("position"),
    supabase.from("services").select("*").eq("business_id", b.id).order("position").order("created_at"),
  ]);
  return {
    biz: { ...(b as Business), area: validArea((b as Business).area ?? "") ? (b as Business).area : "" },
    photos: (photos ?? []).map((p) => ({ ...p, url: bizImg(p.path) })) as BizPhoto[],
    services: (services ?? []) as Service[],
  };
}

// A public business page by slug (active ones; the owner and admins also see it while pending).
export async function getBusinessBySlug(slug: string) {
  const supabase = await createClient();
  const { data: b } = await supabase.from("businesses").select(BIZ_COLS).eq("slug", slug).maybeSingle();
  if (!b) return null;
  const d0 = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens" }).format(new Date());
  const [{ data: photos }, { data: services }, { data: promos }] = await Promise.all([
    supabase.from("photos").select("id, path, position").eq("business_id", b.id).order("position"),
    supabase.from("services").select("*").eq("business_id", b.id).order("position").order("created_at"),
    supabase.from("promotions").select("id, title, description, brands, valid_until").eq("business_id", b.id).gte("valid_until", d0).order("valid_until"),
  ]);
  return {
    biz: { ...(b as Business), area: validArea((b as Business).area ?? "") ? (b as Business).area : "" },
    photos: (photos ?? []).map((p) => ({ ...p, url: bizImg(p.path) })) as BizPhoto[],
    services: (services ?? []) as Service[],
    promos: (promos ?? []) as { id: string; title: string; description: string; brands: string[]; valid_until: string }[],
  };
}

// Latest reviews of a business (public).
export async function getReviews(bizId: string, limit = 30) {
  const supabase = await createClient();
  const { data } = await supabase.from("reviews").select(REVIEW_COLS).eq("business_id", bizId).order("created_at", { ascending: false }).limit(limit);
  const list = (data ?? []) as (Review & { job?: { title: string; kind: string } })[];
  // The job each review is about (title and kind only; owner 31/12/2026).
  if (list.length) {
    const { data: jobs } = await supabase.rpc("review_jobs", { p_reviews: list.map((r) => r.id) });
    const of = new Map(((jobs ?? []) as { review_id: string; title: string; kind: string }[]).map((j) => [j.review_id, j]));
    for (const r of list) { const j = of.get(r.id); if (j) r.job = { title: j.title, kind: j.kind }; }
  }
  return list;
}

// Busy times of a business for the next 31 days (no names), as local Greek dates and minutes.
export async function getBusy(bizId: string) {
  const supabase = await createClient();
  const from = new Date(), to = new Date(Date.now() + 31 * 86400000);
  const { data: busy } = await supabase.rpc("busy_slots", { p_business: bizId, p_from: from.toISOString(), p_to: to.toISOString() });
  const slots: Busy[] = ((busy ?? []) as { starts_at: string; ends_at: string }[]).map((x) => {
    const s = athens(x.starts_at), e = athens(x.ends_at);
    return { d: s.ymd, s: s.min, e: e.ymd === s.ymd ? e.min : 24 * 60 };
  });
  return { busy: slots, now: athens(from) };
}

// What the booking form needs: the driver's cars and the business's busy times.
export async function getBookingData(bizId: string, ownerId: string) {
  const supabase = await createClient();
  const [{ data: cars }, { data: last }, b] = await Promise.all([
    supabase.from("cars").select("id, brand, model, plate").eq("owner_id", ownerId).order("created_at"),
    // The address of the driver's last booking at their place, to prefill the next one.
    supabase.from("bookings").select("address").eq("owner_id", ownerId).neq("address", "").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    getBusy(bizId),
  ]);
  return { cars: (cars ?? []).map((c) => ({ id: c.id, label: `${c.brand} ${c.model} · ${c.plate}` })), lastAddress: (last?.address as string | undefined) ?? "", ...b };
}

// Job kinds this business may record (from its types).
export async function allowedKinds(types: string[]) {
  const supabase = await createClient();
  const { data } = await supabase.from("business_type_kinds").select("kind").in("business_type", types.length ? types : ["Γενικό συνεργείο"]);
  return (data ?? []).map((x) => x.kind as string);
}
