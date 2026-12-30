"use server";

import { isPlate, maskPlate, PLATE_ERROR } from "@/lib/plate";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { BUNDLE, DUE_KINDS, JOB_KINDS, TYRE_SCOPES, addMonths, today } from "@/lib/cars";

type Result = { ok: true; id?: string } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });
const plateOf = (v: unknown) => maskPlate(String(v ?? ""));
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const txt = (form: FormData, k: string, max: number) => String(form.get(k) ?? "").trim().slice(0, max);
const isDueKind = (k: unknown) => DUE_KINDS.some((d) => d.kind === k);
const isJobKind = (k: unknown) => JOB_KINDS.some(([j]) => j === k);

// ---------- add-car wizard (called from the browser; each step saves at once) ----------

export async function createCar(input: { brand: string; model: string; year: string; plate: string }): Promise<Result> {
  const me = await requireRole("owner");
  const brand = input.brand.trim(), model = input.model.trim(), plate = plateOf(input.plate);
  const year = input.year ? Number(input.year) : null;
  if (!brand) return fail("Διάλεξε μάρκα.");
  if (!isPlate(plate)) return fail(PLATE_ERROR);
  if (year !== null && (!Number.isInteger(year) || year < 1950 || year > new Date().getFullYear() + 1)) return fail("Η χρονολογία δεν είναι σωστή.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("cars").insert({ owner_id: me.id, brand, model, year, plate }).select("id").single();
  if (error) return fail("Δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
  revalidatePath("/garage");
  return { ok: true, id: data.id };
}

export async function updateBasics(carId: string, input: { brand: string; model: string; year: string; plate: string }): Promise<Result> {
  await requireRole("owner");
  const brand = input.brand.trim(), model = input.model.trim(), plate = plateOf(input.plate);
  const year = input.year ? Number(input.year) : null;
  if (!brand) return fail("Διάλεξε μάρκα.");
  if (!isPlate(plate)) return fail(PLATE_ERROR);
  const supabase = await createClient();
  const { error } = await supabase.from("cars").update({ brand, model, year, plate }).eq("id", carId);
  return error ? fail("Δεν αποθηκεύτηκε.") : { ok: true };
}

export async function saveKm(carId: string, km: number): Promise<Result> {
  await requireRole("owner");
  if (!Number.isInteger(km) || km < 0 || km > 2_000_000) return fail("Τα χιλιόμετρα δεν είναι σωστά.");
  const supabase = await createClient();
  const { error } = await supabase.from("cars").update({ km }).eq("id", carId);
  return error ? fail("Δεν αποθηκεύτηκε.") : { ok: true };
}

export async function saveDue(carId: string, kind: string, dueOn: string): Promise<Result> {
  await requireRole("owner");
  if (!isDueKind(kind) || !isDate(dueOn)) return fail("Διάλεξε ημερομηνία.");
  const supabase = await createClient();
  const { error } = await supabase.from("car_due_dates").upsert({ car_id: carId, kind, due_on: dueOn });
  revalidatePath(`/garage/${carId}`);
  revalidatePath("/garage");
  return error ? fail("Δεν αποθηκεύτηκε.") : { ok: true };
}

// Engine cc only (from the road tax calculator).
export async function saveCc(carId: string, cc: number): Promise<Result> {
  await requireRole("owner");
  if (!Number.isInteger(cc) || cc < 50 || cc > 10000) return fail("Τα κυβικά δεν είναι σωστά.");
  const supabase = await createClient();
  const { error } = await supabase.from("cars").update({ cc }).eq("id", carId);
  return error ? fail("Δεν αποθηκεύτηκε.") : { ok: true };
}

// First KTEO of a private car: due 4 years after the first registration (then every 2 years).
export async function saveFirstKteo(carId: string, reg: string): Promise<Result> {
  await requireRole("owner");
  if (!isDate(reg) || reg > today()) return fail("Γράψε την ημερομηνία πρώτης άδειας κυκλοφορίας.");
  if (reg < addMonths(today(), -48)) return fail("Το αυτοκίνητο είναι πάνω από 4 χρόνια: έχει ήδη κάνει ΚΤΕΟ. Γράψε πότε λήγει.");
  const supabase = await createClient();
  const { error: e1 } = await supabase.from("cars").update({ first_reg: reg }).eq("id", carId);
  if (e1) return fail("Δεν αποθηκεύτηκε.");
  return saveDue(carId, "kteo", addMonths(reg, 48));
}

// "When did you last do X?": recorded as a job in the service book; the database then sets the next due date.
export async function saveLast(carId: string, kind: "service" | "tyres", month: string, alsoOil: boolean, km = 0): Promise<Result> {
  await requireRole("owner");
  // service sends a full date (YYYY-MM-DD), tyres a month (YYYY-MM)
  if (!/^\d{4}-\d{2}(-\d{2})?$/.test(month)) return fail(kind === "service" ? "Διάλεξε ημερομηνία." : "Διάλεξε μήνα.");
  let doneOn = month.length === 10 ? month : month + "-01";
  if (doneOn > today()) return fail("Η ημερομηνία δεν μπορεί να είναι στο μέλλον.");
  if (month === today().slice(0, 7)) doneOn = today();
  const supabase = await createClient();
  const k = Number.isInteger(km) && km > 0 && km < 2_000_000 ? km : 0;
  const rows: { car_id: string; kind: string; title: string; done_on: string; km: number }[] = [{ car_id: carId, kind, title: kind === "service" ? "Τακτικό service" : "Αλλαγή ελαστικών", done_on: doneOn, km: k }];
  if (kind === "service" && alsoOil) rows.push({ car_id: carId, kind: "oil", title: "Αλλαγή λαδιών και φίλτρων", done_on: doneOn, km: k });
  const { error } = await supabase.from("activities").insert(rows);
  revalidatePath(`/garage/${carId}`);
  return error ? fail("Δεν αποθηκεύτηκε.") : { ok: true };
}

async function storePhotos(supabase: Awaited<ReturnType<typeof createClient>>, files: File[], folder: string, parent: { car_id?: string; activity_id?: string }, start = 0) {
  let pos = start;
  for (const f of files) {
    if (!f.size) continue;
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type) || f.size > 5 * 1024 * 1024) continue;
    const path = `${folder}/${crypto.randomUUID()}.${f.type === "image/png" ? "png" : f.type === "image/webp" ? "webp" : "jpg"}`;
    const { error } = await supabase.storage.from("media").upload(path, await f.arrayBuffer(), { contentType: f.type });
    if (error) continue;
    await supabase.from("photos").insert({ ...parent, bucket: "media", path, position: pos++ });
  }
}

