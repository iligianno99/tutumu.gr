import Link from "next/link";
import Icon from "@/components/Icon";
import { fmtDate } from "@/lib/cars";
import { monthElapsed, monthRange, type GoalKey, type GoalSet } from "@/lib/goals";

export type GoalData = {
  drivers: number; drivers_car: number; biz_active: number; biz_invite5: number; leads_contacted: number;
  ret_base: number; ret_back: number; bookings: number; bookings_cancelled: number; paying: number;
};

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

function valueOf(k: GoalKey, d: GoalData): number {
  switch (k) {
    case "drivers": return d.drivers;
    case "car_pct": return pct(d.drivers_car, d.drivers);
    case "biz_active": return d.biz_active;
    case "biz_invite5": return d.biz_invite5;
    case "leads_contacted": return d.leads_contacted;
    case "ret_pct": return pct(d.ret_back, d.ret_base);
    case "bookings": return d.bookings;
    case "paying": return d.paying;
  }
}

// Admin home: this month's goals with live numbers, a bar against the target and a mark where the
// pace says we should be today (straight line from the starting value to the target).
export function MonthGoals({ set, data, today }: { set: GoalSet; data: GoalData; today: string }) {
  const el = monthElapsed(set.month, today);
  const [from, to] = monthRange(set.month);
  const started = el > 0;
  const done = set.goals.filter((g) => valueOf(g.key, data) >= g.target).length;
  const cancelPct = pct(data.bookings_cancelled, data.bookings);

  return (
    <section className="panel mg">
      <div className="mg-h">
        <h2><span className="mg-hi"><Icon n="flag" s={18} /></span> Στόχοι · {set.title}</h2>
        <small>{started ? `${done}/${set.goals.length} πετυχημένοι · ${Math.round(el * 100)}% του μήνα` : `Ξεκινά ${fmtDate(from)} · ως ${fmtDate(to)}`}</small>
      </div>
      <ul className="mg-list">
        {set.goals.map((g) => {
          const v = valueOf(g.key, data);
          const expect = g.base + (g.target - g.base) * el;
          const bad = g.key === "bookings" && data.bookings >= 4 && cancelPct >= 25;
          const tone = v >= g.target ? "ok" : !started ? "wait" : v >= expect && !bad ? "on" : "behind";
          const fill = Math.min(100, g.target > 0 ? (v / g.target) * 100 : 0);
          const mark = Math.min(100, g.target > 0 ? (expect / g.target) * 100 : 0);
          const unit = g.pct ? "%" : "";
          const status = tone === "ok" ? "Πέτυχε" : tone === "on" ? "Εντός ρυθμού" : tone === "behind" ? `Πίσω · έπρεπε ${Math.ceil(expect)}${unit}` : `Από ${g.base}${unit}`;
          const sub = g.key === "bookings" && data.bookings ? `Ακυρώσεις ${cancelPct}%` : g.note;
          return (
            <li key={g.key}><Link className={`mg-g mg-h${g.hue} t-${tone}`} href={g.href}>
              <span className="mg-ic" aria-hidden><Icon n={g.icon} s={20} /></span>
              <span className="mg-t"><b>{g.label}</b>{sub ? <small>{sub}</small> : null}</span>
              <span className="mg-n"><b>{v}{unit}</b><small>/ {g.target}{unit}</small></span>
              <span className="mg-bar" aria-hidden><i style={{ width: `${fill}%` }} />{started && tone !== "ok" ? <em style={{ left: `${mark}%` }} /> : null}</span>
              <span className="mg-st">{tone === "ok" ? <Icon n="check" s={14} /> : tone === "behind" ? <Icon n="alert" s={14} /> : tone === "on" ? <Icon n="spark" s={14} /> : <Icon n="clock" s={14} />} {status}</span>
            </Link></li>
          );
        })}
      </ul>
      <p className="mg-foot">Κάθε Δευτέρα: αν κάποιος στόχος μείνει πίσω 2 εβδομάδες, αλλάζουμε σχέδιο. Οι στόχοι είναι και στο Project management.</p>
    </section>
  );
}
