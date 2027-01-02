"use server";

import { validArea } from "@/lib/biz";
import { isGrMobile, MOBILE_ERR } from "@/lib/phone";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { BIZ_TYPES, DAYS } from "@/lib/biz";
import { BRANDS } from "@/lib/cars";

type Result = { ok: true } | { ok: false; error: string };
const txt = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const IMG_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ext = (t: string) => (t === "image/png" ? "png" : t === "image/webp" ? "webp" : "jpg");

// The signed-in business's id (one per account), or a redirect to its dashboard.
async function myBiz() {
  const me = await requireRole("business");
  const supabase = await createClient();
  const { data } = await supabase.from("businesses").select("id, slug, logo_path, cover_path").eq("owner_id", me.id).order("created_at").limit(1).maybeSingle();
  if (!data) redirect("/epixeirisi");
  return { supabase, biz: data };
}
function refresh(slug: string) {
  revalidatePath("/epixeirisi", "layout");
  revalidatePath(`/epixeiriseis/${slug}`);
  revalidatePath("/epixeiriseis");
}

// The exact point picked on the map (Greece only); left unchanged when the form sends none.
function coords(f: FormData): { lat?: number; lng?: number } {
  const lat = Number(f.get("lat")), lng = Number(f.get("lng"));
  return String(f.get("lat") ?? "") && lat >= 34 && lat <= 42 && lng >= 19 && lng <= 30 ? { lat, lng } : {};
}

// Only the location (address, area, map point), from the button next to the address.
export async function saveLocation(form: FormData) {
  const { supabase, biz } = await myBiz();
  const back = (q: string) => redirect(`/epixeirisi/stoixeia?${q}#epikoinonia`);
  const address = txt(form, "address", 160), area = txt(form, "area", 60);
  if (!address || !area) back(`error=${encodeURIComponent("Γράψε διεύθυνση και περιοχή.")}`);
  if (!validArea(area)) back(`error=${encodeURIComponent("Στην «Περιοχή» γράψε μόνο το όνομα της περιοχής, π.χ. Χαλάνδρι.")}`);
  const { error } = await supabase.from("businesses").update({ address, area, ...coords(form) }).eq("id", biz.id);
  if (error) back(`error=${encodeURIComponent("Δεν αποθηκεύτηκε. Δοκίμασε ξανά.")}`);
  revalidatePath("/epixeiriseis", "layout");
  back("ok=topothesia");
}

