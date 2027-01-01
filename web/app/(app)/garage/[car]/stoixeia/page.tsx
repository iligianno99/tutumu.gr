import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getCar } from "@/lib/garage";
import Icon from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import { updateSpecs } from "../../actions";
import "../../../garage.css";

export const metadata: Metadata = { title: "Επιπλέον στοιχεία αυτοκινήτου" };

export default async function Page({ params, searchParams }: { params: Promise<{ car: string }>; searchParams: Promise<{ error?: string }> }) {
  const me = await requireRole("owner");
  const [{ car: carId }, { error }] = await Promise.all([params, searchParams]);
  const c = await getCar(carId, me.id);
  if (!c) notFound();
  const { car } = c;
  return (
    <div className="narrow-f">
      <BackLink href={`/garage/${car.id}#stoixeia`} label={`${car.brand} ${car.model ?? ""}`.trim()} />
      <h1>Επιπλέον στοιχεία</h1>
      <p className="meta">Για να τα έχεις πρόχειρα στο συνεργείο ή στο βενζινάδικο. Τα γράφει το βιβλιαράκι και η άδεια κυκλοφορίας. Όλα προαιρετικά.</p>
      <Notice error={error} />
      <form action={updateSpecs} className="panel"><Pending />
        <input type="hidden" name="car" value={car.id} />
        <div className="two">
          <div><label htmlFor="cc">Κυβικά (cc)</label><input id="cc" name="cc" defaultValue={car.cc ?? ""} inputMode="numeric" maxLength={5} placeholder="π.χ. 1400" /></div>
          <div><label htmlFor="hp">Ίπποι (hp)</label><input id="hp" name="hp" defaultValue={car.hp ?? ""} inputMode="numeric" maxLength={4} placeholder="π.χ. 90" /></div>
        </div>
        <div className="two">
          <div><label htmlFor="oil">Λάδι κινητήρα</label><input id="oil" name="oil" defaultValue={car.oil} maxLength={40} placeholder="π.χ. 5W-30" /></div>
          <div><label htmlFor="tyres">Μέγεθος ελαστικών</label><input id="tyres" name="tyres" defaultValue={car.tyres} maxLength={40} placeholder="π.χ. 205/55 R16" /></div>
        </div>
        <div className="two">
          <div><label htmlFor="tyre_front">Πίεση μπροστά (PSI)</label><input id="tyre_front" name="tyre_front" defaultValue={car.tyre_front} inputMode="numeric" maxLength={10} placeholder="π.χ. 30" /></div>
          <div><label htmlFor="tyre_rear">Πίεση πίσω (PSI)</label><input id="tyre_rear" name="tyre_rear" defaultValue={car.tyre_rear} inputMode="numeric" maxLength={10} placeholder="π.χ. 32" /></div>
        </div>
        <label htmlFor="service_every_km">Service κάθε (km) <span className="opt">σου θυμίζουμε όποιο έρθει πρώτο: 12 μήνες ή αυτά τα km</span></label>
        <input id="service_every_km" name="service_every_km" defaultValue={car.service_every_km ?? 15000} inputMode="numeric" maxLength={6} placeholder="15000" />
        <label htmlFor="vin">Αριθμός πλαισίου (VIN) <span className="opt">προαιρετικό</span></label>
        <input id="vin" name="vin" defaultValue={car.vin} maxLength={17} autoCapitalize="characters" />

        <button className="btn full lg" style={{ marginTop: 16 }}>Αποθήκευση</button>
      </form>
    </div>
  );
}
