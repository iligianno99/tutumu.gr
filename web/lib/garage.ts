import "server-only";
import { createClient } from "@/lib/supabase/server";
import { missions, score, type Car, type Due, type Job } from "@/lib/cars";

export type Photo = { id: string; car_id: string | null; activity_id: string | null; path: string; url: string };

const CAR_COLS = "id, brand, model, year, plate, color, fuel, km, vin, created_at, oil, tyres, tyre_front, tyre_rear, insurance_no, cc, hp, service_every_km";

// Signed URLs for files in the private media bucket (valid for an hour).
async function sign(rows: Omit<Photo, "url">[]): Promise<Photo[]> {
  if (!rows.length) return [];
  const supabase = await createClient();
  const { data } = await supabase.storage.from("media").createSignedUrls(rows.map((r) => r.path), 3600);
  return rows.map((r, i) => ({ ...r, url: data?.[i]?.signedUrl ?? "" })).filter((p) => p.url);
}

// All of the signed-in owner's cars, with due dates, cover photo and score.
export async function getGarage(ownerId: string) {
  const supabase = await createClient();
  const { data: cars } = await supabase.from("cars").select(CAR_COLS).eq("owner_id", ownerId).order("created_at");
  const ids = (cars ?? []).map((c) => c.id);
  if (!ids.length) return [];
  const [{ data: dues }, { data: photos }, { data: jobs }] = await Promise.all([
    supabase.from("car_due_dates").select("car_id, kind, due_on").in("car_id", ids),
    supabase.from("photos").select("id, car_id, activity_id, path").in("car_id", ids).order("position"),
    supabase.from("activities").select("car_id").in("car_id", ids),
  ]);
  const covers = await sign(ids.map((id) => (photos ?? []).find((p) => p.car_id === id)).filter(Boolean) as Omit<Photo, "url">[]);
  return (cars as Car[]).map((car) => {
    const d = (dues ?? []).filter((x) => x.car_id === car.id) as Due[];
    const cover = covers.find((p) => p.car_id === car.id) ?? null;
    const ms = missions(car, d, !!cover, (jobs ?? []).filter((j) => j.car_id === car.id).length);
    return { car, dues: d, cover, missions: ms, score: score(ms) };
  });
}

// One car with everything on its page. Returns null if it is not the owner's (or does not exist).
export async function getCar(carId: string, ownerId: string) {
  const supabase = await createClient();
  const { data: car } = await supabase.from("cars").select(CAR_COLS).eq("id", carId).eq("owner_id", ownerId).maybeSingle();
  if (!car) return null;
  const [{ data: dues }, { data: jobs }, { data: carPhotos }] = await Promise.all([
    supabase.from("car_due_dates").select("car_id, kind, due_on").eq("car_id", carId),
    supabase.from("activities").select("id, car_id, kind, title, done_on, km, cost, owner_comment, business_comment, business_id, created_by, important, next_months, keep_due, reviewed, businesses(name, slug)")
      .eq("car_id", carId).order("done_on", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("photos").select("id, car_id, activity_id, path").eq("car_id", carId).order("position"),
  ]);
  const jobIds = (jobs ?? []).map((j) => j.id);
  const { data: jobPhotos } = jobIds.length
    ? await supabase.from("photos").select("id, car_id, activity_id, path").in("activity_id", jobIds).order("position")
    : { data: [] };
  const photos = await sign([...(carPhotos ?? []), ...(jobPhotos ?? [])]);
  const d = (dues ?? []) as Due[];
  const cover = photos.find((p) => p.car_id === carId) ?? null;
  const ms = missions(car as Car, d, !!cover, jobIds.length);
  return { car: car as Car, dues: d, jobs: (jobs ?? []) as unknown as Job[], photos, cover, missions: ms, score: score(ms) };
}
