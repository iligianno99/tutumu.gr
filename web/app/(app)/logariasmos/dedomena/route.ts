import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Download all of the signed-in user's data as a JSON file (GDPR: right of access / portability).
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/eisodos", process.env.NEXT_PUBLIC_SITE_URL || "https://tutumugr.vercel.app"));
  const { data: profile } = await supabase.from("profiles").select("name, email, phone, role, marketing_opt_in, marketing_opt_in_at, created_at").eq("id", user.id).single();
  const { data: cars } = await supabase.from("cars").select("id, brand, model, year, plate, color, fuel, km, vin, oil, tyres, tyre_front, tyre_rear, insurance_no, cc, hp, created_at").eq("owner_id", user.id).order("created_at");
  const ids = (cars ?? []).map((c) => c.id);
  const [{ data: dues }, { data: jobs }, { data: notes }] = await Promise.all([
    ids.length ? supabase.from("car_due_dates").select("car_id, kind, due_on").in("car_id", ids) : Promise.resolve({ data: [] }),
    ids.length ? supabase.from("activities").select("id, car_id, kind, title, done_on, km, cost, owner_comment, business_comment, important, created_at").in("car_id", ids).order("done_on") : Promise.resolve({ data: [] }),
    supabase.from("notifications").select("subject, body, channel, created_at, read_at").eq("user_id", user.id).order("created_at"),
  ]);
  const jobIds = (jobs ?? []).map((j: { id: string }) => j.id);
  const { data: photos } = ids.length
    ? await supabase.from("photos").select("car_id, activity_id, path").or(`car_id.in.(${ids.join(",")})${jobIds.length ? `,activity_id.in.(${jobIds.join(",")})` : ""}`)
    : { data: [] };
  const out = {
    exported_at: new Date().toISOString(),
    profile,
    cars: (cars ?? []).map((c) => ({
      ...c,
      due_dates: (dues ?? []).filter((d: { car_id: string }) => d.car_id === c.id),
      service_book: (jobs ?? []).filter((j: { car_id: string }) => j.car_id === c.id),
    })),
    photos: (photos ?? []).map((p) => ({ car_id: p.car_id, job_id: p.activity_id, file: p.path })),
    notifications: notes ?? [],
    // Ratings by businesses: the summary the driver can see (averages from 3 ratings up; rows stay with the businesses).
    customer_rating: (await supabase.rpc("my_customer_rating").maybeSingle()).data,
  };
  const day = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(out, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="tutumu-dedomena-${day}.json"`,
      "cache-control": "no-store",
    },
  });
}
