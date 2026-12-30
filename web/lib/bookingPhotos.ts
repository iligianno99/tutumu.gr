import type { createClient } from "@/lib/supabase/server";

type Sb = Awaited<ReturnType<typeof createClient>>;
export type BookingPhoto = { id: string; path: string; url: string };
/** Up to 5 photos on a booking (migration 132): the driver adds them, the booking's business sees them. */
export const BOOKING_PHOTOS_MAX = 5;

/** Signed URLs (1 hour) of the photos of these bookings, by booking id. RLS decides who sees what. */
export async function loadBookingPhotos(supabase: Sb, ids: string[]): Promise<Record<string, BookingPhoto[]>> {
  const out: Record<string, BookingPhoto[]> = {};
  if (!ids.length) return out;
  const { data } = await supabase.from("booking_photos").select("id, booking_id, path").in("booking_id", ids.slice(0, 300)).order("created_at");
  const rows = data ?? [];
  if (!rows.length) return out;
  const { data: urls } = await supabase.storage.from("media").createSignedUrls(rows.map((r) => r.path), 3600);
  const byPath = new Map((urls ?? []).map((u) => [u.path, u.signedUrl]));
  for (const r of rows) {
    const url = byPath.get(r.path);
    if (url) (out[r.booking_id] ??= []).push({ id: r.id, path: r.path, url });
  }
  return out;
}

/** Uploads the driver's photos to bookings/<id>/ and records them, up to the free room. Returns how many went in. */
export async function storeBookingPhotos(supabase: Sb, bookingId: string, files: File[]): Promise<number> {
  const { count } = await supabase.from("booking_photos").select("id", { count: "exact", head: true }).eq("booking_id", bookingId);
  let room = BOOKING_PHOTOS_MAX - (count ?? 0), n = 0;
  for (const f of files) {
    if (room <= 0) break;
    if (!f.size || !["image/jpeg", "image/png", "image/webp"].includes(f.type) || f.size > 5 * 1024 * 1024) continue;
    const path = `bookings/${bookingId}/${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage.from("media").upload(path, await f.arrayBuffer(), { contentType: f.type });
    if (error) continue;
    const { error: e2 } = await supabase.from("booking_photos").insert({ booking_id: bookingId, path });
    if (e2) { await supabase.storage.from("media").remove([path]); break; }
    room--; n++;
  }
  return n;
}

export const photoFiles = (form: FormData) => form.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
