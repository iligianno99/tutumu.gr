import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getCar } from "@/lib/garage";
import { COLORS, FUELS } from "@/lib/cars";
import PlateInput from "@/components/PlateInput";
import BrandSelect from "@/components/BrandSelect";
import Icon from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import { updateCar, deleteCar } from "../../actions";
import "../../../garage.css";

export const metadata: Metadata = { title: "Επεξεργασία αυτοκινήτου" };

export default async function Page({ params, searchParams }: { params: Promise<{ car: string }>; searchParams: Promise<{ error?: string }> }) {
  const me = await requireRole("owner");
  const [{ car: carId }, { error }] = await Promise.all([params, searchParams]);
  const c = await getCar(carId, me.id);
  if (!c) notFound();
  const { car } = c;
  return (
    <div className="narrow-f">
      <Link href={`/garage/${car.id}`} className="back"><Icon n="back" s={18} /> {car.brand} {car.model}</Link>
      <h1>Επεξεργασία</h1>
      <Notice error={error} />
      <form action={updateCar} className="panel"><Pending />
        <input type="hidden" name="car" value={car.id} />
        <div className="two">
          <div><label htmlFor="brand">Μάρκα</label><BrandSelect name="brand" value={car.brand} /></div>
          <div><label htmlFor="model">Μοντέλο <span className="opt">προαιρετικό</span></label><input id="model" name="model" defaultValue={car.model} /></div>
        </div>
        <div className="two">
          <div><label htmlFor="plate">Πινακίδα</label><PlateInput defaultValue={car.plate} /></div>
          <div><label htmlFor="year">Χρονολογία</label><input id="year" name="year" type="number" min={1950} defaultValue={car.year ?? ""} /></div>
        </div>
        <div className="two">
          <div><label htmlFor="km">Χιλιόμετρα</label><input id="km" name="km" type="number" min={0} defaultValue={car.km || ""} /></div>
          <div><label htmlFor="fuel">Καύσιμο</label><select id="fuel" name="fuel" defaultValue={car.fuel}>{FUELS.map((f) => <option key={f}>{f}</option>)}</select></div>
        </div>
        <label>Χρώμα</label>
        <div className="swatches">{COLORS.map(([hex, name]) => (
          <label key={hex} title={name}><input type="radio" name="color" value={hex} defaultChecked={car.color === hex} /><span style={{ background: hex }} /><small>{name}</small></label>
        ))}</div>
        <label htmlFor="vin">Αριθμός πλαισίου (VIN) <span className="opt">προαιρετικό</span></label>
        <input id="vin" name="vin" defaultValue={car.vin} maxLength={17} autoCapitalize="characters" />

        <h2 id="stoixeia" className="f-sec">Στοιχεία για το συνεργείο <span className="opt">προαιρετικά</span></h2>
        <p className="meta">Θα τα βρίσκεις στη σελίδα του αυτοκινήτου όταν σε ρωτήσουν στο συνεργείο ή στο βενζινάδικο. Τα γράφει και το βιβλιαράκι του αυτοκινήτου.</p>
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
        <button className="btn full lg" style={{ marginTop: 16 }}>Αποθήκευση</button>
      </form>

      <form action={deleteCar} className="panel danger-zone"><Pending />
        <input type="hidden" name="car" value={car.id} />
        <h2>Διαγραφή αυτοκινήτου</h2>
        <p className="meta">Σβήνονται μαζί οι λήξεις, το βιβλίο service και οι φωτογραφίες. Δεν αναιρείται.</p>
        <label className="check"><input type="checkbox" name="confirm" /> Ναι, θέλω να διαγραφεί</label>
        <button className="btn danger-btn">Διαγραφή</button>
      </form>
    </div>
  );
}
