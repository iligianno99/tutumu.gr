import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import AmountChips from "@/components/AmountChips";
import ConfirmSubmit from "@/components/ConfirmSubmit";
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
      <BackLink href={`/garage/${car.id}`} label={`${car.brand} ${car.model ?? ""}`.trim()} />
      <h1>{e.title}</h1>
      {sp.ok === "1" && <p className="toast-msg" role="status"><Icon n="check" s={16} /> {e.done}</p>}
      {sp.ok === "del" && <p className="toast-msg" role="status">Διαγράφηκε.</p>}
      <Notice error={sp.error} />

      {rows.length > 0 && (
        <section className="fu-sum">
          <div className="fu-hero"><span>Αυτόν τον μήνα</span><b>{eur(st.month)}</b></div>
          <div className="fu-mini">
            <div><Icon n="cal" s={16} /><b>{eur(st.year)}</b><span>φέτος</span></div>
            <div><Icon n={e.ev ? "bolt" : "drop"} s={16} /><b>{st.per100 ? num(st.per100) : "—"}</b><span>{e.u}/100 km</span></div>
            <div><Icon n="euro" s={16} /><b>{st.perKm ? num(st.perKm * 100, 2) : "—"}</b><span>ευρώ/100 km</span></div>
          </div>
          {!st.per100 && <p className="fu-hint"><Icon n="info" s={15} /> {e.ev ? "Γράψε 2 φορτίσεις ως το όριό σου με kWh και βλέπεις πόσο καταναλώνει." : "Γέμισε 2 φορές το ντεπόζιτο, γράψε και τα λίτρα, και βλέπεις πόσο καίει."}</p>}
        </section>
      )}

      <details className="fu-how" open={rows.length === 0}>
        <summary><Icon n="info" s={18} /> Πώς λειτουργεί</summary>
        <ol>
          {e.ev ? <>
            <li><Icon n="bolt" s={20} /><span><b>Φόρτισες;</b> Γράψε πόσα πλήρωσες και τα χιλιόμετρα. Στο σπίτι, βάλε περίπου πόσο σου κόστισε.</span></li>
            <li><Icon n="gauge" s={20} /><span><b>Γράψε και τις kWh</b> (τις δείχνει ο φορτιστής ή η εφαρμογή του). Αν φορτίζεις πάντα ως το ίδιο ποσοστό, από τη δεύτερη φόρτιση βλέπεις πόσο καταναλώνει.</span></li>
          </> : <>
            <li><Icon n="fuel" s={20} /><span><b>Έβαλες καύσιμα;</b> Γράψε πόσα πλήρωσες και τα χιλιόμετρα.</span></li>
            <li><Icon n="drop" s={20} /><span><b>Γέμισες το ντεπόζιτο;</b> Τσέκαρέ το και γράψε τα λίτρα. Από τη δεύτερη φορά με γεμάτο ντεπόζιτο βλέπεις πόσο καίει.</span></li>
          </>}
          <li><Icon n="chart" s={20} /><span><b>Δες τα σύνολα.</b> Πόσα δίνεις τον μήνα, τον χρόνο και ανά 100 km.</span></li>
          <li><Icon n="car" s={20} /><span><b>Τα χιλιόμετρα ενημερώνονται</b> και στο αυτοκίνητο, για τις υπενθυμίσεις service.</span></li>
        </ol>
      </details>

      <form action={addFuel} className="panel fu-form" id="neo"><Pending />
        <h2><Icon n={e.icon} s={20} /> {e.add}</h2>
        <input type="hidden" name="car" value={car.id} />
        <div className="two">
          <div><label htmlFor="cost"><Icon n="euro" s={15} /> Πλήρωσα</label><input id="cost" name="cost" inputMode="decimal" maxLength={9} placeholder="π.χ. 50" required autoFocus={!rows.length} /><AmountChips target="cost" values={[20, 50]} /></div>
          <div><label htmlFor="km"><Icon n="gauge" s={15} /> Χιλιόμετρα</label><input id="km" name="km" inputMode="numeric" maxLength={9} defaultValue={car.km || ""} placeholder="π.χ. 85000" required /></div>
        </div>
        <div className="two">
          <div><label htmlFor="liters"><Icon n={e.ev ? "bolt" : "drop"} s={15} /> {e.ev ? "kWh" : "Λίτρα"} <span className="opt">προαιρετικό</span></label><input id="liters" name="liters" inputMode="decimal" maxLength={7} placeholder={e.ev ? "π.χ. 42" : "π.χ. 28,5"} /></div>
          <div><label htmlFor="filled_on"><Icon n="cal" s={15} /> Ημερομηνία</label><DateInput id="filled_on" name="filled_on" defaultValue={today()} max={today()} required /></div>
        </div>
        <label className="check"><input type="checkbox" name="full_tank" /> <span><b>{e.full}</b><small>{e.fullHint}</small></span></label>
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
                  <ConfirmSubmit className="icon-btn" ariaLabel={`Διαγραφή καταγραφής ${fmtDate(r.filled_on)}`} label={<Icon n="trash" s={16} />} title="Διαγραφή καταγραφής καυσίμων;" confirm="Διαγραφή καταγραφής">Σβήνεται η καταγραφή της <b>{fmtDate(r.filled_on)}</b> ({eur(r.cost)}) και οι μέσοι όροι κατανάλωσης υπολογίζονται ξανά χωρίς αυτήν.</ConfirmSubmit></form>
              </li>
            ))}
          </ul>
          {st.perLiter && <p className="meta">Μέση τιμή: {num(st.perLiter, 3)} ευρώ {e.ev ? "η kWh" : "το λίτρο"}.</p>}
        </section>
      ) : null}
    </div>
  );
}