// The car's photo (one per car: a new one replaces the old).
export async function uploadCarPhoto(form: FormData): Promise<Result> {
  await requireRole("owner");
  const carId = String(form.get("car") ?? ""), file = form.get("photo");
  if (!(file instanceof File) || !file.size) return fail("Διάλεξε φωτογραφία.");
  const supabase = await createClient();
  const { data: old } = await supabase.from("photos").select("id, path").eq("car_id", carId);
  await storePhotos(supabase, [file], `cars/${carId}`, { car_id: carId });
  const { count } = await supabase.from("photos").select("id", { count: "exact", head: true }).eq("car_id", carId);
  if (!count || count <= (old?.length ?? 0)) return fail("Η φωτογραφία δεν ανέβηκε. Δοκίμασε άλλη.");
  if (old?.length) {
    await supabase.from("photos").delete().in("id", old.map((p) => p.id));
    await supabase.storage.from("media").remove(old.map((p) => p.path));
  }
  revalidatePath(`/garage/${carId}`);
  revalidatePath("/garage");
  return { ok: true };
}

// ---------- car page ----------

export async function saveDueForm(form: FormData) {
  const carId = String(form.get("car")), kind = String(form.get("kind")), dueOn = String(form.get("due_on") ?? "");
  const r = await saveDue(carId, kind, dueOn);
  if (r.ok && kind === "insurance" && form.has("insurance_no")) {
    const supabase = await createClient();
    await supabase.from("cars").update({ insurance_no: txt(form, "insurance_no", 60) }).eq("id", carId);
  }
  redirect(`/garage/${carId}?${r.ok ? `ok=due&kind=${kind}` : `error=${encodeURIComponent(r.error)}`}#lixeis`);
}

