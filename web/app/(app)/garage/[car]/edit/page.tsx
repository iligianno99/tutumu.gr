import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import ConfirmSubmit from "@/components/ConfirmSubmit";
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

export const metadata: Metadata = { title: "Βασικά στοιχεία αυτοκινήτου" };

export default async function Page({ params, searchParams }: { params: Promise<{ car: string }>; searchParams: Promise<{ error?: string }> }) {
  const me = await requireRole("owner");
  const [{ car: carId }, { error }] = await Promise.all([params, searchParams]);
  const c = await getCar(carId, me.id);
  if (!c) notFound();
  const { car } = c;
  return (
    <div className="narrow-f">
      <BackLink href={`/garage/${car.id}`} label={`${car.brand} ${car.model ?? ""}`.trim()} />
      <h1>Βασικά στοιχεία</h1>
      <p className="meta">Λάδι, ελαστικά, κυβικά και ίπποι αλλάζουν από τα <Link href={`/garage/${car.id}/stoixeia`}>Επιπλέον στοιχεία</Link>.</p>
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
        <button className="btn full lg" style={{ marginTop: 16 }}>Αποθήκευση</button>
      </form>

      <form action={deleteCar} className="panel danger-zone"><Pending />
        <input type="hidden" name="car" value={car.id} />
        <h2>Διαγραφή αυτοκινήτου</h2>
        <p className="meta">Σβήνεται το {car.brand} {car.model} ({car.plate}) μαζί με τις λήξεις, το βιβλίο service και τις φωτογραφίες του. Δεν γίνεται να τα πάρεις πίσω.</p>
        <input type="hidden" name="confirm" value="on" />
        <ConfirmSubmit className="btn danger-btn" label={<><Icon n="trash" s={18} /> Διαγραφή αυτοκινήτου</>} title={`Διαγραφή ${car.brand} ${car.model};`} confirm="Διαγραφή αυτοκινήτου" cancel="Το κρατάω">Σβήνεται για πάντα το <b>{car.brand} {car.model} · {car.plate}</b>: οι λήξεις, το βιβλίο service και οι φωτογραφίες του. Δεν γίνεται να τα πάρεις πίσω.</ConfirmSubmit>
      </form>
    </div>
  );
}
