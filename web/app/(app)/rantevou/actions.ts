"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { minText, toMin } from "@/lib/bookings";
import { photoFiles, storeBookingPhotos } from "@/lib/bookingPhotos";

const txt = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
// Database rules raise Greek messages; anything else gets a general one.
const dbErr = (m?: string) => (m && /[α-ωΑ-Ω]/.test(m) ? m : "Κάτι πήγε στραβά. Δοκίμασε ξανά.");

// Driver books a time at a business.
export async function book(form: FormData) {
  const me = await requireRole("owner");
  const supabase = await createClient();
  const slug = txt(form, "slug", 120);
  const back = (e: string) => redirect(`/epixeiriseis/${slug}?rantevou=1&error=${encodeURIComponent(e)}#rantevou`);
  const bizId = txt(form, "biz", 40), car = txt(form, "car", 40), service = txt(form, "service", 40);
  const day = txt(form, "day", 10), time = txt(form, "time", 5), note = txt(form, "note", 500);
  const address = txt(form, "address", 200);
  if (!car) back("Διάλεξε αυτοκίνητο.");
  if (service) {
    // A service at the driver's place needs the address (the database checks it too).
    const { data: s } = await supabase.from("services").select("at_customer").eq("id", service).eq("business_id", bizId).maybeSingle();
    if (s?.at_customer && !address) back("Γράψε τη διεύθυνση όπου θα γίνει η υπηρεσία.");
  }
  const win = /^(\d\d:\d\d)-(\d\d:\d\d)$/.exec(txt(form, "time", 11));
  if (win && /^\d{4}-\d{2}-\d{2}$/.test(day)) {
    // time window: the database checks it is one of the business's windows and that it has room
    const { data: nb, error } = await supabase.from("bookings").insert({
      car_id: car, owner_id: me.id, business_id: bizId, service_id: service || null, note, address,
      starts_at: `${day} ${win[1]}:00 Europe/Athens`, ends_at: `${day} ${win[2]}:00 Europe/Athens`,
    }).select("id").single();
    if (error) back(dbErr(error.message));
    await storeBookingPhotos(supabase, nb!.id, photoFiles(form));
    revalidatePath("/rantevou");
    redirect("/rantevou?ok=new");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time)) back("Διάλεξε μέρα και ώρα.");
  let dur = 60;
  if (service) {
    const { data: s } = await supabase.from("services").select("duration_min").eq("id", service).eq("business_id", bizId).maybeSingle();
    if (!s) back("Η υπηρεσία δεν βρέθηκε.");
    dur = s!.duration_min;
  }
  const end = toMin(time) + dur;
  if (end > 24 * 60) back("Εκτός ωραρίου");
  const { data: nb, error } = await supabase.from("bookings").insert({
    car_id: car, owner_id: me.id, business_id: bizId, service_id: service || null, note, address,
    starts_at: `${day} ${time}:00 Europe/Athens`, ends_at: `${day} ${minText(end)}:00 Europe/Athens`,
  }).select("id").single();
  if (error) back(dbErr(error.message));
  await storeBookingPhotos(supabase, nb!.id, photoFiles(form));
  revalidatePath("/rantevou");
  redirect("/rantevou?ok=new");
}

// Driver adds photos to an open booking (requested or approved; the database checks it and the limit of 5).
export async function addBookingPhotos(form: FormData) {
  await requireRole("owner");
  const supabase = await createClient();
  const id = txt(form, "booking", 40);
  const n = await storeBookingPhotos(supabase, id, photoFiles(form));
  revalidatePath("/rantevou");
  redirect(n ? "/rantevou?ok=photos" : `/rantevou?error=${encodeURIComponent("Οι φωτογραφίες δεν ανέβηκαν. Δοκίμασε ξανά.")}`);
}

export async function removeBookingPhoto(form: FormData) {
  await requireRole("owner");
  const supabase = await createClient();
  const { data } = await supabase.from("booking_photos").delete().eq("id", txt(form, "id", 40)).eq("booking_id", txt(form, "booking", 40)).select("path");
  if (data?.length) await supabase.storage.from("media").remove(data.map((r) => r.path));
  revalidatePath("/rantevou");
  redirect("/rantevou?ok=photodel");
}

// Driver cancels an open booking.
export async function cancelBooking(form: FormData) {
  await requireRole("owner");
  const supabase = await createClient();
  const { error } = await supabase.from("bookings").update({ status: "cancelled" }).eq("id", txt(form, "id", 40));
  if (error) redirect(`/rantevou?error=${encodeURIComponent(dbErr(error.message))}`);
  revalidatePath("/rantevou");
  redirect("/rantevou?ok=cancel");
}

// Driver reviews a job a business did on their car (once; checked in the database).
export async function addReview(form: FormData) {
  const me = await requireRole("owner");
  const supabase = await createClient();
  const activity = txt(form, "activity", 40);
  const back = (e: string) => redirect(`/rantevou?kritiki=${activity}&error=${encodeURIComponent(e)}`);
  const score = (k: string) => { const n = Number(form.get(k)); return n >= 1 && n <= 5 ? Math.round(n) : 0; };
  const quality = score("quality"), service = score("service"), value = score("value");
  if (!quality || !service || !value) back("Βάλε αστέρια και στα τρία.");
  const { data: r, error } = await supabase.from("reviews")
    .insert({ activity_id: activity, owner_id: me.id, quality, service, value, comment: txt(form, "comment", 1000) })
    .select("business_id").single();
  if (error) back(error.code === "23505" ? "Έχεις ήδη αξιολογήσει αυτή την εργασία." : dbErr(error.message));
  const { data: b } = await supabase.from("businesses").select("slug").eq("id", r!.business_id).maybeSingle();
  if (b) { revalidatePath(`/epixeiriseis/${b.slug}`); revalidatePath("/epixeiriseis"); }
  revalidatePath("/rantevou");
  revalidatePath("/garage", "layout");
  redirect("/rantevou?ok=review");
}