export async function removeDue(form: FormData) {
  await requireRole("owner");
  const carId = String(form.get("car")), kind = String(form.get("kind"));
  const supabase = await createClient();
  await supabase.from("car_due_dates").delete().eq("car_id", carId).eq("kind", kind);
  redirect(`/garage/${carId}#lixeis`);
}

// The job fields from the add/edit form, checked.
function jobFields(form: FormData) {
  const kind = String(form.get("kind") ?? ""), doneOn = String(form.get("done_on") ?? ""), title = String(form.get("title") ?? "").trim();
  const km = Number(form.get("km") || 0), cost = Number(String(form.get("cost") || 0).replace(",", "."));
  if (!isJobKind(kind)) return "Διάλεξε εργασία.";
  if (!isDate(doneOn) || doneOn > today()) return "Η ημερομηνία δεν μπορεί να είναι στο μέλλον.";
  if (!Number.isFinite(km) || km < 0 || !Number.isFinite(cost) || cost < 0) return "Έλεγξε χιλιόμετρα και κόστος.";
  const nm = Number(form.get("next_months") || 0);
  // «Αλλαγή ελαστικών»: what was changed (TYRE_SCOPES), kept as the title unless the driver wrote one.
  const tyre = kind === "tyres" ? TYRE_SCOPES.find((s) => s.key === String(form.get("tyre_scope") ?? "")) : undefined;
  // Unticked dates, plus `add_<kind>` for service-package kinds ticked (BUNDLE).
  const keep = [...new Set(form.getAll("keep_due").map(String))].filter((k) => isDueKind(k) || (k.startsWith("add_") && BUNDLE.includes(k.slice(4))));
  if (kind === "kteo" && ![12, 24].includes(nm)) return "Διάλεξε σε πόσους μήνες είναι το επόμενο ΚΤΕΟ.";
  if (kind === "insurance" && ![6, 12].includes(nm)) return "Διάλεξε για πόσους μήνες ασφαλίστηκε.";
  return {
    next_months: kind === "kteo" || kind === "insurance" ? nm : null,
    kind, done_on: doneOn, km: Math.round(km), cost, title: title && !(tyre && TYRE_SCOPES.some((s) => s.title === title)) ? title : tyre?.title ?? JOB_KINDS.find(([k]) => k === kind)![1],
    owner_comment: String(form.get("comment") ?? "").trim(), important: form.get("important") === "on",
    // Due dates the driver chose not to move with this job (unticked in JobForm).
    keep_due: keep,
  };
}
const newPhotos = (form: FormData) => form.getAll("photos").filter((f): f is File => f instanceof File);

