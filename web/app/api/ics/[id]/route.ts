import { createClient } from "@/lib/supabase/server";
import { icsCalendar, icsHeaders } from "@/lib/ical";
import { SITE } from "@/lib/site";

// One booking of the signed-in driver as an .ics file («Πρόσθεσε στο ημερολόγιο»). RLS decides who can read it.
type Row = { id: string; starts_at: string; ends_at: string; slot_label: string; status: string; address: string; businesses: { name: string; address: string; mobile: string; phone: string; slug: string } | null; services: { name: string } | null; cars: { brand: string; model: string; plate: string } | null };

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id.replace(/\.ics$/i, "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { data } = await supabase.from("bookings").select("id, starts_at, ends_at, slot_label, status, address, businesses(name, address, mobile, phone, slug), services(name), cars(brand, model, plate)").eq("id", id).eq("owner_id", user.id).maybeSingle();
  const b = data as unknown as Row | null;
  if (!b) return new Response("Not found", { status: 404 });
  const biz = b.businesses;
  const tel = biz?.mobile || biz?.phone;
  const ics = icsCalendar("Tutumu", [{
    uid: `booking-${b.id}`, start: b.starts_at, end: b.ends_at,
    summary: `${b.services?.name ?? "Ραντεβού"} · ${biz?.name ?? ""}`.trim(),
    description: [b.slot_label && `Ώρα άφιξης: ${b.slot_label}`, b.cars && `Όχημα: ${b.cars.brand} ${b.cars.model} · ${b.cars.plate}`, tel && `Τηλέφωνο: ${tel}`, b.status === "requested" && "Περιμένει επιβεβαίωση από την επιχείρηση.", `Το ραντεβού σου: ${SITE}/rantevou`].filter(Boolean).join("\n"),
    location: b.address || biz?.address || undefined,
    status: b.status === "requested" ? "TENTATIVE" : "CONFIRMED",
    url: `${SITE}/rantevou`,
  }]);
  return new Response(ics, { headers: icsHeaders("rantevou-tutumu.ics", true) });
}
