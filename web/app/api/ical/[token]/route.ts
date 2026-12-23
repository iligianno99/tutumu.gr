import { createClient } from "@/lib/supabase/server";
import { icsCalendar, icsHeaders, type IcsEvent } from "@/lib/ical";
import { SITE } from "@/lib/site";

// The business's secret calendar feed (subscribed from Google, Apple or Outlook). /api/ical/<token>.ics
type Row = { id: string; business: string; starts_at: string; ends_at: string; status: string; slot_label: string; service: string | null; customer: string; phone: string; car: string; address: string; note: string; created_at: string };

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const token = (await params).token.replace(/\.ics$/i, "");
  if (!/^[0-9a-f-]{36}$/i.test(token)) return new Response("Not found", { status: 404 });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ical_feed", { p_token: token });
  if (error) return new Response("Error", { status: 500 });
  const rows = (data ?? []) as Row[];
  if (!rows.length) {
    // An unknown token and a business without bookings look the same: an empty calendar.
    return new Response(icsCalendar("Tutumu · Ραντεβού", [], { feed: true }), { headers: icsHeaders("tutumu.ics", true) });
  }
  const label: Record<string, string> = { requested: "⏳ Αίτημα: ", approved: "", completed: "✅ ", no_show: "⚠️ Δεν ήρθε: " };
  const events: IcsEvent[] = rows.map((r) => ({
    uid: `booking-${r.id}`, start: r.starts_at, end: r.ends_at, created: r.created_at,
    summary: `${label[r.status] ?? ""}${r.service ?? "Ραντεβού"} · ${r.customer}`,
    description: [r.slot_label && `Ώρα άφιξης: ${r.slot_label}`, r.car && `Όχημα: ${r.car}`, r.phone && `Τηλέφωνο: ${r.phone}`, r.address && `Στον χώρο του πελάτη: ${r.address}`, r.note && `Σημείωση: ${r.note}`, `Άνοιγμα στο Tutumu: ${SITE}/epixeirisi/rantevou`].filter(Boolean).join("\n"),
    location: r.address || undefined,
    status: r.status === "requested" ? "TENTATIVE" : "CONFIRMED",
  }));
  return new Response(icsCalendar(`Tutumu · ${rows[0].business}`, events, { feed: true }), { headers: icsHeaders("tutumu.ics", true) });
}