// Add a job (photos come already shrunk by the browser). Returns the next due date it set, if any.
export async function addJob(form: FormData): Promise<Result & { next?: string | null }> {
  await requireRole("owner");
  const carId = String(form.get("car") ?? ""), job = jobFields(form);
  if (typeof job === "string") return fail(job);
  const kind = job.kind;
  const supabase = await createClient();
  const { data, error } = await supabase.from("activities").insert({ car_id: carId, ...job }).select("id").single();
  if (error) return fail("Δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
  await storePhotos(supabase, newPhotos(form), `activities/${data.id}`, { activity_id: data.id });
  const { data: due } = job.keep_due.includes(kind) ? { data: null } : await supabase.from("car_due_dates").select("due_on").eq("car_id", carId).eq("kind", kind).maybeSingle();
  revalidatePath(`/garage/${carId}`);
  revalidatePath("/garage");
  return { ok: true, id: data.id, next: due?.due_on ?? null };
}

// Edit a job: its fields, photos to remove and new photos to add (at most 6 in all).
export async function updateJob(form: FormData): Promise<Result> {
  await requireRole("owner");
  const carId = String(form.get("car") ?? ""), id = String(form.get("id") ?? ""), job = jobFields(form);
  if (typeof job === "string") return fail(job);
  const supabase = await createClient();
  const { data: row, error } = await supabase.from("activities").update(job).eq("id", id).eq("car_id", carId).select("id").maybeSingle();
  if (error || !row) return fail("Δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
  const drop = form.getAll("remove").map(String);
  if (drop.length) {
    const { data: ph } = await supabase.from("photos").select("id, path").eq("activity_id", id).in("id", drop);
    if (ph?.length) {
      await supabase.storage.from("media").remove(ph.map((p) => p.path));
      await supabase.from("photos").delete().in("id", ph.map((p) => p.id));
    }
  }
  const { count } = await supabase.from("photos").select("id", { count: "exact", head: true }).eq("activity_id", id);
  const room = Math.max(0, 6 - (count ?? 0));
  const { data: last } = await supabase.from("photos").select("position").eq("activity_id", id).order("position", { ascending: false }).limit(1).maybeSingle();
  await storePhotos(supabase, newPhotos(form).slice(0, room), `activities/${id}`, { activity_id: id }, (last?.position ?? -1) + 1);
  revalidatePath(`/garage/${carId}`);
  return { ok: true, id };
}

export async function deleteJob(form: FormData) {
  await requireRole("owner");
  const carId = String(form.get("car")), id = String(form.get("id"));
  const supabase = await createClient();
  // Files first: the storage rules only allow it while the job still exists.
  const { data: ph } = await supabase.from("photos").select("path").eq("activity_id", id);
  if (ph?.length) await supabase.storage.from("media").remove(ph.map((p) => p.path));
  await supabase.from("activities").delete().eq("id", id);
  redirect(`/garage/${carId}#vivlio`);
}

export async function updateCar(form: FormData) {
  await requireRole("owner");
  const carId = String(form.get("car"));
  const back = (e: string) => redirect(`/garage/${carId}/edit?error=${encodeURIComponent(e)}`);
  const brand = String(form.get("brand") ?? "").trim(), model = String(form.get("model") ?? "").trim(), plate = plateOf(form.get("plate"));
  const year = form.get("year") ? Number(form.get("year")) : null, km = Number(form.get("km") || 0);
  if (!brand) back("Διάλεξε μάρκα.");
  if (!isPlate(plate)) back(PLATE_ERROR);
  if (year !== null && (!Number.isInteger(year) || year < 1950 || year > new Date().getFullYear() + 1)) back("Η χρονολογία δεν είναι σωστή.");
  if (!Number.isInteger(km) || km < 0) back("Τα χιλιόμετρα δεν είναι σωστά.");
  const supabase = await createClient();
  const { error } = await supabase.from("cars").update({
    brand, model, year, plate, km, color: String(form.get("color") || "#c7322b"), fuel: String(form.get("fuel") || "Βενζίνη"),
  }).eq("id", carId);
  if (error) back("Δεν αποθηκεύτηκε.");
  redirect(`/garage/${carId}?ok=car`);
}

// The car's technical details («Στοιχεία»): engine, oil, tyres, VIN. Their own page and action.
export async function updateSpecs(form: FormData) {
  await requireRole("owner");
  const carId = String(form.get("car"));
  const back = (e: string) => redirect(`/garage/${carId}/stoixeia?error=${encodeURIComponent(e)}`);
  const int = (k: string) => { const v = String(form.get(k) ?? "").replace(/\D/g, ""); return v ? Number(v) : null; };
  const cc = int("cc"), hp = int("hp"), every = int("service_every_km");
  if (every !== null && (every < 3000 || every > 60000)) back("Το service κάθε πόσα km: από 3.000 έως 60.000.");
  if (cc !== null && (cc < 50 || cc > 10000)) back("Τα κυβικά δεν είναι σωστά (π.χ. 1.400).");
  if (hp !== null && (hp < 1 || hp > 2000)) back("Οι ίπποι δεν είναι σωστοί (π.χ. 90).");
  const supabase = await createClient();
  const { error } = await supabase.from("cars").update({
    cc, hp, ...(every !== null ? { service_every_km: every } : {}), vin: String(form.get("vin") ?? "").toUpperCase().trim().slice(0, 17),
    oil: txt(form, "oil", 40), tyres: txt(form, "tyres", 40), tyre_front: txt(form, "tyre_front", 10), tyre_rear: txt(form, "tyre_rear", 10),
  }).eq("id", carId);
  if (error) back("Δεν αποθηκεύτηκε.");
  redirect(`/garage/${carId}?ok=specs#stoixeia`);
}

export async function deleteCar(form: FormData) {
  await requireRole("owner");
  const carId = String(form.get("car"));
  if (form.get("confirm") !== "on") redirect(`/garage/${carId}/edit?error=${encodeURIComponent("Τσέκαρε την επιβεβαίωση για να διαγραφεί.")}`);
  const supabase = await createClient();
  const { data: car } = await supabase.from("photos").select("path").eq("car_id", carId);
  const { data: jobs } = await supabase.from("activities").select("id").eq("car_id", carId);
  const { data: jp } = jobs?.length ? await supabase.from("photos").select("path").in("activity_id", jobs.map((j) => j.id)) : { data: [] };
  const paths = [...(car ?? []), ...(jp ?? [])].map((p) => p.path);
  // Files first: the storage rules only allow it while the car still exists.
  if (paths.length) await supabase.storage.from("media").remove(paths);
  const { error } = await supabase.from("cars").delete().eq("id", carId);
  if (error) redirect(`/garage/${carId}/edit?error=${encodeURIComponent("Δεν διαγράφηκε.")}`);
  redirect("/garage?ok=deleted");
}

export async function markAllRead() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  revalidatePath("/", "layout");
  redirect("/eidopoiiseis");
}

// The driver doesn't recognise a job a business recorded on their car: remove it and tell the business.
export async function rejectBusinessJob(form: FormData) {
  await requireRole("owner");
  const carId = String(form.get("car")), id = String(form.get("id"));
  const supabase = await createClient();
  const { data: ph } = await supabase.from("photos").select("path").eq("activity_id", id);
  if (ph?.length) await supabase.storage.from("media").remove(ph.map((p) => p.path));
  const { error } = await supabase.rpc("reject_business_job", { p_activity: id });
  if (error) redirect(`/garage/${carId}?error=${encodeURIComponent("Η εργασία δεν βρέθηκε.")}#vivlio`);
  redirect(`/garage/${carId}?ok=rejected#vivlio`);
}

// ---------- due dates from the car page window (DueSheet): return a result, no redirect, so the page keeps its scroll ----------

export async function saveDueInline(carId: string, kind: string, dueOn: string, insuranceNo: string | null): Promise<Result> {
  const r = await saveDue(carId, kind, dueOn);
  if (r.ok && kind === "insurance" && insuranceNo !== null) {
    const supabase = await createClient();
    await supabase.from("cars").update({ insurance_no: insuranceNo.trim().slice(0, 60) }).eq("id", carId);
  }
  return r;
}

export async function removeDueInline(carId: string, kind: string): Promise<Result> {
  await requireRole("owner");
  if (!isDueKind(kind)) return fail("Κάτι πήγε στραβά.");
  const supabase = await createClient();
  const { error } = await supabase.from("car_due_dates").delete().eq("car_id", carId).eq("kind", kind);
  revalidatePath(`/garage/${carId}`);
  revalidatePath("/garage");
  return error ? fail("Δεν αφαιρέθηκε. Δοκίμασε ξανά.") : { ok: true };
}

/** Delete a job from its window (no redirect): photos first, then the row. */
export async function deleteJobInline(carId: string, id: string): Promise<Result> {
  await requireRole("owner");
  const supabase = await createClient();
  const { data: ph } = await supabase.from("photos").select("path").eq("activity_id", id);
  if (ph?.length) await supabase.storage.from("media").remove(ph.map((p) => p.path));
  const { error, count } = await supabase.from("activities").delete({ count: "exact" }).eq("id", id).eq("car_id", carId);
  if (error || !count) return { ok: false, error: "Δεν διαγράφηκε. Δοκίμασε ξανά." };
  return { ok: true };
}
