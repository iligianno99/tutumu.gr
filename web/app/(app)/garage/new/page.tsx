import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { getCar } from "@/lib/garage";
import CarWizard from "@/components/CarWizard";
import { createClient } from "@/lib/supabase/server";
import { SITE } from "@/lib/site";
import "../../garage.css";

export const metadata: Metadata = { title: "Νέο αυτοκίνητο" };

// Add a car step by step, or (with ?car=…&step=…) fill in what an existing car is missing.
export default async function Page({ searchParams }: { searchParams: Promise<{ car?: string; step?: string }> }) {
  const me = await requireRole("owner");
  const { car: carId, step } = await searchParams;
  const c = carId ? await getCar(carId, me.id) : null;
  const { data: rc } = await (await createClient()).from("profiles").select("ref_code").eq("id", me.id).single();
  return (
    <div className="wz-wrap">
      <CarWizard
        car={c ? { id: c.car.id, brand: c.car.brand, model: c.car.model, year: c.car.year, plate: c.car.plate, km: c.car.km, color: c.car.color, photo: c.cover?.url } : null}
        done={c ? c.missions.filter((m) => m.done).map((m) => m.key) : []}
        start={c ? step ?? c.missions.find((m) => !m.done)?.step ?? "basics" : "basics"}
        only={!!c}
        share={rc?.ref_code ? `${SITE}/?ref=${rc.ref_code}` : undefined}
      />
    </div>
  );
}
