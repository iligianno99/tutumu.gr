import "server-only";
import { createClient } from "@/lib/supabase/server";
import { BIZ_COLS, bizImg, type Business, type Service } from "@/lib/biz";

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
    biz: b as Business,
    photos: (photos ?? []).map((p) => ({ ...p, url: bizImg(p.path) })) as BizPhoto[],
    services: (services ?? []) as Service[],
  };
}

// A public business page by slug (active ones; the owner and admins also see it while pending).
export async function getBusinessBySlug(slug: string) {
  const supabase = await createClient();
  const { data: b } = await supabase.from("businesses").select(BIZ_COLS).eq("slug", slug).maybeSingle();
  if (!b) return null;
  const [{ data: photos }, { data: services }] = await Promise.all([
    supabase.from("photos").select("id, path, position").eq("business_id", b.id).order("position"),
    supabase.from("services").select("*").eq("business_id", b.id).order("position").order("created_at"),
  ]);
  return {
    biz: b as Business,
    photos: (photos ?? []).map((p) => ({ ...p, url: bizImg(p.path) })) as BizPhoto[],
    services: (services ?? []) as Service[],
  };
}