// ---------- details ----------
export async function saveDetails(form: FormData) {
  const { supabase, biz } = await myBiz();
  const back = (e: string) => redirect(`/epixeirisi/stoixeia?error=${encodeURIComponent(e)}`);
  const types = form.getAll("types").map(String).filter((t) => BIZ_TYPES.some((x) => x.name === t));
  const brands = form.get("all_brands") === "on" ? [] : form.getAll("brands").map(String).filter((b) => BRANDS.includes(b)).sort((a, b) => a.localeCompare(b, "el"));
  const name = txt(form, "name", 80), address = txt(form, "address", 160), area = txt(form, "area", 60);
  const phone = txt(form, "phone", 20), mobile = txt(form, "mobile", 20);
  if (!name) back("Γράψε την επωνυμία της επιχείρησης.");
  if (!types.length) back("Διάλεξε τουλάχιστον έναν τύπο επιχείρησης.");
  if (!address || !area) back("Γράψε διεύθυνση και περιοχή, για να σε βρίσκουν οι οδηγοί της περιοχής σου.");
  if (!validArea(area)) back("Στην «Περιοχή» γράψε μόνο το όνομα της περιοχής, π.χ. Χαλάνδρι. Όχι email ή τηλέφωνο.");
  if (!mobile && !phone) back("Γράψε τουλάχιστον ένα τηλέφωνο.");
  if (mobile && !isGrMobile(mobile)) back(MOBILE_ERR);
  const email = txt(form, "email", 120);
  if (email && !/^\S+@\S+\.\S+$/.test(email)) back("Το email δεν είναι σωστό.");
  const { error } = await supabase.from("businesses").update({
    name, types, brands, description: txt(form, "description", 1500), address, area, phone, mobile,
    viber: form.get("viber") === "on", whatsapp: form.get("whatsapp") === "on", email,
    website: txt(form, "website", 200), facebook: txt(form, "facebook", 200), instagram: txt(form, "instagram", 200), tiktok: txt(form, "tiktok", 200),
    ...coords(form),
  }).eq("id", biz.id);
  if (error) back("Δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
  refresh(biz.slug);
  redirect("/epixeirisi/stoixeia?ok=1");
}

// ---------- photos ----------
// Logo or cover (one each: a new one replaces the old). Called from the browser after framing.
export async function uploadBrand(form: FormData): Promise<Result> {
  const { supabase, biz } = await myBiz();
  const kind = form.get("kind") === "logo" ? "logo" : "cover", file = form.get("photo");
  if (!(file instanceof File) || !file.size || !IMG_TYPES.includes(file.type) || file.size > 5 * 1024 * 1024) return { ok: false, error: "Διάλεξε φωτογραφία JPG ή PNG έως 5 MB." };
  const path = `businesses/${biz.id}/${kind}-${crypto.randomUUID()}.${ext(file.type)}`;
  const { error } = await supabase.storage.from("business-media").upload(path, await file.arrayBuffer(), { contentType: file.type });
  if (error) return { ok: false, error: "Η φωτογραφία δεν ανέβηκε. Δοκίμασε ξανά." };
  const old = kind === "logo" ? biz.logo_path : biz.cover_path;
  await supabase.from("businesses").update(kind === "logo" ? { logo_path: path } : { cover_path: path }).eq("id", biz.id);
  if (old) await supabase.storage.from("business-media").remove([old]);
  refresh(biz.slug);
  return { ok: true };
}

export async function removeBrand(form: FormData) {
  const { supabase, biz } = await myBiz();
  const kind = form.get("kind") === "logo" ? "logo" : "cover";
  const old = kind === "logo" ? biz.logo_path : biz.cover_path;
  await supabase.from("businesses").update(kind === "logo" ? { logo_path: null } : { cover_path: null }).eq("id", biz.id);
  if (old) await supabase.storage.from("business-media").remove([old]);
  refresh(biz.slug);
  redirect("/epixeirisi/fotografies");
}

const MAX_GALLERY = 12;
// Photos of the place (shrunk in the browser). Up to 12.
export async function addGallery(form: FormData): Promise<Result> {
  const { supabase, biz } = await myBiz();
  const { data: have } = await supabase.from("photos").select("position").eq("business_id", biz.id).order("position", { ascending: false });
  let room = MAX_GALLERY - (have?.length ?? 0), pos = (have?.[0]?.position ?? -1) + 1, added = 0;
  for (const f of form.getAll("photos")) {
    if (room <= 0) break;
    if (!(f instanceof File) || !f.size || !IMG_TYPES.includes(f.type) || f.size > 5 * 1024 * 1024) continue;
    const path = `businesses/${biz.id}/g-${crypto.randomUUID()}.${ext(f.type)}`;
    const { error } = await supabase.storage.from("business-media").upload(path, await f.arrayBuffer(), { contentType: f.type });
    if (error) continue;
    await supabase.from("photos").insert({ business_id: biz.id, bucket: "business-media", path, position: pos++ });
    room--; added++;
  }
  refresh(biz.slug);
  return added ? { ok: true } : { ok: false, error: room <= 0 ? `Έως ${MAX_GALLERY} φωτογραφίες. Σβήσε κάποια για να βάλεις νέα.` : "Οι φωτογραφίες δεν ανέβηκαν. Δοκίμασε ξανά." };
}

export async function removeGallery(form: FormData) {
  const { supabase, biz } = await myBiz();
  const { data: p } = await supabase.from("photos").select("id, path").eq("business_id", biz.id).eq("id", String(form.get("id"))).maybeSingle();
  if (p) {
    await supabase.storage.from("business-media").remove([p.path]);
    await supabase.from("photos").delete().eq("id", p.id);
  }
  refresh(biz.slug);
  redirect("/epixeirisi/fotografies");
}

// Move a photo one place earlier or later.
export async function moveGallery(form: FormData) {
  const { supabase, biz } = await myBiz();
  const { data: list } = await supabase.from("photos").select("id, position").eq("business_id", biz.id).order("position");
  const ids = (list ?? []).map((p) => p.id), i = ids.indexOf(String(form.get("id"))), j = i + (form.get("dir") === "up" ? -1 : 1);
  if (i >= 0 && j >= 0 && j < ids.length) {
    [ids[i], ids[j]] = [ids[j], ids[i]];
    await Promise.all(ids.map((id, k) => supabase.from("photos").update({ position: k }).eq("id", id)));
  }
  refresh(biz.slug);
  redirect("/epixeirisi/fotografies");
}

// ---------- services ----------
export async function saveService(form: FormData) {
  const { supabase, biz } = await myBiz();
  const id = txt(form, "id", 40);
  const back = (e: string) => redirect(`/epixeirisi/ypiresies?${id ? `edit=${id}&` : "nea=1&"}error=${encodeURIComponent(e)}`);
  const name = txt(form, "name", 80), kind = txt(form, "kind", 20);
  const quote = form.get("price_mode") === "quote";
  const price = quote ? 0 : Number(txt(form, "price", 12).replace(",", ".") || 0);
  const dRaw = String(form.get("duration_min") || 60), dur = Number(dRaw === "other" ? form.get("duration_other") || 60 : dRaw);
  if (!quote && !(price > 0)) back("Γράψε την τιμή ή διάλεξε «Κατόπιν εκτίμησης».");
  if (!name) back("Γράψε το όνομα της υπηρεσίας.");
  if (!Number.isFinite(price) || price < 0 || price > 100000) back("Η τιμή δεν είναι σωστή.");
  if (!Number.isInteger(dur) || dur < 15 || dur > 600) back("Η διάρκεια πρέπει να είναι από 15 λεπτά έως 10 ώρες.");
  const { data: k } = await supabase.from("job_kinds").select("kind").eq("kind", kind).maybeSingle();
  const row = { name, kind: k ? kind : "custom", price, duration_min: dur, at_customer: form.get("at_customer") === "on" };
  let error;
  if (id) ({ error } = await supabase.from("services").update(row).eq("id", id).eq("business_id", biz.id));
  else {
    const { count } = await supabase.from("services").select("id", { count: "exact", head: true }).eq("business_id", biz.id);
    ({ error } = await supabase.from("services").insert({ ...row, business_id: biz.id, position: count ?? 0 }));
  }
  if (error) back("Δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
  refresh(biz.slug);
  redirect(`/epixeirisi/ypiresies?ok=${id ? "edit" : "new"}`);
}

// Move a service up or down within its kind (the order drivers see on the page). Renumbers the whole list.
export async function moveService(form: FormData) {
  const { supabase, biz } = await myBiz();
  const id = String(form.get("id")), dir = form.get("dir") === "up" ? -1 : 1;
  const { data } = await supabase.from("services").select("id, kind").eq("business_id", biz.id).order("position").order("created_at");
  const list = data ?? [], i = list.findIndex((x) => x.id === id);
  if (i >= 0) {
    let j = i + dir;
    while (j >= 0 && j < list.length && list[j].kind !== list[i].kind) j += dir;
    if (j >= 0 && j < list.length) {
      [list[i], list[j]] = [list[j], list[i]];
      await Promise.all(list.map((x, n) => supabase.from("services").update({ position: n }).eq("id", x.id).eq("business_id", biz.id)));
      refresh(biz.slug);
    }
  }
  redirect(`/epixeirisi/ypiresies#s-${id}`);
}

export async function deleteService(form: FormData) {
  const { supabase, biz } = await myBiz();
  await supabase.from("services").delete().eq("id", String(form.get("id"))).eq("business_id", biz.id);
  refresh(biz.slug);
  redirect("/epixeirisi/ypiresies?ok=del");
}

// ---------- offers ----------
const MAX_OFFERS = 10;
const addDaysYmd = (d: string, n: number) => { const t = new Date(`${d}T12:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };

// An offer for drivers: title, details, car brands (none = all) and the last day it is valid (today up to 6 months ahead).
export async function savePromo(form: FormData) {
  const { supabase, biz } = await myBiz();
  const id = txt(form, "id", 40);
  const back = (e: string) => redirect(`/epixeirisi/prosfores?${id ? `edit=${id}&` : "nea=1&"}error=${encodeURIComponent(e)}`);
  const title = txt(form, "title", 80), description = txt(form, "description", 300);
  const brands = [...new Set(form.getAll("brands").map(String).filter((b) => BRANDS.includes(b)))].sort((a, b) => a.localeCompare(b, "el"));
  const until = txt(form, "valid_until", 10);
  const d0 = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens" }).format(new Date());
  if (!title) back("Γράψε τον τίτλο της προσφοράς.");
  if (form.get("specific") === "1" && !brands.length) back("Διάλεξε τουλάχιστον μία μάρκα ή «Όλες οι μάρκες».");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(until) || until < d0) back("Η ημερομηνία λήξης πρέπει να είναι σήμερα ή αργότερα.");
  if (until > addDaysYmd(d0, 183)) back("Η προσφορά μπορεί να ισχύει έως 6 μήνες.");
  const row = { title, description, brands, valid_until: until };
  let error;
  if (id) ({ error } = await supabase.from("promotions").update(row).eq("id", id).eq("business_id", biz.id));
  else {
    const { count } = await supabase.from("promotions").select("id", { count: "exact", head: true }).eq("business_id", biz.id).gte("valid_until", d0);
    if ((count ?? 0) >= MAX_OFFERS) back(`Μπορείς να έχεις έως ${MAX_OFFERS} ενεργές προσφορές.`);
    ({ error } = await supabase.from("promotions").insert({ ...row, business_id: biz.id }));
  }
  if (error) back("Δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
  refresh(biz.slug);
  redirect(`/epixeirisi/prosfores?ok=${id ? "edit" : "new"}`);
}

export async function deletePromo(form: FormData) {
  const { supabase, biz } = await myBiz();
  await supabase.from("promotions").delete().eq("id", String(form.get("id"))).eq("business_id", biz.id);
  refresh(biz.slug);
  redirect("/epixeirisi/prosfores?ok=del");
}

// ---------- hours ----------
export async function saveHours(form: FormData) {
  const { supabase, biz } = await myBiz();
  const back = (e: string) => redirect(`/epixeirisi/orario?error=${encodeURIComponent(e)}`);
  const cap = Number(form.get("capacity") || 1);
  // Hours per weekday: up to 3 sorted, non-overlapping "HH:MM" ranges a day (the database checks again).
  let raw: unknown = null;
  try { raw = JSON.parse(String(form.get("week_hours") ?? "")); } catch { back("Το ωράριο δεν διαβάστηκε. Δοκίμασε ξανά."); }
  const week: Record<string, [string, string][]> = {};
  for (let d = 0; d <= 6; d++) {
    const list = Array.isArray((raw as Record<string, unknown>)?.[String(d)]) ? ((raw as Record<string, unknown[]>)[String(d)]) : [];
    const r = list.slice(0, 3).map((x) => (Array.isArray(x) ? [String(x[0]), String(x[1])] : ["", ""]) as [string, string]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    for (let i = 0; i < r.length; i++) {
      if (!/^\d\d:\d\d$/.test(r[i][0]) || !/^\d\d:\d\d$/.test(r[i][1])) back("Διάλεξε ώρα ανοίγματος και κλεισίματος.");
      if (r[i][0] >= r[i][1]) back(`${DAYS[d]}: η ώρα κλεισίματος πρέπει να είναι μετά την ώρα ανοίγματος.`);
      if (i > 0 && r[i][0] < r[i - 1][1]) back(`${DAYS[d]}: τα ωράρια επικαλύπτονται.`);
    }
    week[String(d)] = r;
  }
  if (form.get("booking_mode") === "slots" && (!Number.isInteger(cap) || cap < 1 || cap > 20)) back("Τα αυτοκίνητα την ίδια ώρα πρέπει να είναι από 1 έως 20.");
  const today = new Date().toISOString().slice(0, 10);
  const closed = [...new Set(form.getAll("closed").map(String).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= today))].sort().slice(0, 60);
  const mode = (["slots", "windows", "none"] as const).find((m) => m === txt(form, "booking_mode", 10)) ?? "slots";
  const upd: Record<string, unknown> = { week_hours: week, closed_dates: closed, booking_mode: mode };
  if (mode === "slots") upd.capacity = cap;
  if (mode === "windows") {
    const L = form.getAll("w_label").map((x) => String(x).trim().slice(0, 30)), S = form.getAll("w_start").map(String), E = form.getAll("w_end").map(String), C = form.getAll("w_cars").map(Number);
    const wins = L.map((label, i) => ({ label, start: S[i], end: E[i], cars: C[i] })).slice(0, 8).sort((a, b) => (a.start < b.start ? -1 : 1));
    if (!wins.length) back("Πρόσθεσε τουλάχιστον ένα χρονικό παράθυρο.");
    for (const w of wins) {
      if (!w.label) back("Δώσε όνομα σε κάθε χρονικό παράθυρο.");
      if (!/^\d\d:\d\d$/.test(w.start) || !/^\d\d:\d\d$/.test(w.end) || w.start >= w.end) back(`Στο «${w.label}» η ώρα λήξης πρέπει να είναι μετά την ώρα έναρξης.`);
      if (!Number.isInteger(w.cars) || w.cars < 1 || w.cars > 50) back(`Στο «${w.label}» διάλεξε πόσα αυτοκίνητα παίρνεις.`);
    }
    for (let i = 1; i < wins.length; i++) if (wins[i].start < wins[i - 1].end) back(`Τα παράθυρα «${wins[i - 1].label}» και «${wins[i].label}» επικαλύπτονται.`);
    upd.booking_windows = wins;
  }
  const { error } = await supabase.from("businesses").update(upd).eq("id", biz.id);
  if (error) back("Δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
  refresh(biz.slug);
  redirect("/epixeirisi/orario?ok=1");
}

// ---------- bookings ----------
const dbErr = (m?: string) => (m && /[α-ωΑ-Ω]/.test(m) ? m : "Κάτι πήγε στραβά. Δοκίμασε ξανά.");
const BOOK_TO: Record<string, string> = { approved: "ok=approved", cancelled: "ok=declined", no_show: "ok=noshow", ready: "ok=ready" };

// Approve, decline/cancel, mark a no-show or «Έτοιμο για παραλαβή» (status "ready"). The database allows only valid changes.
export async function setBookingStatus(form: FormData) {
  const { supabase } = await myBiz();
  const status = txt(form, "status", 20), tab = txt(form, "tab", 20) || "nea";
  // From the dashboard, come back to it.
  const base = txt(form, "from", 20) === "pinakas" ? "/epixeirisi?" : tab === "imerologio" ? `${calBack(form)}&` : `/epixeirisi/rantevou?katastasi=${tab}&`;
  if (!BOOK_TO[status]) redirect(base);
  // «Έτοιμο για παραλαβή»: the database sets the time and notifies the driver.
  const { error } = await supabase.from("bookings").update(status === "ready" ? { ready_at: new Date().toISOString() } : { status }).eq("id", txt(form, "id", 40));
  if (error) redirect(`${base}error=${encodeURIComponent(dbErr(error.message))}`);
  revalidatePath("/epixeirisi", "layout");
  redirect(`${base}${BOOK_TO[status]}`);
}

// Move a booking to another day/time (drag & drop in the calendar). The database checks hours, windows and
// capacity, keeps the duration and notifies the driver and the business. Called from the client; returns an error text.
export async function moveBooking(id: string, day: string, time: string): Promise<{ error?: string }> {
  const { supabase } = await myBiz();
  if (!/^[0-9a-f-]{36}$/.test(id) || !/^\d{4}-\d\d-\d\d$/.test(day) || !/^\d\d:\d\d$/.test(time)) return { error: "Λάθος ώρα." };
  const { error } = await supabase.rpc("business_move_booking", { p_id: id, p_start: `${day} ${time} Europe/Athens` });
  if (error) return { error: dbErr(error.message) };
  revalidatePath("/epixeirisi", "layout");
  return {};
}

// The calendar view keeps its view and date across actions (validated, never a free URL).
function calBack(form: FormData) {
  const vw = ["day", "n", "week", "month"].includes(txt(form, "vw", 6)) ? txt(form, "vw", 6) : "week";
  const n = Math.min(6, Math.max(2, Number(txt(form, "n", 1)) || 3));
  const d = /^\d{4}-\d\d-\d\d$/.test(txt(form, "d", 10)) ? txt(form, "d", 10) : "";
  return `/epixeirisi/rantevou?katastasi=imerologio&vw=${vw}${vw === "n" ? `&n=${n}` : ""}${d ? `&d=${d}` : ""}`;
}

// Due kinds the business unticked in DueChoice (the job leaves those dates alone).
const keepDue = (form: FormData) => [...new Set(form.getAll("keep_due").map(String))].filter((k) => /^[a-z_]{2,20}$/.test(k)).slice(0, 10);

// Current due dates of a registered driver's car (for «Νέα καταχώριση»: what a job will change).
export async function carDues(owner: string, car: string): Promise<{ kind: string; due_on: string }[]> {
  await requireRole("business");
  const supabase = await createClient();
  const { data } = await supabase.rpc("business_car_dues", { p_owner: owner, p_car: car });
  return (data ?? []) as { kind: string; due_on: string }[];
}

// Complete an approved booking: the job goes into the driver's service book and they are asked for a review.
export async function completeBooking(form: FormData) {
  const { supabase } = await myBiz();
  const id = txt(form, "id", 40);
  const km = Math.max(0, Math.round(Number(txt(form, "km", 9).replace(/\D/g, "")) || 0));
  const cost = Math.max(0, Number(txt(form, "cost", 12).replace(/\./g, "").replace(",", ".")) || 0);
  const doneOn = txt(form, "done_on", 10);
  const { data: bk } = await supabase.from("bookings").select("owner_id").eq("id", id).maybeSingle();
  const { data: aid, error } = await supabase.rpc("complete_booking", {
    p_booking: id, p_kind: txt(form, "kind", 30), p_title: txt(form, "title", 120), p_done_on: /^\d{4}-\d\d-\d\d$/.test(doneOn) ? doneOn : null,
    p_km: km, p_cost: Math.round(cost * 100) / 100, p_comment: txt(form, "comment", 1000), p_important: form.get("important") === "on",
    p_next_months: [6, 12, 24].includes(Number(form.get("next_months"))) ? Number(form.get("next_months")) : null,
    p_keep_due: keepDue(form),
  });
  const cal = txt(form, "tab", 20) === "imerologio";
  if (error) redirect(`${cal ? calBack(form) : "/epixeirisi/rantevou?katastasi=epomena"}&oloklirosi=${id}&error=${encodeURIComponent(dbErr(error.message))}`);
  revalidatePath("/epixeirisi", "layout");
  // A registered customer: open the customer rating straight away (owner, 30/12/2026; it can be skipped).
  if (bk?.owner_id && typeof aid === "string") redirect(`/epixeirisi/pelates/${bk.owner_id}?axiologisi=${aid}&ok=done`);
  redirect(cal ? `${calBack(form)}&ok=done` : "/epixeirisi/rantevou?katastasi=istoriko&ok=done");
}

// ---------- reviews ----------
export async function replyReview(form: FormData) {
  const { supabase, biz } = await myBiz();
  const { error } = await supabase.from("reviews").update({ reply: txt(form, "reply", 1000) }).eq("id", txt(form, "id", 40)).eq("business_id", biz.id);
  if (error) redirect(`/epixeirisi/kritikes?error=${encodeURIComponent(dbErr(error.message))}`);
  refresh(biz.slug);
  redirect("/epixeirisi/kritikes?ok=1");
}

// ---------- customer ratings ----------
// The business rates a customer for one of its jobs (Συνεννόηση, Πληρωμή, 1-5, plus a private note); saving again edits it.
export async function rateCustomer(form: FormData) {
  const { supabase, biz } = await myBiz();
  const cust = txt(form, "cust", 40);
  const back = `/epixeirisi/pelates/${/^[0-9a-f-]{36}$/.test(cust) ? cust : ""}`;
  const job = txt(form, "job", 40);
  const n = (k: string) => Math.round(Number(form.get(k)));
  const communication = n("communication"), payment = n("payment");
  if (![communication, payment].every((x) => x >= 1 && x <= 5)) redirect(`${back}?axiologisi=${job}&error=${encodeURIComponent("Διάλεξε από 1 έως 5 αστέρια και στα δύο.")}`);
  const { error } = await supabase.from("customer_ratings").upsert(
    { activity_id: job, business_id: biz.id, owner_id: cust, communication, payment, note: txt(form, "note", 500) },
    { onConflict: "activity_id" },
  );
  if (error) redirect(`${back}?axiologisi=${job}&error=${encodeURIComponent(dbErr(error.message))}`);
  revalidatePath("/epixeirisi", "layout");
  redirect(`${back}?ok=rated&ergasia=${job}#job-${job}`);
}

// ---------- bookings and jobs for customers ----------
export type FoundDriver = { id: string; name: string; by_plate?: boolean; cars: { id: string; brand: string; model: string; plate: string; year: number | null; km: number }[] };

// Exact email, mobile or plate; limited per day in the database.
export async function findDriver(q: string): Promise<{ ok: true; driver: FoundDriver | null } | { ok: false; error: string }> {
  await requireRole("business");
  const supabase = await createClient();
  const query = String(q ?? "").trim().slice(0, 120);
  if (!query) return { ok: false, error: "Γράψε κινητό, email ή πινακίδα." };
  // The database also takes plates with a space or in Latin look-alike letters (norm_plate).
  const { data, error } = await supabase.rpc("find_driver", { p_query: query });
  if (error) return { ok: false, error: dbErr(error.message) };
  return { ok: true, driver: (data as FoundDriver | null) ?? null };
}

// Records a booking or a finished job; for someone without an account it also creates the invitation.
export async function addEntry(form: FormData): Promise<{ ok: true; href: string } | { ok: false; error: string }> {
  await requireRole("business");
  const supabase = await createClient();
  const type = txt(form, "type", 10) === "job" ? "job" : "booking";
  const day = txt(form, "day", 10), tw = txt(form, "time", 11);
  const [time, until = ""] = tw.split("-"); // "09:30" or a time window "08:00-12:00"
  if (type === "booking" && (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time) || (until && !/^\d{2}:\d{2}$/.test(until)))) return { ok: false, error: "Διάλεξε μέρα και ώρα." };
  const num = (k: string) => txt(form, k, 14).replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "");
  const p = {
    owner: txt(form, "owner", 40), car: txt(form, "car", 40),
    brand: txt(form, "brand", 40), model: txt(form, "model", 60), plate: txt(form, "plate", 12), year: txt(form, "year", 4).replace(/\D/g, ""),
    name: txt(form, "name", 80), email: txt(form, "email", 120), phone: txt(form, "phone", 20),
    type, service: txt(form, "service", 40), note: txt(form, "note", 500), address: type === "booking" ? txt(form, "address", 200) : "",
    starts_at: type === "booking" ? `${day} ${time}:00 Europe/Athens` : "",
    ends_at: type === "booking" && until ? `${day} ${until}:00 Europe/Athens` : "",
    job_kind: txt(form, "job_kind", 20), title: txt(form, "title", 120), done_on: txt(form, "done_on", 10),
    km: num("km").split(".")[0], cost: num("cost"), comment: txt(form, "comment", 1000), important: form.get("important") === "on",
    summary: txt(form, "summary", 300), next_months: txt(form, "next_months", 2), keep_due: keepDue(form),
  };
  if (p.car === "new") p.car = "";
  const { data, error } = await supabase.rpc("business_add_entry", { p });
  if (error) return { ok: false, error: dbErr(error.message) };
  const r = data as { id: string; owner: string | null; invite: string | null };
  revalidatePath("/epixeirisi", "layout");
  if (r.invite) return { ok: true, href: `/epixeirisi/pelates/i-${r.invite}?ok=invite` };
  return { ok: true, href: type === "booking" ? "/epixeirisi/rantevou?katastasi=epomena&ok=added" : `/epixeirisi/pelates/${r.owner}?ok=job` };
}

// iCal: a new secret link; the old one stops working at once (calendars subscribed to it go empty).
export async function resetIcal() {
  await requireRole("business");
  const supabase = await createClient();
  const { error } = await supabase.rpc("my_ical_token", { p_reset: true });
  redirect(`/epixeirisi/rantevou/imerologio?${error ? "error=" + encodeURIComponent("Δεν έγινε. Δοκίμασε ξανά.") : "ok=neo"}`);
}
