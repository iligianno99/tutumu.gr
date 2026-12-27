import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Trust } from "@/lib/bookings";

// A business's customers: drivers it has served (bookings or jobs) and people it invited who have no account yet.
export type CustomerCar = { id: string; brand: string; model: string; plate: string; year: number | null; km: number; owner_id: string };
export type Invite = {
  id: string; token: string; name: string; email: string; phone: string; brand: string; model: string; plate: string; year: number | null;
  summary: string; email_sent_at: string | null; claimed_at: string | null; created_at: string;
};
export type Customer = {
  key: string; name: string; phone: string; email: string; cars: string[]; brands: string[]; last: string; first: string; invite: boolean;
  bookings: number; upcoming: number; next: string; noShow: number; jobs: number; revenue: number;
  needs: string[]; // need tags of the customer's cars (lib/needs.ts)
};
const CAR_COLS = "id, brand, model, plate, year, km, owner_id";
export const INVITE_COLS = "id, token, name, email, phone, brand, model, plate, year, summary, email_sent_at, claimed_at, created_at";

// Customers with counts for the business's CRM list: bookings, upcoming, no-shows, jobs, revenue, first and last visit.
export async function listCustomers(bizId: string) {
  const supabase = await createClient();
  const [{ data: bk }, { data: jobs }, { data: inv }, { data: nd }] = await Promise.all([
    supabase.from("bookings").select("owner_id, car_id, starts_at, status, invite_id").eq("business_id", bizId).limit(5000),
    supabase.from("activities").select("car_id, done_on, cost, invite_id").eq("business_id", bizId).limit(5000),
    supabase.from("invites").select(INVITE_COLS).eq("business_id", bizId).is("claimed_at", null).order("created_at", { ascending: false }),
    supabase.rpc("business_customer_needs"),
  ]);
  const needsOf = new Map<string, Set<string>>();
  for (const n of (nd ?? []) as { owner_id: string; tag: string }[]) { const x = needsOf.get(n.owner_id) ?? new Set(); x.add(n.tag); needsOf.set(n.owner_id, x); }
  const carIds = [...new Set([...(bk ?? []), ...(jobs ?? [])].map((x) => x.car_id).filter(Boolean))] as string[];
  const { data: cars } = carIds.length ? await supabase.from("cars").select(CAR_COLS).in("id", carIds) : { data: [] };
  const carOf = new Map((cars ?? []).map((c) => [c.id, c as CustomerCar]));
  const now = new Date().toISOString();
  type Acc = { last: string; first: string; bookings: number; upcoming: number; next: string; noShow: number; jobs: number; revenue: number };
  const acc = new Map<string, Acc>();
  const get = (k: string) => { let a = acc.get(k); if (!a) { a = { last: "", first: "", bookings: 0, upcoming: 0, next: "", noShow: 0, jobs: 0, revenue: 0 }; acc.set(k, a); } return a; };
  const seen = (a: Acc, d: string) => { if (d > a.last) a.last = d; if (!a.first || d < a.first) a.first = d; };
  for (const b of bk ?? []) {
    const k = b.owner_id ?? (b.invite_id ? `i-${b.invite_id}` : null); if (!k) continue;
    const a = get(k);
    if (b.status === "cancelled") continue;
    a.bookings++;
    if (b.status === "no_show") a.noShow++;
    if ((b.status === "requested" || b.status === "approved") && b.starts_at >= now) { a.upcoming++; if (!a.next || b.starts_at < a.next) a.next = b.starts_at; }
    else seen(a, b.starts_at.slice(0, 10));
  }
  for (const j of jobs ?? []) {
    const o = j.car_id ? carOf.get(j.car_id)?.owner_id : undefined;
    const k = o ?? (j.invite_id ? `i-${j.invite_id}` : null); if (!k) continue;
    const a = get(k); a.jobs++; a.revenue += Number(j.cost) || 0; seen(a, j.done_on);
  }
  const owners = [...acc.keys()].filter((k) => !k.startsWith("i-"));
  const { data: profiles } = owners.length ? await supabase.from("profiles").select("id, name, phone").in("id", owners) : { data: [] };
  const list: Customer[] = (profiles ?? []).map((p) => {
    const mine = [...carOf.values()].filter((c) => c.owner_id === p.id);
    return {
      key: p.id, name: p.name || "Οδηγός", phone: p.phone, email: "", invite: false, ...acc.get(p.id)!, needs: [...(needsOf.get(p.id) ?? [])],
      cars: mine.map((c) => `${c.brand} ${c.model} · ${c.plate}`), brands: [...new Set(mine.map((c) => c.brand))],
    };
  });
  for (const i of (inv ?? []) as Invite[]) {
    const a = acc.get(`i-${i.id}`) ?? get(`i-${i.id}`);
    list.push({
      key: `i-${i.id}`, name: i.name, phone: i.phone, email: i.email, invite: true, ...a, needs: [],
      last: a.last || i.created_at.slice(0, 10), first: a.first || i.created_at.slice(0, 10),
      cars: [`${i.brand} ${i.model} · ${i.plate}`], brands: [i.brand],
    });
  }
  return list.sort((a, b) => (b.next || b.last).localeCompare(a.next || a.last));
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

// Reliability of the given drivers (only customers of the caller's business come back).
export async function getTrust(ids: (string | null | undefined)[]): Promise<Record<string, Trust>> {
  const list = [...new Set(ids.filter((x): x is string => !!x))];
  if (!list.length) return {};
  const supabase = await createClient();
  const [{ data }, { data: rt }] = await Promise.all([
    supabase.rpc("driver_trust", { p_owners: list }),
    supabase.rpc("customer_rating_summary", { p_owners: list }),
  ]);
  type R = { owner_id: string; rated: number; communication: number | null; payment: number | null };
  const rated = new Map(((rt ?? []) as R[]).map((r) => [r.owner_id, r]));
  return Object.fromEntries(((data ?? []) as Trust[]).map((t) => {
    const r = rated.get(t.owner_id);
    return [t.owner_id, { ...t, rated: r?.rated ?? 0, communication: r?.communication ?? null, payment: r?.payment ?? null }];
  }));
}

// This business's ratings of its customer's jobs, by job id.
export type CustomerRating = { activity_id: string; communication: number; payment: number; note: string; updated_at: string };
export async function getRatings(bizId: string, jobIds: string[]): Promise<Record<string, CustomerRating>> {
  if (!jobIds.length) return {};
  const supabase = await createClient();
  const { data } = await supabase.from("customer_ratings").select("activity_id, communication, payment, note, updated_at").eq("business_id", bizId).in("activity_id", jobIds);
  return Object.fromEntries(((data ?? []) as CustomerRating[]).map((r) => [r.activity_id, r]));
}
