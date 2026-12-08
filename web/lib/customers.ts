import "server-only";
import { createClient } from "@/lib/supabase/server";

// A business's customers: drivers it has served (bookings or jobs) and people it invited who have no account yet.
export type CustomerCar = { id: string; brand: string; model: string; plate: string; year: number | null; km: number; owner_id: string };
export type Invite = {
  id: string; token: string; name: string; email: string; phone: string; brand: string; model: string; plate: string; year: number | null;
  summary: string; email_sent_at: string | null; claimed_at: string | null; created_at: string;
};
export type Customer = { key: string; name: string; phone: string; email: string; cars: string[]; last: string; invite: boolean };
const CAR_COLS = "id, brand, model, plate, year, km, owner_id";
export const INVITE_COLS = "id, token, name, email, phone, brand, model, plate, year, summary, email_sent_at, claimed_at, created_at";

export async function listCustomers(bizId: string) {
  const supabase = await createClient();
  const [{ data: bk }, { data: jobs }, { data: inv }] = await Promise.all([
    supabase.from("bookings").select("owner_id, car_id, starts_at, invite_id").eq("business_id", bizId).limit(2000),
    supabase.from("activities").select("car_id, done_on, invite_id").eq("business_id", bizId).limit(2000),
    supabase.from("invites").select(INVITE_COLS).eq("business_id", bizId).is("claimed_at", null).order("created_at", { ascending: false }),
  ]);
  const carIds = [...new Set([...(bk ?? []), ...(jobs ?? [])].map((x) => x.car_id).filter(Boolean))] as string[];
  const { data: cars } = carIds.length ? await supabase.from("cars").select(CAR_COLS).in("id", carIds) : { data: [] };
  const carOf = new Map((cars ?? []).map((c) => [c.id, c as CustomerCar]));
  const last = new Map<string, string>();
  const seen = (key: string, d: string) => { if (!last.has(key) || d > last.get(key)!) last.set(key, d); };
  for (const b of bk ?? []) if (b.owner_id) seen(b.owner_id, b.starts_at.slice(0, 10)); else if (b.invite_id) seen(`i-${b.invite_id}`, b.starts_at.slice(0, 10));
  for (const j of jobs ?? []) { const o = j.car_id && carOf.get(j.car_id)?.owner_id; if (o) seen(o, j.done_on); else if (j.invite_id) seen(`i-${j.invite_id}`, j.done_on); }
  const owners = [...last.keys()].filter((k) => !k.startsWith("i-"));
  const { data: profiles } = owners.length ? await supabase.from("profiles").select("id, name, phone").in("id", owners) : { data: [] };
  const list: Customer[] = (profiles ?? []).map((p) => ({
    key: p.id, name: p.name || "Οδηγός", phone: p.phone, email: "", invite: false, last: last.get(p.id) ?? "",
    cars: [...carOf.values()].filter((c) => c.owner_id === p.id).map((c) => `${c.brand} ${c.model} · ${c.plate}`),
  }));
  for (const i of (inv ?? []) as Invite[]) list.push({
    key: `i-${i.id}`, name: i.name, phone: i.phone, email: i.email, invite: true, last: last.get(`i-${i.id}`) ?? i.created_at.slice(0, 10),
    cars: [`${i.brand} ${i.model} · ${i.plate}`],
  });
  return list.sort((a, b) => b.last.localeCompare(a.last));
}

export type HistoryJob = {
  id: string; kind: string; title: string; done_on: string; km: number; cost: number; business_comment: string; important: boolean;
  business_id: string | null; car_id: string | null; businesses: { name: string } | null;
};
export type HistoryBooking = { id: string; starts_at: string; ends_at: string; slot_label: string; status: string; car_id: string | null; services: { name: string } | null };
const JOB_COLS = "id, kind, title, done_on, km, cost, business_comment, important, business_id, car_id, businesses(name)";
const BK_COLS = "id, starts_at, ends_at, slot_label, status, car_id, services(name)";

// One customer: a driver (their uuid) or an invitation (i-<id>). Jobs by other businesses show only if important (database rule).
export async function getCustomer(bizId: string, key: string) {
  const supabase = await createClient();
  if (key.startsWith("i-")) {
    const id = key.slice(2);
    const { data: invite } = await supabase.from("invites").select(INVITE_COLS).eq("id", id).eq("business_id", bizId).maybeSingle();
    if (!invite) return null;
    const [{ data: bookings }, { data: jobs }] = await Promise.all([
      supabase.from("bookings").select(BK_COLS).eq("invite_id", id).order("starts_at", { ascending: false }),
      supabase.from("activities").select(JOB_COLS).eq("invite_id", id).order("done_on", { ascending: false }),
    ]);
    return { kind: "invite" as const, invite: invite as Invite, profile: null, cars: [] as CustomerCar[],
      bookings: (bookings ?? []) as unknown as HistoryBooking[], jobs: (jobs ?? []) as unknown as HistoryJob[] };
  }
  if (!/^[0-9a-f-]{36}$/.test(key)) return null;
  const [{ data: profile }, { data: cars }] = await Promise.all([
    supabase.from("profiles").select("id, name, phone").eq("id", key).maybeSingle(),
    supabase.from("cars").select(CAR_COLS).eq("owner_id", key).order("created_at"),
  ]);
  if (!profile || !cars?.length) return null;
  const ids = cars.map((c) => c.id);
  const [{ data: bookings }, { data: jobs }] = await Promise.all([
    supabase.from("bookings").select(BK_COLS).eq("business_id", bizId).in("car_id", ids).order("starts_at", { ascending: false }).limit(100),
    supabase.from("activities").select(JOB_COLS).in("car_id", ids).order("done_on", { ascending: false }).limit(200),
  ]);
  return { kind: "driver" as const, invite: null, profile: profile as { id: string; name: string; phone: string }, cars: cars as CustomerCar[],
    bookings: (bookings ?? []) as unknown as HistoryBooking[], jobs: (jobs ?? []) as unknown as HistoryJob[] };
}
