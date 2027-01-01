import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Icon from "@/components/Icon";
import ParkingPanel, { type Parked } from "@/components/ParkingPanel";
import "../../garage.css";

export const metadata: Metadata = { title: "Πού πάρκαρα", robots: { index: false } };

// «Πού πάρκαρα»: one spot per car (table parking, migration 102).
export default async function Page({ searchParams }: { searchParams: Promise<{ car?: string }> }) {
  await requireRole("owner");
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: cars } = await supabase.from("cars").select("id, brand, model, plate").order("created_at");
  if (!cars?.length) redirect("/garage/new");
  const { data: spots } = await supabase.from("parking").select("car_id, lat, lng, accuracy, note, photo_path, paid_until, created_at");
  const parkedIds = new Set((spots ?? []).map((s) => s.car_id));
  // Default: the asked car, else a car that is parked, else the first one.
  const car = cars.find((c) => c.id === sp.car) ?? cars.find((c) => parkedIds.has(c.id)) ?? cars[0];
  const s = spots?.find((x) => x.car_id === car.id);
  let parked: Parked | null = null;
  if (s) {
    const photo = s.photo_path ? (await supabase.storage.from("media").createSignedUrl(s.photo_path, 3600)).data?.signedUrl ?? null : null;
    parked = { lat: s.lat, lng: s.lng, accuracy: s.accuracy, note: s.note, photo, paid_until: s.paid_until, created_at: s.created_at };
  }
  return (
    <div className="narrow-f">
      <BackLink href={`/garage?car=${car.id}`} label="Γκαράζ" />
      <h1>Πού πάρκαρα</h1>
      {cars.length > 1 && (
        <nav className="gh-sw" aria-label="Τα αυτοκίνητά σου">
          {cars.map((c) => (
            <Link key={c.id} href={`/garage/parkarisma?car=${c.id}`} className={c.id === car.id ? "on" : undefined} aria-current={c.id === car.id ? "page" : undefined}>
              <b>{parkedIds.has(c.id) && <Icon n="parking" s={14} />} {c.brand} {c.model}</b><span>{c.plate}</span>
            </Link>
          ))}
        </nav>
      )}
      <ParkingPanel key={car.id} carId={car.id} carName={`${car.brand} ${car.model}`.trim()} parked={parked} />
    </div>
  );
}
