"use server";

// «Πού πάρκαρα» and the fuel log (migration 102). Only the current parking spot per car is kept.
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { today } from "@/lib/cars";

type Result = { ok: true } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });
const MAX_MIN = 24 * 60;

async function ownCar(carId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("cars").select("id").eq("id", carId).maybeSingle();
  return data ? supabase : null;
}
const refresh = () => { revalidatePath("/garage"); revalidatePath("/garage/parkarisma"); };

// Save where the car is parked (replaces the previous spot), with an optional note, photo and paid time in minutes.
export async function saveParking(form: FormData): Promise<Result> {
  await requireRole("owner");
  const carId = String(form.get("car") ?? "");
  const lat = Number(form.get("lat")), lng = Number(form.get("lng")), acc = Math.round(Number(form.get("acc")) || 0);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return fail("Δεν βρέθηκε η θέση. Δοκίμασε ξανά.");
  const mins = Math.min(MAX_MIN, Math.max(0, Math.round(Number(form.get("paid")) || 0)));
  const supabase = await ownCar(carId);
  if (!supabase) return fail("Το αυτοκίνητο δεν βρέθηκε.");
  const { data: old } = await supabase.from("parking").select("photo_path").eq("car_id", carId).maybeSingle();
  let photo: string | null = null;
  const file = form.get("photo");
  if (file instanceof File && file.size && ["image/jpeg", "image/png", "image/webp"].includes(file.type) && file.size <= 5 * 1024 * 1024) {
    const path = `parking/${carId}/${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage.from("media").upload(path, await file.arrayBuffer(), { contentType: file.type });
    if (!error) photo = path;
  }
  const { error } = await supabase.from("parking").upsert({
    car_id: carId, lat, lng, accuracy: acc || null, note: String(form.get("note") ?? "").trim().slice(0, 200), photo_path: photo,
    paid_until: mins ? new Date(Date.now() + mins * 60000).toISOString() : null, reminded_at: null, created_at: new Date().toISOString(),
  });
  if (error) { if (photo) await supabase.storage.from("media").remove([photo]); return fail("Δεν αποθηκεύτηκε. Δοκίμασε ξανά."); }
  if (old?.photo_path) await supabase.storage.from("media").remove([old.photo_path]);
  refresh();
  return { ok: true };
}

// Paid parking time: add minutes to the current end (or from now), set it to N minutes from now, or clear it (0 with "set").
export async function parkingTime(carId: string, mode: "add" | "set", minutes: number): Promise<Result> {
  await requireRole("owner");
  const supabase = await ownCar(carId);
  if (!supabase) return fail("Το αυτοκίνητο δεν βρέθηκε.");
  const { data: p } = await supabase.from("parking").select("paid_until").eq("car_id", carId).maybeSingle();
  if (!p) return fail("Δεν υπάρχει στάθμευση.");
  const m = Math.min(MAX_MIN, Math.max(0, Math.round(minutes)));
  const base = mode === "add" && p.paid_until && new Date(p.paid_until).getTime() > Date.now() ? new Date(p.paid_until).getTime() : Date.now();
  const until = m ? new Date(Math.min(base + m * 60000, Date.now() + MAX_MIN * 60000)).toISOString() : null;
  const { error } = await supabase.from("parking").update({ paid_until: until, reminded_at: null }).eq("car_id", carId);
  if (error) return fail("Δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
  refresh();
  return { ok: true };
}

// «Έφυγα»: forget the spot and its photo.
export async function endParking(carId: string): Promise<Result> {
  await requireRole("owner");
  const supabase = await ownCar(carId);
  if (!supabase) return fail("Το αυτοκίνητο δεν βρέθηκε.");
  const { data: p } = await supabase.from("parking").select("photo_path").eq("car_id", carId).maybeSingle();
  if (p?.photo_path) await supabase.storage.from("media").remove([p.photo_path]);
  await supabase.from("parking").delete().eq("car_id", carId);
  refresh();
  return { ok: true };
}

// Add a fill-up (form post; errors come back as ?error=).
export async function addFuel(form: FormData) {
  await requireRole("owner");
  const carId = String(form.get("car") ?? "");
  const back = `/garage/${carId}/kafsima`;
  const date = String(form.get("filled_on") ?? "");
  const n = (k: string) => Number(String(form.get(k) ?? "").replace(/\./g, "").replace(",", "."));
  const km = Math.round(n("km")), cost = n("cost"), litersRaw = String(form.get("liters") ?? "").trim(), liters = litersRaw ? n("liters") : null;
  const err = !/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today() ? "Η ημερομηνία δεν μπορεί να είναι στο μέλλον."
    : !Number.isFinite(km) || km <= 0 || km >= 10_000_000 ? "Γράψε τα χιλιόμετρα του κοντέρ."
    : !Number.isFinite(cost) || cost <= 0 || cost >= 100000 ? "Γράψε πόσα πλήρωσες."
    : liters !== null && (!Number.isFinite(liters) || liters <= 0 || liters >= 1000) ? "Έλεγξε την ποσότητα (λίτρα ή kWh)." : "";
  if (err) redirect(`${back}?error=${encodeURIComponent(err)}`);
  const supabase = await ownCar(carId);
  if (!supabase) redirect("/garage");
  const { error } = await supabase.from("fuel_logs").insert({ car_id: carId, filled_on: date, km, cost: Math.round(cost * 100) / 100, liters, full_tank: form.get("full_tank") === "on" });
  if (error) redirect(`${back}?error=${encodeURIComponent("Δεν αποθηκεύτηκε. Δοκίμασε ξανά.")}`);
  revalidatePath(back); revalidatePath(`/garage/${carId}`); revalidatePath("/garage");
  redirect(`${back}?ok=1`);
}

export async function deleteFuel(form: FormData) {
  await requireRole("owner");
  const carId = String(form.get("car") ?? ""), id = String(form.get("id") ?? "");
  const supabase = await createClient();
  await supabase.from("fuel_logs").delete().eq("id", id).eq("car_id", carId);
  revalidatePath(`/garage/${carId}/kafsima`); revalidatePath("/garage");
  redirect(`/garage/${carId}/kafsima?ok=del`);
}
