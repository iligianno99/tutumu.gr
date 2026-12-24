import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getCar } from "@/lib/garage";
import { createClient } from "@/lib/supabase/server";
import DateInput from "@/components/DateInput";
import Icon from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import { eur, fmtDate, kmFmt, today } from "@/lib/cars";
import { energy, fuelStats, num, type Fuel } from "@/lib/fuel";
import { addFuel, deleteFuel } from "../../extras";
import "../../../garage.css";

export const metadata: Metadata = { title: "Καύσιμα / Φορτίσεις", robots: { index: false } };

// Fuel log of one car: quick add, totals, consumption from full fill to full fill (fuel_logs, migration 102).
export default async function Page({ params, searchParams }: { params: Promise<{ car: string }>; searchParams: Promise<{ error?: string; ok?: string }> }) {
  const me = await requireRole("owner");
  const [{ car: carId }, sp] = await Promise.all([params, searchParams]);
  const c = await getCar(carId, me.id);
  if (!c) notFound();
  const { car } = c;
  const supabase = await createClient();
  const { data } = await supabase.from("fuel_logs").select("id, car_id, filled_on, km, cost, liters, full_tank").eq("car_id", car.id).order("filled_on", { ascending: false }).order("km", { ascending: false }).limit(500);
  const rows = (data ?? []).map((r) => ({ ...r, cost: Number(r.cost), liters: r.liters == null ? null : Number(r.liters) })) as Fuel[];
  const st = fuelStats(rows, today());
  const last = rows[0];
  const e = energy(car.fuel);
  return (
    <div className="narrow-f">
      <Link href={`/garage/${car.id}`} className="back"><Icon n="back" s={18} /> {car.brand} {car.model}</Link>
      <h1>{e.title}</h1>
      {sp.ok === "1" && <p className="toast-msg" role="status">{e.done}{rows.length === 1 ? " Με την επόμενη καταγραφή βγαίνει η κατανάλωση." : ""}</p>}
      {sp.ok === "del" && <p className="toast-msg" role="status">Διαγράφηκε.</p>}
      <Notice error={sp.error} />

      {rows.length > 0 && (
        <div className="fu-stats">
          <div><Icon n="euro" s={18} /><b>{eur(st.month)}</b><span>τον μήνα</span></div>
          <div><Icon n="cal" s={18} /><b>{eur(st.year)}</b><span>φέτος</span></div>
          <div><Icon n="drop" s={18} /><b>{st.per100 ? `${num(st.per100)} ${e.unit}` : "—"}</b><span>{st.per100 ? e.per100 : e.needFull}</span></div>
          <div><Icon n="gauge" s={18} /><b>{st.perKm ? `${num(st.perKm * 100, 2)} ευρώ` : "—"}</b><span>{st.perKm ? "κοστίζουν τα 100 km" : `ανά 100 km: μετά από 2 ${e.many}`}</span></div>
        </div>
      )}

      <details className="fu-how" open={rows.length === 0}>
        <summary><Icon n="info" s={18} /> Πώς λειτουργεί</summary>
        <ol>
          {e.ev ? <>
            <li><Icon n="bolt" s={20} /><span><b>Φόρτισες;</b> Γράψε πόσα πλήρωσες και τα χιλιόμετρα. Στο σπίτι, βάλε περίπου πόσο σου κόστισε.</span></li>
            <li><Icon n="gauge" s={20} /><span><b>Γράψε και τις kWh</b> (τις δείχνει ο φορτιστής ή η εφαρμογή του). Αν φορτίζεις πάντα ως το ίδιο ποσοστό, από τη δεύτερη φόρτιση βλέπεις πόσο καταναλώνει.</span></li>
          </> : <>
            <li><Icon n="fuel" s={20} /><span><b>Έβαλες καύσιμα;</b> Γράψε πόσα πλήρωσες και τα χιλιόμετρα.</span></li>
            <li><Icon n="drop" s={20} /><span><b>Γέμισες;</b> Γράψε και τα λίτρα. Από το δεύτερο γέμισμα βλέπεις πόσο καίει.</span></li>
          </>}
          <li><Icon n="chart" s={20} /><span><b>Δες τα σύνολα.</b> Πόσα δίνεις τον μήνα, τον χρόνο και ανά 100 km.</span></li>
          <li><Icon n="car" s={20} /><span><b>Τα χιλιόμετρα ενημερώνονται</b> και στο αυτοκίνητο, για τις υπενθυμίσεις service.</span></li>
        </ol>
      </details>

      <form action={addFuel} className="panel fu-form"><Pending />
        <h2><Icon n={e.icon} s={20} /> {e.add}</h2>
        <input type="hidden" name="car" value={car.id} />
        <div className="two">
          <div><label htmlFor="cost"><Icon n="euro" s={15} /> Πλήρωσα</label><input id="cost" name="cost" inputMode="decimal" maxLength={9} placeholder="ευρώ, π.χ. 50" required autoFocus={!rows.length} /></div>
          <div><label htmlFor="km"><Icon n="gauge" s={15} /> Χιλιόμετρα</label><input id="km" name="km" inputMode="numeric" maxLength={9} defaultValue={car.km || ""} placeholder="π.χ. 85000" required /></div>
        </div>
        <div className="two">
          <div><label htmlFor="liters"><Icon n={e.ev ? "bolt" : "drop"} s={15} /> {e.ev ? "kWh" : "Λίτρα"} <span className="opt">αν θες</span></label><input id="liters" name="liters" inputMode="decimal" maxLength={7} placeholder={e.ev ? "π.χ. 42" : "π.χ. 28,5"} /></div>
          <div><label htmlFor="filled_on"><Icon n="cal" s={15} /> Ημερομηνία</label><DateInput id="filled_on" name="filled_on" defaultValue={today()} max={today()} required /></div>
        </div>
        <label className="check"><input type="checkbox" name="full_tank" defaultChecked /> <span><b>{e.full}</b><small>{e.fullHint}</small></span></label>
        {last && <p className="meta"><Icon n="history" s={14} /> Τελευταίο: {kmFmt(last.km)} στις {fmtDate(last.filled_on)}</p>}
        <button className="btn yel full lg"><Icon n="check" s={18} /> Καταγραφή</button>
      </form>

      {rows.length > 0 ? (
        <section className="fu-list">
          <h2><Icon n="history" s={18} /> Ιστορικό <small className="meta">{rows.length} {rows.length === 1 ? e.one : e.many}{st.distance ? ` · ${kmFmt(st.distance)}` : ""}</small></h2>
          <ul>
            {rows.slice(0, 60).map((r) => (
              <li key={r.id}>
                <span className="fu-d"><b>{fmtDate(r.filled_on)}</b><small>{kmFmt(r.km)}</small></span>
                <span className="fu-m"><b>{eur(r.cost)}</b><small>{r.liters ? `${num(r.liters, r.liters % 1 ? 2 : 0)} ${e.u} · ${num(r.cost / r.liters, 3)} ευρώ/${e.u}` : `χωρίς ${e.unit}`}{r.full_tank ? ` · ${e.fullShort}` : ""}</small></span>
                <form action={deleteFuel}><Pending /><input type="hidden" name="car" value={car.id} /><input type="hidden" name="id" value={r.id} />
                  <button className="icon-btn" aria-label={`Διαγραφή: ${e.one} ${fmtDate(r.filled_on)}`}><Icon n="trash" s={16} /></button></form>
              </li>
            ))}
          </ul>
          {st.perLiter && <p className="meta">Μέση τιμή: {num(st.perLiter, 3)} ευρώ {e.ev ? "η kWh" : "το λίτρο"}.</p>}
        </section>
      ) : null}
    </div>
  );
}
